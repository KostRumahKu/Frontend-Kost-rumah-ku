import express from "express";
import path from "path";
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

const loggerFormat = ENV === "production" ? "combined" : "dev";
app.use(morgan(loggerFormat));

// ── Endpoint config untuk browser ─────────────────────────────────────────────
// Hanya kirim API_BASE_URL — INTERNAL_KEY tidak dikirim ke browser sama sekali
app.get('/config', (_req, res) => res.json({
  API_BASE_URL: '',  // kosong karena semua request lewat proxy /api
  TURNSTILE_SITE_KEY: process.env.TURNSTILE_SITE_KEY ?? '',
  TURNSTILE_REQUIRED: process.env.NODE_ENV !== 'development',
}));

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
app.get("/pesan", (_req, res) =>
  res.sendFile(path.join(__dirname, "pages", "pesan.html")));
app.get("/booking", (_req, res) =>
  res.sendFile(path.join(__dirname, "pages", "pesan.html")));
app.get("/booking/:id", (_req, res) =>
  res.sendFile(path.join(__dirname, "pages", "booking-detail.html")));

app.get("/auth/login",          (_req, res) => res.sendFile(path.join(__dirname, "pages", "auth", "login.html")));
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
app.get("/dashboard-penghuni",    (_req, res) => res.sendFile(path.join(__dirname, "pages", "penghuni", "dashboard-penghuni.html")));
app.get("/penghuni/tagihan",      (_req, res) => res.sendFile(path.join(__dirname, "pages", "penghuni", "tagihan.html")));
app.get("/penghuni/pembayaran",   (_req, res) => res.sendFile(path.join(__dirname, "pages", "penghuni", "pembayaran.html")));
app.get("/penghuni/kamarku",      (_req, res) => res.sendFile(path.join(__dirname, "pages", "penghuni", "kamarku.html")));
app.get("/penghuni/pengumuman",   (_req, res) => res.sendFile(path.join(__dirname, "pages", "penghuni", "pengumuman.html")));
app.get("/penghuni/info-kost",    (_req, res) => res.sendFile(path.join(__dirname, "pages", "penghuni", "info-kost.html")));
app.get("/penghuni/profil",       (_req, res) => res.sendFile(path.join(__dirname, "pages", "penghuni", "profil.html")));

app.listen(PORT, () => {
  console.log(`http://localhost:${PORT}`);
});
