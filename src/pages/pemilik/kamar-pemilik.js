import { pasangKerangkaPemilik } from './kerangka-pemilik.js';
import { isiTabel } from '../../components/table-kit.js';
import { $ } from '../../utils/dom.js';
import { formatRupiah } from '../../utils/format.js';
import { ambilKamarPemilik } from '../../services/layanan-pemilik.js';
import { lencanaStatus, tampilkanGalat } from './bantuan-pemilik.js';
import { tandaiSelesaiMemuat, tampilkanSkeletonTabel } from '../../components/skeleton-pemilik.js';

const halaman = pasangKerangkaPemilik({ judul: 'Kamar', aktif: 'kamar' });
if (halaman) {
  $('filter-status-kamar').addEventListener('change', muatKamar);
  $('filter-tipe-kamar').addEventListener('change', muatKamar);
  void muatKamar();
}

async function muatKamar() {
  tampilkanGalat('pesan-kamar-gagal');
  const labelKolom = ['Kamar', 'Tipe', 'Lantai', 'Harga per bulan', 'Status', 'Penghuni'];
  tampilkanSkeletonTabel($('baris-kamar'), labelKolom.length, 5, labelKolom);
  try {
    const data = await ambilKamarPemilik({
      status: $('filter-status-kamar').value,
      'tipe-kamar': $('filter-tipe-kamar').value,
    });
    const kolom = [
      { label: labelKolom[0], render: (baris) => baris['nama-kamar'], cls: 'font-semibold' },
      { label: labelKolom[1], render: (baris) => baris['tipe-kamar'] },
      { label: labelKolom[2], render: (baris) => baris.lantai },
      { label: labelKolom[3], render: (baris) => formatRupiah(baris.harga), cls: 'whitespace-nowrap' },
      { label: labelKolom[4], render: (baris) => lencanaStatus(baris.status) },
      { label: labelKolom[5], render: (baris) => baris.penghuni?.['nama-lengkap'] ?? 'Belum ada penghuni' },
    ];
    isiTabel($('baris-kamar'), kolom, data?.kamar ?? [], 'Tidak ada kamar yang sesuai dengan filter.');
    tandaiSelesaiMemuat($('baris-kamar'));
  } catch (galat) {
    tampilkanGalat('pesan-kamar-gagal', galat.message);
    isiTabel($('baris-kamar'), labelKolom.map((label) => ({ label, render: () => '' })), [], 'Data kamar tidak dapat dimuat.');
    tandaiSelesaiMemuat($('baris-kamar'));
  }
}
