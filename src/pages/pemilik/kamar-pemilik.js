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
  tampilkanSkeletonTabel($('baris-kamar'), 6);
  try {
    const data = await ambilKamarPemilik({
      status: $('filter-status-kamar').value,
      'tipe-kamar': $('filter-tipe-kamar').value,
    });
    const kolom = [
      { render: (baris) => baris['nama-kamar'], cls: 'font-medium' },
      { render: (baris) => baris['tipe-kamar'] },
      { render: (baris) => baris.lantai },
      { render: (baris) => formatRupiah(baris.harga), cls: 'whitespace-nowrap' },
      { render: (baris) => lencanaStatus(baris.status) },
      { render: (baris) => baris.penghuni?.['nama-lengkap'] ?? '-' },
    ];
    isiTabel($('baris-kamar'), kolom, data?.kamar ?? [], 'Tidak ada kamar yang sesuai dengan filter.');
    tandaiSelesaiMemuat($('baris-kamar'));
  } catch (galat) {
    tampilkanGalat('pesan-kamar-gagal', galat.message);
    isiTabel($('baris-kamar'), Array(6).fill({ render: () => '' }), [], 'Data kamar tidak dapat dimuat.');
    tandaiSelesaiMemuat($('baris-kamar'));
  }
}
