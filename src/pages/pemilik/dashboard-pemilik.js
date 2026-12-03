import { pasangKerangkaPemilik } from './kerangka-pemilik.js';
import { StatCard } from '../../components/stat-card.js';
import { $ } from '../../utils/dom.js';
import { formatRupiah } from '../../utils/format.js';
import { ambilRingkasanPemilik } from '../../services/layanan-pemilik.js';
import { tampilkanGalat } from './bantuan-pemilik.js';
import { tandaiSelesaiMemuat, tampilkanSkeletonKartu } from '../../components/skeleton-pemilik.js';

const tujuanHashLama = {
  analisis: '/pemilik/analisis',
  kamar: '/pemilik/kamar',
  keuangan: '/pemilik/keuangan',
  tagihan: '/pemilik/tagihan',
};

const halamanLama = tujuanHashLama[window.location.hash.slice(1)];
if (halamanLama) {
  window.location.replace(halamanLama);
} else {
  const halaman = pasangKerangkaPemilik({ judul: 'Dashboard Pemilik', aktif: 'ringkasan' });
  if (halaman) {
    tampilkanSkeletonKartu($('kartu-ringkasan'));
    void muatRingkasan();
  }
}

async function muatRingkasan() {
  try {
    const data = await ambilRingkasanPemilik();
    const okupansi = data.okupansi ?? {};
    const keuangan = data.keuangan ?? {};
    const tagihan = data.tagihan ?? {};
    const rating = data['rating-kost'] ?? {};
    const jumlahPerluTindakLanjut =
      (tagihan['belum-bayar']?.jumlah ?? 0) +
      (tagihan.terlambat?.jumlah ?? 0) +
      (tagihan['menunggu-validasi']?.jumlah ?? 0);

    $('kartu-ringkasan').replaceChildren(
      StatCard({
        label: 'Kamar terisi',
        value: `${okupansi.terisi ?? 0} / ${okupansi['total-kamar'] ?? 0}`,
        note: `Terisi ${okupansi['persentase-hunian'] ?? 0}%. Angka menunjukkan kamar terisi dibanding total kamar.`,
      }),
      StatCard({
        label: 'Saldo kas',
        value: formatRupiah(keuangan['saldo-kas-keseluruhan']),
        note: 'Jumlah pemasukan dikurangi pengeluaran yang tercatat.',
      }),
      StatCard({
        label: 'Pemasukan bulan ini',
        value: formatRupiah(keuangan['bulan-ini']?.['total-pemasukan']),
        note: `${keuangan['bulan-ini']?.['jumlah-transaksi'] ?? 0} transaksi pemasukan bulan ini.`,
      }),
      StatCard({
        label: 'Tagihan perlu perhatian',
        value: jumlahPerluTindakLanjut,
        note: `Tagihan belum dibayar, terlambat, atau menunggu pemeriksaan. Nilai ulasan ${rating['rata-rata-rating'] ?? 0} dari ${rating['total-ulasan'] ?? 0} ulasan.`,
      }),
    );
    const belumBayar = tagihan['belum-bayar']?.jumlah ?? 0;
    const terlambat = tagihan.terlambat?.jumlah ?? 0;
    const menungguValidasi = tagihan['menunggu-validasi']?.jumlah ?? 0;
    $('pesan-tindak-lanjut').textContent = jumlahPerluTindakLanjut
      ? `Ada ${belumBayar} tagihan belum dibayar, ${terlambat} terlambat, dan ${menungguValidasi} menunggu pemeriksaan. Buka daftar tagihan untuk melihat rinciannya.`
      : 'Tidak ada tagihan yang memerlukan tindak lanjut saat ini.';
    tandaiSelesaiMemuat($('kartu-ringkasan'));
  } catch (galat) {
    $('kartu-ringkasan').replaceChildren();
    tandaiSelesaiMemuat($('kartu-ringkasan'));
    $('pesan-tindak-lanjut').textContent = 'Ringkasan belum dapat dimuat. Silakan coba kembali beberapa saat lagi.';
    tampilkanGalat('pesan-dashboard-gagal', galat.message);
  }
}
