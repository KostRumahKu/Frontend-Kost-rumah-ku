// Logic for pages/admin/fasilitas.html: daftar fasilitas (baca dan hapus; kontrak buat/ubah ada di Postman tim)
import { mountResourcePage } from '../../components/resource-page.js';
import { getDaftarFasilitas, hapusFasilitas } from '../../services/admin-service.js';

mountResourcePage({
  active: 'fasilitas',
  kata: 'fasilitas',
  ambil: getDaftarFasilitas,
  hapus: hapusFasilitas,
  labelItem: (f) => f['nama-fasilitas'] ?? f.nama ?? f._id,
});
