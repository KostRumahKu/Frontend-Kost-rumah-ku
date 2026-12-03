// Halaman daftar sederhana untuk sumber data admin (rekening, peraturan, fasilitas, review).
// Satu tempat untuk: muat data, cari, paging, detail, tambah, ubah, hapus.
import { mountAdminNav } from './admin-nav.js';
import { hydrateButtons } from './button.js';
import { Dialog, DaftarInfo, FormDialog } from './dialog.js';
import { ICON, tombolAksi, isiTabel, halamanData, renderPaging } from './table-kit.js';
import { requireRole, logout } from '../utils/auth-guard.js';
import { $, el, cocok, tampilPesan, urlAman, formatTanggalSaja } from '../utils/dom.js';

const SEMBUNYI = new Set(['_id', '__v', 'id', 'diperbarui-pada']);
const cantik = (k) => k.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
const adalahTanggal = (k) => /(-pada|tanggal)/.test(k);

/** Ubah nilai apa pun jadi teks ringkas yang layak tampil. */
export function teks(v) {
  if (v === null || v === undefined || v === '') return '-';
  if (Array.isArray(v)) return v.length ? v.map(teks).join(', ') : '-';
  if (typeof v === 'object') {
    const nama = v['nama-fasilitas'] ?? v['nama-lengkap'] ?? v['nama-kamar'] ?? v.nama ?? v.judul;
    return nama ?? Object.values(v).filter((x) => typeof x !== 'object').join(' / ');
  }
  return String(v);
}

function barisGenerik(item) {
  return Object.entries(item)
    .filter(([k]) => !SEMBUNYI.has(k))
    .map(([k, v]) => {
      if (typeof v === 'string' && adalahTanggal(k)) return [cantik(k), formatTanggalSaja(v)];
      return [cantik(k), teks(v)];
    });
}

const urlGambar = (item) => {
  for (const [k, v] of Object.entries(item)) {
    if (!/gambar|foto|logo|qris/i.test(k)) continue;
    const kandidat = Array.isArray(v) ? v.find((u) => typeof u === 'string' && urlAman(u)) : v;
    if (typeof kandidat === 'string' && urlAman(kandidat)) return urlAman(kandidat);
  }
  return null;
};

/**
 * cfg: {
 *   active, kata (mis. 'rekening'), ambil(), hapus(id), buat?(data), ubah?(id,data), fields?, fieldsUbah?, nilaiAwal?(item),
 *   kolom?: [{ render(item), cls? }]   // tanpa kolom aksi; bila kosong dibuat otomatis dari data
 *   teksCari?(item) -> string[], labelItem(item), barisDetail?(item), filter?: { id, uji(item, nilai) }
 * }
 */
export function mountResourcePage(cfg) {
  if (!requireRole('admin')) return;
  let semua = [];
  let halaman = 1;
  let sedangUbah = null;

  const bikinForm = (fields, modeUbah) => FormDialog({
    title: `Data ${cfg.kata}`,
    fields,
    onSubmit: async (nilai) => {
      // Isian opsional yang kosong tidak ikut dikirim.
      const data = Object.fromEntries(Object.entries(nilai).filter(([, v]) => v !== ''));
      if (modeUbah) await cfg.ubah(sedangUbah._id, data); else await cfg.buat(data);
      tampilPesan('ok', `${cfg.kata[0].toUpperCase()}${cfg.kata.slice(1)} berhasil disimpan.`);
      await muat();
    },
  });
  // fieldsUbah: bila payload ubah beda dengan payload tambah. nilaiAwal(item): isian awal form ubah.
  const form = cfg.fields ? bikinForm(cfg.fields, false) : null;
  const formUbah = cfg.ubah && (cfg.fieldsUbah ?? cfg.fields) ? bikinForm(cfg.fieldsUbah ?? cfg.fields, true) : null;

  const detail = Dialog({ title: `Detail ${cfg.kata}`, lebar: 'max-w-xl' });
  function lihat(item) {
    detail.setTitle(`Detail ${cfg.kata}`);
    detail.body.replaceChildren();
    const gambar = urlGambar(item);
    if (gambar) {
      const img = el('img', 'mb-4 max-h-60 w-full rounded-xl bg-white object-contain');
      img.src = gambar; img.alt = ''; img.loading = 'lazy';
      img.addEventListener('error', () => img.remove());
      detail.body.append(img);
    }
    detail.body.append(DaftarInfo(cfg.barisDetail ? cfg.barisDetail(item) : barisGenerik(item)));
    detail.open();
  }

  async function aksiHapus(item) {
    if (!window.confirm(`Hapus ${cfg.kata} "${cfg.labelItem(item)}"? Tindakan ini tidak bisa dibatalkan.`)) return;
    try {
      await cfg.hapus(item._id);
      tampilPesan('ok', `${cfg.kata[0].toUpperCase()}${cfg.kata.slice(1)} berhasil dihapus.`);
      await muat();
    } catch (err) {
      tampilPesan('error', err.message);
    }
  }

  let kolom = [];
  function susunKolom() {
    const dasar = cfg.kolom ?? (() => {
      const contoh = semua[0] ?? {};
      const kunci = Object.entries(contoh)
        .filter(([k, v]) => !SEMBUNYI.has(k) && !adalahTanggal(k) && (v === null || typeof v !== 'object' || !Array.isArray(v)))
        .map(([k]) => k).slice(0, 4);
      const th = document.querySelector('thead tr');
      th.replaceChildren(...[...kunci.map(cantik), 'Aksi'].map((t) => {
        const c = el('th', `px-3 py-2 font-semibold${t === 'Aksi' ? ' text-right' : ''}`, t);
        c.scope = 'col';
        return c;
      }));
      return kunci.map((k) => ({ render: (it) => teks(it[k]) }));
    })();
    kolom = [
      ...dasar,
      {
        render: (it) => {
          const w = el('div', 'flex justify-end gap-1');
          w.append(tombolAksi(`Lihat ${cfg.kata}`, ICON.lihat, () => lihat(it)));
          if (formUbah) w.append(tombolAksi(`Ubah ${cfg.kata}`, ICON.ubah, () => { sedangUbah = it; formUbah.open(cfg.nilaiAwal ? cfg.nilaiAwal(it) : it, { title: `Ubah ${cfg.kata}`, submitLabel: 'Simpan perubahan' }); }));
          w.append(tombolAksi(`Hapus ${cfg.kata}`, ICON.hapus, () => aksiHapus(it), 'text-red-700'));
          return w;
        },
      },
    ];
  }

  function tersaring() {
    const kata = $('cari').value.trim();
    const f = cfg.filter ? $(cfg.filter.id).value : '';
    return semua.filter((it) => (!f || cfg.filter.uji(it, f))
      && cocok(kata, ...(cfg.teksCari ? cfg.teksCari(it) : Object.values(it).filter((v) => typeof v !== 'object'))));
  }

  function render() {
    const hasil = tersaring();
    const h = halamanData(hasil, halaman);
    halaman = h.halaman;
    $('jumlah').textContent = `${hasil.length} ${cfg.kata}`;
    isiTabel($('tabel-body'), kolom, h.irisan, `Belum ada ${cfg.kata}.`);
    renderPaging($('paging'), halaman, h.total, (ke) => { halaman = ke; render(); });
  }

  async function muat() {
    try {
      const data = await cfg.ambil();
      semua = Array.isArray(data) ? data : [];
    } catch (err) {
      semua = [];
      tampilPesan('error', err.message);
    }
    susunKolom();
    render();
  }

  mountAdminNav({ sidebarEl: $('sidebar'), bottomEl: $('bottom-nav'), active: cfg.active, onLogout: logout });
  $('logout-mobile').addEventListener('click', logout);
  $('cari').addEventListener('input', () => { halaman = 1; render(); });
  if (cfg.filter) $(cfg.filter.id).addEventListener('change', () => { halaman = 1; render(); });
  const tambah = $('btn-tambah');
  if (tambah) {
    if (cfg.buat && form) tambah.addEventListener('click', () => { sedangUbah = null; tampilPesan('', ''); form.open({}, { title: `Tambah ${cfg.kata}`, submitLabel: 'Simpan' }); });
    else tambah.remove();
  }
  hydrateButtons(document);
  muat();
}
