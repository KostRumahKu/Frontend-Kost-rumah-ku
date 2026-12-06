// Logic for pages/admin/review.html: review penyewa (lihat, tambah, ubah, hapus)
import { mountResourcePage } from '../../components/resource-page.js';
import { getDaftarPenyewa, getDaftarReview, tambahReview, ubahReview, hapusReview } from '../../services/admin-service.js';

const ringkas = (t = '') => (t.length > 100 ? `${t.slice(0, 100)}...` : t);
const BINTANG = [5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} bintang` }));

// Pilihan penyewa; bila daftar gagal dimuat, kembali ke isian ID manual.
let fieldPenyewa = { name: 'id-penyewa', label: 'ID penyewa', required: true, hint: 'ID akun penyewa yang terdaftar.' };
try {
  const penyewa = await getDaftarPenyewa();
  if (Array.isArray(penyewa) && penyewa.length) {
    fieldPenyewa = {
      name: 'id-penyewa',
      label: 'Penyewa',
      type: 'select',
      required: true,
      options: penyewa.map((p) => ({ value: p._id, label: p['nama-lengkap'] ?? p.email ?? p._id })),
    };
  }
} catch { /* tetap isian manual */ }

const namaPenulis = (r) => r['nama-penyewa'] ?? r['id-penyewa']?.['nama-lengkap'] ?? r['id-pengguna']?.['nama-lengkap'] ?? '-';

mountResourcePage({
  active: 'review',
  kata: 'review',
  ambil: getDaftarReview,
  buat: tambahReview,
  ubah: ubahReview,
  hapus: hapusReview,
  labelItem: (r) => namaPenulis(r) !== '-' ? namaPenulis(r) : ringkas(r.deskripsi ?? r._id).slice(0, 40),
  teksCari: (r) => [namaPenulis(r), r.deskripsi],
  fields: [
    fieldPenyewa,
    { name: 'bintang', label: 'Bintang', type: 'select', required: true, options: BINTANG },
    { name: 'deskripsi', label: 'Ulasan', type: 'textarea', required: true, rows: 4 },
  ],
  // PATCH: semua opsional, kolom kosong tidak dikirim. 'terisi' = tampil di pop up landing page.
  fieldsUbah: [
    { name: 'bintang', label: 'Bintang', type: 'select', options: [{ value: '', label: 'Tidak diubah' }, ...BINTANG] },
    { name: 'deskripsi', label: 'Ulasan', type: 'textarea', rows: 4 },
    {
      name: 'terisi',
      label: 'Tampil di landing page',
      type: 'select',
      options: [{ value: '', label: 'Tidak diubah' }, { value: 'true', label: 'Tampilkan' }, { value: 'false', label: 'Sembunyikan' }],
    },
  ],
  nilaiAwal: (r) => ({
    bintang: r.bintang !== undefined ? String(r.bintang) : '',
    deskripsi: r.deskripsi ?? '',
    terisi: typeof r.terisi === 'boolean' ? String(r.terisi) : '',
  }),
  kolom: [
    { render: (r) => namaPenulis(r) },
    { render: (r) => (r.bintang ? `${r.bintang}/5` : '-') },
    { render: (r) => ringkas(r.deskripsi ?? '-'), cls: 'max-w-md' },
    { render: (r) => (typeof r.terisi === 'boolean' ? (r.terisi ? 'Tampil' : 'Disembunyikan') : '-') },
  ],
});
