// Logic for pages/admin/booking.html: lihat booking, terima/tolak, detail calon penyewa
import { mountAdminNav } from '../../components/admin-nav.js';
import { StatCard } from '../../components/stat-card.js';
import { Button } from '../../components/button.js';
import { Dialog, DaftarInfo, FormDialog } from '../../components/dialog.js';
import { ICON, tombolAksi, isiTabel, halamanData, renderPaging } from '../../components/table-kit.js';
import { requireRole, logout } from '../../utils/auth-guard.js';
import { $, el, badge, cocok, tampilPesan, urlAman, formatTanggalSaja, formatTanggalRingkas } from '../../utils/dom.js';
import { formatRupiah } from '../../utils/format.js';
import { getDaftarBooking, validasiBooking } from '../../services/admin-service.js';

let semua = [];
let halaman = 1;
let sedangDiproses = null; // { booking, status }

// Bentuk data dari backend: id-pengguna {_id, nama-lengkap, email, nomor-telepon}, id-kamar {_id, nama-kamar, tipe-kamar, lantai, harga},
// durasi-bulan, status ('berhasil' dst), tanggal-mulai, tanggal-pesan, batas-waktu-bayar, total-tagihan.
// Kategori status booking dari sudut pandang admin (status asli backend: 'menunggu-pembayaran', 'menunggu-validasi', 'berhasil', dst):
//  'validasi' = menunggu keputusan admin. Hanya di status inilah backend menerima validasi (disetujui, ditolak, batal)
//  'bayar'    = menunggu-pembayaran: giliran calon penyewa (baru dipesan, atau bukti ditolak dan diminta unggah ulang).
//               Backend menolak validasi di status ini ("tidak dapat divalidasi karena statusnya: menunggu-pembayaran")
//  'berhasil', 'ditolak' (gagal/batal/kadaluarsa), atau 'lain'.
const menunggu = (b) => /menunggu|pending/i.test(b.status ?? '');
function kategori(b) {
  const st = b.status ?? '';
  if (/berhasil|setuju|lunas/i.test(st)) return 'berhasil';
  if (/tolak|gagal|batal|kadaluarsa/i.test(st)) return 'ditolak';
  if (menunggu(b)) return /bayar|pembayaran/i.test(st) ? 'bayar' : 'validasi';
  return 'lain';
}
const perluKeputusan = (b) => kategori(b) === 'validasi';
const rapikanStatus = (st) => {
  const t = String(st ?? '-').replace(/[-_]+/g, ' ').trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '-';
};
function badgeStatus(b) {
  switch (kategori(b)) {
    case 'berhasil': return badge(rapikanStatus(b.status), 'hijau');
    case 'ditolak': return badge(rapikanStatus(b.status), 'merah');
    case 'validasi': return badge('Menunggu validasi', 'kuning');
    case 'bayar': return badge('Menunggu pembayaran', 'abu');
    default: return badge(rapikanStatus(b.status), 'abu');
  }
}
const calon = (b) => (b['id-pengguna'] && typeof b['id-pengguna'] === 'object' ? b['id-pengguna'] : {});
const kamar = (b) => (b['id-kamar'] && typeof b['id-kamar'] === 'object' ? b['id-kamar'] : null);
const namaCalon = (b) => calon(b)['nama-lengkap'] ?? '-';
const namaKamar = (b) => (kamar(b) ? `Kamar ${kamar(b)['nama-kamar'] ?? kamar(b)._id}` : '-');

// Aksi validasi sesuai kontrak backend ('status-validasi'):
//  disetujui = booking disetujui
//  ditolak   = BUKAN penolakan final: calon penyewa diberi kesempatan kedua mengunggah ulang bukti pembayaran
//  batal     = booking dihapus permanen
const AKSI = {
  disetujui: {
    judul: (n) => `Setujui booking ${n}`,
    kirim: 'Setujui booking',
    info: 'Hasil booking dikirim ke email calon penyewa sebagai notifikasi.',
    placeholder: 'Contoh: selamat bergabung, akun dikirim lewat email.',
    selesai: (n) => `Booking ${n} disetujui dan notifikasi dikirim.`,
  },
  ditolak: {
    judul: (n) => `Tolak bukti pembayaran ${n}`,
    kirim: 'Tolak bukti',
    info: 'Booking tidak dibatalkan. Calon penyewa mendapat kesempatan kedua untuk mengunggah ulang bukti pembayaran. Tulis alasan penolakan di catatan.',
    placeholder: 'Contoh: nominal tidak sesuai, silakan unggah ulang bukti transfer.',
    selesai: (n) => `Bukti pembayaran ${n} ditolak. Calon penyewa diminta mengunggah ulang bukti.`,
  },
  batal: {
    judul: (n) => `Batalkan booking ${n}`,
    kirim: 'Hapus booking permanen',
    info: 'Peringatan: booking ini dihapus permanen dan tidak bisa dikembalikan. Kalau calon penyewa hanya salah unggah bukti, pakai "Tolak bukti" supaya dia bisa unggah ulang.',
    placeholder: 'Alasan pembatalan (opsional).',
    selesai: (n) => `Booking ${n} dibatalkan dan dihapus permanen.`,
  },
};

const formAksi = Object.fromEntries(Object.entries(AKSI).map(([status, a]) => [status, FormDialog({
  title: 'Proses booking',
  fields: [{ name: 'catatan', label: 'Catatan untuk calon penyewa', type: 'textarea', rows: 3, placeholder: a.placeholder }],
  catatan: a.info,
  onSubmit: async ({ catatan }) => {
    const { booking } = sedangDiproses;
    await validasiBooking(booking._id, status, catatan || '-');
    detail.close();
    tampilPesan('ok', a.selesai(namaCalon(booking)));
    await muat();
  },
})]));

function mulaiProses(b, status) {
  sedangDiproses = { booking: b, status };
  formAksi[status].open({}, { title: AKSI[status].judul(namaCalon(b)), submitLabel: AKSI[status].kirim });
}

const detail = Dialog({ title: 'Detail booking', lebar: 'max-w-xl' });

function bukaDetail(b) {
  detail.setTitle(`Booking ${namaCalon(b)}`);
  detail.body.replaceChildren(
    el('p', 'mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]', 'Calon penyewa'),
    DaftarInfo([
      ['Nama', namaCalon(b)],
      ['Email', calon(b).email],
      ['Telepon', calon(b)['nomor-telepon']],
    ]),
    el('p', 'mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]', 'Booking'),
    DaftarInfo([
      ['Kamar', kamar(b) ? `${namaKamar(b)} (${kamar(b)['tipe-kamar'] ?? '-'}, lantai ${kamar(b).lantai ?? '-'})` : '-'],
      ['Harga', kamar(b)?.harga ? `${formatRupiah(kamar(b).harga)} / bulan` : '-'],
      ['Durasi', `${b['durasi-bulan']} bulan`],
      ['Total tagihan', b['total-tagihan'] != null ? formatRupiah(b['total-tagihan']) : '-'],
      ['Mulai sewa', formatTanggalSaja(b['tanggal-mulai'])],
      ['Tanggal pesan', formatTanggalSaja(b['tanggal-pesan'])],
      ['Batas bayar', formatTanggalSaja(b['batas-waktu-bayar'])],
      ['Status', badgeStatus(b)],
    ]),
  );

  const bukti = urlAman(b['bukti-pembayaran'] ?? b['bukti']);
  if (bukti) {
    const a = el('a', 'mt-3 inline-block text-sm font-medium text-[var(--color-primary)] underline', 'Lihat bukti pembayaran');
    a.href = bukti; a.target = '_blank'; a.rel = 'noopener noreferrer';
    detail.body.append(a);
  }

  detail.footer.replaceChildren();
  if (perluKeputusan(b)) {
    detail.footer.className = 'mt-5 flex flex-wrap justify-end gap-2 border-t border-[var(--color-primary)]/10 pt-5';
    detail.footer.append(
      Button({ label: 'Batalkan booking', variant: 'outline', onClick: () => mulaiProses(b, 'batal') }),
      Button({ label: 'Tolak bukti', variant: 'danger', onClick: () => mulaiProses(b, 'ditolak') }),
      Button({ label: 'Setujui', variant: 'primary', onClick: () => mulaiProses(b, 'disetujui') }),
    );
  } else if (kategori(b) === 'bayar') {
    detail.footer.className = 'mt-5 border-t border-[var(--color-primary)]/10 pt-5';
    detail.footer.append(el('p', 'text-sm text-[var(--color-muted)]', 'Menunggu calon penyewa mengunggah bukti pembayaran. Booking baru bisa divalidasi setelah bukti diunggah.'));
  }
  detail.open();
}

const KOLOM = [
  { render: (b) => formatTanggalRingkas(b['tanggal-pesan']), cls: 'whitespace-nowrap' },
  { render: (b) => namaCalon(b), cls: 'font-medium' },
  { render: (b) => namaKamar(b), cls: 'whitespace-nowrap' },
  {
    render: (b) => {
      const w = el('div', 'whitespace-nowrap');
      w.append(el('div', '', formatTanggalRingkas(b['tanggal-mulai'])), el('div', 'text-xs text-[var(--color-muted)]', `${b['durasi-bulan']} bulan`));
      return w;
    },
  },
  { render: (b) => formatTanggalRingkas(b['batas-waktu-bayar']), cls: 'whitespace-nowrap' },
  { render: (b) => badgeStatus(b) },
  {
    render: (b) => {
      const w = el('div', 'flex justify-end gap-1');
      w.append(tombolAksi('Lihat detail booking', ICON.lihat, () => bukaDetail(b)));
      if (perluKeputusan(b)) {
        w.append(
          tombolAksi('Setujui booking', ICON.terima, () => mulaiProses(b, 'disetujui'), 'text-green-700'),
          tombolAksi('Tolak bukti pembayaran (calon penyewa diminta unggah ulang)', ICON.tolak, () => mulaiProses(b, 'ditolak'), 'text-red-700'),
        );
        w.append(tombolAksi('Batalkan booking (hapus permanen)', ICON.hapus, () => mulaiProses(b, 'batal'), 'text-stone-600'));
      }
      return w;
    },
  },
];

function tersaring() {
  const kata = $('cari').value.trim();
  const status = $('filter-status').value;
  return semua.filter((b) => (!status || kategori(b) === status) && cocok(kata, namaCalon(b), namaKamar(b), calon(b).email ?? ''));
}

function renderStats() {
  const hitung = (k) => semua.filter((b) => kategori(b) === k).length;
  $('stats').replaceChildren(
    StatCard({ label: 'Perlu validasi', value: hitung('validasi') }),
    StatCard({ label: 'Menunggu pembayaran', value: hitung('bayar') }),
    StatCard({ label: 'Berhasil', value: hitung('berhasil') }),
    StatCard({ label: 'Ditolak / gagal', value: hitung('ditolak') }),
  );
}

function renderTabel() {
  const hasil = tersaring();
  const h = halamanData(hasil, halaman);
  halaman = h.halaman;
  $('jumlah').textContent = `${hasil.length} booking`;
  isiTabel($('tabel-body'), KOLOM, h.irisan, 'Tidak ada booking yang cocok.');
  renderPaging($('paging'), halaman, h.total, (ke) => { halaman = ke; renderTabel(); });
}

async function muat() {
  try {
    const data = await getDaftarBooking();
    semua = Array.isArray(data) ? data : [];
  } catch (err) {
    semua = [];
    tampilPesan('error', err.message);
  }
  renderStats();
  renderTabel();
}

function init() {
  mountAdminNav({ sidebarEl: $('sidebar'), bottomEl: $('bottom-nav'), active: 'booking', onLogout: logout });
  $('logout-mobile').addEventListener('click', logout);
  $('cari').addEventListener('input', () => { halaman = 1; renderTabel(); });
  $('filter-status').addEventListener('change', () => { halaman = 1; renderTabel(); });
  muat();
}

if (requireRole('admin')) init();
