// Helper geser horizontal (touch swipe + mouse/pointer drag) untuk carousel mobile
// agar bisa digeser mulus di HP asli maupun simulator mobile di desktop.

export function pasangGeserCarousel(trackEl, { snap = true } = {}) {
  if (!trackEl) return;

  let isDown = false;
  let startX = 0;
  let startY = 0;
  let startScrollLeft = 0;
  let dragged = false;
  let axis = ''; // 'x' | 'y' | ''
  let activePointerId = null;

  // Cegah drag-and-drop bawaan browser pada <a> dan <img> di dalam carousel
  trackEl.addEventListener('dragstart', (e) => e.preventDefault());

  trackEl.addEventListener('pointerdown', (e) => {
    // Hanya aktif saat konten memang overflow horizontal (mode mobile)
    if (trackEl.scrollWidth <= trackEl.clientWidth + 2) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    isDown = true;
    dragged = false;
    axis = '';
    activePointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    startScrollLeft = trackEl.scrollLeft;

    if (e.pointerType === 'mouse') {
      trackEl.style.scrollSnapType = 'none';
      trackEl.classList.add('cursor-grabbing', 'select-none');
    }
  });

  const onMove = (e) => {
    if (!isDown) return;
    if (activePointerId !== null && e.pointerId !== activePointerId) return;
    // Biarkan native scroll menangani jari di perangkat sentuh, kecuali mouse/pen
    if (e.pointerType === 'touch') return;

    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    if (!axis && (Math.abs(dx) > 5 || Math.abs(dy) > 5)) {
      axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    }
    if (axis !== 'x') return;

    dragged = true;
    e.preventDefault();
    trackEl.scrollLeft = startScrollLeft - dx;
  };

  const onEnd = (e) => {
    if (!isDown) return;
    if (activePointerId !== null && e.pointerId !== activePointerId) return;
    isDown = false;
    activePointerId = null;
    axis = '';

    if (e.pointerType !== 'touch') {
      trackEl.classList.remove('cursor-grabbing', 'select-none');
      // Snap lembut ke kartu terdekat setelah drag dilepas (bila mode snap aktif)
      const cards = [...trackEl.children];
      if (snap && dragged && cards.length > 0) {
        const center = trackEl.scrollLeft + trackEl.clientWidth / 2;
        let nearest = cards[0];
        let minD = Infinity;
        for (const c of cards) {
          const d = Math.abs((c.offsetLeft + c.offsetWidth / 2) - center);
          if (d < minD) { minD = d; nearest = c; }
        }
        const targetLeft = Math.max(0, nearest.offsetLeft - (trackEl.clientWidth - nearest.offsetWidth) / 2);
        trackEl.scrollTo({ left: targetLeft, behavior: 'smooth' });
        window.setTimeout(() => { trackEl.style.scrollSnapType = ''; }, 320);
      } else {
        trackEl.style.scrollSnapType = '';
      }
    }

    if (dragged) {
      window.setTimeout(() => { dragged = false; }, 60);
    }
  };

  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onEnd);
  window.addEventListener('pointercancel', onEnd);

  // Jangan buka link / modal jika barusan melakukan drag
  trackEl.addEventListener('click', (e) => {
    if (dragged) {
      e.preventDefault();
      e.stopPropagation();
      dragged = false;
    }
  }, true);
}

/** Gulir carousel ke indeks kartu tertentu secara halus (tengah viewport). */
export function gulirCarouselKeIndex(trackEl, idx) {
  if (!trackEl) return;
  const card = trackEl.children[idx];
  if (!card) return;
  const targetLeft = Math.max(0, card.offsetLeft - (trackEl.clientWidth - card.offsetWidth) / 2);
  trackEl.scrollTo({ left: targetLeft, behavior: 'smooth' });
}
