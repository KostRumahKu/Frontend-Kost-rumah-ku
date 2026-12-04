// Navbar penyewa: sidebar collapsible (desktop) + bar melayang berkapsul & bottom sheet (mobile)
import { pasangSlidingPill } from '../utils/sliding-pill.js';
import { konfirmasiKeluar } from '../utils/confirm-dialog.js';
import { getTagihan } from '../services/penyewa-service.js';

const ICON_PATH       = '/public/icons';
const STORAGE_KEY     = 'penghuni-sidebar-collapsed';
const PREV_ACTIVE_KEY = 'penghuni-sidebar-prev-active';
const PREV_BOTTOM_KEY = 'penghuni-bottom-prev-active';

export const penghuniItems = [
  { id: 'dashboard',  label: 'Dashboard',      shortLabel: 'Beranda', icon: 'home.webp',      href: '/dashboard-penghuni',  desc: 'Ringkasan sewa & aktivitas' },
  { id: 'tagihan',    label: 'Tagihan',        shortLabel: 'Tagihan', icon: 'tagihan.webp',   href: '/penghuni/tagihan',    desc: 'Tagihan bulanan & riwayat' },
  { id: 'kamarku',    label: 'Kamarku',        shortLabel: 'Kamarku', icon: 'rooms.webp',     href: '/penghuni/kamarku',    desc: 'Detail kamar & pengajuan' },
  { id: 'pengumuman', label: 'Pengumuman',     shortLabel: 'Info',      icon: 'pengumuman.webp', href: '/penghuni/pengumuman', desc: 'Pemberitahuan pengelola' },
  { id: 'fasilitas',  label: 'Fasilitas',      shortLabel: 'Fasilitas', icon: 'facilities.webp',  href: '/penghuni/fasilitas',  desc: 'Fasilitas bersama & jam buka' },
  { id: 'infokost',   label: 'Informasi Kost', shortLabel: 'Kost',      icon: 'info.webp',       href: '/penghuni/info-kost',  desc: 'Lokasi, kontak & tata tertib' },
  { id: 'profil',     label: 'Profil',         shortLabel: 'Profil',  icon: 'profile.webp',   href: '/penghuni/profil',     desc: 'Data diri, email & password' },
];

const logo =
  '<svg class="h-7 w-7 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3 2 12h3v8h5v-5h4v5h5v-8h3L12 3Z" /></svg>';

const iconChevron =
  '<svg class="chevron-icon h-4 w-4 shrink-0 transition-transform duration-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" /></svg>';

const iconMenuLainnya =
  '<svg class="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.75" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.75" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.75" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.75" /></svg>';

const iconKeluar =
  '<svg class="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h6a2 2 0 012 2v1" /></svg>';

const iconPanahAtas =
  '<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M5 15l7-7 7 7" /></svg>';

function renderSidebar({ items, brand }) {
  const links = items.map((i) => `
    <li class="relative z-10">
      <a href="${i.href}" data-nav-id="${i.id}" title="${i.label}"
        class="nav-link flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--color-cream)]/90 transition-all duration-200 hover:bg-white/10 hover:text-[var(--color-cream)] active:scale-[0.98] aria-[current=page]:bg-transparent aria-[current=page]:font-semibold aria-[current=page]:text-[var(--color-primary)] aria-[current=page]:hover:bg-transparent">
        <span class="relative flex shrink-0 items-center justify-center">
          <img src="${ICON_PATH}/${i.icon}" alt="" class="nav-icon h-5 w-5 shrink-0 transition-[filter] duration-200" style="filter:brightness(0) invert(1)" />
          ${i.id === 'tagihan' ? '<span data-tagihan-dot class="hidden absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-[var(--color-primary)]" aria-label="Ada tagihan belum dibayar"></span>' : ''}
        </span>
        <span class="nav-label flex-1 truncate">${i.label}</span>
      </a>
    </li>`).join('');

  return `
    <div class="flex h-full flex-col bg-[var(--color-primary)] text-[var(--color-cream)]">
      <div class="sidebar-header flex items-center justify-between border-b border-white/10 px-4 py-4">
        <a href="${brand.href}" class="brand-link flex items-center gap-2 font-[family-name:var(--font-heading)] text-lg font-semibold leading-tight overflow-hidden">
          ${logo}
          <span class="nav-label truncate">${brand.name}</span>
        </a>
        <button type="button" data-toggle-sidebar aria-label="Tutup sidebar" title="Tutup sidebar"
          class="ml-1 shrink-0 rounded-lg p-1.5 transition-colors hover:bg-white/10">
          ${iconChevron}
        </button>
      </div>
      <nav aria-label="Menu penyewa" class="sidebar-nav flex-1 overflow-y-auto px-3 py-3">
        <ul class="sidebar-menu-list relative space-y-1">
          ${links}
          <li aria-hidden="true" data-sidebar-pill
            class="pointer-events-none absolute inset-x-0 top-0 z-0 !mt-0 rounded-xl bg-[var(--color-cream)] opacity-0 shadow-xs will-change-transform"></li>
        </ul>
      </nav>
      <div class="sidebar-footer border-t border-white/10 px-3 py-3.5">
        <button type="button" data-logout title="Keluar"
          class="nav-link flex w-full cursor-pointer items-center gap-3 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-left text-sm font-semibold text-[var(--color-cream)] transition-all duration-150 hover:border-red-300/40 hover:bg-red-500/20 hover:text-red-100 active:scale-[0.98]">
          ${iconKeluar}
          <span class="nav-label">Keluar</span>
        </button>
      </div>
    </div>`;
}

function renderBottom({ items }) {
  const utama = items.slice(0, 4);
  const lainnya = items.slice(4);

  const primaryLinks = utama.map((i) => `
    <a href="${i.href}" data-nav-id="${i.id}" data-bar-id="${i.id}" aria-label="${i.label}" title="${i.label}"
      class="penghuni-tap relative z-10 flex h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[var(--color-ink)] transition-colors duration-200 active:scale-95 hover:bg-white/40 aria-[current=page]:bg-transparent aria-[current=page]:text-[var(--color-cream)] aria-[current=page]:hover:bg-transparent">
      <span class="relative flex shrink-0 items-center justify-center">
        <img src="${ICON_PATH}/${i.icon}" alt="" class="bottom-nav-icon h-5 w-5 shrink-0 transition-[filter] duration-200" />
        ${i.id === 'tagihan' ? '<span data-tagihan-dot class="hidden absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-red-600 ring-2 ring-[var(--color-cream)]" aria-label="Ada tagihan belum dibayar"></span>' : ''}
      </span>
      <span class="max-w-full truncate text-[10px] font-semibold leading-tight">${i.shortLabel ?? i.label}</span>
    </a>`).join('');

  const sheetItems = lainnya.map((i) => `
    <a href="${i.href}" data-nav-id="${i.id}"
      class="penghuni-tap flex items-center gap-3.5 rounded-2xl border border-[var(--color-primary)]/10 bg-[var(--color-cream)]/45 px-4 py-3 text-[var(--color-ink)] transition-all active:scale-[0.98] aria-[current=page]:border-[var(--color-primary)] aria-[current=page]:bg-[var(--color-primary)] aria-[current=page]:text-[var(--color-cream)]">
      <span class="sheet-icon-wrap flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-surface)] shadow-xs">
        <img src="${ICON_PATH}/${i.icon}" alt="" class="sheet-nav-icon h-5 w-5" />
      </span>
      <span class="min-w-0 flex-1">
        <span class="block text-sm font-semibold leading-snug">${i.label}</span>
        ${i.desc ? `<span class="sheet-item-desc block truncate text-xs text-[var(--color-muted)]">${i.desc}</span>` : ''}
      </span>
      <svg class="h-4 w-4 shrink-0 opacity-50" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
    </a>`).join('');

  return `
    <!-- Tombol kembali ke atas -->
    <button type="button" data-scroll-top aria-label="Kembali ke atas"
      class="penghuni-tap pointer-events-none fixed right-4 bottom-[calc(max(1rem,env(safe-area-inset-bottom))+4.75rem)] z-30 flex h-10 w-10 translate-y-3 items-center justify-center rounded-full border border-[var(--color-primary)]/20 bg-[var(--color-surface)]/95 text-[var(--color-primary)] opacity-0 shadow-md backdrop-blur-md transition-all duration-200 active:scale-90">
      ${iconPanahAtas}
    </button>

    <!-- Backdrop Bottom Sheet -->
    <div data-sheet-backdrop
      class="pointer-events-none fixed inset-0 z-40 bg-black/45 opacity-0 backdrop-blur-[2px] transition-opacity duration-200"
      aria-hidden="true"></div>

    <!-- Bottom Sheet Menu Lainnya -->
    <div id="penghuni-more-sheet" role="dialog" aria-modal="true" aria-label="Menu lainnya" aria-hidden="true"
      class="fixed inset-x-0 bottom-0 z-50 translate-y-full rounded-t-3xl border-t border-[var(--color-primary)]/15 bg-[var(--color-surface)] px-4 pt-2.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl transition-transform duration-250 ease-out">
      <div data-sheet-handle class="mx-auto mb-3 flex w-full cursor-grab justify-center py-1 active:cursor-grabbing">
        <span class="h-1.5 w-11 rounded-full bg-[var(--color-primary)]/25"></span>
      </div>
      <div class="mb-3 flex items-center justify-between px-1">
        <p class="font-[family-name:var(--font-heading)] text-base font-semibold text-[var(--color-primary)]">Menu Lainnya</p>
        <button type="button" data-close-sheet aria-label="Tutup menu"
          class="penghuni-tap rounded-full p-1.5 text-[var(--color-muted)] transition-colors hover:bg-black/5">
          <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>

      <div class="space-y-2">
        ${sheetItems}
        <a href="/penghuni/pembayaran" data-nav-id="pembayaran"
          class="penghuni-tap flex items-center gap-3.5 rounded-2xl border border-[var(--color-primary)]/10 bg-[var(--color-cream)]/45 px-4 py-3 text-[var(--color-ink)] transition-all active:scale-[0.98] aria-[current=page]:border-[var(--color-primary)] aria-[current=page]:bg-[var(--color-primary)] aria-[current=page]:text-[var(--color-cream)]">
          <span class="sheet-icon-wrap flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-surface)] shadow-xs">
            <img src="${ICON_PATH}/pembayaran.webp" alt="" class="sheet-nav-icon h-5 w-5" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block text-sm font-semibold leading-snug">Bayar Tagihan</span>
            <span class="sheet-item-desc block truncate text-xs text-[var(--color-muted)]">Unggah bukti transfer bulanan</span>
          </span>
          <svg class="h-4 w-4 shrink-0 opacity-50" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
        </a>
      </div>

      <div class="mt-3 border-t border-[var(--color-primary)]/10 pt-3">
        <button type="button" data-logout-sheet
          class="penghuni-tap flex w-full items-center justify-center gap-2 rounded-2xl border border-red-200 bg-red-50/70 px-4 py-3 text-sm font-semibold text-red-700 transition-all active:scale-[0.98] hover:bg-red-50">
          ${iconKeluar}
          <span>Keluar Akun</span>
        </button>
      </div>
    </div>

    <!-- Bottom Bar Kapsul Style Lama + Label & Tombol Menu -->
    <nav data-mobile-bar aria-label="Menu penyewa"
      class="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex gap-1 rounded-full border border-white/40 bg-[var(--color-cream)]/70 p-1.5 shadow-lg backdrop-blur-md transition-all duration-250 ease-out">
      ${primaryLinks}
      <button type="button" data-open-sheet data-bar-id="menu" aria-expanded="false" aria-controls="penghuni-more-sheet" aria-label="Menu lainnya" title="Menu lainnya"
        class="penghuni-tap relative z-10 flex h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[var(--color-ink)] transition-colors duration-200 active:scale-95 hover:bg-white/40 aria-[current=page]:bg-transparent aria-[current=page]:text-[var(--color-cream)] aria-[current=page]:hover:bg-transparent">
        ${iconMenuLainnya}
        <span class="max-w-full truncate text-[10px] font-semibold leading-tight">Menu</span>
      </button>
    </nav>`;
}

function applyCollapsed(el, collapsed) {
  const toggleBtn = el.querySelector('[data-toggle-sidebar]');
  const navWrap   = el.querySelector('.sidebar-nav');
  const footWrap  = el.querySelector('.sidebar-footer');

  if (collapsed) {
    el.classList.replace('w-60', 'w-16');
    el.querySelectorAll('.nav-label').forEach((n) => n.classList.add('hidden'));
    el.querySelectorAll('.nav-link').forEach((n) => {
      n.classList.add('justify-center', 'px-0');
      n.classList.remove('px-3');
    });
    navWrap?.classList.replace('px-3', 'px-2');
    footWrap?.classList.replace('px-3', 'px-2');
    el.querySelector('.chevron-icon')?.classList.add('rotate-180');
    toggleBtn?.setAttribute('aria-label', 'Buka sidebar');
    toggleBtn?.setAttribute('title', 'Buka sidebar');
  } else {
    el.classList.replace('w-16', 'w-60');
    el.querySelectorAll('.nav-label').forEach((n) => n.classList.remove('hidden'));
    el.querySelectorAll('.nav-link').forEach((n) => {
      n.classList.remove('justify-center', 'px-0');
      n.classList.add('px-3');
    });
    navWrap?.classList.replace('px-2', 'px-3');
    footWrap?.classList.replace('px-2', 'px-3');
    el.querySelector('.chevron-icon')?.classList.remove('rotate-180');
    toggleBtn?.setAttribute('aria-label', 'Tutup sidebar');
    toggleBtn?.setAttribute('title', 'Tutup sidebar');
  }
}

export function mountPenghuniNav({
  sidebarEl,
  bottomEl,
  items = penghuniItems,
  brand = { name: 'KostRumahKu', href: '/' },
  active,
  onLogout,
}) {
  sidebarEl.innerHTML = renderSidebar({ items, brand });
  bottomEl.innerHTML  = renderBottom({ items });

  // Sidebar desktop tidak punya item terpisah "pembayaran", jadi sorot "tagihan"
  const sidebarActive = active === 'pembayaran' ? 'tagihan' : active;

  [
    [sidebarEl, sidebarActive],
    [bottomEl, active],
  ].forEach(([root, targetActive]) => {
    root.querySelectorAll('[data-nav-id]').forEach((a) => {
      if (a.dataset.navId === targetActive) {
        a.setAttribute('aria-current', 'page');

        // Sidebar desktop: latar aktif krem → ikon gelap
        const ic = a.querySelector('.nav-icon');
        if (ic) ic.style.filter = 'none';

        // Bottom bar mobile: latar aktif coklat → ikon putih agar kontras
        const bottomIc = a.querySelector('.bottom-nav-icon');
        if (bottomIc) bottomIc.style.filter = 'brightness(0) invert(1)';

        // Sheet item aktif: ubah deskripsi agar kontras di atas latar coklat
        const sheetDesc = a.querySelector('.sheet-item-desc');
        if (sheetDesc) {
          sheetDesc.classList.remove('text-[var(--color-muted)]');
          sheetDesc.classList.add('text-[var(--color-cream)]/80');
        }
      }
    });
    root.querySelectorAll('img').forEach((img) =>
      img.addEventListener('error', () => img.classList.add('invisible'))
    );
  });

  const sheet     = bottomEl.querySelector('#penghuni-more-sheet');
  const backdrop  = bottomEl.querySelector('[data-sheet-backdrop]');
  const btnOpen   = bottomEl.querySelector('[data-open-sheet]');
  const btnClose  = bottomEl.querySelector('[data-close-sheet]');
  const handleEl  = bottomEl.querySelector('[data-sheet-handle]');
  const mobileBar = bottomEl.querySelector('[data-mobile-bar]');
  const btnTop    = bottomEl.querySelector('[data-scroll-top]');

  if (sheet && btnOpen && sheet.querySelector('[aria-current="page"]')) {
    btnOpen.setAttribute('aria-current', 'page');
  }

  // Animasi pill meluncur kiri–kanan pada bottom bar mobile
  const activeBarEl = mobileBar?.querySelector('[data-bar-id][aria-current="page"]') ?? null;
  const bottomPill = pasangSlidingPill(mobileBar, {
    itemSelector: '[data-bar-id]',
    pillClass: 'rounded-full bg-[var(--color-primary)] shadow-sm',
    storageKey: PREV_BOTTOM_KEY,
    getId: (el) => el.dataset.barId ?? '',
  });
  if (activeBarEl) {
    let prevBarId = null;
    try { prevBarId = sessionStorage.getItem(PREV_BOTTOM_KEY); } catch { /* noop */ }
    bottomPill.moveTo(activeBarEl, { animate: true, fromId: prevBarId });
  }

  let sheetOpen = false;
  function setSheetOpen(open) {
    if (!sheet || !backdrop || !btnOpen) return;
    sheetOpen = open;
    btnOpen.setAttribute('aria-expanded', String(open));
    sheet.setAttribute('aria-hidden', String(!open));
    sheet.style.transform = '';
    if (open) {
      backdrop.classList.remove('pointer-events-none', 'opacity-0');
      backdrop.classList.add('opacity-100');
      sheet.classList.remove('translate-y-full');
      sheet.classList.add('translate-y-0');
    } else {
      backdrop.classList.add('pointer-events-none', 'opacity-0');
      backdrop.classList.remove('opacity-100');
      sheet.classList.add('translate-y-full');
      sheet.classList.remove('translate-y-0');
    }
  }

  btnOpen?.addEventListener('click', () => setSheetOpen(!sheetOpen));
  btnClose?.addEventListener('click', () => setSheetOpen(false));
  backdrop?.addEventListener('click', () => setSheetOpen(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sheetOpen) setSheetOpen(false);
  });

  // Gesture swipe-down untuk menutup bottom sheet
  if (sheet && handleEl) {
    let startY = 0;
    let deltaY = 0;
    let dragging = false;

    const onStart = (e) => {
      if (!sheetOpen) return;
      startY = e.touches[0].clientY;
      deltaY = 0;
      dragging = true;
      sheet.style.transition = 'none';
    };
    const onMove = (e) => {
      if (!dragging) return;
      deltaY = Math.max(0, e.touches[0].clientY - startY);
      sheet.style.transform = `translateY(${deltaY}px)`;
    };
    const onEnd = () => {
      if (!dragging) return;
      dragging = false;
      sheet.style.transition = '';
      if (deltaY > 65) setSheetOpen(false);
      else sheet.style.transform = '';
    };

    handleEl.addEventListener('touchstart', onStart, { passive: true });
    handleEl.addEventListener('touchmove', onMove, { passive: true });
    handleEl.addEventListener('touchend', onEnd);
    handleEl.addEventListener('touchcancel', onEnd);
  }

  // Scroll interaktif: auto-hide bottom bar, elevasi header, dan tombol kembali ke atas
  const mainEl   = document.querySelector('main');
  const headerEl = document.querySelector('header');
  if (mainEl && mobileBar) {
    let lastY = mainEl.scrollTop;
    let barHidden = false;
    let ticking = false;

    const setBarHidden = (hide) => {
      if (barHidden === hide) return;
      barHidden = hide;
      mobileBar.classList.toggle('translate-y-[150%]', hide);
      mobileBar.classList.toggle('opacity-0', hide);
      mobileBar.classList.toggle('pointer-events-none', hide);
    };

    mainEl.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        const y = mainEl.scrollTop;
        const maxScroll = mainEl.scrollHeight - mainEl.clientHeight;
        const diff = y - lastY;

        headerEl?.classList.toggle('shadow-sm', y > 8);

        if (btnTop) {
          const showTop = y > 300;
          btnTop.classList.toggle('opacity-0', !showTop);
          btnTop.classList.toggle('translate-y-3', !showTop);
          btnTop.classList.toggle('pointer-events-none', !showTop);
        }

        if (sheetOpen || y <= 36 || (maxScroll > 0 && y >= maxScroll - 24)) {
          setBarHidden(false);
        } else if (diff > 10 && y > 80) {
          setBarHidden(true);
        } else if (diff < -10) {
          setBarHidden(false);
        }

        if (Math.abs(diff) > 8) lastY = y;
      });
    }, { passive: true });

    btnTop?.addEventListener('click', () => {
      mainEl.scrollTo({ top: 0, behavior: 'smooth' });
      setBarHidden(false);
    });
  }

  // Logout dengan dialog konfirmasi custom (sidebar desktop + bottom sheet mobile)
  sidebarEl.querySelector('[data-logout]')?.addEventListener('click', () => {
    void konfirmasiKeluar(onLogout);
  });
  bottomEl.querySelector('[data-logout-sheet]')?.addEventListener('click', () => {
    setSheetOpen(false);
    void konfirmasiKeluar(onLogout);
  });

  // Cek status tagihan belum bayar untuk indikator titik pada menu Tagihan
  void muatIndikatorTagihan([sidebarEl, bottomEl]);

  let collapsed = localStorage.getItem(STORAGE_KEY) === 'true';
  if (!sidebarEl.classList.contains('w-60') && !sidebarEl.classList.contains('w-16')) {
    sidebarEl.classList.add(collapsed ? 'w-16' : 'w-60');
  }
  applyCollapsed(sidebarEl, collapsed);
  sidebarEl.style.transition = 'width 200ms ease';

  // Animasi pill aktif naik–turun dengan mulus di sidebar desktop
  const pillEl   = sidebarEl.querySelector('[data-sidebar-pill]');
  const activeEl = sidebarEl.querySelector(`[data-nav-id="${sidebarActive}"]`);

  const posisikanPill = (targetEl, animate) => {
    if (!pillEl || !targetEl) return;
    const li = targetEl.closest('li');
    if (!li) return;
    pillEl.style.transition = animate
      ? 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1), height 240ms ease, opacity 180ms ease'
      : 'none';
    pillEl.style.height = `${li.offsetHeight}px`;
    pillEl.style.transform = `translate3d(0, ${li.offsetTop}px, 0)`;
    pillEl.style.opacity = '1';
  };

  if (pillEl && activeEl) {
    let prevId = null;
    try { prevId = sessionStorage.getItem(PREV_ACTIVE_KEY); } catch { /* noop */ }
    const prevEl = prevId && prevId !== sidebarActive
      ? sidebarEl.querySelector(`[data-nav-id="${prevId}"]`)
      : null;

    if (prevEl) {
      // Mulai dari posisi menu sebelumnya, paksa layout flush, lalu meluncur mulus naik/turun
      posisikanPill(prevEl, false);
      void pillEl.getBoundingClientRect();
      window.requestAnimationFrame(() => posisikanPill(activeEl, true));
    } else {
      posisikanPill(activeEl, false);
    }

    try { sessionStorage.setItem(PREV_ACTIVE_KEY, sidebarActive); } catch { /* noop */ }

    window.addEventListener('resize', () => posisikanPill(activeEl, false), { passive: true });
  }

  sidebarEl.querySelector('[data-toggle-sidebar]')?.addEventListener('click', () => {
    collapsed = !collapsed;
    localStorage.setItem(STORAGE_KEY, String(collapsed));
    applyCollapsed(sidebarEl, collapsed);
    if (activeEl) posisikanPill(activeEl, false);
  });
}

async function muatIndikatorTagihan(roots) {
  try {
    const data = await getTagihan();
    const list = Array.isArray(data)
      ? data
      : (Array.isArray(data?.tagihan) ? data.tagihan : (Array.isArray(data?.riwayat) ? data.riwayat : (Array.isArray(data?.data) ? data.data : [])));

    const adaBelumBayar = list.some((t) => {
      const s = String(t?.status ?? '').trim().toLowerCase().replace(/[\s_]+/g, '-');
      return ['belum-bayar', 'belum-lunas', 'menunggu-pembayaran', 'unpaid', 'pending', 'ditolak', 'terlambat'].includes(s);
    });

    roots.forEach((root) => {
      root?.querySelectorAll('[data-tagihan-dot]').forEach((dot) => {
        dot.classList.toggle('hidden', !adaBelumBayar);
      });
    });
  } catch { /* abaikan agar tidak mengganggu navigasi */ }
}
