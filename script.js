import express from "express";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import morgan from "morgan";
import { createProxyMiddleware } from "http-proxy-middleware";

import "./src/utils/version-check.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

const app  = express();
const PORT = process.env.PORT     || 3000;
const ENV  = process.env.NODE_ENV || "development";

const API_BASE_URL = process.env.API_BASE_URL ?? '';
const INTERNAL_KEY = process.env.INTERNAL_KEY  ?? '';

const CLOUDINARY_CLOUD_NAME    = (process.env.CLOUDINARY_CLOUD_NAME ?? '').trim();
const CLOUDINARY_API_KEY       = (process.env.CLOUDINARY_API_KEY ?? '').trim();
const CLOUDINARY_API_SECRET    = (process.env.CLOUDINARY_API_SECRET ?? '').trim();
const CLOUDINARY_UPLOAD_PRESET = (process.env.CLOUDINARY_UPLOAD_PRESET ?? '').trim();
const CLOUDINARY_FOLDER_PREFIX = (process.env.CLOUDINARY_FOLDER_PREFIX ?? 'kostrumahku').trim().replace(/^\/+|\/+$/g, '') || 'kostrumahku';

// Daftar folder upload yang diizinkan (ketat — cegah path traversal / penyalahgunaan)
const CLOUDINARY_FOLDERS = {
  'bukti-booking':    { requireAuth: false },
  'bukti-pembayaran': { requireAuth: true },
  'profil':           { requireAuth: true },
  'kamar':            { requireAuth: true },
  'pengumuman':       { requireAuth: true },
  'rekening':         { requireAuth: true },
  'fasilitas':        { requireAuth: true },
  'peraturan':        { requireAuth: true },
};

// Rate limiter sederhana in-memory untuk endpoint /upload/sign (maks 30 permintaan / 10 menit per IP)
const uploadRateMap = new Map();
const UPLOAD_RATE_WINDOW_MS = 10 * 60 * 1000;
const UPLOAD_RATE_MAX = 30;

function cekRateLimitUpload(ip) {
  const now = Date.now();
  const rec = uploadRateMap.get(ip);
  if (!rec || now - rec.start > UPLOAD_RATE_WINDOW_MS) {
    uploadRateMap.set(ip, { start: now, count: 1 });
    return true;
  }
  if (rec.count >= UPLOAD_RATE_MAX) return false;
  rec.count += 1;
  return true;
}

function buatSignatureCloudinary(params, apiSecret) {
  const toSign = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return crypto.createHash('sha1').update(`${toSign}${apiSecret}`).digest('hex');
}

const loggerFormat = ENV === "production" ? "combined" : "dev";
app.use(morgan(loggerFormat));

// ── Endpoint config untuk browser ─────────────────────────────────────────────
// Hanya kirim nilai publik — INTERNAL_KEY & CLOUDINARY_API_SECRET tidak pernah dikirim ke browser
app.get('/config', (_req, res) => res.json({
  API_BASE_URL: '',  // kosong karena semua request lewat proxy /api
  TURNSTILE_SITE_KEY: process.env.TURNSTILE_SITE_KEY ?? '',
  TURNSTILE_REQUIRED: process.env.NODE_ENV !== 'development',
  CLOUDINARY_ENABLED: Boolean(
    CLOUDINARY_CLOUD_NAME &&
    ((CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET) || CLOUDINARY_UPLOAD_PRESET)
  ),
}));

// ── Endpoint Signed Direct Upload Cloudinary ──────────────────────────────────
// Browser meminta signature jangka pendek di sini lalu mengunggah langsung ke Cloudinary CDN.
// CLOUDINARY_API_SECRET tetap aman di sisi server.
app.post('/upload/sign', express.json({ limit: '16kb' }), (req, res) => {
  const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
  if (!cekRateLimitUpload(clientIp)) {
    return res.status(429).json({
      status: 'error',
      pesan: 'Terlalu banyak permintaan unggah gambar. Coba lagi beberapa menit lagi.',
    });
  }

  const folderKey = String(req.body?.folder ?? '').trim().toLowerCase();
  const rule = CLOUDINARY_FOLDERS[folderKey];
  if (!rule) {
    return res.status(400).json({
      status: 'error',
      pesan: 'Folder unggah gambar tidak valid.',
    });
  }

  if (rule.requireAuth) {
    const auth = req.headers['authorization'] ?? '';
    if (!auth.startsWith('Bearer ') || auth.length < 16) {
      return res.status(401).json({
        status: 'error',
        pesan: 'Silakan masuk terlebih dahulu untuk mengunggah gambar.',
      });
    }
  }

  if (!CLOUDINARY_CLOUD_NAME) {
    return res.status(503).json({
      status: 'error',
      pesan: 'Konfigurasi Cloudinary belum diisi di file .env (CLOUDINARY_CLOUD_NAME).',
    });
  }

  const folder = `${CLOUDINARY_FOLDER_PREFIX}/${folderKey}`;

  // Mode terbaik (Signed Upload): API Key + API Secret tersedia di server
  if (CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET) {
    const timestamp = Math.floor(Date.now() / 1000);
    const paramsToSign = { folder, timestamp };
    if (CLOUDINARY_UPLOAD_PRESET) paramsToSign.upload_preset = CLOUDINARY_UPLOAD_PRESET;

    const signature = buatSignatureCloudinary(paramsToSign, CLOUDINARY_API_SECRET);
    return res.json({
      status: 'sukses',
      data: {
        mode: 'signed',
        cloudName: CLOUDINARY_CLOUD_NAME,
        apiKey: CLOUDINARY_API_KEY,
        timestamp,
        signature,
        folder,
        ...(CLOUDINARY_UPLOAD_PRESET ? { uploadPreset: CLOUDINARY_UPLOAD_PRESET } : {}),
      },
    });
  }

  // Fallback Mode Unsigned: hanya bila preset unsigned disiapkan tanpa API Key/Secret
  if (CLOUDINARY_UPLOAD_PRESET) {
    return res.json({
      status: 'sukses',
      data: {
        mode: 'unsigned',
        cloudName: CLOUDINARY_CLOUD_NAME,
        uploadPreset: CLOUDINARY_UPLOAD_PRESET,
        folder,
      },
    });
  }

  return res.status(503).json({
    status: 'error',
    pesan: 'Konfigurasi Cloudinary belum lengkap. Isi CLOUDINARY_API_KEY & CLOUDINARY_API_SECRET (atau CLOUDINARY_UPLOAD_PRESET) di .env.',
  });
});

// ── Proxy /api/* ke backend ────────────────────────────────────────────────────
// Browser tidak tahu API_BASE_URL dan INTERNAL_KEY — Express yang inject
app.use(
  '/api',
  createProxyMiddleware({
    target: API_BASE_URL,
    changeOrigin: true,
    pathRewrite: (path) => `/api${path}`,
    on: {
      proxyReq: (proxyReq, req) => {
        // Inject internal key — tidak pernah sampai ke browser
        proxyReq.setHeader('x-internal-key', INTERNAL_KEY);

        // Forward Authorization: Bearer dari browser ke backend
        const auth = req.headers['authorization'];
        if (auth) proxyReq.setHeader('authorization', auth);
      },
      error: (err, req, res) => {
        console.error('[proxy error]', err.message);
        res.status(502).json({ status: 'error', pesan: 'Proxy error: ' + err.message });
      },
    },
  })
);

app.use("/src",    express.static(path.join(__dirname, "src")));
app.use("/public", express.static(path.join(__dirname, "public")));
app.use(express.static(path.join(__dirname, "pages"), { extensions: ["html"] }));

app.get("/", (_req, res) =>
  res.sendFile(path.join(__dirname, "pages", "index.html")));
app.get("/kamar", (_req, res) =>
  res.sendFile(path.join(__dirname, "pages", "kamar.html")));
app.get("/fasilitas", (_req, res) =>
  res.sendFile(path.join(__dirname, "pages", "fasilitas.html")));
app.get("/pesan", (_req, res) =>
  res.sendFile(path.join(__dirname, "pages", "pesan.html")));
app.get("/booking", (_req, res) =>
  res.sendFile(path.join(__dirname, "pages", "pesan.html")));
app.get("/booking/:id", (_req, res) =>
  res.sendFile(path.join(__dirname, "pages", "booking-detail.html")));
app.get("/informasi", (_req, res) =>
  res.sendFile(path.join(__dirname, "pages", "informasi.html")));
app.get("/testimoni", (_req, res) =>
  res.redirect(302, "/#testimoni"));

app.get("/auth/penyewa-login",  (_req, res) => res.sendFile(path.join(__dirname, "pages", "auth", "penyewa-login.html")));
app.get("/auth/login",          (_req, res) => res.redirect(302, "/auth/penyewa-login"));
app.get("/auth/admin-login",    (_req, res) => res.sendFile(path.join(__dirname, "pages", "auth", "admin-login.html")));
app.get("/auth/pemilik-login",  (_req, res) => res.sendFile(path.join(__dirname, "pages", "auth", "pemilik-login.html")));
app.get("/auth/lupa-sandi",     (_req, res) => res.sendFile(path.join(__dirname, "pages", "auth", "lupa-sandi.html")));
app.get("/auth/verifikasi-otp", (_req, res) => res.sendFile(path.join(__dirname, "pages", "auth", "verifikasi-otp.html")));
app.get("/auth/sandi-baru",     (_req, res) => res.redirect(302, "/auth/verifikasi-otp"));

app.get("/admin/dashboard-admin", (_req, res) => res.sendFile(path.join(__dirname, "pages", "admin", "dashboard-admin.html")));
app.get("/admin/kamar",           (_req, res) => res.sendFile(path.join(__dirname, "pages", "admin", "kamar.html")));
app.get("/admin/pengumuman",      (_req, res) => res.sendFile(path.join(__dirname, "pages", "admin", "pengumuman.html")));
app.get("/admin/penghuni",        (_req, res) => res.sendFile(path.join(__dirname, "pages", "admin", "penghuni.html")));
app.get("/admin/tagihan",         (_req, res) => res.sendFile(path.join(__dirname, "pages", "admin", "tagihan.html")));
app.get("/admin/pembayaran",      (_req, res) => res.sendFile(path.join(__dirname, "pages", "admin", "pembayaran.html")));
app.get("/admin/booking",         (_req, res) => res.sendFile(path.join(__dirname, "pages", "admin", "booking.html")));
app.get("/admin/laporan",         (_req, res) => res.sendFile(path.join(__dirname, "pages", "admin", "laporan.html")));
app.get("/admin/pengajuan",         (_req, res) => res.sendFile(path.join(__dirname, "pages", "admin", "pengajuan.html")));
app.get("/admin/rekening",         (_req, res) => res.sendFile(path.join(__dirname, "pages", "admin", "rekening.html")));
app.get("/admin/peraturan",         (_req, res) => res.sendFile(path.join(__dirname, "pages", "admin", "peraturan.html")));
app.get("/admin/fasilitas",         (_req, res) => res.sendFile(path.join(__dirname, "pages", "admin", "fasilitas.html")));
app.get("/admin/review",         (_req, res) => res.sendFile(path.join(__dirname, "pages", "admin", "review.html")));
app.get("/admin/profile",         (_req, res) => res.sendFile(path.join(__dirname, "pages", "admin", "profile.html")));

// Pemilik
app.get("/dashboard-pemilik", (_req, res) => res.sendFile(path.join(__dirname, "pages", "pemilik", "dashboard-pemilik.html")));
app.get("/pemilik/analisis",   (_req, res) => res.sendFile(path.join(__dirname, "pages", "pemilik", "analisis-pemilik.html")));
app.get("/pemilik/kamar",      (_req, res) => res.sendFile(path.join(__dirname, "pages", "pemilik", "kamar-pemilik.html")));
app.get("/pemilik/keuangan",   (_req, res) => res.sendFile(path.join(__dirname, "pages", "pemilik", "keuangan-pemilik.html")));
app.get("/pemilik/tagihan",    (_req, res) => res.sendFile(path.join(__dirname, "pages", "pemilik", "tagihan-pemilik.html")));

// Penyewa
app.get("/dashboard-penyewa",     (_req, res) => res.sendFile(path.join(__dirname, "pages", "penyewa", "dashboard-penyewa.html")));
app.get("/penyewa/tagihan",       (_req, res) => res.sendFile(path.join(__dirname, "pages", "penyewa", "tagihan.html")));
app.get("/penyewa/pembayaran",    (_req, res) => res.sendFile(path.join(__dirname, "pages", "penyewa", "pembayaran.html")));
app.get("/penyewa/kamarku",       (_req, res) => res.sendFile(path.join(__dirname, "pages", "penyewa", "kamarku.html")));
app.get("/penyewa/pengumuman",    (_req, res) => res.sendFile(path.join(__dirname, "pages", "penyewa", "pengumuman.html")));
app.get("/penyewa/fasilitas",     (_req, res) => res.sendFile(path.join(__dirname, "pages", "penyewa", "fasilitas.html")));
app.get("/penyewa/info-kost",     (_req, res) => res.sendFile(path.join(__dirname, "pages", "penyewa", "info-kost.html")));
app.get("/penyewa/profil",        (_req, res) => res.sendFile(path.join(__dirname, "pages", "penyewa", "profil.html")));

// 404 Custom Handler
app.use((req, res) => {
  if (req.path.startsWith("/api/") || (req.headers.accept && req.headers.accept.includes("application/json") && !req.headers.accept.includes("text/html"))) {
    return res.status(404).json({ status: "gagal", pesan: "Halaman atau endpoint tidak ditemukan." });
  }
  return res.status(404).sendFile(path.join(__dirname, "pages", "404.html"));
});

app.listen(PORT, () => {
  console.log(`http://localhost:${PORT}`);
});
