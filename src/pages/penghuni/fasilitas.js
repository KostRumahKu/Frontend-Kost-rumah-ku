// Logic for pages/penghuni/fasilitas.html — Daftar Fasilitas Kost Portal Penyewa (GET /api/public/fasilitas-kost)
import { mountPenghuniNav } from '../../components/penghuni-nav.js';
import { requireRole, logout } from '../../utils/auth-guard.js';
import { konfirmasiKeluar } from '../../utils/confirm-dialog.js';
import { $, pasangDialog } from '../../utils/dom.js';
import { pasangSlidingPill } from '../../utils/sliding-pill.js';
import { getFasilitasKostPublik } from '../../services/public-service.js';

let semuaFasilitas = [];
let kategoriAktif = 'semua';
let filterPill = null;
let dlgFotos = [];
let dlgIdx = 0;

function fallbackFoto(nama) {
  const s = String(nama ?? '').toLowerCase();
  if (s.includes('dapur') || s.includes('kitchen') || s.includes('masak') || s.includes('pantry')) return '/public/img/living.webp';
  if (s.includes('gym') || s.includes('fitness') || s.includes('olahraga')) return '/public/img/gym.webp';
  if (s.includes('kolam') || s.includes('renang') || s.includes('pool')) return '/public/img/kolam.webp';
  if (s.includes('santai') || s.includes('living') || s.includes('lounge') || s.includes('tamu') || s.includes('ruang bersama')) return '/public/img/living.webp';
  if (s.includes('kamar') || s.includes('tidur')) return '/public/img/kamar.webp';
  return '/public/img/halaman.webp';
}

function ekstrakSemuaFoto(item, nama) {
  const kandidat = [
    item?.foto,
    item?.gambar,
    item?.image,
    item?.images,
    item?.['foto-fasilitas'],
    item?.fotoFasilitas,
    item?.['gambar-fasilitas'],
  ];
  const hasil = [];
  for (const val of kandidat) {
    const arr = Array.isArray(val) ? val : (val ? [val] : []);
    for (const f of arr) {
      if (typeof f === 'string') {
        const clean = f.trim();
        if (/^(https?:\/\/|\/)/.test(clean) && !hasil.includes(clean)) hasil.push(clean);
      }
    }
  }
  return hasil.length > 0 ? hasil : [fallbackFoto(nama)];
}

function normalisasiFasilitas(item, idx) {
  if (typeof item === 'string') {
    const nama = item.trim() || `Fasilitas ${idx + 1}`;
    return {
      nama,
      kategori: '',
      deskripsi: 'Fasilitas bersama yang tersedia untuk seluruh penghuni KostRumahKu.',
      fotos: [fallbackFoto(nama)],
      jam: '',
      lokasi: '',
      status: '',
    };
  }

  const nama = String(
    item?.['nama-fasilitas'] ??
    item?.namaFasilitas ??
    item?.nama ??
    item?.judul ??
    item?.title ??
    `Fasilitas ${idx + 1}`
  ).trim();

  const kategori = String(
    item?.kategori ??
    item?.['kategori-fasilitas'] ??
    item?.jenis ??
    item?.tipe ??
    ''
  ).trim();

  const deskripsi = String(
    item?.deskripsi ??
    item?.keterangan ??
    item?.detail ??
    item?.isi ??
    ''
  ).trim();

  const jam = String(
    item?.['jam-operasional'] ??
    item?.jamOperasional ??
    item?.jam ??
    item?.waktu ??
    ''
  ).trim();

  const lokasiRaw =
    item?.lokasi ??
    item?.area ??
    (item?.lantai ? `Lantai ${item.lantai}` : '');
  const lokasi = String(lokasiRaw ?? '').trim();

  const status = String(item?.status ?? item?.kondisi ?? '').trim();

  return {
    nama,
    kategori,
    deskripsi: deskripsi || 'Fasilitas bersama yang bersih dan terawat untuk kenyamanan penghuni KostRumahKu.',
    fotos: ekstrakSemuaFoto(item, nama),
    jam,
    lokasi,
    status,
  };
}

function labelStatus(status) {
  const s = String(status ?? '').trim().toLowerCase();
  if (!s) return null;
  if (/(aktif|tersedia|baik|normal|buka|ready|ok)/.test(s)) {
    return { teks: status, cls: 'bg-green-100 text-green-800' };
  }
  if (/(perbaikan|maintenance|renovasi|tutup sementara)/.test(s)) {
    return { teks: status, cls: 'bg-amber-100 text-amber-800' };
  }
  if (/(rusak|tidak tersedia|nonaktif|tutup)/.test(s)) {
    return { teks: status, cls: 'bg-red-100 text-red-700' };
  }
  return { teks: status, cls: 'bg-[var(--color-cream)] text-[var(--color-primary)]' };
}

function renderModalFoto() {
  const img = $('dlg-f-img');
  const prev = $('dlg-f-prev');
  const next = $('dlg-f-next');
  const counter = $('dlg-f-counter');
  const total = dlgFotos.length;
  const src = dlgFotos[dlgIdx] ?? '/public/img/halaman.webp';

  img.src = src;
  img.onerror = () => {
    if (!img.src.endsWith('/public/img/halaman.webp')) img.src = '/public/img/halaman.webp';
  };

  const multi = total > 1;
  prev.classList.toggle('hidden', !multi);
  prev.classList.toggle('flex', multi);
  next.classList.toggle('hidden', !multi);
  next.classList.toggle('flex', multi);
  counter.classList.toggle('hidden', !multi);
  if (multi) counter.textContent = `${dlgIdx + 1} / ${total}`;
}

function bukaDetailFasilitas(f) {
  $('dlg-f-judul').textContent = f.nama;

  const katEl = $('dlg-f-kategori');
  if (f.kategori) {
    katEl.textContent = f.kategori;
    katEl.classList.remove('hidden');
  } else {
    katEl.classList.add('hidden');
  }

  dlgFotos = f.fotos;
  dlgIdx = 0;
  renderModalFoto();

  const metaEl = $('dlg-f-meta');
  metaEl.replaceChildren();
  const chips = [
    f.lokasi ? { teks: f.lokasi, cls: 'bg-[var(--color-cream)] text-[var(--color-primary)]' } : null,
    f.jam ? { teks: f.jam, cls: 'bg-[var(--color-cream)] text-[var(--color-primary)]' } : null,
    labelStatus(f.status),
  ].filter(Boolean);

  if (chips.length > 0) {
    chips.forEach((c) => {
      const span = document.createElement('span');
      span.className = `inline-flex h-7 items-center rounded-full px-3 text-xs font-semibold capitalize ${c.cls}`;
      span.textContent = c.teks;
      metaEl.append(span);
    });
    metaEl.classList.remove('hidden');
    metaEl.classList.add('flex');
  } else {
    metaEl.classList.add('hidden');
    metaEl.classList.remove('flex');
  }

  $('dlg-f-desc').textContent = f.deskripsi;
  $('dlg-fasilitas').showModal();
}

function buatKartuFasilitas(f) {
  const card = document.createElement('article');
  card.className = 'penghuni-tap group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[var(--color-primary)]/12 bg-[var(--color-surface)] shadow-sm transition-all duration-200 ease-out active:scale-[0.985] hover:-translate-y-0.5 hover:border-[var(--color-primary)]/30 hover:shadow-md';
  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  card.setAttribute('aria-label', `Lihat detail ${f.nama}`);

  const buka = () => bukaDetailFasilitas(f);
  card.addEventListener('click', buka);
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      buka();
    }
  });

  const media = document.createElement('div');
  media.className = 'relative h-44 w-full overflow-hidden bg-[var(--color-cream)]';

  const img = document.createElement('img');
  img.src = f.fotos[0];
  img.alt = f.nama;
  img.loading = 'lazy';
  img.className = 'h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]';
  img.addEventListener('error', () => {
    const fb = fallbackFoto(f.nama);
    if (!img.src.endsWith(fb)) img.src = fb;
  });
  media.append(img);

  if (f.kategori) {
    const katBadge = document.createElement('span');
    katBadge.className = 'absolute left-3 top-3 inline-flex h-6 items-center rounded-full bg-[var(--color-cream)]/95 px-3 text-[11px] font-semibold capitalize text-[var(--color-primary)] shadow-xs backdrop-blur-[2px]';
    katBadge.textContent = f.kategori;
    media.append(katBadge);
  }

  const stInfo = labelStatus(f.status);
  if (stInfo) {
    const stBadge = document.createElement('span');
    stBadge.className = `absolute bottom-3 left-3 inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-semibold capitalize shadow-xs ${stInfo.cls}`;
    stBadge.textContent = stInfo.teks;
    media.append(stBadge);
  }

  if (f.fotos.length > 1) {
    const fotoCount = document.createElement('span');
    fotoCount.className = 'absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-0.5 text-[11px] font-medium text-white';
    fotoCount.textContent = `${f.fotos.length} foto`;
    media.append(fotoCount);
  }

  const body = document.createElement('div');
  body.className = 'flex flex-1 flex-col justify-between p-5';

  const top = document.createElement('div');
  const title = document.createElement('h3');
  title.className = 'font-[family-name:var(--font-heading)] text-lg font-semibold leading-snug text-[var(--color-ink)] transition-colors group-hover:text-[var(--color-primary)]';
  title.textContent = f.nama;

  const desc = document.createElement('p');
  desc.className = 'mt-1.5 line-clamp-3 text-sm leading-relaxed text-[var(--color-muted)]';
  desc.textContent = f.deskripsi;

  top.append(title, desc);

  const footer = document.createElement('div');
  footer.className = 'mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-primary)]/10 pt-3 text-xs';

  const metaWrap = document.createElement('div');
  metaWrap.className = 'flex flex-wrap items-center gap-1.5 text-[var(--color-muted)]';
  if (f.lokasi) {
    const chip = document.createElement('span');
    chip.className = 'rounded-full bg-[var(--color-cream)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-primary)]';
    chip.textContent = f.lokasi;
    metaWrap.append(chip);
  }
  if (f.jam) {
    const chip = document.createElement('span');
    chip.className = 'rounded-full bg-[var(--color-cream)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-primary)]';
    chip.textContent = f.jam;
    metaWrap.append(chip);
  }

  const lihat = document.createElement('span');
  lihat.className = 'ml-auto font-semibold text-[var(--color-primary)] transition-colors group-hover:text-[var(--color-primary-dark)]';
  lihat.textContent = 'Lihat Detail →';

  footer.append(metaWrap, lihat);
  body.append(top, footer);
  card.append(media, body);
  return card;
}

function perbaruiFilterKategori(animate = true) {
  const wrap = $('filter-wrap');
  let aktifBtn = null;
  wrap.querySelectorAll('[data-kat]').forEach((btn) => {
    const aktif = btn.dataset.kat === kategoriAktif;
    if (aktif) aktifBtn = btn;
    btn.setAttribute('aria-selected', aktif ? 'true' : 'false');
    btn.className = aktif
      ? 'penghuni-tap relative z-10 inline-flex h-8 shrink-0 cursor-pointer items-center rounded-full bg-transparent px-4 text-xs font-semibold capitalize text-[var(--color-cream)] transition-colors duration-200 active:scale-95'
      : 'penghuni-tap relative z-10 inline-flex h-8 shrink-0 cursor-pointer items-center rounded-full bg-transparent px-4 text-xs font-medium capitalize text-[var(--color-primary)]/80 transition-colors duration-200 hover:text-[var(--color-primary)] active:scale-95';
  });
  filterPill?.moveTo(aktifBtn, { animate });
}

function renderFilterKategori() {
  const scrollWrap = $('filter-scroll');
  const wrap = $('filter-wrap');
  const kategoriUnik = [...new Set(semuaFasilitas.map((f) => f.kategori).filter(Boolean))];
  if (kategoriUnik.length <= 1) {
    scrollWrap?.classList.add('hidden');
    return;
  }

  const tabs = [{ key: 'semua', label: 'Semua' }, ...kategoriUnik.map((k) => ({ key: k.toLowerCase(), label: k }))];
  wrap.replaceChildren(...tabs.map((t) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.kat = t.key;
    btn.setAttribute('role', 'tab');
    btn.textContent = t.label;
    btn.addEventListener('click', () => {
      if (kategoriAktif === t.key) return;
      kategoriAktif = t.key;
      perbaruiFilterKategori(true);
      renderGrid();
    });
    return btn;
  }));

  scrollWrap?.classList.remove('hidden');
  filterPill = pasangSlidingPill(wrap, {
    itemSelector: '[data-kat]',
    pillClass: 'rounded-full bg-[var(--color-primary)] shadow-xs',
  });
  perbaruiFilterKategori(false);
}

function renderGrid() {
  const grid = $('fasilitas-grid');
  const kosong = $('fasilitas-kosong');
  const jumlahEl = $('fasilitas-jumlah');
  const kata = ($('cari-fasilitas')?.value ?? '').trim().toLowerCase();

  const tersaring = semuaFasilitas.filter((f) => {
    if (kategoriAktif !== 'semua' && f.kategori.toLowerCase() !== kategoriAktif) return false;
    if (!kata) return true;
    return `${f.nama} ${f.kategori} ${f.deskripsi} ${f.lokasi} ${f.jam}`.toLowerCase().includes(kata);
  });

  if (jumlahEl) jumlahEl.textContent = `${tersaring.length} fasilitas`;

  if (tersaring.length === 0) {
    grid.classList.add('hidden');
    grid.classList.remove('grid');
    $('fasilitas-kosong-judul').textContent = semuaFasilitas.length === 0
      ? 'Belum Ada Data Fasilitas'
      : 'Fasilitas Tidak Ditemukan';
    $('fasilitas-kosong-sub').textContent = semuaFasilitas.length === 0
      ? 'Data fasilitas kost belum tersedia saat ini. Hubungi pengelola bila membutuhkan informasi tambahan.'
      : 'Coba ubah kata kunci pencarian atau pilih kategori lain.';
    kosong.classList.remove('hidden');
    return;
  }

  kosong.classList.add('hidden');
  grid.replaceChildren(...tersaring.map((f, idx) => {
    const card = buatKartuFasilitas(f);
    card.classList.add('reveal-card');
    card.style.setProperty('--reveal-delay', `${Math.min(idx, 8) * 55}ms`);
    return card;
  }));
  grid.classList.remove('hidden');
  grid.classList.add('grid');
}

async function muatFasilitas() {
  const skeleton = $('fasilitas-skeleton');
  const errorBox = $('fasilitas-error');
  const grid = $('fasilitas-grid');
  const kosong = $('fasilitas-kosong');

  errorBox.classList.add('hidden');
  kosong.classList.add('hidden');
  grid.classList.add('hidden');
  grid.classList.remove('grid');
  skeleton.classList.remove('hidden');

  try {
    const rawList = await getFasilitasKostPublik();
    semuaFasilitas = rawList.map(normalisasiFasilitas);
    skeleton.classList.add('hidden');
    renderFilterKategori();
    renderGrid();
  } catch (err) {
    skeleton.classList.add('hidden');
    $('fasilitas-error-teks').textContent = err.message;
    errorBox.classList.remove('hidden');
  }
}

function init() {
  mountPenghuniNav({
    sidebarEl: $('sidebar'),
    bottomEl:  $('bottom-nav'),
    active:    'fasilitas',
    onLogout:  logout,
  });
  $('logout-mobile').addEventListener('click', () => void konfirmasiKeluar(logout));
  pasangDialog($('dlg-fasilitas'));

  $('dlg-f-prev')?.addEventListener('click', () => {
    if (dlgFotos.length < 2) return;
    dlgIdx = (dlgIdx - 1 + dlgFotos.length) % dlgFotos.length;
    renderModalFoto();
  });
  $('dlg-f-next')?.addEventListener('click', () => {
    if (dlgFotos.length < 2) return;
    dlgIdx = (dlgIdx + 1) % dlgFotos.length;
    renderModalFoto();
  });

  $('cari-fasilitas')?.addEventListener('input', renderGrid);
  $('btn-coba-lagi')?.addEventListener('click', muatFasilitas);

  muatFasilitas();
}

const sesi = requireRole('penyewa');
if (sesi) init();
