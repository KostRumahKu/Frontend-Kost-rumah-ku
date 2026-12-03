import { pasangKerangkaPemilik } from './kerangka-pemilik.js';
import { StatCard } from '../../components/stat-card.js';
import { isiTabel } from '../../components/table-kit.js';
import { $, formatTanggalRingkas } from '../../utils/dom.js';
import { formatRupiah } from '../../utils/format.js';
import {
  ambilRingkasanKeuanganPemilik,
  ambilTransaksiPemilik,
  unduhLaporanKeuanganPemilik,
} from '../../services/layanan-pemilik.js';
import { lencanaStatus, simpanBerkas, tampilkanGalat } from './bantuan-pemilik.js';
import {
  tandaiSelesaiMemuat,
  tampilkanSkeletonKartu,
  tampilkanSkeletonTabel,
} from '../../components/skeleton-pemilik.js';

const halaman = pasangKerangkaPemilik({ judul: 'Keuangan', aktif: 'keuangan' });
if (halaman) {
  $('filter-periode-keuangan').addEventListener('change', muatKeuangan);
  $('unduh-laporan').addEventListener('click', unduhLaporan);
  void muatKeuangan();
}

async function muatKeuangan() {
  tampilkanGalat('pesan-keuangan-gagal');
  tampilkanSkeletonKartu($('kartu-keuangan'), 3);
  const labelKolom = ['Tanggal', 'Jenis', 'Kategori', 'Keterangan', 'Nominal'];
  tampilkanSkeletonTabel($('baris-transaksi'), labelKolom.length, 5, labelKolom);
  const periode = $('filter-periode-keuangan').value;
  const parameter = periode ? { periode } : {};
  try {
    const [ringkasan, transaksi] = await Promise.all([
      ambilRingkasanKeuanganPemilik(parameter),
      ambilTransaksiPemilik(parameter),
    ]);
    $('label-periode').textContent = ringkasan['filter-aktif']?.keterangan ??
      (periode ? `Periode ${periode.replaceAll('-', ' ')}` : 'Semua transaksi yang tercatat.');
    $('kartu-keuangan').replaceChildren(
      StatCard({ label: 'Pemasukan', value: formatRupiah(ringkasan['total-pemasukan']) }),
      StatCard({ label: 'Pengeluaran', value: formatRupiah(ringkasan['total-pengeluaran']) }),
      StatCard({
        label: 'Selisih',
        value: formatRupiah(ringkasan.saldo),
        note: `${ringkasan['jumlah-transaksi'] ?? 0} transaksi`,
      }),
    );
    tandaiSelesaiMemuat($('kartu-keuangan'));
    const kolom = [
      { label: labelKolom[0], render: (baris) => formatTanggalRingkas(baris['tanggal-transaksi']) || '-' },
      { label: labelKolom[1], render: (baris) => lencanaStatus(baris['tipe-transaksi']) },
      { label: labelKolom[2], render: (baris) => baris.kategori?.replaceAll('-', ' ') ?? '-' },
      { label: labelKolom[3], render: (baris) => baris.keterangan ?? '-' },
      { label: labelKolom[4], render: (baris) => formatRupiah(baris.nominal), cls: 'whitespace-nowrap font-semibold' },
    ];
    isiTabel($('baris-transaksi'), kolom, Array.isArray(transaksi) ? transaksi : [], 'Belum ada transaksi pada periode ini.');
    tandaiSelesaiMemuat($('baris-transaksi'));
  } catch (galat) {
    tampilkanGalat('pesan-keuangan-gagal', galat.message);
    $('kartu-keuangan').replaceChildren();
    tandaiSelesaiMemuat($('kartu-keuangan'));
    isiTabel($('baris-transaksi'), labelKolom.map((label) => ({ label, render: () => '' })), [], 'Data keuangan tidak dapat dimuat.');
    tandaiSelesaiMemuat($('baris-transaksi'));
  }
}

async function unduhLaporan() {
  tampilkanGalat('pesan-keuangan-gagal');
  const tombol = $('unduh-laporan');
  tombol.disabled = true;
  try {
    const periode = $('filter-periode-keuangan').value;
    const berkas = await unduhLaporanKeuanganPemilik(periode ? { periode } : {});
    simpanBerkas(berkas, 'laporan-keuangan-kost.pdf');
  } catch (galat) {
    tampilkanGalat('pesan-keuangan-gagal', galat.message);
  } finally {
    tombol.disabled = false;
  }
}
