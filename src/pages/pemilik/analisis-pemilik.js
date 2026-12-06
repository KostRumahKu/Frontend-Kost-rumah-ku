import { pasangKerangkaPemilik } from './kerangka-pemilik.js';
import { pasangGrafikPemilik } from '../../components/grafik-pemilik.js';
import { $ } from '../../utils/dom.js';
import { ambilRingkasanPemilik, ambilRingkasanKeuanganPemilik } from '../../services/layanan-pemilik.js';
import { tandaiSelesaiMemuat, tampilkanSkeletonGrafik } from '../../components/skeleton-pemilik.js';

const halaman = pasangKerangkaPemilik({ judul: 'Analisis', aktif: 'analisis' });
if (halaman) {
  tampilkanSkeletonGrafik($('grafik-pemilik'));
  void muatAnalisis();
}

async function muatAnalisis() {
  try {
    const [ringkasan, keuangan] = await Promise.all([
      ambilRingkasanPemilik(),
      ambilRingkasanKeuanganPemilik({ 'rentang-bulan': 6 }),
    ]);
    pasangGrafikPemilik($('grafik-pemilik'), {
      bulanan: keuangan['rekap-bulanan'] ?? [],
      okupansi: ringkasan.okupansi ?? {},
    });
  } catch (galat) {
    pasangGrafikPemilik($('grafik-pemilik'), { galat: galat.message });
  } finally {
    tandaiSelesaiMemuat($('grafik-pemilik'));
    $('status-analisis').classList.add('hidden');
  }
}
