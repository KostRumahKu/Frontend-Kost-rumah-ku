// Navbar reusable: header atas (desktop) + tab bar bawah (mobile)
import { pasangSlidingPill } from '../utils/sliding-pill.js';

const ICON_PATH = '/public/icons';
const PREV_TOP_NAV_KEY = 'public-top-nav-prev';

export const defaultItems = [
  { id: 'beranda', label: 'Beranda', icon: 'home.webp', href: '/' },
  { id: 'kamar', label: 'Kamar', icon: 'rooms.webp', href: '/kamar' },
  { id: 'pesan', label: 'Pesan', icon: 'rooms.webp', href: '/pesan' },
  { id: 'fasilitas', label: 'Fasilitas', icon: 'facilities.webp', href: '/fasilitas' },
  { id: 'testimoni', label: 'Testimoni', icon: 'testimonial.webp', href: '/#testimoni' },
  { id: 'informasi', label: 'Informasi', icon: 'location.webp', href: '/informasi' },
];

const logo =
  '<svg class="h-7 w-7" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3 2 12h3v8h5v-5h4v5h5v-8h3L12 3Z" /></svg>';

// Catatan: label/href ditulis developer (bukan input pengguna), jadi aman lewat innerHTML.
function topItem(item) {
  const cls =
    'relative z-10 inline-flex items-center rounded-lg px-4 py-2 text-[var(--color-cream)]/85 transition-colors duration-200 hover:bg-white/10 hover:text-[var(--color-cream)] active:scale-95 aria-[current=page]:bg-transparent aria-[current=page]:font-semibold aria-[current=page]:text-[var(--color-cream)] aria-[current=page]:hover:bg-transparent';
  return item.href
    ? `<a href="${item.href}" data-nav-id="${item.id}" class="${cls}">${item.label}</a>`
    : `<button type="button" data-nav-id="${item.id}" class="${cls}">${item.label}</button>`;
}

function bottomItem(item) {
  const cls = 'group flex flex-1 flex-col items-center gap-1 py-2 text-[10px] text-white/65 aria-[current=page]:text-white';
  const img = `<img src="${ICON_PATH}/${item.icon}" alt="" class="h-6 w-6 opacity-65 group-aria-[current=page]:opacity-100" />`;
  const inner = `${img}${item.mobileLabel ?? item.label}`;
  return item.href
    ? `<a href="${item.href}" data-nav-id="${item.id}" class="${cls}">${inner}</a>`
    : `<button type="button" data-nav-id="${item.id}" class="${cls}">${inner}</button>`;
}

function actionItem(a) {
  const cls =
    'rounded-lg border border-[var(--color-cream)] bg-[var(--color-cream)] px-5 py-2 font-[family-name:var(--font-body)] font-semibold tracking-[0.02em] text-[var(--color-primary)] shadow-sm transition-all duration-200 hover:border-[var(--color-cream)]/70 hover:bg-[var(--color-primary-dark)] hover:text-[var(--color-cream)] active:scale-95';
  return a.href
    ? `<a href="${a.href}" class="${cls}">${a.label}</a>`
    : `<button type="button" data-action="${a.action}" class="${cls}">${a.label}</button>`;
}

function renderTop({ items, brand, actions }) {
  const links = items.map((item) => `<li class="relative z-10">${topItem(item)}</li>`).join('');

  return `
    <div class="bg-[var(--color-primary)] text-[var(--color-cream)] border-b border-white/10">
      <div class="mx-auto flex w-full max-w-[90rem] items-center justify-between px-6 py-3.5 md:px-10">
        <a href="${brand.href}" class="flex items-center gap-2.5 font-[family-name:var(--font-heading)] text-lg font-semibold tracking-[0.04em] transition-opacity hover:opacity-90">${logo}${brand.name}</a>
        <nav aria-label="Main"><ul data-top-nav-list class="relative flex items-center gap-1.5 font-[family-name:var(--font-body)] text-sm font-medium tracking-[0.025em]">${links}</ul></nav>
        <div class="flex items-center gap-2 text-sm">${actions.map(actionItem).join('')}</div>
      </div>
    </div>`;
}

function renderBottom({ items }) {
  return `
    <nav aria-label="Main" class="flex border-t border-white/15 bg-[var(--color-primary)] pb-[env(safe-area-inset-bottom)] text-[var(--color-cream)]">
      ${items.map(bottomItem).join('')}
    </nav>`;
}

/**
 * Pasang navbar ke halaman.
 * @param {object}   opts
 * @param {Element}  [opts.topEl]     wadah header atas (desktop)
 * @param {Element}  [opts.bottomEl]  wadah tab bar bawah (mobile)
 * @param {Array}    [opts.items]     daftar menu, default: defaultItems
 * @param {object}   [opts.brand]     { name, href }
 * @param {Array}    [opts.actions]   tombol kanan header: [{ label, href? | action?, solid? }]
 * @param {string}   [opts.active]    id menu yang aktif
 * @param {Function} [opts.onSelect]  dipanggil dengan id saat menu/tombol aksi (tanpa href) diklik
 * @returns {{ setActive: (id: string, opts?: object) => void }}
 */
export function mountNavbar({
  topEl,
  bottomEl,
  items = defaultItems,
  brand = { name: 'KostRumahKu', href: '/' },
  actions = [],
  active = items[0]?.id,
  onSelect,
}) {
  const roots = [topEl, bottomEl].filter(Boolean);

  if (topEl) topEl.innerHTML = renderTop({ items, brand, actions });
  if (bottomEl) bottomEl.innerHTML = renderBottom({ items });

  const topList = topEl?.querySelector('[data-top-nav-list]') ?? null;
  const topPill = pasangSlidingPill(topList, {
    itemSelector: 'li',
    pillClass: 'rounded-lg bg-white/20 shadow-xs',
    storageKey: PREV_TOP_NAV_KEY,
    getId: (li) => li.querySelector('[data-nav-id]')?.dataset.navId ?? '',
  });

  function setActive(id, { animate = true, fromId = null } = {}) {
    let targetLi = null;
    roots.forEach((root) => {
      root.querySelectorAll('[data-nav-id]').forEach((el) => {
        const isCurrent = el.dataset.navId === id;
        if (isCurrent) {
          el.setAttribute('aria-current', 'page');
          if (root === topEl) targetLi = el.closest('li');
        } else {
          el.removeAttribute('aria-current');
        }
      });
    });
    topPill.moveTo(targetLi, { animate, fromId });
  }

  roots.forEach((root) =>
    root.addEventListener('click', (e) => {
      const el = e.target.closest('button[data-nav-id], button[data-action]');
      if (el) onSelect?.(el.dataset.navId ?? el.dataset.action);
    })
  );

  let prevId = null;
  try { prevId = sessionStorage.getItem(PREV_TOP_NAV_KEY); } catch { /* noop */ }
  setActive(active, { animate: true, fromId: prevId });

  return { setActive };
}
