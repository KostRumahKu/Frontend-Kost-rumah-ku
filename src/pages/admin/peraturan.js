// Logic for pages/admin/peraturan.html: peraturan kost
import { mountResourcePage } from '../../components/resource-page.js';
import { getDaftarPeraturan, tambahPeraturan, ubahPeraturan, hapusPeraturan } from '../../services/admin-service.js';

const ringkas = (t = '') => (t.length > 120 ? `${t.slice(0, 120)}...` : t);

mountResourcePage({
  active: 'peraturan',
  kata: 'peraturan',
  ambil: getDaftarPeraturan,
  buat: tambahPeraturan,
  ubah: ubahPeraturan,
  hapus: hapusPeraturan,
  labelItem: (p) => ringkas(p.deskripsi ?? '').slice(0, 40),
  teksCari: (p) => [p.deskripsi],
  fields: [
    { name: 'deskripsi', label: 'Deskripsi peraturan', type: 'textarea', required: true, rows: 5 },
    { name: 'gambar', label: 'Gambar', type: 'gambar', folder: 'peraturan', hint: 'Opsional. Unggah satu gambar.' },
  ],
  kolom: [
    { render: (p) => ringkas(p.deskripsi ?? '-'), cls: 'max-w-md' },
    { render: (p) => (p.gambar ? 'Ada' : '-') },
  ],
});
