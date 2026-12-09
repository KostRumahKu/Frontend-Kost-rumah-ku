// Logic for pages/admin/rekening.html: rekening/QRIS tujuan pembayaran
import { mountResourcePage } from '../../components/resource-page.js';
import { badge } from '../../utils/dom.js';
import { getDaftarRekening, tambahRekening, ubahRekening, hapusRekening } from '../../services/admin-service.js';

const JENIS = { 'transfer-bank': 'Transfer bank', 'e-wallet': 'E-wallet', qris: 'QRIS' };

mountResourcePage({
  active: 'rekening',
  kata: 'rekening',
  ambil: getDaftarRekening,
  buat: tambahRekening,
  ubah: ubahRekening,
  hapus: hapusRekening,
  labelItem: (r) => `${r['nama-bank']} ${r['nomor-rekening'] ?? ''}`.trim(),
  teksCari: (r) => [r['nama-bank'], r['nama-pemilik'], r['nomor-rekening'], r.jenis],
  filter: { id: 'filter-jenis', uji: (r, v) => r.jenis === v },
  fields: [
    { name: 'nama-bank', label: 'Nama bank / dompet', required: true, placeholder: 'BCA, GoPay, QRIS' },
    { name: 'nama-pemilik', label: 'Nama pemilik', required: true, placeholder: 'Nama di rekening atau nama toko QRIS' },
    { name: 'nomor-rekening', label: 'Nomor rekening', required: true },
    { name: 'jenis', label: 'Jenis', type: 'select', required: true, options: Object.entries(JENIS).map(([value, label]) => ({ value, label })) },
    { name: 'logo-bank', label: 'Logo bank', type: 'gambar', folder: 'rekening', hint: 'Opsional. Unggah logo.' },
    { name: 'foto-qris', label: 'Barcode QRIS', type: 'gambar', folder: 'rekening', hint: 'Opsional. Unggah gambar barcode.' },
  ],
  kolom: [
    { render: (r) => r['nama-bank'] ?? '-', cls: 'font-medium' },
    { render: (r) => r['nama-pemilik'] ?? '-' },
    { render: (r) => r['nomor-rekening'] ?? '-', cls: 'whitespace-nowrap' },
    { render: (r) => badge(JENIS[r.jenis] ?? r.jenis ?? '-', 'abu') },
  ],
});
