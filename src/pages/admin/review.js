// Logic for pages/admin/review.html: review penyewa (baca dan hapus; kontrak buat/ubah ada di Postman tim)
import { mountResourcePage } from '../../components/resource-page.js';
import { getDaftarReview, hapusReview } from '../../services/admin-service.js';

mountResourcePage({
  active: 'review',
  kata: 'review',
  ambil: getDaftarReview,
  hapus: hapusReview,
  labelItem: (r) => r['nama-penyewa'] ?? r['id-pengguna']?.['nama-lengkap'] ?? r._id,
});
