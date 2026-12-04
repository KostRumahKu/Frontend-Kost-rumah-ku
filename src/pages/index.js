// Logic for pages/index.html (landing page + section testimoni interaktif)
import { mountNavbar } from '../components/navbar.js';
import { landingNavItems, mountMobileBottomNav } from '../components/mobile-bottom-nav.js';
import { getReviewPublik } from '../services/public-service.js';
import { $, urlAman, pasangDialog } from '../utils/dom.js';
import { pasangSlidingPill } from '../utils/sliding-pill.js';
import { pasangGeserCarousel, gulirCarouselKeIndex } from '../utils/carousel-drag.js';

mountNavbar({
  topEl: $('top-nav'),
  active: 'beranda',
  actions: [
    { label: 'Masuk', href: '/auth/login', solid: true },
  ],
});

mountMobileBottomNav({
  rootEl: $('bottom-nav'),
  variant: 'landing',
  items: landingNavItems,
  active: 'beranda',
});

// Smooth scroll untuk tombol "Lihat Testimoni" & klik Beranda saat sudah berada di halaman /
function pasangScrollSpy() {
  const secTestimoni = $('testimoni');
  if (!secTestimoni) return;

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[data-nav-id="beranda"], a[data-scroll-testimoni]');
    if (!link) return;
    if (link.hasAttribute('data-scroll-testimoni')) {
      e.preventDefault();
      secTestimoni.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.history.replaceState(null, '', '#testimoni');
    } else if (link.dataset.navId === 'beranda') {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      window.history.replaceState(null, '', '/');
    }
  });
}

// ── 1. Slideshow Otomatis Background Hero (interval 5 detik, looping) ─────────
const HERO_SLIDES = [
  { src: '/public/img/halaman.webp', label: 'Halaman Asri',  alt: 'Halaman KostRumahKu yang hijau dan asri' },
  { src: '/public/img/kamar.webp',   label: 'Kamar Nyaman',  alt: 'Kamar tidur KostRumahKu yang nyaman dan bersih' },
  { src: '/public/img/living.webp',  label: 'Ruang Santai',  alt: 'Ruang santai bersama KostRumahKu' },
  { src: '/public/img/kolam.webp',   label: 'Area Kolam',    alt: 'Area kolam KostRumahKu' },
  { src: '/public/img/gym.webp',     label: 'Fasilitas Gym', alt: 'Fasilitas gym KostRumahKu' },
];

const INTERVAL_MS = 5000;

function initHeroSlideshow() {
  const layerA    = $('hero-img');
  const layerB    = $('hero-img-next');
  const captionEl = $('hero-caption');
  if (!layerA || !layerB) return;

  layerA.addEventListener('error', () => { layerA.style.opacity = '0'; });
  layerB.addEventListener('error', () => { layerB.style.opacity = '0'; });

  HERO_SLIDES.slice(1).forEach(({ src }) => {
    const img = new Image();
    img.src = src;
  });

  let idx = 0;
  let aktif = layerA;
  let cadangan = layerB;
  let timer = null;

  function gantiSlideBerikutnya() {
    idx = (idx + 1) % HERO_SLIDES.length;
    const slide = HERO_SLIDES[idx];

    const tampilkan = () => {
      if (captionEl) captionEl.textContent = slide.label;
      cadangan.alt = slide.alt;
      cadangan.classList.remove('opacity-0');
      cadangan.classList.add('opacity-100');
      aktif.classList.remove('opacity-100');
      aktif.classList.add('opacity-0');
      [aktif, cadangan] = [cadangan, aktif];
    };

    const probe = new Image();
    probe.onload = () => {
      cadangan.src = slide.src;
      tampilkan();
    };
    probe.src = slide.src;
  }

  function mulai() {
    if (timer) return;
    timer = window.setInterval(gantiSlideBerikutnya, INTERVAL_MS);
  }

  function berhenti() {
    if (!timer) return;
    window.clearInterval(timer);
    timer = null;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) berhenti();
    else mulai();
  });

  mulai();
}

// ── 2. Testimoni Penghuni (GET /api/public/review) ────────────────────────────
let semuaReview = [];
let filterBintang = 'semua';
let tampilSemuaDesktop = false;
let filterPill = null;

const STAR_FILLED = '<svg class="h-4 w-4 fill-current" viewBox="0 0 20 20" aria-hidden="true"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.958a1 1 0 0 0 .95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.368 2.447a1 1 0 0 0-.364 1.118l1.287 3.957c.3.922-.755 1.688-1.54 1.118l-3.368-2.447a1 1 0 0 0-1.175 0l-3.368 2.447c-.784.57-1.838-.196-1.539-1.118l1.287-3.957a1 1 0 0 0-.364-1.118L2.063 9.385c-.783-.57-.38-1.81.588-1.81h4.162a1 1 0 0 0 .95-.69l1.286-3.958Z" /></svg>';
const STAR_EMPTY  = '<svg class="h-4 w-4 fill-current text-[var(--color-primary)]/18" viewBox="0 0 20 20" aria-hidden="true"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.958a1 1 0 0 0 .95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.368 2.447a1 1 0 0 0-.364 1.118l1.287 3.957c.3.922-.755 1.688-1.54 1.118l-3.368-2.447a1 1 0 0 0-1.175 0l-3.368 2.447c-.784.57-1.838-.196-1.539-1.118l1.287-3.957a1 1 0 0 0-.364-1.118L2.063 9.385c-.783-.57-.38-1.81.588-1.81h4.162a1 1 0 0 0 .95-.69l1.286-3.958Z" /></svg>';

function buatBintangHtml(nilai) {
  const n = Math.max(0, Math.min(5, Math.round(Number(nilai) || 0)));
  return STAR_FILLED.repeat(n) + STAR_EMPTY.repeat(5 - n);
}

function inisialNama(nama) {
  const parts = String(nama ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatTanggalRingkas(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
}

function normalisasiReview(r) {
  const penyewa = r?.['id-penyewa'] ?? r?.['id-pengguna'] ?? r?.penyewa ?? r?.pengguna ?? {};
  const nama = String(
    r?.['nama-penyewa'] ??
    r?.namaPenyewa ??
    penyewa?.['nama-lengkap'] ??
    penyewa?.nama ??
    r?.nama ??
    r?.penulis ??
    'Penghuni KostRumahKu'
  ).trim();

  const deskripsi = String(
    r?.deskripsi ?? r?.ulasan ?? r?.komentar ?? r?.isi ?? r?.pesan ?? ''
  ).trim();

  const bintang = Math.max(1, Math.min(5, Number(r?.bintang ?? r?.rating ?? 5) || 5));
  const foto = urlAman(r?.['foto-profil'] ?? penyewa?.['foto-profil'] ?? r?.foto ?? '');
  const tanggal = r?.['dibuat-pada'] ?? r?.createdAt ?? r?.tanggal ?? '';
  const kamarRaw = r?.['nama-kamar'] ?? r?.['tipe-kamar'] ?? r?.['id-kamar']?.['nama-kamar'] ?? '';
  const kamar = kamarRaw ? `Kamar ${kamarRaw}` : 'Penghuni KostRumahKu';
  const terisi = r?.terisi;

  return { nama, deskripsi, bintang, foto, tanggal, kamar, terisi };
}

function isiAvatar(wadah, item) {
  wadah.replaceChildren();
  if (item.foto) {
    const img = document.createElement('img');
    img.src = item.foto;
    img.alt = item.nama;
    img.loading = 'lazy';
    img.className = 'h-full w-full object-cover';
    img.addEventListener('error', () => {
      wadah.textContent = inisialNama(item.nama);
    });
    wadah.append(img);
  } else {
    wadah.textContent = inisialNama(item.nama);
  }
}

function bukaDetailTestimoni(item) {
  isiAvatar($('dlg-t-avatar'), item);
  $('dlg-t-nama').textContent = item.nama;
  const tgl = formatTanggalRingkas(item.tanggal);
  $('dlg-t-meta').textContent = tgl ? `${item.kamar} • ${tgl}` : item.kamar;
  $('dlg-t-bintang').innerHTML = `${buatBintangHtml(item.bintang)}<span class="ml-1.5 text-xs font-semibold text-[var(--color-primary)]">${item.bintang}.0 / 5</span>`;
  $('dlg-t-isi').textContent = item.deskripsi || '-';
  $('dlg-testimoni').showModal();
}

function buatKartuTestimoni(item) {
  const card = document.createElement('article');
  card.className = 'group flex w-[84%] shrink-0 snap-center cursor-pointer flex-col justify-between rounded-2xl border border-[var(--color-primary)]/12 bg-[var(--color-surface)] p-5 shadow-sm transition-all duration-200 active:scale-[0.985] hover:-translate-y-0.5 hover:border-[var(--color-primary)]/30 hover:shadow-md sm:w-auto sm:shrink sm:p-6';
  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  card.setAttribute('aria-label', `Baca testimoni dari ${item.nama}`);
  card.addEventListener('click', () => bukaDetailTestimoni(item));
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      bukaDetailTestimoni(item);
    }
  });

  // Baris atas: bintang + tanda kutip dekoratif
  const top = document.createElement('div');
  top.className = 'flex items-center justify-between gap-2';

  const stars = document.createElement('div');
  stars.className = 'flex items-center gap-0.5 text-amber-500';
  stars.setAttribute('aria-label', `${item.bintang} dari 5 bintang`);
  stars.innerHTML = buatBintangHtml(item.bintang);

  const quote = document.createElement('span');
  quote.className = 'font-[family-name:var(--font-heading)] text-3xl leading-none text-[var(--color-primary)]/15 select-none';
  quote.setAttribute('aria-hidden', 'true');
  quote.textContent = '“';

  top.append(stars, quote);

  // Isi ulasan
  const teks = document.createElement('p');
  teks.className = 'mt-3 line-clamp-4 whitespace-pre-line text-sm leading-relaxed text-[var(--color-ink)]/90';
  teks.textContent = item.deskripsi || 'Hunian nyaman, bersih, dan pengelola sangat membantu.';

  const body = document.createElement('div');
  body.append(top, teks);

  if (item.deskripsi.length > 150) {
    const baca = document.createElement('span');
    baca.className = 'mt-2 inline-block text-xs font-semibold text-[var(--color-primary)] group-hover:underline';
    baca.textContent = 'Baca selengkapnya';
    body.append(baca);
  }

  // Footer penulis
  const footer = document.createElement('div');
  footer.className = 'mt-5 flex items-center gap-3 border-t border-[var(--color-primary)]/10 pt-4';

  const avatar = document.createElement('div');
  avatar.className = 'flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--color-primary)] text-xs font-semibold text-[var(--color-cream)]';
  isiAvatar(avatar, item);

  const info = document.createElement('div');
  info.className = 'min-w-0 flex-1';

  const namaEl = document.createElement('p');
  namaEl.className = 'truncate text-sm font-semibold text-[var(--color-ink)]';
  namaEl.textContent = item.nama;

  const metaEl = document.createElement('p');
  metaEl.className = 'truncate text-xs text-[var(--color-muted)]';
  const tgl = formatTanggalRingkas(item.tanggal);
  metaEl.textContent = tgl ? `${item.kamar} • ${tgl}` : item.kamar;

  info.append(namaEl, metaEl);
  footer.append(avatar, info);

  card.append(body, footer);
  return card;
}

function perbaruiFilterTab(animate = true) {
  let aktifBtn = null;
  document.querySelectorAll('#testimoni-filter-tabs [data-bintang]').forEach((btn) => {
    const aktif = btn.dataset.bintang === filterBintang;
    if (aktif) aktifBtn = btn;
    btn.setAttribute('aria-selected', aktif ? 'true' : 'false');
    btn.className = aktif
      ? 'penghuni-tap relative z-10 inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-transparent px-4 text-xs font-semibold text-[var(--color-cream)] transition-colors duration-200 active:scale-95'
      : 'penghuni-tap relative z-10 inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-transparent px-4 text-xs font-medium text-[var(--color-primary)]/80 transition-colors duration-200 active:scale-95 hover:text-[var(--color-primary)]';
  });
  filterPill?.moveTo(aktifBtn, { animate });
}

function sinkronDotsMobile(listEl) {
  const dotsWrap = $('testimoni-dots');
  if (!dotsWrap || !listEl) return;
  const cards = [...listEl.children];
  const dots  = [...dotsWrap.children];
  if (cards.length === 0 || dots.length === 0) return;

  const center = listEl.scrollLeft + listEl.clientWidth / 2;
  let aktifIdx = 0;
  let minJarak = Infinity;
  cards.forEach((card, i) => {
    const c = card.offsetLeft + card.offsetWidth / 2;
    const d = Math.abs(c - center);
    if (d < minJarak) { minJarak = d; aktifIdx = i; }
  });

  dots.forEach((dot, i) => {
    const aktif = i === aktifIdx;
    dot.classList.toggle('w-6', aktif);
    dot.classList.toggle('w-2', !aktif);
    dot.classList.toggle('bg-[var(--color-primary)]', aktif);
    dot.classList.toggle('bg-[var(--color-primary)]/25', !aktif);
  });
}

let testimoniSudahTampak = false;
let ringkasanSudahTampak = false;
let rataRatingTarget = 0;
let ratingCountRaf = 0;
let scrollAnimId = 0;

function gulirHalusKe(targetEl, durasiMs = 720) {
  if (!targetEl) return;
  if (scrollAnimId) {
    window.cancelAnimationFrame(scrollAnimId);
    scrollAnimId = 0;
  }

  const headerTinggi = $('top-nav')?.offsetHeight ?? 0;
  const awalY = window.scrollY || window.pageYOffset;
  const tujuanY = Math.max(0, targetEl.getBoundingClientRect().top + awalY - headerTinggi);
  const jarak = tujuanY - awalY;
  if (Math.abs(jarak) < 2) return;

  const mulai = performance.now();
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  const langkah = (sekarang) => {
    const progres = Math.min(1, (sekarang - mulai) / durasiMs);
    window.scrollTo({ top: awalY + jarak * easeOutCubic(progres), behavior: 'instant' });
    if (progres < 1) {
      scrollAnimId = window.requestAnimationFrame(langkah);
    } else {
      scrollAnimId = 0;
    }
  };
  scrollAnimId = window.requestAnimationFrame(langkah);
}

function putarPopInTestimoni() {
  const listEl = $('testimoni-list');
  if (!listEl) return;
  [...listEl.children].forEach((card, idx) => {
    card.classList.remove('opacity-0', 'testimoni-pop-in');
    card.style.setProperty('--reveal-delay', `${Math.min(idx, 6) * 85}ms`);
    void card.offsetWidth;
    card.classList.add('testimoni-pop-in');
  });
}

function sembunyikanSebelumPopIn() {
  const listEl = $('testimoni-list');
  if (!listEl) return;
  [...listEl.children].forEach((card) => {
    card.classList.remove('testimoni-pop-in');
    card.classList.add('opacity-0');
  });
}

function terapkanAnimasiKartuTestimoni(listEl) {
  if (!listEl) return;
  [...listEl.children].forEach((card, idx) => {
    card.classList.remove('testimoni-pop-in', 'opacity-0');
    card.style.setProperty('--reveal-delay', `${Math.min(idx, 6) * 85}ms`);
    if (testimoniSudahTampak) {
      void card.offsetWidth;
      card.classList.add('testimoni-pop-in');
    } else {
      card.classList.add('opacity-0');
    }
  });
}

function putarAnimasiRingkasanRating() {
  const ringkasan = $('testimoni-ringkasan');
  const angkaEl   = $('rating-rata-angka');
  const bintangEl = $('rating-rata-bintang');
  if (!ringkasan || ringkasan.classList.contains('hidden')) return;

  if (ratingCountRaf) {
    window.cancelAnimationFrame(ratingCountRaf);
    ratingCountRaf = 0;
  }

  ringkasan.classList.remove('opacity-0', 'testimoni-pop-in');
  ringkasan.style.setProperty('--reveal-delay', '0ms');
  void ringkasan.offsetWidth;
  ringkasan.classList.add('testimoni-pop-in');

  // Pop-in bintang satu per satu dari kiri ke kanan
  if (bintangEl) {
    [...bintangEl.children].forEach((star, idx) => {
      star.classList.remove('opacity-0', 'rating-star-pop');
      star.style.setProperty('--star-delay', `${120 + idx * 65}ms`);
      void star.offsetWidth;
      star.classList.add('rating-star-pop');
    });
  }

  // Count-up halus dari 0.0 ke angka rata-rata
  if (angkaEl) {
    const target = rataRatingTarget;
    const durasi = 680;
    const mulai  = performance.now();
    const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

    const langkah = (sekarang) => {
      const progres = Math.min(1, (sekarang - mulai) / durasi);
      angkaEl.textContent = (target * easeOutCubic(progres)).toFixed(1);
      if (progres < 1) {
        ratingCountRaf = window.requestAnimationFrame(langkah);
      } else {
        angkaEl.textContent = target.toFixed(1);
        ratingCountRaf = 0;
      }
    };
    ratingCountRaf = window.requestAnimationFrame(langkah);
  }
}

function sembunyikanRingkasanRating() {
  if (ratingCountRaf) {
    window.cancelAnimationFrame(ratingCountRaf);
    ratingCountRaf = 0;
  }
  const ringkasan = $('testimoni-ringkasan');
  const angkaEl   = $('rating-rata-angka');
  const bintangEl = $('rating-rata-bintang');
  if (!ringkasan) return;
  ringkasan.classList.remove('testimoni-pop-in');
  ringkasan.classList.add('opacity-0');
  if (angkaEl) angkaEl.textContent = '0.0';
  if (bintangEl) {
    [...bintangEl.children].forEach((star) => {
      star.classList.remove('rating-star-pop');
      star.classList.add('opacity-0');
    });
  }
}

function pasangObserverTestimoni() {
  const ringkasanEl = $('testimoni-ringkasan');
  if (ringkasanEl && typeof IntersectionObserver === 'function') {
    const ioRating = new IntersectionObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      if (entry.isIntersecting) {
        if (!ringkasanSudahTampak && rataRatingTarget > 0) {
          ringkasanSudahTampak = true;
          putarAnimasiRingkasanRating();
        }
      } else if (entry.boundingClientRect.top > window.innerHeight * 0.95) {
        ringkasanSudahTampak = false;
        sembunyikanRingkasanRating();
      }
    }, {
      threshold: 0.35,
      rootMargin: '0px 0px -12% 0px',
    });
    ioRating.observe(ringkasanEl);
  } else {
    ringkasanSudahTampak = true;
  }

  const listEl = $('testimoni-list');
  if (!listEl || typeof IntersectionObserver !== 'function') {
    testimoniSudahTampak = true;
    return;
  }
  const io = new IntersectionObserver((entries) => {
    const entry = entries[0];
    if (!entry) return;
    if (entry.isIntersecting) {
      if (!testimoniSudahTampak) {
        testimoniSudahTampak = true;
        putarPopInTestimoni();
      }
    } else if (entry.boundingClientRect.top > window.innerHeight * 0.95) {
      // Kembali penuh ke hero di atas → siapkan agar pop-in main lagi saat turun kembali
      testimoniSudahTampak = false;
      sembunyikanSebelumPopIn();
    }
  }, {
    threshold: 0.25,
    rootMargin: '0px 0px -18% 0px',
  });
  io.observe(listEl);
}

function renderTestimoni() {
  const kontenEl = $('testimoni-konten');
  const listEl   = $('testimoni-list');
  const kosongEl = $('testimoni-kosong');
  const jumlahEl = $('testimoni-jumlah');
  const moreWrap = $('testimoni-more-wrap');
  const moreBtn  = $('btn-testimoni-more');
  const dotsWrap = $('testimoni-dots');
  const ctrlMob  = $('testimoni-mobile-controls');

  const tersaring = semuaReview.filter((r) => {
    if (filterBintang === '5') return r.bintang === 5;
    if (filterBintang === '4') return r.bintang === 4;
    if (filterBintang === 'lainnya') return r.bintang <= 3;
    return true;
  });

  if (jumlahEl) jumlahEl.textContent = `${tersaring.length} testimoni`;

  if (tersaring.length === 0) {
    kontenEl.classList.add('hidden');
    $('testimoni-kosong-judul').textContent = semuaReview.length === 0
      ? 'Belum Ada Testimoni'
      : 'Belum Ada Ulasan di Filter Ini';
    $('testimoni-kosong-sub').textContent = semuaReview.length === 0
      ? 'Belum ada testimoni penghuni yang ditampilkan saat ini.'
      : 'Coba pilih filter bintang lain atau tampilkan semua testimoni.';
    kosongEl.classList.remove('hidden');
    return;
  }

  kosongEl.classList.add('hidden');

  const batasDesktop = 6;
  const isMobile = window.innerWidth < 640;
  const daftarTampil = (!isMobile && !tampilSemuaDesktop && tersaring.length > batasDesktop)
    ? tersaring.slice(0, batasDesktop)
    : tersaring;

  listEl.replaceChildren(...daftarTampil.map(buatKartuTestimoni));
  terapkanAnimasiKartuTestimoni(listEl);
  listEl.scrollLeft = 0;

  // Indikator titik carousel mobile (bisa diklik langsung)
  if (dotsWrap && ctrlMob) {
    ctrlMob.classList.toggle('hidden', daftarTampil.length <= 1);
    dotsWrap.replaceChildren(...daftarTampil.slice(0, 8).map((_, i) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.setAttribute('aria-label', `Lihat testimoni ${i + 1}`);
      dot.className = i === 0
        ? 'h-2 w-6 cursor-pointer rounded-full bg-[var(--color-primary)] transition-all duration-200'
        : 'h-2 w-2 cursor-pointer rounded-full bg-[var(--color-primary)]/25 transition-all duration-200';
      dot.addEventListener('click', () => gulirCarouselKeIndex(listEl, i));
      return dot;
    }));
  }

  // Tombol lihat lebih banyak untuk desktop (> 6 testimoni)
  if (moreWrap && moreBtn) {
    const perluTombol = !isMobile && tersaring.length > batasDesktop;
    moreWrap.classList.toggle('hidden', !perluTombol);
    moreWrap.classList.toggle('flex', perluTombol);
    moreBtn.textContent = tampilSemuaDesktop
      ? 'Tampilkan Lebih Sedikit'
      : `Lihat Semua Testimoni (${tersaring.length})`;
  }

  kontenEl.classList.remove('hidden');
}

async function muatTestimoni() {
  const skeleton  = $('testimoni-skeleton');
  const kontenEl  = $('testimoni-konten');
  const kosongEl  = $('testimoni-kosong');
  const errorEl   = $('testimoni-error');
  const ringkasan = $('testimoni-ringkasan');
  const filterWrap = $('testimoni-filter-wrap');

  errorEl.classList.add('hidden');
  kosongEl.classList.add('hidden');
  kontenEl.classList.add('hidden');
  skeleton.classList.remove('hidden');

  try {
    const raw = await getReviewPublik();
    const list = raw
      .map(normalisasiReview)
      .filter((r) => r.terisi !== false && (r.deskripsi || r.nama));

    // Terbaru di atas
    semuaReview = list.sort(
      (a, b) => new Date(b.tanggal || 0) - new Date(a.tanggal || 0)
    );

    skeleton.classList.add('hidden');

    if (semuaReview.length > 0) {
      const totalBintang = semuaReview.reduce((acc, r) => acc + r.bintang, 0);
      const rata = totalBintang / semuaReview.length;
      rataRatingTarget = rata;
      $('rating-rata-bintang').innerHTML = buatBintangHtml(rata);
      $('rating-total-teks').textContent = `dari ${semuaReview.length} ulasan penghuni`;
      ringkasan.classList.remove('hidden');
      ringkasan.classList.add('inline-flex');
      if (ringkasanSudahTampak) {
        putarAnimasiRingkasanRating();
      } else {
        sembunyikanRingkasanRating();
      }

      filterWrap.classList.remove('hidden');
      filterWrap.classList.add('flex');
      perbaruiFilterTab(false);
    }

    renderTestimoni();
  } catch (err) {
    skeleton.classList.add('hidden');
    $('testimoni-error-teks').textContent = err.message || 'Gagal memuat testimoni penghuni.';
    errorEl.classList.remove('hidden');
  }
}

function initTestimoni() {
  pasangObserverTestimoni();
  pasangDialog($('dlg-testimoni'));

  // Gulir halus berbasis requestAnimationFrame saat klik tombol "Lihat Testimoni"
  document.querySelectorAll('[data-scroll-testimoni], a[href="#testimoni"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const target = $('testimoni');
      if (!target) return;
      e.preventDefault();
      if (window.location.hash !== '#testimoni') {
        window.history.replaceState(null, '', '#testimoni');
      }
      gulirHalusKe(target, 720);
    });
  });

  if (window.location.hash === '#testimoni') {
    window.setTimeout(() => gulirHalusKe($('testimoni'), 720), 120);
  }

  filterPill = pasangSlidingPill($('testimoni-filter-tabs'), {
    itemSelector: '[data-bintang]',
    pillClass: 'rounded-full bg-[var(--color-primary)] shadow-xs',
    getId: (el) => el.dataset.bintang ?? '',
  });

  document.querySelectorAll('#testimoni-filter-tabs [data-bintang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (filterBintang === btn.dataset.bintang) return;
      filterBintang = btn.dataset.bintang;
      tampilSemuaDesktop = false;
      perbaruiFilterTab(true);
      renderTestimoni();
    });
  });

  $('btn-testimoni-ulang')?.addEventListener('click', muatTestimoni);
  $('btn-testimoni-more')?.addEventListener('click', () => {
    tampilSemuaDesktop = !tampilSemuaDesktop;
    renderTestimoni();
  });

  // Kontrol geser mobile carousel (panah + drag/swipe + sinkron dot)
  const listEl = $('testimoni-list');
  if (listEl) {
    pasangGeserCarousel(listEl);

    let raf = 0;
    listEl.addEventListener('scroll', () => {
      if (!raf) raf = window.requestAnimationFrame(() => { raf = 0; sinkronDotsMobile(listEl); });
    }, { passive: true });

    const cariIndexAktif = () => {
      const cards = [...listEl.children];
      if (!cards.length) return 0;
      const center = listEl.scrollLeft + listEl.clientWidth / 2;
      let idx = 0;
      let minD = Infinity;
      cards.forEach((c, i) => {
        const d = Math.abs((c.offsetLeft + c.offsetWidth / 2) - center);
        if (d < minD) { minD = d; idx = i; }
      });
      return idx;
    };

    const geserKartu = (arah) => {
      const total = listEl.children.length;
      if (total <= 1) return;
      const target = Math.max(0, Math.min(total - 1, cariIndexAktif() + arah));
      gulirCarouselKeIndex(listEl, target);
    };
    $('btn-testimoni-prev')?.addEventListener('click', () => geserKartu(-1));
    $('btn-testimoni-next')?.addEventListener('click', () => geserKartu(1));
  }

  muatTestimoni();
}

pasangScrollSpy();
initHeroSlideshow();
initTestimoni();
