import { icon } from './icons.js';
import { pasangSlidingPill } from '../utils/sliding-pill.js';

const variants = {
  landing: {
    label: 'Navigasi utama',
  },
  tenant: {
    label: 'Navigasi penyewa',
  },
  owner: {
    label: 'Navigasi pemilik',
  },
};

export const landingNavItems = [
  { id: 'beranda',   label: 'Beranda',   shortLabel: 'Beranda',   icon: 'home',       href: '/' },
  { id: 'informasi', label: 'Informasi', shortLabel: 'Informasi', icon: 'location',   href: '/informasi' },
  { id: 'kamar',     label: 'Kamar',     shortLabel: 'Kamar',     icon: 'rooms',      href: '/kamar' },
  { id: 'fasilitas', label: 'Fasilitas', shortLabel: 'Fasilitas', icon: 'facilities', href: '/fasilitas' },
  { id: 'akun',      label: 'Akun',      shortLabel: 'Akun',      icon: 'account',    href: '/auth/penyewa-login' },
];

function renderNav({ items, variant, variantName }) {
  const links = items.map((item) => {
    const svg = icon(item.icon ?? 'placeholder', 'mobile-bottom-nav__icon');
    const teks = item.shortLabel ?? item.label;
    const labelHtml = `<span class="mobile-bottom-nav__label">${teks}</span>`;
    const common = `data-nav-id="${item.id}" aria-label="${item.label}" title="${item.label}" class="mobile-bottom-nav__item"`;

    return item.href
      ? `<a href="${item.href}" ${common}>${svg}${labelHtml}</a>`
      : `<button type="button" ${common}>${svg}${labelHtml}</button>`;
  }).join('');

  return `
    <nav aria-label="${variant.label}" class="mobile-bottom-nav" data-variant="${variantName}" data-visibility="hidden">
      ${links}
    </nav>`;
}

export function mountMobileBottomNav({
  rootEl,
  variant: variantName = 'landing',
  items = landingNavItems,
  active = items[0]?.id,
  onSelect,
}) {
  const variant = variants[variantName];
  if (!variant) throw new Error(`Unknown mobile bottom nav variant: ${variantName}`);

  rootEl.innerHTML = renderNav({ items, variant, variantName });
  const nav = rootEl.querySelector('nav');
  let visible = false;
  let lastScrollY = window.scrollY;
  let scrollFrame = 0;

  nav.inert = true;

  function setVisible(nextVisible) {
    if (visible === nextVisible && !nav.inert) return;
    visible = nextVisible;
    nav.dataset.visibility = visible ? 'visible' : 'hidden';
    nav.inert = !visible;
    if (visible) nav.removeAttribute('aria-hidden');
    else nav.setAttribute('aria-hidden', 'true');
  }

  function handleScroll() {
    if (scrollFrame) return;
    scrollFrame = window.requestAnimationFrame(() => {
      scrollFrame = 0;
      const currentY = Math.max(0, window.scrollY);
      const maxY = document.documentElement.scrollHeight - window.innerHeight;
      const distance = currentY - lastScrollY;
      if (currentY <= 24 || (maxY > 0 && currentY >= maxY - 24)) setVisible(true);
      else if (distance > 8) setVisible(false);
      else if (distance < -8) setVisible(true);
      if (Math.abs(distance) > 8) lastScrollY = currentY;
    });
  }

  const showOnFocus = () => setVisible(true);
  window.addEventListener('scroll', handleScroll, { passive: true });
  nav.addEventListener('focusin', showOnFocus);
  window.requestAnimationFrame(() => setVisible(true));

  const storageKey = `mobile-bottom-prev-${variantName}`;
  const slidingPill = pasangSlidingPill(nav, {
    itemSelector: '[data-nav-id]',
    pillClass: 'mobile-bottom-nav__pill',
    storageKey,
    getId: (el) => el.dataset.navId ?? '',
  });

  function setActive(id, { animate = true, fromId = null } = {}) {
    let targetEl = null;
    nav.querySelectorAll('[data-nav-id]').forEach((el) => {
      const isActive = el.dataset.navId === id;
      if (isActive) {
        el.setAttribute('aria-current', 'page');
        targetEl = el;
      } else {
        el.removeAttribute('aria-current');
      }
    });
    slidingPill.moveTo(targetEl, { animate, fromId });
  }

  nav.addEventListener('click', (event) => {
    const item = event.target.closest('[data-nav-id]');
    if (!item) return;
    // Untuk tombol non-link (in-page), geser pill langsung; untuk <a> biarkan storageKey tetap menyimpan halaman asal agar meluncur mulus saat halaman tujuan terbuka
    if (item.tagName === 'BUTTON') {
      setActive(item.dataset.navId, { animate: true });
      onSelect?.(item.dataset.navId);
    }
  });

  let prevId = null;
  try { prevId = sessionStorage.getItem(storageKey); } catch { /* noop */ }
  setActive(active, { animate: true, fromId: prevId });
  return {
    setActive,
    destroy() {
      slidingPill.destroy();
      window.removeEventListener('scroll', handleScroll);
      nav.removeEventListener('focusin', showOnFocus);
      if (scrollFrame) window.cancelAnimationFrame(scrollFrame);
      nav.remove();
      rootEl.replaceChildren();
    },
  };
}
