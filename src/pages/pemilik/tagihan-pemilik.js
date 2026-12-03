import { pasangKerangkaPemilik } from './kerangka-pemilik.js';
import { isiTabel } from '../../components/table-kit.js';
import { $, formatTanggalRingkas } from '../../utils/dom.js';
import { formatRupiah } from '../../utils/format.js';
import { ambilTagihanPemilik, unduhInvoicePemilik } from '../../services/layanan-pemilik.js';
import { lencanaStatus, simpanBerkas, tampilkanGalat, tombolUnduh } from './bantuan-pemilik.js';
import { tandaiSelesaiMemuat, tampilkanSkeletonTabel } from '../../components/skeleton-pemilik.js';

const halaman = pasangKerangkaPemilik({ judul: 'Tagihan', aktif: 'tagihan' });
if (halaman) {
  $('form-filter-tagihan').addEventListener('submit', (event) => {
    event.preventDefault();
    void muatTagihan();
  });
  $('filter-status-tagihan').addEventListener('change', muatTagihan);
  void muatTagihan();
}

async function muatTagihan() {
  tampilkanGalat('pesan-tagihan-gagal');
  const labelKolom = ['Nomor tagihan', 'Periode', 'Penyewa', 'Kamar', 'Jatuh tempo', 'Jumlah', 'Status', 'Dokumen'];
  tampilkanSkeletonTabel($('baris-tagihan'), labelKolom.length, 5, labelKolom);
  try {
    const tagihan = await ambilTagihanPemilik({
      status: $('filter-status-tagihan').value,
      cari: $('cari-tagihan').value.trim(),
    });
    const kolom = [
      { label: labelKolom[0], render: (baris) => baris['nomor-tagihan'], cls: 'font-semibold' },
      { label: labelKolom[1], render: (baris) => baris['bulan-tagihan'] },
      { label: labelKolom[2], render: (baris) => baris['nama-penyewa'] ?? baris['id-pengguna']?.['nama-lengkap'] ?? '-' },
      { label: labelKolom[3], render: (baris) => baris['id-kamar']?.['nama-kamar'] ?? baris['id-kamar'] ?? '-' },
      { label: labelKolom[4], render: (baris) => formatTanggalRingkas(baris['tanggal-jatuh-tempo']) || '-' },
      { label: labelKolom[5], render: (baris) => formatRupiah(baris['jumlah-tagihan']), cls: 'whitespace-nowrap font-semibold' },
      { label: labelKolom[6], render: (baris) => lencanaStatus(baris.status) },
      {
        label: labelKolom[7],
        render: (baris) => tombolUnduh(baris.status === 'lunas' ? 'Kuitansi PDF' : 'Invoice PDF', async () => {
          try {
            const berkas = await unduhInvoicePemilik(baris._id);
            const nomorAman = String(baris['nomor-tagihan'] ?? baris._id).replace(/[^a-zA-Z0-9._-]/g, '_');
            simpanBerkas(berkas, `${baris.status === 'lunas' ? 'kuitansi' : 'invoice'}-${nomorAman}.pdf`);
          } catch (galat) {
            tampilkanGalat('pesan-tagihan-gagal', galat.message);
          }
        }),
      },
    ];
    isiTabel($('baris-tagihan'), kolom, Array.isArray(tagihan) ? tagihan : [], 'Tidak ada tagihan yang sesuai dengan filter.');
    tandaiSelesaiMemuat($('baris-tagihan'));
  } catch (galat) {
    tampilkanGalat('pesan-tagihan-gagal', galat.message);
    isiTabel($('baris-tagihan'), labelKolom.map((label) => ({ label, render: () => '' })), [], 'Data tagihan tidak dapat dimuat.');
    tandaiSelesaiMemuat($('baris-tagihan'));
  }
}
