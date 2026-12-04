import { mountPenghuniNav } from '../../components/penghuni-nav.js';
import { requireRole, logout } from '../../utils/auth-guard.js';
import { konfirmasiKeluar } from '../../utils/confirm-dialog.js';
import { formatTanggal } from '../../utils/format.js';
import { $, urlAman, pasangDialog } from '../../utils/dom.js';
import { pasangSlidingPill } from '../../utils/sliding-pill.js';
import { getPengumuman } from '../../services/penyewa-service.js';

let daftarPengumuman = [];
let filterAktif = 'aktif';
let tabPill = null;

const KATEGORI_STYLE = {
  pemeliharaan: 'bg-amber-100 text-amber-900',
  pembayaran:   'bg-green-100 text-green-900',
  keamanan:     'bg-red-100 text-red-800',
  peraturan:    'bg-blue-100 text-blue-900',
  penting:      'bg-red-100 text-red-800',
  umum:         'bg-[var(--color-cream)] text-[var(--color-primary)]',
};

function deteksiKategori(item) {
  const eksplisit = String(item?.kategori ?? item?.jenis ?? item?.tipe ?? '').trim();
  if (eksplisit) {
    const key = eksplisit.toLowerCase();
    const cls = Object.entries(KATEGORI_STYLE).find(([k]) => key.includes(k))?.[1] ?? KATEGORI_STYLE.umum;
    return { label: eksplisit, cls };
  }

  const teks = `${item?.judul ?? ''} ${item?.pesan ?? ''}`.toLowerCase();
  if (/(air|listrik|wifi|wi-fi|perbaikan|maintenance|pemeliharaan|bersih|renovasi|mat[ai] lampu)/.test(teks)) {
    return { label: 'Pemeliharaan', cls: KATEGORI_STYLE.pemeliharaan };
  }
  if (/(tagihan|bayar|pembayaran|sewa|rekening|jatuh tempo|lunas|diskon)/.test(teks)) {
    return { label: 'Pembayaran', cls: KATEGORI_STYLE.pembayaran };
  }
  if (/(keamanan|gerbang|kunci|cctv|tamu|parkir|darurat)/.test(teks)) {
    return { label: 'Keamanan', cls: KATEGORI_STYLE.keamanan };
  }
  if (/(peraturan|tata tertib|aturan|larangan|himbauan|imbauan)/.test(teks)) {
    return { label: 'Peraturan', cls: KATEGORI_STYLE.peraturan };
  }
  if (/(penting|segera|urgent|perhatian)/.test(teks)) {
    return { label: 'Penting', cls: KATEGORI_STYLE.penting };
  }
  return { label: 'Info Kost', cls: KATEGORI_STYLE.umum };
}

function formatTanggalRingkas(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

function formatWaktuRelatif(iso) {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const diffHari = Math.floor((Date.now() - t) / (1000 * 60 * 60 * 24));
  if (diffHari < 0) return '';
  if (diffHari === 0) return 'Hari ini';
  if (diffHari === 1) return 'Kemarin';
  if (diffHari <= 7) return `${diffHari} hari lalu`;
  return '';
}

function apakahBaru(iso) {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return false;
  const selisihHari = (Date.now() - t) / (1000 * 60 * 60 * 24);
  return selisihHari >= 0 && selisihHari <= 3;
}

function extractList(data) {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== 'object') return [];
  for (const k of ['pengumuman', 'daftar', 'items', 'list', 'data']) {
    if (Array.isArray(data[k])) return data[k];
  }
  return [];
}

function bukaDetail(item) {
  const kat = deteksiKategori(item);
  const tgl = item['dibuat-pada'] ?? item.createdAt ?? item.tanggal;

  const katEl = $('dlg-kategori');
  katEl.textContent = kat.label;
  katEl.className = `inline-flex h-6 items-center rounded-full px-3 text-[11px] font-semibold capitalize ${kat.cls}`;

  $('dlg-tanggal').textContent = formatTanggal(tgl) || formatTanggalRingkas(tgl);
  $('dlg-judul').textContent   = item.judul ?? 'Pengumuman';
  $('dlg-isi').textContent     = item.pesan ?? item.isi ?? item.deskripsi ?? '-';

  const pengirim = item.pengirim ?? item.penulis ?? item['dibuat-oleh'] ?? 'Pengelola KostRumahKu';
  $('dlg-pengirim').textContent = typeof pengirim === 'string'
    ? `Dari: ${pengirim}`
    : `Dari: ${pengirim?.['nama-lengkap'] ?? pengirim?.nama ?? 'Pengelola KostRumahKu'}`;

  const imgUrl = urlAman(item.gambar ?? item.foto);
  const imgLink = $('dlg-gambar-link');
  const imgEl   = $('dlg-gambar');
  if (imgUrl) {
    imgEl.src = imgUrl;
    imgEl.alt = `Lampiran: ${item.judul ?? 'Pengumuman'}`;
    imgLink.href = imgUrl;
    imgLink.classList.remove('hidden');
    imgLink.classList.add('block');
    imgEl.onerror = () => {
      imgLink.classList.add('hidden');
      imgLink.classList.remove('block');
    };
  } else {
    imgEl.removeAttribute('src');
    imgLink.classList.add('hidden');
    imgLink.classList.remove('block');
  }

  $('dlg-pengumuman-detail').showModal();
}

function buatKartuHighlight(item) {
  const kat = deteksiKategori(item);
  const tgl = item['dibuat-pada'] ?? item.createdAt ?? item.tanggal;
  const imgUrl = urlAman(item.gambar ?? item.foto);
  const relatif = formatWaktuRelatif(tgl);

  const card = document.createElement('article');
  card.className = 'penghuni-tap reveal-card group cursor-pointer overflow-hidden rounded-2xl border border-[var(--color-primary)]/20 bg-[var(--color-surface)] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--color-primary)]/40 hover:shadow-md active:scale-[0.99]';
  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  card.setAttribute('aria-label', `Baca pengumuman terbaru ${item.judul ?? ''}`);

  const buka = () => bukaDetail(item);
  card.addEventListener('click', buka);
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      buka();
    }
  });

  const grid = document.createElement('div');
  grid.className = imgUrl ? 'grid md:grid-cols-12' : 'block';

  if (imgUrl) {
    const media = document.createElement('div');
    media.className = 'h-52 overflow-hidden bg-[var(--color-cream)] md:col-span-5 md:h-full md:min-h-[14rem]';
    const img = document.createElement('img');
    img.src = imgUrl;
    img.alt = item.judul ?? 'Lampiran pengumuman terbaru';
    img.className = 'h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]';
    img.addEventListener('error', () => {
      media.remove();
      grid.className = 'block';
    });
    media.append(img);
    grid.append(media);
  }

  const body = document.createElement('div');
  body.className = imgUrl ? 'flex flex-col justify-between p-5 sm:p-6 md:col-span-7' : 'flex flex-col justify-between p-5 sm:p-6';

  const topMeta = document.createElement('div');
  topMeta.className = 'flex flex-wrap items-center justify-between gap-2';

  const badges = document.createElement('div');
  badges.className = 'flex flex-wrap items-center gap-1.5';

  const pinBadge = document.createElement('span');
  pinBadge.className = 'inline-flex h-6 items-center gap-1 rounded-full bg-[var(--color-primary)] px-3 text-[11px] font-semibold text-[var(--color-cream)]';
  pinBadge.textContent = 'Terbaru';

  const katBadge = document.createElement('span');
  katBadge.className = `inline-flex h-6 items-center rounded-full px-3 text-[11px] font-semibold capitalize ${kat.cls}`;
  katBadge.textContent = kat.label;

  badges.append(pinBadge, katBadge);

  const waktu = document.createElement('time');
  waktu.className = 'text-xs font-medium text-[var(--color-muted)]';
  if (tgl) waktu.dateTime = tgl;
  waktu.textContent = relatif ? `${relatif} • ${formatTanggalRingkas(tgl)}` : formatTanggalRingkas(tgl);

  topMeta.append(badges, waktu);

  const judul = document.createElement('h2');
  judul.className = 'mt-3 font-[family-name:var(--font-heading)] text-xl font-semibold leading-snug text-[var(--color-primary)] transition-colors group-hover:text-[var(--color-primary-dark)] sm:text-2xl';
  judul.textContent = item.judul ?? 'Pengumuman';

  const isi = document.createElement('p');
  isi.className = 'mt-2 line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-[var(--color-muted)]';
  isi.textContent = item.pesan ?? item.isi ?? item.deskripsi ?? '-';

  const footer = document.createElement('div');
  footer.className = 'mt-5 flex items-center justify-between gap-3 border-t border-[var(--color-primary)]/10 pt-3.5 text-xs';

  const sumber = document.createElement('span');
  sumber.className = 'text-[var(--color-muted)]';
  sumber.textContent = 'Pengelola KostRumahKu';

  const cta = document.createElement('span');
  cta.className = 'inline-flex items-center gap-1 rounded-lg bg-[var(--color-cream)] px-3 py-1.5 font-semibold text-[var(--color-primary)] transition-colors group-hover:bg-[var(--color-primary)] group-hover:text-[var(--color-cream)]';
  cta.textContent = 'Baca Selengkapnya →';

  footer.append(sumber, cta);
  body.append(topMeta, judul, isi, footer);
  grid.append(body);
  card.append(grid);
  return card;
}

function buatKartu(item, idx = 0) {
  const kat = deteksiKategori(item);
  const tgl = item['dibuat-pada'] ?? item.createdAt ?? item.tanggal;
  const imgUrl = urlAman(item.gambar ?? item.foto);
  const baru = apakahBaru(tgl);
  const relatif = formatWaktuRelatif(tgl);

  const card = document.createElement('article');
  card.className = 'penghuni-tap reveal-card group flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-[var(--color-primary)]/12 bg-[var(--color-surface)] shadow-sm transition-all duration-200 ease-out active:scale-[0.985] hover:-translate-y-0.5 hover:border-[var(--color-primary)]/30 hover:shadow-md';
  card.style.setProperty('--reveal-delay', `${Math.min(idx, 8) * 50}ms`);
  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  card.setAttribute('aria-label', `Baca pengumuman ${item.judul ?? ''}`);

  const buka = () => bukaDetail(item);
  card.addEventListener('click', buka);
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      buka();
    }
  });

  // Gambar header opsional bila pengumuman melampirkan gambar
  if (imgUrl) {
    const media = document.createElement('div');
    media.className = 'h-44 w-full overflow-hidden border-b border-[var(--color-primary)]/10 bg-[var(--color-cream)]';
    const img = document.createElement('img');
    img.src = imgUrl;
    img.alt = item.judul ?? 'Gambar pengumuman';
    img.loading = 'lazy';
    img.className = 'h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]';
    img.addEventListener('error', () => media.remove());
    media.append(img);
    card.append(media);
  }

  const body = document.createElement('div');
  body.className = 'flex flex-1 flex-col justify-between p-5';

  // Baris atas: Kategori + Baru + Tanggal
  const meta = document.createElement('div');
  meta.className = 'flex flex-wrap items-center justify-between gap-2';

  const badgeGroup = document.createElement('div');
  badgeGroup.className = 'flex flex-wrap items-center gap-1.5';

  const katBadge = document.createElement('span');
  katBadge.className = `inline-flex h-6 items-center rounded-full px-3 text-[11px] font-semibold capitalize ${kat.cls}`;
  katBadge.textContent = kat.label;
  badgeGroup.append(katBadge);

  if (baru) {
    const newBadge = document.createElement('span');
    newBadge.className = 'inline-flex h-6 items-center rounded-full bg-[var(--color-primary)] px-2.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--color-cream)]';
    newBadge.textContent = 'Baru';
    badgeGroup.append(newBadge);
  }

  const dateEl = document.createElement('time');
  dateEl.className = 'inline-flex items-center gap-1 text-xs text-[var(--color-muted)]';
  if (tgl) dateEl.dateTime = tgl;
  dateEl.innerHTML = '<svg class="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" /></svg>';
  const dateText = document.createElement('span');
  dateText.textContent = relatif || formatTanggalRingkas(tgl);
  dateEl.append(dateText);

  meta.append(badgeGroup, dateEl);

  // Judul & isi ringkas
  const judul = document.createElement('h2');
  judul.className = 'mt-3 font-[family-name:var(--font-heading)] text-lg font-semibold leading-snug text-[var(--color-primary)] transition-colors group-hover:text-[var(--color-primary-dark)]';
  judul.textContent = item.judul ?? 'Pengumuman';

  const isi = document.createElement('p');
  isi.className = 'mt-2 line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-[var(--color-muted)]';
  isi.textContent = item.pesan ?? item.isi ?? item.deskripsi ?? '-';

  const top = document.createElement('div');
  top.append(meta, judul, isi);

  // Footer kartu
  const footer = document.createElement('div');
  footer.className = 'mt-4 flex items-center justify-between gap-2 border-t border-[var(--color-primary)]/10 pt-3 text-xs';

  const statusLabel = document.createElement('span');
  statusLabel.className = 'text-[var(--color-muted)]';
  statusLabel.textContent = filterAktif === 'riwayat' ? 'Arsip Pengumuman' : 'Pengelola Kost';

  const cta = document.createElement('span');
  cta.className = 'font-semibold text-[var(--color-primary)] transition-colors group-hover:text-[var(--color-primary-dark)]';
  cta.textContent = 'Baca Selengkapnya →';

  footer.append(statusLabel, cta);
  body.append(top, footer);
  card.append(body);
  return card;
}

function renderDaftar() {
  const highlightEl = $('pengumuman-highlight');
  const listEl      = $('pengumuman-list');
  const kosongEl    = $('pengumuman-kosong');
  const jumlahEl    = $('jumlah-pengumuman');
  const kata        = $('cari-pengumuman').value.trim().toLowerCase();

  const tersaring = daftarPengumuman.filter((item) => {
    if (!kata) return true;
    const kat = deteksiKategori(item).label;
    const gabungan = `${item.judul ?? ''} ${item.pesan ?? item.isi ?? ''} ${kat}`.toLowerCase();
    return gabungan.includes(kata);
  });

  jumlahEl.textContent = `${tersaring.length} pengumuman`;

  if (tersaring.length === 0) {
    highlightEl?.classList.add('hidden');
    highlightEl?.replaceChildren();
    listEl.classList.add('hidden');
    listEl.classList.remove('grid');
    $('kosong-judul').textContent = kata ? 'Pengumuman Tidak Ditemukan' : 'Belum Ada Pengumuman';
    $('kosong-sub').textContent = kata
      ? `Tidak ada pengumuman yang cocok dengan kata kunci "${kata}".`
      : (filterAktif === 'riwayat'
        ? 'Belum ada riwayat pengumuman yang tersimpan.'
        : 'Belum ada pengumuman aktif dari pengelola kost saat ini.');
    kosongEl.classList.remove('hidden');
    return;
  }

  kosongEl.classList.add('hidden');

  const tampilHighlight = Boolean(highlightEl) && !kata && filterAktif !== 'riwayat';
  if (tampilHighlight) {
    highlightEl.replaceChildren(buatKartuHighlight(tersaring[0]));
    highlightEl.classList.remove('hidden');

    const sisa = tersaring.slice(1);
    if (sisa.length > 0) {
      listEl.replaceChildren(...sisa.map((item, idx) => buatKartu(item, idx)));
      listEl.classList.remove('hidden');
      listEl.classList.add('grid');
    } else {
      listEl.replaceChildren();
      listEl.classList.add('hidden');
      listEl.classList.remove('grid');
    }
  } else {
    highlightEl?.classList.add('hidden');
    highlightEl?.replaceChildren();
    listEl.replaceChildren(...tersaring.map((item, idx) => buatKartu(item, idx)));
    listEl.classList.remove('hidden');
    listEl.classList.add('grid');
  }
}

function perbaruiTabAktif(animate = true) {
  let aktifBtn = null;
  document.querySelectorAll('#filter-tabs [data-filter]').forEach((btn) => {
    const aktif = btn.dataset.filter === filterAktif;
    if (aktif) aktifBtn = btn;
    btn.setAttribute('aria-selected', aktif ? 'true' : 'false');
    btn.className = aktif
      ? 'penghuni-tap relative z-10 inline-flex h-8 cursor-pointer items-center justify-center rounded-full bg-transparent px-4 text-xs font-semibold text-[var(--color-cream)] transition-colors duration-200 active:scale-95'
      : 'penghuni-tap relative z-10 inline-flex h-8 cursor-pointer items-center justify-center rounded-full bg-transparent px-4 text-xs font-medium text-[var(--color-primary)]/80 transition-colors duration-200 active:scale-95 hover:text-[var(--color-primary)]';
  });
  tabPill?.moveTo(aktifBtn, { animate });
}

async function muatPengumuman() {
  const skeleton = $('pengumuman-skeleton');
  const listEl   = $('pengumuman-list');
  const kosongEl = $('pengumuman-kosong');
  const errorBox = $('page-error');

  errorBox.classList.add('hidden');
  kosongEl.classList.add('hidden');
  $('pengumuman-highlight')?.classList.add('hidden');
  listEl.classList.add('hidden');
  listEl.classList.remove('grid');
  skeleton.classList.remove('hidden');

  try {
    const data = await getPengumuman(filterAktif || undefined);
    const list = extractList(data);
    daftarPengumuman = [...list].sort(
      (a, b) => new Date(b['dibuat-pada'] ?? b.createdAt ?? 0) - new Date(a['dibuat-pada'] ?? a.createdAt ?? 0)
    );
    skeleton.classList.add('hidden');
    renderDaftar();
  } catch (err) {
    skeleton.classList.add('hidden');
    $('page-error-teks').textContent = err.message;
    errorBox.classList.remove('hidden');
  }
}

function init() {
  mountPenghuniNav({
    sidebarEl: $('sidebar'),
    bottomEl:  $('bottom-nav'),
    active:    'pengumuman',
    onLogout:  logout,
  });
  $('logout-mobile').addEventListener('click', () => void konfirmasiKeluar(logout));
  pasangDialog($('dlg-pengumuman-detail'));

  tabPill = pasangSlidingPill($('filter-tabs'), {
    itemSelector: '[data-filter]',
    pillClass: 'rounded-full bg-[var(--color-primary)] shadow-xs',
  });
  perbaruiTabAktif(false);

  document.querySelectorAll('#filter-tabs [data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (filterAktif === btn.dataset.filter) return;
      filterAktif = btn.dataset.filter;
      perbaruiTabAktif(true);
      muatPengumuman();
    });
  });

  $('cari-pengumuman').addEventListener('input', renderDaftar);
  $('btn-coba-lagi').addEventListener('click', muatPengumuman);

  muatPengumuman();
}

const sesi = requireRole('penyewa');
if (sesi) init();
