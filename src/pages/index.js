// Logic for pages/index.html (landing page)
import { mountNavbar } from '../components/navbar.js';
import { landingNavItems, mountMobileBottomNav } from '../components/mobile-bottom-nav.js';

mountNavbar({
  topEl: document.getElementById('top-nav'),
  active: 'beranda',
  actions: [
    { label: 'Masuk', href: '/auth/login', solid: true },
  ],
});

mountMobileBottomNav({
  rootEl: document.getElementById('bottom-nav'),
  variant: 'landing',
  items: landingNavItems,
  active: 'beranda',
});

// Slideshow otomatis background hero (interval 5 detik, looping)
const HERO_SLIDES = [
  { src: '/public/img/halaman.webp', label: 'Halaman Asri',  alt: 'Halaman KostRumahKu yang hijau dan asri' },
  { src: '/public/img/kamar.webp',   label: 'Kamar Nyaman',  alt: 'Kamar tidur KostRumahKu yang nyaman dan bersih' },
  { src: '/public/img/living.webp',  label: 'Ruang Santai',  alt: 'Ruang santai bersama KostRumahKu' },
  { src: '/public/img/kolam.webp',   label: 'Area Kolam',    alt: 'Area kolam KostRumahKu' },
  { src: '/public/img/gym.webp',     label: 'Fasilitas Gym', alt: 'Fasilitas gym KostRumahKu' },
];

const INTERVAL_MS = 5000;

function initHeroSlideshow() {
  const layerA    = document.getElementById('hero-img');
  const layerB    = document.getElementById('hero-img-next');
  const captionEl = document.getElementById('hero-caption');
  if (!layerA || !layerB) return;

  layerA.addEventListener('error', () => { layerA.style.opacity = '0'; });
  layerB.addEventListener('error', () => { layerB.style.opacity = '0'; });

  // Preload seluruh gambar agar perpindahan halus tanpa kedip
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

initHeroSlideshow();
