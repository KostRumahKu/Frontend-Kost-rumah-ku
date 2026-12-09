// Logic for pages/admin/fasilitas.html: fasilitas kost (lihat, tambah, ubah, hapus)
import { mountResourcePage } from '../../components/resource-page.js';
import { getDaftarFasilitas, tambahFasilitas, ubahFasilitas, hapusFasilitas } from '../../services/admin-service.js';

const ringkas = (t = '') => (t.length > 120 ? `${t.slice(0, 120)}...` : t);

mountResourcePage({
  active: 'fasilitas',
  kata: 'fasilitas',
  ambil: getDaftarFasilitas,
  buat: tambahFasilitas,
  ubah: ubahFasilitas,
  nilaiAwal: (f) => ({ ...f, gambar: Array.isArray(f.gambar) ? f.gambar.join('\n') : (f.gambar ?? '') }),
  hapus: hapusFasilitas,
  labelItem: (f) => ringkas(f.deskripsi ?? f['nama-fasilitas'] ?? f.nama ?? f._id).slice(0, 40),
  teksCari: (f) => [f.deskripsi, f['nama-fasilitas'], f.nama],
  fields: [
    { name: 'deskripsi', label: 'Deskripsi fasilitas', type: 'textarea', required: true, rows: 5 },
    { name: 'gambar', label: 'Gambar', type: 'gambar', folder: 'fasilitas', multiple: true, hint: 'Opsional. Unggah satu atau beberapa gambar.' },
  ],
  kolom: [
    { render: (f) => ringkas(f.deskripsi ?? f['nama-fasilitas'] ?? f.nama ?? '-'), cls: 'max-w-md' },
    { render: (f) => (Array.isArray(f.gambar) ? `${f.gambar.length} gambar` : f.gambar ? 'Ada' : '-') },
  ],
});
