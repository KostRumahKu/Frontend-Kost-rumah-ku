// Logic for pages/admin/laporan.html: pemasukan, kamar, penyewa aktif, status operasional
import { hydrateButtons } from '../../components/button.js';
import { FormDialog } from '../../components/dialog.js';
import { mountAdminNav } from '../../components/admin-nav.js';
import { StatCard } from '../../components/stat-card.js';
import { isiTabel, halamanData, renderPaging } from '../../components/table-kit.js';
import { requireRole, logout } from '../../utils/auth-guard.js';
import { $, el, badge, tampilPesan, formatTanggalRingkas } from '../../utils/dom.js';
import { formatRupiah } from '../../utils/format.js';
import { getRingkasanKeuanganFilter, getDaftarTransaksiFilter, tambahTransaksi, getDaftarKamar, getDaftarPenyewa, getDaftarTagihan, getDaftarBooking } from '../../services/admin-service.js';
import { sudahBayar, terlambat, menungguValidasi, penyewa as namaPenyewa, kamar as namaKamarTagihan, idPenyewa } from '../../components/tagihan-kit.js';

const daftar = (d) => (Array.isArray(d) ? d : []);

/* ---------- Periode (parameter query /api/admin/keuangan sesuai kontrak) ---------- */
// periode=hari-ini|kemarin|minggu-ini|bulan-ini|bulan-lalu, rentang-bulan=N, bulan=M&tahun=Y, tahun=Y, tanggal-mulai & tanggal-akhir (YYYY-MM-DD)
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const pad = (n) => String(n).padStart(2, '0');
const kunciHari = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const kunciBulan = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const awalHari = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const tambahHari = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const parseTanggal = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const tglPanjang = (d) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(d);

/** Baca pilihan periode di halaman. Mengembalikan { params, unit, mulai, akhir, label } atau { galat }. */
function bacaFilter() {
  const [jenis, arg] = $('filter-periode').value.split(':');
  const hariIni = awalHari(new Date());
  const y = hariIni.getFullYear();
  const m = hariIni.getMonth();

  if (jenis === 'periode') {
    const peta = {
      'hari-ini': { mulai: hariIni, akhir: hariIni, label: 'Hari ini' },
      kemarin: { mulai: tambahHari(hariIni, -1), akhir: tambahHari(hariIni, -1), label: 'Kemarin' },
      'minggu-ini': { mulai: tambahHari(hariIni, -((hariIni.getDay() + 6) % 7)), akhir: hariIni, label: 'Minggu ini' },
      'bulan-ini': { mulai: new Date(y, m, 1), akhir: new Date(y, m + 1, 0), label: 'Bulan ini' },
      'bulan-lalu': { mulai: new Date(y, m - 1, 1), akhir: new Date(y, m, 0), label: 'Bulan lalu' },
    };
    return { params: { periode: arg }, unit: 'hari', ...peta[arg] };
  }
  if (jenis === 'rentang-bulan') {
    const n = Number(arg);
    return { params: { 'rentang-bulan': n }, unit: 'bulan', mulai: new Date(y, m - (n - 1), 1), akhir: new Date(y, m + 1, 0), label: `${n} bulan terakhir` };
  }
  if (jenis === 'bulan') {
    const v = $('f-bulan').value;
    if (!/^\d{4}-\d{2}$/.test(v)) return { galat: 'Pilih bulan terlebih dahulu.' };
    const [t, b] = v.split('-').map(Number);
    return { params: { bulan: b, tahun: t }, unit: 'hari', mulai: new Date(t, b - 1, 1), akhir: new Date(t, b, 0), label: `${BULAN[b - 1]} ${t}` };
  }
  if (jenis === 'tahun') {
    const t = Number($('f-tahun').value);
    if (!Number.isInteger(t) || t < 2000 || t > 2100) return { galat: 'Tahun harus berupa empat angka, misalnya 2026.' };
    return { params: { tahun: t }, unit: 'bulan', mulai: new Date(t, 0, 1), akhir: new Date(t, 11, 31), label: `Tahun ${t}` };
  }
  // rentang tanggal bebas
  const dari = $('f-mulai').value;
  const sampai = $('f-akhir').value;
  if (!dari || !sampai) return { galat: 'Isi tanggal mulai dan tanggal akhir.' };
  if (dari > sampai) return { galat: 'Tanggal akhir tidak boleh sebelum tanggal mulai.' };
  const mulai = parseTanggal(dari);
  const akhir = parseTanggal(sampai);
  const hari = Math.round((akhir - mulai) / 86400000) + 1;
  return { params: { 'tanggal-mulai': dari, 'tanggal-akhir': sampai }, unit: hari > 62 ? 'bulan' : 'hari', mulai, akhir, label: `${tglPanjang(mulai)} sampai ${tglPanjang(akhir)}` };
}

const tglTransaksi = (t) => new Date(t['tanggal-transaksi'] ?? t['dibuat-pada']);

/** Kelompokkan transaksi ke batang per hari atau per bulan. Rentang diperluas bila ada transaksi di luar perkiraan. */
function buatBatang(f, transaksi) {
  let mulai = f.mulai;
  let akhir = f.akhir;
  transaksi.forEach((t) => {
    const d = tglTransaksi(t);
    if (Number.isNaN(d.getTime())) return;
    const h = awalHari(d);
    if (h < mulai) mulai = h;
    if (h > akhir) akhir = h;
  });
  const batang = [];
  if (f.unit === 'hari') {
    const fmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' });
    for (let d = awalHari(mulai), n = 0; d <= akhir && n < 400; d = tambahHari(d, 1), n += 1) batang.push({ kunci: kunciHari(d), label: fmt.format(d), total: 0, keluar: 0 });
  } else {
    const fmt = new Intl.DateTimeFormat('id-ID', { month: 'short', year: 'numeric' });
    for (let d = new Date(mulai.getFullYear(), mulai.getMonth(), 1), n = 0; d <= akhir && n < 120; d = new Date(d.getFullYear(), d.getMonth() + 1, 1), n += 1) batang.push({ kunci: kunciBulan(d), label: fmt.format(d), total: 0, keluar: 0 });
  }
  const peta = new Map(batang.map((x) => [x.kunci, x]));
  const kunci = f.unit === 'hari' ? kunciHari : kunciBulan;
  transaksi.forEach((t) => {
    const d = tglTransaksi(t);
    const x = Number.isNaN(d.getTime()) ? null : peta.get(kunci(d));
    if (!x) return;
    if (t['tipe-transaksi'] === 'pemasukan') x.total += t.nominal || 0; else x.keluar += t.nominal || 0;
  });
  return batang;
}

/** Bulan yang tercakup periode, dipakai untuk menyaring tagihan ("Februari 2027"). */
function bulanTercakup(f) {
  const set = new Set();
  for (let d = new Date(f.mulai.getFullYear(), f.mulai.getMonth(), 1); d <= f.akhir; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) set.add(kunciBulan(d));
  return set;
}

/** Bulan sebuah tagihan sebagai 'YYYY-MM'. Dibaca dari bulan-tagihan ("Februari 2027"), cadangan: tanggal jatuh tempo. */
function bulanTagihan(t) {
  const teks = String(t['bulan-tagihan'] ?? '').trim();
  const nama = teks.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (nama) {
    const i = BULAN.findIndex((b) => b.toLowerCase() === nama[1].toLowerCase());
    if (i >= 0) return `${nama[2]}-${pad(i + 1)}`;
  }
  if (/^\d{4}-\d{2}/.test(teks)) return teks.slice(0, 7);
  const jt = new Date(t['tanggal-jatuh-tempo']);
  return Number.isNaN(jt.getTime()) ? null : kunciBulan(jt);
}

const statusBayar = (r) => {
  if (r.belumLunas === 0) return 'lunas';
  if (r.nunggak > 0) return 'menunggak';
  return r.menunggu === r.belumLunas ? 'menunggu' : 'belum';
};

/** Kumpulkan semua data laporan dari endpoint yang ada, lalu hitung sendiri turunannya. */
async function kumpulkan(f) {
  const [ringkasan, transaksi, kamar, penyewa, tagihan, booking] = await Promise.all([
    getRingkasanKeuanganFilter(f.params), getDaftarTransaksiFilter(f.params), getDaftarKamar({ diarsipkan: 'false' }), getDaftarPenyewa(), getDaftarTagihan(), getDaftarBooking(),
  ]);

  const trx = daftar(transaksi);
  const km = daftar(kamar);
  const hitungKamar = (st) => km.filter((k) => k.status === st).length;
  const kmInfo = { total: km.length, kosong: hitungKamar('kosong'), dipesan: hitungKamar('dipesan'), terisi: hitungKamar('terisi'), perbaikan: hitungKamar('perbaikan') };
  const dapatDisewa = kmInfo.total - kmInfo.perbaikan;

  const pnyw = daftar(penyewa);
  const tgh = daftar(tagihan);

  // Pembayaran penyewa hanya untuk tagihan pada bulan yang tercakup periode terpilih
  const bulanDipilih = bulanTercakup(f);
  const tghPeriode = tgh.filter((t) => bulanDipilih.has(bulanTagihan(t)));
  const peta = new Map();
  tghPeriode.forEach((t) => {
    const id = idPenyewa(t) ?? namaPenyewa(t);
    const r = peta.get(id) ?? { nama: namaPenyewa(t), kamar: namaKamarTagihan(t), total: 0, lunas: 0, belumLunas: 0, nunggak: 0, menunggu: 0 };
    r.total += t['jumlah-tagihan'] || 0;
    if (sudahBayar(t)) r.lunas += t['jumlah-tagihan'] || 0;
    else {
      r.belumLunas += 1;
      if (menungguValidasi(t)) r.menunggu += 1;
    }
    if (terlambat(t)) r.nunggak += 1;
    peta.set(id, r);
  });

  return {
    filter: f,
    ringkasan: ringkasan ?? {},
    transaksi: trx,
    batang: buatBatang(f, trx),
    kamar: kmInfo,
    penyewaAktif: pnyw.filter((p) => p['id-kamar'] && typeof p['id-kamar'] === 'object').length,
    hunian: dapatDisewa > 0 ? Math.round((kmInfo.terisi / dapatDisewa) * 100) : 0,
    nunggak: tgh.filter(terlambat).length,
    menungguBayar: tgh.filter((t) => !sudahBayar(t) && t['bukti-pembayaran']).length,
    bookingMenunggu: daftar(booking).filter((b) => /menunggu|pending/i.test(b.status ?? '')).length,
    perPenyewa: [...peta.values()].sort((a, b) => (b.total - b.lunas) - (a.total - a.lunas)),
    bulanTagihan: [...bulanDipilih].sort(),
  };
}

function renderStats(l) {
  $('stats').replaceChildren(
    StatCard({ label: `Pemasukan (${l.filter.label})`, value: formatRupiah(l.ringkasan['total-pemasukan'] ?? 0) }),
    StatCard({ label: `Pengeluaran (${l.filter.label})`, value: formatRupiah(l.ringkasan['total-pengeluaran'] ?? 0), note: `Saldo ${formatRupiah(l.ringkasan.saldo ?? 0)}` }),
    StatCard({ label: 'Kamar kosong', value: l.kamar.kosong, note: `dari ${l.kamar.total} kamar` }),
    StatCard({ label: 'Penyewa aktif', value: l.penyewaAktif }),
  );
}

function renderGrafik(l) {
  const wadah = $('grafik');
  const batang = l.batang;
  wadah.replaceChildren();
  $('judul-pemasukan').textContent = l.filter.unit === 'hari' ? 'Pemasukan per hari' : 'Pemasukan per bulan';
  $('info-grafik').textContent = `${l.filter.label}. Dari transaksi pemasukan di data keuangan.`;
  const maks = Math.max(...batang.map((m) => m.total), 0);

  if (maks === 0) {
    wadah.append(el('p', 'text-sm text-[var(--color-muted)]', 'Belum ada pemasukan pada periode ini.'));
    return;
  }
  batang.forEach((m) => {
    const baris = el('div', 'grid grid-cols-[4.5rem_1fr_7rem] items-center gap-3 text-sm');
    baris.setAttribute('aria-label', `${m.label}: ${formatRupiah(m.total)}`);
    const trek = el('div', 'h-5 rounded bg-[var(--color-primary)]/10');
    const isi = el('div', 'h-5 rounded bg-[var(--color-primary)]');
    isi.style.width = `${Math.max((m.total / maks) * 100, m.total > 0 ? 2 : 0)}%`;
    trek.append(isi);
    baris.append(
      el('span', 'text-[var(--color-muted)]', m.label),
      trek,
      el('span', 'whitespace-nowrap text-right font-medium', formatRupiah(m.total)),
    );
    wadah.append(baris);
  });
}

function baris(label, nilai, href) {
  const li = el('li', 'flex items-center justify-between gap-3 py-2 text-sm');
  const kiri = href ? el('a', 'text-[var(--color-primary)] underline-offset-2 hover:underline', label) : el('span', '', label);
  if (href) kiri.href = href;
  li.append(kiri, el('span', 'font-semibold', String(nilai)));
  return li;
}

function renderOperasional(l) {
  const o = { 'tingkat-hunian': l.hunian, 'tagihan-nunggak': l.nunggak, 'pembayaran-menunggu-verifikasi': l.menungguBayar, 'booking-menunggu': l.bookingMenunggu };
  const wadah = $('operasional');
  wadah.replaceChildren();

  const hunian = el('div');
  hunian.append(
    el('div', 'flex items-baseline justify-between text-sm', ''),
  );
  hunian.firstChild.append(el('span', 'text-[var(--color-muted)]', 'Tingkat hunian'), el('span', 'font-[family-name:var(--font-heading)] text-2xl font-semibold text-[var(--color-primary)]', `${o['tingkat-hunian']}%`));
  const track = el('div', 'mt-2 h-2.5 rounded-full bg-[var(--color-primary)]/10');
  track.setAttribute('role', 'progressbar');
  track.setAttribute('aria-valuenow', String(o['tingkat-hunian']));
  track.setAttribute('aria-valuemin', '0');
  track.setAttribute('aria-valuemax', '100');
  track.setAttribute('aria-label', 'Tingkat hunian kamar');
  const isi = el('div', 'h-2.5 rounded-full bg-[var(--color-primary)]');
  isi.style.width = `${o['tingkat-hunian']}%`;
  track.append(isi);
  hunian.append(track);

  const kamar = el('ul', 'mt-4 divide-y divide-[var(--color-primary)]/10 border-t border-[var(--color-primary)]/10');
  kamar.append(
    baris('Kamar kosong', l.kamar.kosong),
    baris('Kamar dipesan', l.kamar.dipesan),
    baris('Kamar terisi', l.kamar.terisi),
    baris('Kamar perbaikan', l.kamar.perbaikan),
  );

  const perhatian = el('ul', 'mt-4 divide-y divide-[var(--color-primary)]/10 border-t border-[var(--color-primary)]/10');
  perhatian.append(
    baris('Tagihan menunggak', o['tagihan-nunggak'], '/admin/tagihan'),
    baris('Pembayaran menunggu verifikasi', o['pembayaran-menunggu-verifikasi'], '/admin/pembayaran'),
    baris('Booking menunggu keputusan', o['booking-menunggu'], '/admin/booking'),
  );

  wadah.append(hunian, kamar, perhatian);
}

const rp = (n) => formatRupiah(n);
const STATUS_BAYAR = {
  lunas: () => badge('Lunas', 'hijau'),
  menunggak: () => badge('Menunggak', 'merah'),
  menunggu: () => badge('Menunggu validasi', 'kuning'),
  belum: () => badge('Belum dibayar', 'kuning'),
};
const KOLOM = [
  { render: (p) => p.nama, cls: 'font-medium' },
  { render: (p) => p.kamar },
  { render: (p) => rp(p.total), cls: 'whitespace-nowrap' },
  { render: (p) => rp(p.lunas), cls: 'whitespace-nowrap' },
  { render: (p) => rp(p.total - p.lunas), cls: 'whitespace-nowrap font-medium' },
  { render: (p) => p.belumLunas },
  { render: (p) => (p.nunggak > 0 ? `${p.nunggak} tagihan` : '-'), cls: 'whitespace-nowrap' },
  { render: (p) => STATUS_BAYAR[statusBayar(p)]() },
];

let perPenyewa = [];
function renderTabelPenyewa() {
  const saring = $('filter-bayar').value;
  const baris = perPenyewa.filter((p) => !saring || (saring === 'lunas' ? statusBayar(p) === 'lunas' : statusBayar(p) !== 'lunas'));
  isiTabel($('tabel-body'), KOLOM, baris, perPenyewa.length ? 'Tidak ada penyewa dengan status ini.' : 'Belum ada tagihan penyewa pada periode ini.');
}

function infoBulanTagihan(bulan) {
  const nama = (k) => { const [t, b] = k.split('-').map(Number); return `${BULAN[b - 1]} ${t}`; };
  if (bulan.length === 0) return '';
  if (bulan.length <= 3) return `Tagihan untuk ${bulan.map(nama).join(', ')}.`;
  return `Tagihan untuk ${bulan.length} bulan, ${nama(bulan[0])} sampai ${nama(bulan.at(-1))}.`;
}

/* ---------- Daftar transaksi (filter jenis dan pencarian dikirim ke API: tipe, cari) ---------- */
const rapikan = (st) => { const t = String(st ?? '-').replace(/[-_]+/g, ' ').trim(); return t.charAt(0).toUpperCase() + t.slice(1); };
const KOLOM_TRX = [
  { render: (t) => formatTanggalRingkas(t['tanggal-transaksi'] ?? t['dibuat-pada']), cls: 'whitespace-nowrap' },
  { render: (t) => (t['tipe-transaksi'] === 'pemasukan' ? badge('Pemasukan', 'hijau') : badge('Pengeluaran', 'merah')) },
  { render: (t) => rapikan(t.kategori), cls: 'whitespace-nowrap' },
  { render: (t) => t.keterangan ?? '-' },
  { render: (t) => `${t['tipe-transaksi'] === 'pemasukan' ? '+' : '-'} ${rp(t.nominal ?? 0)}`, cls: 'whitespace-nowrap text-right font-medium' },
];
let daftarTransaksi = [];
let halamanTrx = 1;
function renderTransaksi() {
  const urut = [...daftarTransaksi].sort((a, b) => tglTransaksi(b) - tglTransaksi(a));
  const h = halamanData(urut, halamanTrx);
  halamanTrx = h.halaman;
  $('info-transaksi').textContent = `${urut.length} transaksi`;
  isiTabel($('tabel-transaksi'), KOLOM_TRX, h.irisan, 'Tidak ada transaksi yang cocok.');
  renderPaging($('paging-transaksi'), halamanTrx, h.total, (ke) => { halamanTrx = ke; renderTransaksi(); });
}

let filterAktif = null;
let urutanMuat = 0;
async function muatTransaksi() {
  if (!filterAktif) return;
  const mine = ++urutanMuat;
  const params = { ...filterAktif.params };
  if ($('filter-tipe').value) params.tipe = $('filter-tipe').value;
  const cari = $('cari-transaksi').value.trim();
  if (cari) params.cari = cari;
  try {
    const data = await getDaftarTransaksiFilter(params);
    if (mine !== urutanMuat) return;
    daftarTransaksi = daftar(data);
  } catch (err) {
    daftarTransaksi = [];
    tampilPesan('error', err.message);
  }
  halamanTrx = 1;
  renderTransaksi();
}

let urutanLaporan = 0;
async function muat() {
  tampilPesan('', '');
  const f = bacaFilter();
  if (f.galat) { tampilPesan('error', f.galat); return; }
  const mine = ++urutanLaporan;
  try {
    const l = await kumpulkan(f);
    if (mine !== urutanLaporan) return; // pilihan periode sudah berganti, abaikan hasil lama
    filterAktif = f;
    renderStats(l);
    renderGrafik(l);
    renderOperasional(l);
    perPenyewa = l.perPenyewa;
    $('info-tagihan').textContent = infoBulanTagihan(l.bulanTagihan);
    renderTabelPenyewa();
    await muatTransaksi();
  } catch (err) {
    tampilPesan('error', err.message);
  }
}

const formTransaksi = FormDialog({
  title: 'Catat transaksi',
  submitLabel: 'Simpan transaksi',
  fields: [
    { name: 'tipe-transaksi', label: 'Jenis', type: 'select', required: true, options: [{ value: 'pengeluaran', label: 'Pengeluaran' }, { value: 'pemasukan', label: 'Pemasukan' }] },
    { name: 'kategori', label: 'Kategori', type: 'select', required: true, options: [
      { value: 'biaya-operasional', label: 'Biaya operasional' }, { value: 'perbaikan-kamar', label: 'Perbaikan kamar' },
      { value: 'pembayaran-sewa', label: 'Pembayaran sewa' }, { value: 'lain-lain', label: 'Lain-lain' }] },
    { name: 'nominal', label: 'Nominal (Rp)', type: 'number', required: true, min: 1 },
    { name: 'keterangan', label: 'Keterangan', type: 'textarea', required: true, rows: 3 },
  ],
  onSubmit: async (nilai) => {
    if (!(nilai.nominal > 0)) throw new Error('Nominal harus lebih dari 0.');
    await tambahTransaksi(nilai);
    tampilPesan('ok', 'Transaksi berhasil dicatat.');
    await muat();
  },
});

/** Tampilkan kolom isian sesuai pilihan periode (bulan, tahun, atau rentang tanggal). */
function aturInputPeriode() {
  const [jenis] = $('filter-periode').value.split(':');
  const sekarang = new Date();
  $('wrap-bulan').hidden = jenis !== 'bulan';
  $('wrap-tahun').hidden = jenis !== 'tahun';
  $('wrap-tanggal').hidden = jenis !== 'tanggal';
  if (jenis === 'bulan' && !$('f-bulan').value) $('f-bulan').value = kunciBulan(sekarang);
  if (jenis === 'tahun' && !$('f-tahun').value) $('f-tahun').value = String(sekarang.getFullYear());
  if (jenis === 'tanggal' && !$('f-mulai').value) {
    $('f-mulai').value = kunciHari(new Date(sekarang.getFullYear(), sekarang.getMonth(), 1));
    $('f-akhir').value = kunciHari(sekarang);
  }
}

function init() {
  hydrateButtons($('bilah-filter'));
  mountAdminNav({ sidebarEl: $('sidebar'), bottomEl: $('bottom-nav'), active: 'laporan', onLogout: logout });
  $('logout-mobile').addEventListener('click', logout);
  $('btn-transaksi').addEventListener('click', () => { tampilPesan('', ''); formTransaksi.open({}, { title: 'Catat transaksi', submitLabel: 'Simpan transaksi' }); });
  $('filter-periode').addEventListener('change', () => { aturInputPeriode(); muat(); });
  ['f-bulan', 'f-tahun', 'f-mulai', 'f-akhir'].forEach((id) => $(id).addEventListener('change', muat));
  $('filter-bayar').addEventListener('change', renderTabelPenyewa);
  $('filter-tipe').addEventListener('change', muatTransaksi);
  let tunda;
  $('cari-transaksi').addEventListener('input', () => { clearTimeout(tunda); tunda = setTimeout(muatTransaksi, 350); });
  aturInputPeriode();
  muat();
}

if (requireRole('admin')) init();
