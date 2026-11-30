// Logic for pages/admin/pengajuan.html: pengajuan penyewa (pindah kamar / berhenti sewa)
// Alur: penyewa mengajukan -> admin proses (setujui/tolak) -> admin tandai selesai. Rollback bila penyewa batal.
import { mountAdminNav } from '../../components/admin-nav.js';
import { StatCard } from '../../components/stat-card.js';
import { Button } from '../../components/button.js';
import { Dialog, DaftarInfo, FormDialog } from '../../components/dialog.js';
import { ICON, tombolAksi, isiTabel, halamanData, renderPaging } from '../../components/table-kit.js';
import { teks } from '../../components/resource-page.js';
import { requireRole, logout } from '../../utils/auth-guard.js';
import { $, el, cocok, badge, tampilPesan, formatTanggalSaja, formatTanggalRingkas } from '../../utils/dom.js';
import { getDaftarPengajuan, prosesPengajuan, rollbackPengajuan, selesaikanPengajuan } from '../../services/admin-service.js';

let semua = [];
let halaman = 1;

const cantik = (s = '') => s.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
const status = (p) => p.status ?? '';
const menunggu = (p) => /menunggu/i.test(status(p));
const selesai = (p) => /selesai/i.test(status(p));
const disetujui = (p) => /disetujui|setuju/i.test(status(p)) && !selesai(p);
const ditolak = (p) => /tolak/i.test(status(p));
const penyewa = (p) => p['nama-penyewa'] ?? p['id-pengguna']?.['nama-lengkap'] ?? (typeof p['id-pengguna'] === 'string' ? p['id-pengguna'] : '-');
const kamarSekarang = (p) => teks(p['id-kamar-sekarang'] && typeof p['id-kamar-sekarang'] === 'object' ? p['id-kamar-sekarang']['nama-kamar'] : p['id-kamar-sekarang']);
const kamarTujuan = (p) => {
  const k = p['id-kamar-tujuan'] ?? p['id-kamar-baru'];
  return k == null ? '-' : teks(typeof k === 'object' ? k['nama-kamar'] : k);
};

function badgeStatus(p) {
  const label = cantik(status(p)) || '-';
  if (menunggu(p)) return badge(label, 'kuning');
  if (selesai(p) || disetujui(p)) return badge(label, 'hijau');
  if (ditolak(p)) return badge(label, 'merah');
  return badge(label, 'abu');
}

/* ---------- Dialog proses ---------- */
let aktif = null;
let keputusan = null;
const formCatatan = FormDialog({
  title: 'Proses pengajuan',
  fields: [{ name: 'catatan', label: 'Catatan untuk penyewa', type: 'textarea', rows: 3 }],
  onSubmit: async ({ catatan }) => {
    await prosesPengajuan(aktif._id, keputusan, catatan || '-');
    detail.close();
    tampilPesan('ok', keputusan === 'disetujui' ? 'Pengajuan disetujui.' : 'Pengajuan ditolak.');
    await muat();
  },
});

function mulaiProses(p, hasil) {
  aktif = p; keputusan = hasil;
  formCatatan.open({}, {
    title: `${hasil === 'disetujui' ? 'Setujui' : 'Tolak'} pengajuan ${penyewa(p)}`,
    submitLabel: hasil === 'disetujui' ? 'Setujui' : 'Tolak',
  });
}

async function jalankan(aksi, pesan) {
  try {
    await aksi();
    detail.close();
    tampilPesan('ok', pesan);
    await muat();
  } catch (err) {
    tampilPesan('error', err.message);
    detail.close();
  }
}

function aksiRollback(p) {
  if (!window.confirm(`Batalkan persetujuan pengajuan ${penyewa(p)}? Perubahan yang sudah dilakukan akan dikembalikan.`)) return;
  jalankan(() => rollbackPengajuan(p._id), 'Persetujuan dibatalkan (rollback).');
}
function aksiSelesai(p) {
  const pesan = /pindah/i.test(p['jenis-pengajuan'] ?? '')
    ? `Selesaikan pengajuan? ${penyewa(p)} akan dipindahkan ke kamar tujuan dan tagihannya diperbarui.`
    : `Selesaikan pengajuan? ${penyewa(p)} akan checkout dan kamarnya direset menjadi kosong.`;
  if (!window.confirm(pesan)) return;
  jalankan(() => selesaikanPengajuan(p._id), 'Pengajuan diselesaikan.');
}

/* ---------- Detail ---------- */
const detail = Dialog({ title: 'Detail pengajuan', lebar: 'max-w-xl' });
function buka(p) {
  detail.setTitle(`Pengajuan ${cantik(p['jenis-pengajuan'] ?? '')}`.trim());
  detail.body.replaceChildren(DaftarInfo([
    ['Penyewa', penyewa(p)],
    ['Jenis', cantik(p['jenis-pengajuan'] ?? '-')],
    ['Kamar sekarang', kamarSekarang(p)],
    ['Kamar tujuan', kamarTujuan(p)],
    ['Alasan', teks(p.alasan)],
    ['Diajukan', formatTanggalSaja(p['dibuat-pada'])],
    ['Catatan admin', teks(p['catatan-admin'])],
    ['Status', badgeStatus(p)],
  ]));
  detail.footer.replaceChildren();
  detail.footer.className = 'mt-5 flex flex-wrap justify-end gap-2 border-t border-[var(--color-primary)]/10 pt-5';
  if (menunggu(p)) {
    detail.footer.append(
      Button({ label: 'Tolak', variant: 'danger', onClick: () => mulaiProses(p, 'ditolak') }),
      Button({ label: 'Setujui', variant: 'primary', onClick: () => mulaiProses(p, 'disetujui') }),
    );
  } else if (disetujui(p)) {
    detail.footer.append(
      Button({ label: 'Rollback', variant: 'outline', onClick: () => aksiRollback(p) }),
      Button({ label: 'Tandai selesai', variant: 'primary', onClick: () => aksiSelesai(p) }),
    );
  }
  detail.open();
}

/* ---------- Tabel ---------- */
const KOLOM = [
  { render: (p) => formatTanggalRingkas(p['dibuat-pada']), cls: 'whitespace-nowrap' },
  { render: (p) => penyewa(p), cls: 'font-medium' },
  { render: (p) => cantik(p['jenis-pengajuan'] ?? '-') },
  { render: (p) => (kamarTujuan(p) === '-' ? kamarSekarang(p) : `${kamarSekarang(p)} → ${kamarTujuan(p)}`), cls: 'whitespace-nowrap' },
  { render: (p) => badgeStatus(p) },
  {
    render: (p) => {
      const w = el('div', 'flex justify-end gap-1');
      w.append(tombolAksi('Lihat pengajuan', ICON.lihat, () => buka(p)));
      if (menunggu(p)) w.append(
        tombolAksi('Setujui', ICON.terima, () => mulaiProses(p, 'disetujui'), 'text-green-700'),
        tombolAksi('Tolak', ICON.tolak, () => mulaiProses(p, 'ditolak'), 'text-red-700'),
      );
      return w;
    },
  },
];

function tersaring() {
  const kata = $('cari').value.trim();
  const st = $('filter-status').value;
  const jn = $('filter-jenis').value;
  return semua.filter((p) => (!st || status(p) === st) && (!jn || p['jenis-pengajuan'] === jn) && cocok(kata, penyewa(p), kamarSekarang(p), kamarTujuan(p)));
}

function isiFilter(id, label, nilai) {
  const select = $(id);
  const dipilih = select.value;
  const unik = [...new Set(nilai.filter(Boolean))];
  select.replaceChildren(new Option(label, ''), ...unik.map((v) => new Option(cantik(v), v)));
  select.value = unik.includes(dipilih) ? dipilih : '';
}

function renderStats() {
  const hitung = (f) => semua.filter(f).length;
  $('stats').replaceChildren(
    StatCard({ label: 'Menunggu konfirmasi', value: hitung(menunggu) }),
    StatCard({ label: 'Disetujui', value: hitung(disetujui) }),
    StatCard({ label: 'Selesai', value: hitung(selesai) }),
    StatCard({ label: 'Ditolak', value: hitung(ditolak) }),
  );
}

function renderTabel() {
  const hasil = tersaring();
  const h = halamanData(hasil, halaman);
  halaman = h.halaman;
  $('jumlah').textContent = `${hasil.length} pengajuan`;
  isiTabel($('tabel-body'), KOLOM, h.irisan, 'Belum ada pengajuan.');
  renderPaging($('paging'), halaman, h.total, (ke) => { halaman = ke; renderTabel(); });
}

async function muat() {
  try {
    const data = await getDaftarPengajuan();
    semua = Array.isArray(data) ? data : [];
  } catch (err) {
    semua = [];
    tampilPesan('error', err.message);
  }
  isiFilter('filter-status', 'Semua', semua.map(status));
  isiFilter('filter-jenis', 'Semua', semua.map((p) => p['jenis-pengajuan']));
  renderStats();
  renderTabel();
}

function init() {
  mountAdminNav({ sidebarEl: $('sidebar'), bottomEl: $('bottom-nav'), active: 'pengajuan', onLogout: logout });
  $('logout-mobile').addEventListener('click', logout);
  $('cari').addEventListener('input', () => { halaman = 1; renderTabel(); });
  ['filter-status', 'filter-jenis'].forEach((id) => $(id).addEventListener('change', () => { halaman = 1; renderTabel(); }));
  muat();
}

if (requireRole('admin')) init();
