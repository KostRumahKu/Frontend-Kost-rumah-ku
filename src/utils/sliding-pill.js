// Utilitas animasi indikator pill meluncur (kiri–kanan) untuk tab & bottom bar

/**
 * Memasang pill latar yang meluncur mulus ke elemen aktif di dalam container.
 * @param {HTMLElement|null} container
 * @param {object} [opts]
 */
export function pasangSlidingPill(container, {
  itemSelector = '[role="tab"]',
  pillClass = 'rounded-full bg-[var(--color-primary)] shadow-xs',
  storageKey = null,
  getId = (el) =>
    el.dataset.navId ??
    el.dataset.filter ??
    el.dataset.riwayatFilter ??
    el.dataset.kamarTab ??
    '',
} = {}) {
  if (!container) return { moveTo: () => {}, refresh: () => {}, destroy: () => {} };

  if (getComputedStyle(container).position === 'static') {
    container.style.position = 'relative';
  }

  let pill = container.querySelector(':scope > [data-sliding-pill]');
  if (!pill) {
    pill = document.createElement('span');
    pill.setAttribute('data-sliding-pill', '');
    pill.setAttribute('aria-hidden', 'true');
    pill.className = `pointer-events-none absolute left-0 top-0 z-0 opacity-0 will-change-transform ${pillClass}`;
    container.prepend(pill);
  }

  let currentEl = null;
  let animatingUntil = 0;
  let lastContainerWidth = container.offsetWidth;

  function place(targetEl, animate) {
    if (!targetEl) {
      pill.style.opacity = '0';
      return;
    }
    const w = targetEl.offsetWidth;
    const h = targetEl.offsetHeight;
    if (!w || !h) return;

    if (animate) {
      animatingUntil = Date.now() + 400;
      pill.style.transition =
        'transform 360ms cubic-bezier(0.22, 1, 0.36, 1), width 360ms cubic-bezier(0.22, 1, 0.36, 1), height 240ms ease, opacity 160ms ease';
    } else {
      pill.style.transition = 'none';
    }

    pill.style.width = `${w}px`;
    pill.style.height = `${h}px`;
    pill.style.transform = `translate3d(${targetEl.offsetLeft}px, ${targetEl.offsetTop}px, 0)`;
    pill.style.opacity = '1';
  }

  function moveTo(targetEl, { animate = true, fromId = null } = {}) {
    currentEl = targetEl;
    if (!targetEl) {
      pill.style.opacity = '0';
      return;
    }

    container.querySelectorAll(itemSelector).forEach((el) => {
      el.classList.add('relative', 'z-10');
    });

    if (fromId) {
      const prevEl = [...container.querySelectorAll(itemSelector)].find((el) => getId(el) === fromId);
      if (prevEl && prevEl !== targetEl && prevEl.offsetWidth > 0) {
        animatingUntil = Date.now() + 460;
        place(prevEl, false);
        // Paksa browser menghitung layout di posisi awal sebelum meluncur ke target
        void pill.getBoundingClientRect();
        window.requestAnimationFrame(() => {
          place(targetEl, true);
        });
        if (storageKey) {
          try { sessionStorage.setItem(storageKey, getId(targetEl)); } catch { /* noop */ }
        }
        return;
      }
    }

    place(targetEl, animate);
    if (storageKey) {
      try { sessionStorage.setItem(storageKey, getId(targetEl)); } catch { /* noop */ }
    }
  }

  function refresh() {
    if (!currentEl) return;
    // Jangan batalkan animasi yang sedang berjalan saat tombol berganti font-weight
    if (Date.now() < animatingUntil) return;
    place(currentEl, false);
  }

  let ro = null;
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => {
      const nextW = container.offsetWidth;
      // Abaikan callback awal & perubahan mikro 1-2px akibat font-weight
      if (Math.abs(nextW - lastContainerWidth) < 4) return;
      lastContainerWidth = nextW;
      refresh();
    });
    ro.observe(container);
  }

  const onResize = () => {
    lastContainerWidth = container.offsetWidth;
    if (currentEl) place(currentEl, false);
  };
  window.addEventListener('resize', onResize, { passive: true });

  return {
    moveTo,
    refresh,
    destroy() {
      ro?.disconnect();
      window.removeEventListener('resize', onResize);
    },
  };
}
