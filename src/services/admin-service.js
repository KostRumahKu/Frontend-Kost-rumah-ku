import { apiFetch, apiFetchBerkas } from './api.js';

const toQuery = (params = {}) => {
  const q = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
  ).toString();
  return q ? `?${q}` : '';
};

// ── Dashboard ─────────────────────────────────────────────────────────────────
export const getDashboardRingkasan = (filter) =>
  apiFetch(`/api/admin/dashboard/${toQuery({ filter })}`);

// ── Kamar ─────────────────────────────────────────────────────────────────────
// params: { diarsipkan, status, lantai }
export const getDaftarKamar  = (params)     => apiFetch(`/api/admin/kamar/${toQuery(params)}`);
export const getDetailKamar  = (id)         => apiFetch(`/api/admin/kamar/${id}`);
export const tambahKamar     = (data)       => apiFetch('/api/admin/kamar', { method: 'POST', body: data });
export const ubahKamar       = (id, data)   => apiFetch(`/api/admin/kamar/${id}`, { method: 'PUT', body: data });
export const hapusKamar      = (id)         => apiFetch(`/api/admin/kamar/${id}`, { method: 'DELETE' });
export const resetKamar      = (id)         => apiFetch(`/api/admin/kamar/${id}/reset`, { method: 'POST' });

// data: { dataPengguna: { nama-lengkap, email, nomor-telepon, nama-kontak-darurat, nomor-kontak-darurat },
//         dataSewa: { durasi-bulan, tanggal-mulai, metode-pembayaran } }
export const inputPenghuniManual = (idKamar, data) =>
  apiFetch(`/api/admin/kamar/${idKamar}/input-penghuni-manual`, { method: 'POST', body: data });

export const entryDataLama = (idKamar, data) =>
  apiFetch(`/api/admin/kamar/${idKamar}/entry-data-lama`, { method: 'POST', body: data });

// id-kamar-baru adalah Number sesuai API
export const pindahKamar = (idPengguna, idKamarBaru) =>
  apiFetch('/api/admin/kamar/pindah', {
    method: 'POST',
    body: { 'id-pengguna': idPengguna, 'id-kamar-baru': Number(idKamarBaru) },
  });

// ── Pengumuman ────────────────────────────────────────────────────────────────
export const getRiwayatPengumuman = () => apiFetch('/api/admin/pengumuman');

// Mengubah pengumuman tidak mengirim ulang email.
export const ubahPengumuman = (id, { judul, pesan, gambar }) =>
  apiFetch(`/api/admin/pengumuman/${id}`, { method: 'PUT', body: { judul, pesan, gambar } });
export const hapusPengumuman = (id) =>
  apiFetch(`/api/admin/pengumuman/${id}`, { method: 'DELETE' });

// gambar opsional (URL)
export const buatPengumuman = ({ judul, pesan, gambar }) =>
  apiFetch('/api/admin/pengumuman', {
    method: 'POST',
    body: { judul, pesan, ...(gambar ? { gambar } : {}) },
  });

// ── Pengajuan ─────────────────────────────────────────────────────────────────
// params opsional: { status, 'jenis-pengajuan', 'id-kamar-sekarang' }
// contoh: getDaftarPengajuan({ status: 'menunggu-konfirmasi', 'jenis-pengajuan': 'berhenti-sewa' })
export const getDaftarPengajuan = (params) =>
  apiFetch(`/api/admin/pengajuan/${toQuery(params)}`);

export const getDetailPengajuan = (id) =>
  apiFetch(`/api/admin/pengajuan/${id}`);

// status: 'disetujui' | 'ditolak'
// catatanAdmin: string (opsional)
export const prosesPengajuan = (id, status, catatanAdmin = '-') =>
  apiFetch(`/api/admin/pengajuan/${id}/proses`, {
    method: 'PUT',
    body: { status, 'catatan-admin': catatanAdmin },
  });

// Rollback pengajuan yang sudah disetujui tapi batal
export const rollbackPengajuan = (id) =>
  apiFetch(`/api/admin/pengajuan/${id}/rollback`, { method: 'PUT' });

// Selesaikan pengajuan
export const selesaikanPengajuan = (id) =>
  apiFetch(`/api/admin/pengajuan/${id}/selesai`, { method: 'PUT' });

// ── Pengguna / penyewa ───────────────────────────────────────────────────────
// params: { peran: 'penyewa' | 'admin' | ... }
export const getDaftarPengguna = (params) => apiFetch(`/api/admin/pengguna/${toQuery(params)}`);
export const getDaftarPenyewa  = () => getDaftarPengguna({ peran: 'penyewa' });
export const getDetailPengguna = (id) => apiFetch(`/api/admin/pengguna/${id}`);
// data: { nama-lengkap, nomor-telepon, nama-kontak-darurat, nomor-kontak-darurat }
export const ubahPenyewa       = (id, data) => apiFetch(`/api/admin/pengguna/${id}`, { method: 'PATCH', body: data });

// ── Tagihan & verifikasi pembayaran ───────────────────────────────────────────
export const getDaftarTagihan = () => apiFetch('/api/admin/tagihan/');
export const cariTagihan      = (idAtauInvoice) =>
  apiFetch('/api/admin/tagihan/cari-tagihan', { method: 'POST', body: { 'id-atau-invoice': idAtauInvoice } });
// status: 'disetujui' | 'ditolak'
export const validasiTagihan  = (id, status, catatanAdmin = '-') =>
  apiFetch(`/api/admin/tagihan/${id}/validasi`, { method: 'PUT', body: { 'status-validasi': status, 'catatan-admin': catatanAdmin } });

// ── Booking ───────────────────────────────────────────────────────────────────
export const getDaftarBooking = () => apiFetch('/api/admin/booking/');
// status: 'disetujui' (setuju) | 'ditolak' (beri kesempatan kedua unggah ulang bukti) | 'batal' (hapus booking permanen). Nilai 'setujui' ditolak backend.
export const validasiBooking  = (id, status, catatanAdmin = '-') =>
  apiFetch(`/api/admin/booking/${id}/validasi`, { method: 'POST', body: { 'status-validasi': status, 'catatan-admin': catatanAdmin } });

// ── Keuangan (laporan) ────────────────────────────────────────────────────────
// { total-pemasukan, total-pengeluaran, saldo }
export const getRingkasanKeuangan = () => apiFetch('/api/admin/keuangan/ringkasan');
// [{ tipe-transaksi, kategori, nominal, keterangan, tanggal-transaksi }]
export const getDaftarTransaksi   = () => apiFetch('/api/admin/keuangan/');

// ── Profil admin ──────────────────────────────────────────────────────────────
export const getProfilAdmin  = () => apiFetch('/api/admin/pengguna/profil-admin');
export const ubahProfilAdmin = (data) => apiFetch('/api/admin/pengguna/profil-admin', { method: 'PATCH', body: data });

// ── Tagihan: pencarian dan PDF ────────────────────────────────────────────────
// PDF (beta) dibuka lewat URL: butuh token, jadi diambil sebagai blob lalu dibuka di tab baru.
export const ambilPdfTagihan = (id) => apiFetchBerkas(`/api/admin/generate/${id}/pdf`);

// ── Keuangan: filter dan input transaksi ──────────────────────────────────────
// params: periode | bulan+tahun | tahun | rentang-bulan | tanggal-mulai+tanggal-akhir | tipe | cari
export const getRingkasanKeuanganFilter = (params) => apiFetch(`/api/admin/keuangan/ringkasan${toQuery(params)}`);
export const getDaftarTransaksiFilter   = (params) => apiFetch(`/api/admin/keuangan/${toQuery(params)}`);
// data: { tipe-transaksi: 'pemasukan'|'pengeluaran', kategori, nominal, keterangan }
export const tambahTransaksi = (data) => apiFetch('/api/admin/keuangan/upload', { method: 'POST', body: data });

// ── Rekening pembayaran ───────────────────────────────────────────────────────
// data: { nama-bank, nama-pemilik, nomor-rekening, jenis: 'transfer-bank'|'e-wallet'|'qris', logo-bank?, foto-qris? }
export const getDaftarRekening = () => apiFetch('/api/admin/rekening/');
export const tambahRekening    = (data) => apiFetch('/api/admin/rekening', { method: 'POST', body: data });
export const ubahRekening      = (id, data) => apiFetch(`/api/admin/rekening/${id}`, { method: 'PUT', body: data });
export const hapusRekening     = (id) => apiFetch(`/api/admin/rekening/${id}`, { method: 'DELETE' });

// ── Peraturan kost ────────────────────────────────────────────────────────────
// data: { deskripsi, gambar? }
export const getDaftarPeraturan = () => apiFetch('/api/admin/peraturan/');
export const tambahPeraturan    = (data) => apiFetch('/api/admin/peraturan/', { method: 'POST', body: data });
export const ubahPeraturan      = (id, data) => apiFetch(`/api/admin/peraturan/${id}`, { method: 'PUT', body: data });
export const hapusPeraturan     = (id) => apiFetch(`/api/admin/peraturan/${id}`, { method: 'DELETE' });

// ── Fasilitas ─────────────────────────────────────────────────────────────────
export const getDaftarFasilitas = () => apiFetch('/api/admin/fasilitas/');
export const getDetailFasilitas = (id) => apiFetch(`/api/admin/fasilitas/${id}`);
export const hapusFasilitas     = (id) => apiFetch(`/api/admin/fasilitas/${id}`, { method: 'DELETE' });

// Payload POST: { deskripsi (wajib), gambar?: [url, ...] }. PUT /:id: keduanya opsional, minimal satu.
// Form memakai satu kolom gambar, satu URL per baris.
const bodyFasilitas = ({ deskripsi, gambar } = {}) => {
  const daftarGambar = String(gambar ?? '').split(/\n+/).map((u) => u.trim()).filter(Boolean);
  const body = {};
  if (deskripsi) body.deskripsi = deskripsi;
  if (daftarGambar.length) body.gambar = daftarGambar;
  return body;
};
export const tambahFasilitas = (data) => apiFetch('/api/admin/fasilitas/', { method: 'POST', body: bodyFasilitas(data) });
export const ubahFasilitas   = (id, data) => apiFetch(`/api/admin/fasilitas/${id}`, { method: 'PUT', body: bodyFasilitas(data) });

// ── Review ────────────────────────────────────────────────────────────────────
export const getDaftarReview = () => apiFetch('/api/admin/review');
export const getDetailReview = (id) => apiFetch(`/api/admin/review/${id}`);
export const hapusReview     = (id) => apiFetch(`/api/admin/review/${id}`, { method: 'DELETE' });

// POST: { 'id-penyewa', bintang (1-5), deskripsi }. PATCH /:id: bintang, deskripsi, terisi (tampil di landing page); minimal satu.
export const tambahReview = (data) =>
  apiFetch('/api/admin/review', { method: 'POST', body: { ...data, bintang: Number(data.bintang) } });
export const ubahReview = (id, data) => {
  const body = { ...data };
  if (body.bintang !== undefined) body.bintang = Number(body.bintang);
  if (body.terisi !== undefined) body.terisi = body.terisi === 'true' || body.terisi === true;
  return apiFetch(`/api/admin/review/${id}`, { method: 'PATCH', body });
};
