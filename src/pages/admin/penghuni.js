// Logic for pages/admin/penghuni.html: kelola data penyewa
import { mountAdminNav } from '../../components/admin-nav.js';
import { StatCard } from '../../components/stat-card.js';
import { hydrateButtons } from '../../components/button.js';
import { Dialog, DaftarInfo, FormDialog } from '../../components/dialog.js';
import { ICON, tombolAksi, isiTabel, halamanData, renderPaging } from '../../components/table-kit.js';
import { requireRole, logout } from '../../utils/auth-guard.js';
import { $, el, badge, cocok, tampilPesan, formatTanggalSaja, formatTanggalRingkas } from '../../utils/dom.js';
import { formatRupiah } from '../../utils/format.js';
import {
  getDaftarPenyewa,
  ubahPenyewa,
  getDaftarKamar,
  inputPenghuniManual,
  entryDataLama,
} from '../../services/admin-service.js';

let semua = [];
let halaman = 1;

const FIELD = [
  { name: 'nama-lengkap',         label: 'Nama lengkap',         required: true },
  { name: 'nomor-telepon',        label: 'Nomor telepon',        required: true, type: 'tel' },
  { name: 'nama-kontak-darurat',  label: 'Nama kontak darurat',  required: true },
  { name: 'nomor-kontak-darurat', label: 'Nomor kontak darurat', required: true, type: 'tel' },
];

let sedangUbah = null;
const formPenyewa = FormDialog({
  title: 'Ubah penyewa',
  fields: FIELD,
  submitLabel: 'Simpan perubahan',
  onSubmit: async (nilai) => {
    await ubahPenyewa(sedangUbah._id, nilai);
    tampilPesan('ok', `Data ${nilai['nama-lengkap']} berhasil diperbarui.`);
    await muat();
  },
});

// ── Tambah penghuni: admin memilih salah satu dari dua jalur ──────────────────
const JALUR = {
  manual: {
    judul: 'Input penghuni manual',
    deskripsi: 'Untuk penghuni baru yang datang langsung ke kost, bukan dari booking online. Tagihan pertama dibuat otomatis.',
    catatan: 'Tagihan pertama dibuat otomatis dan dilunasi sesuai metode pembayaran.',
    kirim: inputPenghuniManual,
    mulaiHariIni: true,
  },
  lama: {
    judul: 'Entry data lama',
    deskripsi: 'Untuk penghuni yang sudah lebih dulu tinggal. Tanggal mulai boleh tanggal lampau.',
    catatan: 'Tanggal mulai boleh tanggal lampau, untuk mencatat penghuni yang sudah lebih dulu tinggal.',
    kirim: entryDataLama,
    mulaiHariIni: false,
  },
};

const FIELD_TAMBAH = [
  { name: 'id-kamar', label: 'Kamar', type: 'select', required: true, options: [] },
  { name: 'nama-lengkap', label: 'Nama lengkap', required: true },
  { name: 'email', label: 'Email', type: 'email', required: true },
  { name: 'nomor-telepon', label: 'Nomor telepon', type: 'tel', required: true },
  { name: 'nama-kontak-darurat', label: 'Nama kontak darurat', required: true },
  { name: 'nomor-kontak-darurat', label: 'Nomor kontak darurat', type: 'tel', required: true },
  { name: 'durasi-bulan', label: 'Durasi sewa (bulan)', type: 'number', required: true, min: 1, value: 1 },
  { name: 'tanggal-mulai', label: 'Tanggal mulai', type: 'date', required: true },
  {
    name: 'metode-pembayaran', label: 'Pembayaran', type: 'select', required: true,
    options: [{ value: 'tunai', label: 'Tunai' }, { value: 'transfer', label: 'Transfer' }],
  },
];

const formTambah = {};
Object.entries(JALUR).forEach(([kunci, jalur]) => {
  formTambah[kunci] = FormDialog({
    title: jalur.judul,
    fields: FIELD_TAMBAH,
    submitLabel: 'Simpan penghuni',
    catatan: jalur.catatan,
    onSubmit: async (n) => {
      const data = {
        dataPengguna: {
          'nama-lengkap': n['nama-lengkap'],
          email: n.email,
          'nomor-telepon': n['nomor-telepon'],
          'nama-kontak-darurat': n['nama-kontak-darurat'],
          'nomor-kontak-darurat': n['nomor-kontak-darurat'],
        },
        dataSewa: {
          'durasi-bulan': n['durasi-bulan'],
          'tanggal-mulai': `${n['tanggal-mulai']}T00:00:00.000Z`,
          'metode-pembayaran': n['metode-pembayaran'],
        },
      };
      const hasil = await jalur.kirim(n['id-kamar'], data);
      const tagihan = hasil?.nomorInvoice
        ? ` Tagihan ${hasil.nomorInvoice} sebesar ${formatRupiah(hasil.totalHarga ?? 0)} dibuat otomatis.`
        : '';
      tampilPesan('ok', `${n['nama-lengkap']} berhasil ditambahkan sebagai penghuni.${tagihan}`);
      await muat();
    },
  });
});

const pilihJalur = Dialog({ title: 'Tambah penghuni' });
pilihJalur.body.append(
  el('p', 'mb-4 text-sm text-[var(--color-muted)]', 'Pilih cara memasukkan penghuni.'),
  (() => {
    const daftar = el('div', 'space-y-3');
    Object.entries(JALUR).forEach(([kunci, jalur]) => {
      const tombol = el('button', 'block w-full rounded-xl border border-[var(--color-primary)]/30 bg-white p-4 text-left transition-colors hover:border-[var(--color-primary)] hover:bg-[var(--color-cream)]');
      tombol.type = 'button';
      tombol.dataset.jalur = kunci;
      tombol.append(
        el('span', 'block font-semibold text-[var(--color-primary)]', jalur.judul),
        el('span', 'mt-1 block text-sm text-[var(--color-muted)]', jalur.deskripsi)
      );
      tombol.addEventListener('click', () => bukaFormTambah(kunci));
      daftar.append(tombol);
    });
    return daftar;
  })()
);

const hariIni = () => new Date().toISOString().slice(0, 10);

async function bukaFormTambah(kunci) {
  pilihJalur.close();
  tampilPesan('', '');

  let kosong;
  try {
    const data = await getDaftarKamar({ status: 'kosong', diarsipkan: 'false' });
    kosong = (Array.isArray(data) ? data : []).sort((a, b) =>
      String(a['nama-kamar']).localeCompare(String(b['nama-kamar']), 'id', { numeric: true }));
  } catch (err) {
    tampilPesan('error', err.message);
    return;
  }
  if (kosong.length === 0) {
    tampilPesan('error', 'Tidak ada kamar kosong. Kosongkan atau reset salah satu kamar dulu di halaman Kamar.');
    return;
  }

  const form = formTambah[kunci];
  const select = form.dlg.querySelector('select[name="id-kamar"]');
  select.replaceChildren(...kosong.map((k) =>
    new Option(`Kamar ${k['nama-kamar']} (${k['tipe-kamar'] ?? '-'}, lantai ${k.lantai ?? '-'}, ${formatRupiah(k.harga ?? 0)})`, k._id)));
  form.open(JALUR[kunci].mulaiHariIni ? { 'tanggal-mulai': hariIni() } : {}, {
    title: JALUR[kunci].judul,
    submitLabel: 'Simpan penghuni',
  });
}

// id-kamar dari backend berupa objek { _id, nama-kamar, ... } atau null bila belum punya kamar.
const kamarDari = (p) => (p['id-kamar'] && typeof p['id-kamar'] === 'object' ? p['id-kamar'] : null);
const aktif = (p) => Boolean(kamarDari(p));
const namaKamar = (p) => (kamarDari(p) ? `Kamar ${kamarDari(p)['nama-kamar'] ?? kamarDari(p)._id}` : '-');

const detail = Dialog({ title: 'Detail penyewa' });

function bukaDetail(p) {
  detail.setTitle(p['nama-lengkap']);
  detail.body.replaceChildren(DaftarInfo([
    ['ID', p._id],
    ['Email', p.email],
    ['Telepon', p['nomor-telepon']],
    ['Kamar', aktif(p) ? `${namaKamar(p)} (${kamarDari(p)['tipe-kamar'] ?? '-'}, lantai ${kamarDari(p).lantai ?? '-'})` : 'Belum menempati kamar'],
    ['Masa sewa', p['tanggal-mulai'] ? `${formatTanggalSaja(p['tanggal-mulai'])} s.d. ${formatTanggalSaja(p['tanggal-berakhir'])}` : '-'],
    ['Kontak darurat', `${p['nama-kontak-darurat'] ?? '-'} (${p['nomor-kontak-darurat'] ?? '-'})`],
  ]));
  detail.open();
}

const KOLOM = [
  { render: (p) => p['nama-lengkap'], cls: 'font-medium' },
  { render: (p) => p.email },
  { render: (p) => p['nomor-telepon'], cls: 'whitespace-nowrap' },
  { render: (p) => (aktif(p) ? namaKamar(p) : '-') },
  { render: (p) => (p['tanggal-mulai'] ? `${formatTanggalRingkas(p['tanggal-mulai'])} s.d. ${formatTanggalRingkas(p['tanggal-berakhir'])}` : '-'), cls: 'whitespace-nowrap' },
  { render: (p) => (aktif(p) ? badge('Menempati kamar', 'hijau') : badge('Belum ada kamar', 'abu')) },
  {
    render: (p) => {
      const w = el('div', 'flex justify-end gap-1');
      w.append(
        tombolAksi('Lihat penyewa', ICON.lihat, () => bukaDetail(p)),
        tombolAksi('Ubah penyewa', ICON.ubah, () => { sedangUbah = p; formPenyewa.open(p, { title: `Ubah ${p['nama-lengkap']}`, submitLabel: 'Simpan perubahan' }); }),
      );
      return w;
    },
  },
];

function tersaring() {
  const kata = $('cari').value.trim();
  const status = $('filter-status').value;
  return semua.filter((p) => {
    if (status === 'aktif' && !aktif(p)) return false;
    if (status === 'nonaktif' && aktif(p)) return false;
    return cocok(kata, p['nama-lengkap'], p.email, p['nomor-telepon'], kamarDari(p)?.['nama-kamar'] ?? '');
  });
}

function renderStats() {
  const jmlAktif = semua.filter(aktif).length;
  $('stats').replaceChildren(
    StatCard({ label: 'Total penyewa', value: semua.length }),
    StatCard({ label: 'Menempati kamar', value: jmlAktif }),
    StatCard({ label: 'Belum ada kamar', value: semua.length - jmlAktif }),
  );
}

function renderTabel() {
  const hasil = tersaring();
  const h = halamanData(hasil, halaman);
  halaman = h.halaman;
  $('jumlah').textContent = `${hasil.length} penyewa`;
  isiTabel($('tabel-body'), KOLOM, h.irisan, 'Tidak ada penyewa yang cocok.');
  renderPaging($('paging'), halaman, h.total, (ke) => { halaman = ke; renderTabel(); });
}

async function muat() {
  try {
    const data = await getDaftarPenyewa();
    semua = Array.isArray(data) ? data : [];
  } catch (err) {
    semua = [];
    tampilPesan('error', err.message);
  }
  renderStats();
  renderTabel();
}

function init() {
  mountAdminNav({ sidebarEl: $('sidebar'), bottomEl: $('bottom-nav'), active: 'penghuni', onLogout: logout });
  $('logout-mobile').addEventListener('click', logout);
  hydrateButtons(document);

  $('btn-tambah').addEventListener('click', () => { tampilPesan('', ''); pilihJalur.open(); });
  $('cari').addEventListener('input', () => { halaman = 1; renderTabel(); });
  $('filter-status').addEventListener('change', () => { halaman = 1; renderTabel(); });

  muat();
}

if (requireRole('admin')) init();
