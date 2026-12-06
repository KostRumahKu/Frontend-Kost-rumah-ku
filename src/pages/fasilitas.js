// Logic for pages/fasilitas.html — Halaman Fasilitas Kost Publik (GET /api/public/fasilitas-kost)
import { mountNavbar } from '../components/navbar.js';
import { landingNavItems, mountMobileBottomNav } from '../components/mobile-bottom-nav.js';
import { getFasilitasKostPublik } from '../services/public-service.js';
import { $, pasangDialog } from '../utils/dom.js';
import { pasangSlidingPill } from '../utils/sliding-pill.js';

mountNavbar({
  topEl: $('top-nav'),
  active: 'fasilitas',
  actions: [
    { label: 'Masuk', href: '/auth/penyewa-login', solid: true },
  ],
});

mountMobileBottomNav({
  rootEl: $('bottom-nav'),
  variant: 'landing',
  items: landingNavItems,
  active: 'fasilitas',
});

const dlg = $('dlg-fasilitas');
pasangDialog(dlg);

let semuaFasilitas = [];
let kategoriAktif = 'semua';
let filterPill = null;
let dlgFotos = [];
let dlgIdx = 0;

function fallbackFoto(nama) {
  const s = String(nama ?? '').toLowerCase();
  if (s.includes('dapur') || s.includes('kitchen') || s.includes('masak') || s.includes('pantry')) return '/public/img/dapur.webp';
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
      deskripsi: 'Fasilitas tersedia untuk seluruh penyewa KostRumahKu.',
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
    deskripsi: deskripsi || 'Fasilitas bersama yang bersih dan terawat untuk kenyamanan penyewa KostRumahKu.',
    fotos: ekstrakSemuaFoto(item, nama),
    jam,
    lokasi,
    status,
  };
}

function labelStatus(status) {
  const s = String(status ?? '').trim().toLowerCase();
  if (!s) return null;
  if (['perbaikan', 'rusak', 'nonaktif', 'tidak-tersedia', 'maintenance'].includes(s)) {
    return { teks: status, cls: 'bg-amber-100 text-amber-900' };
  }
  return { teks: status, cls: 'bg-green-100 text-green-900' };
}

function renderModalFoto() {
  const img = $('dlg-f-img');
  const prev = $('dlg-f-prev');
  const next = $('dlg-f-next');
  const counter = $('dlg-f-counter');

  img.src = dlgFotos[dlgIdx] ?? '/public/img/halaman.webp';
  img.onerror = () => {
    if (!img.src.endsWith('/public/img/halaman.webp')) img.src = '/public/img/halaman.webp';
  };

  const multi = dlgFotos.length > 1;
  [prev, next].forEach((btn) => {
    btn.classList.toggle('hidden', !multi);
    btn.classList.toggle('flex', multi);
  });
  counter.classList.toggle('hidden', !multi);
  if (multi) counter.textContent = `${dlgIdx + 1}/${dlgFotos.length}`;
}

$('dlg-f-prev').addEventListener('click', () => {
  if (dlgFotos.length <= 1) return;
  dlgIdx = (dlgIdx - 1 + dlgFotos.length) % dlgFotos.length;
  renderModalFoto();
});

$('dlg-f-next').addEventListener('click', () => {
  if (dlgFotos.length <= 1) return;
  dlgIdx = (dlgIdx + 1) % dlgFotos.length;
  renderModalFoto();
});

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
  dlg.showModal();
}

function buatKartuFasilitas(f) {
  const card = document.createElement('article');
  card.className = 'group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[var(--color-primary)]/12 bg-[var(--color-surface)] shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-[var(--color-primary)]/30 hover:shadow-md';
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

  // Foto atas
  const media = document.createElement('div');
  media.className = 'relative h-48 w-full overflow-hidden bg-[var(--color-cream)]';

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

  // Isi kartu
  const body = document.createElement('div');
  body.className = 'flex flex-1 flex-col justify-between p-5';

  const top = document.createElement('div');
  const title = document.createElement('h2');
  title.className = 'font-[family-name:var(--font-heading)] text-lg font-semibold leading-snug text-[var(--color-primary)]';
  title.textContent = f.nama;

  const desc = document.createElement('p');
  desc.className = 'mt-2 line-clamp-3 text-sm leading-relaxed text-[var(--color-muted)]';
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
      ? 'penyewa-tap relative z-10 inline-flex h-8 shrink-0 cursor-pointer items-center rounded-full bg-transparent px-4 text-xs font-semibold capitalize text-[var(--color-cream)] transition-colors duration-200 active:scale-95'
      : 'penyewa-tap relative z-10 inline-flex h-8 shrink-0 cursor-pointer items-center rounded-full bg-transparent px-4 text-xs font-medium capitalize text-[var(--color-primary)]/80 transition-colors duration-200 hover:text-[var(--color-primary)] active:scale-95';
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

  const tabs = [{ key: 'semua', label: 'Semua Fasilitas' }, ...kategoriUnik.map((k) => ({ key: k.toLowerCase(), label: k }))];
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

  const tersaring = kategoriAktif === 'semua'
    ? semuaFasilitas
    : semuaFasilitas.filter((f) => f.kategori.toLowerCase() === kategoriAktif);

  if (tersaring.length === 0) {
    grid.classList.add('hidden');
    grid.classList.remove('grid');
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

$('btn-coba-lagi').addEventListener('click', muatFasilitas);

muatFasilitas();
