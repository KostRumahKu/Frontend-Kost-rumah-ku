// Cropper foto profil bulat interaktif berbasis Canvas (drag/geser, zoom in/out, wheel, pinch, putar 90°, reset)
// Hasil ekspor berupa File WebP/JPEG persegi 512x512 yang siap diunggah ke Cloudinary.

const STAGE_SIZE = 240; // ukuran kotak panggung CSS (px)
const CROP_DIAM  = 200; // diameter lingkaran crop (px)
const EXPORT_DIM = 512; // resolusi ekspor (px)

export function buatAvatarCropper({
  stageEl,
  canvasEl,
  zoomInput,
  zoomLabel,
  btnZoomIn,
  btnZoomOut,
  btnRotate,
  btnReset,
}) {
  const ctx = canvasEl.getContext('2d');
  let img = null;
  let objectUrl = null;
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let rotDeg = 0;

  // State pointer untuk drag & pinch-to-zoom
  const pointers = new Map();
  let dragStart = null;
  let pinchStart = null;

  function siapkanCanvasRetina() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvasEl.width = STAGE_SIZE * dpr;
    canvasEl.height = STAGE_SIZE * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function dimensiEfektif() {
    if (!img) return { w: 1, h: 1 };
    return rotDeg % 180 === 0
      ? { w: img.naturalWidth, h: img.naturalHeight }
      : { w: img.naturalHeight, h: img.naturalWidth };
  }

  function baseScale() {
    const { w, h } = dimensiEfektif();
    return Math.max(CROP_DIAM / w, CROP_DIAM / h);
  }

  function clampPan() {
    if (!img) return;
    const { w, h } = dimensiEfektif();
    const s = baseScale() * zoom;
    const maxX = Math.max(0, (w * s - CROP_DIAM) / 2);
    const maxY = Math.max(0, (h * s - CROP_DIAM) / 2);
    panX = Math.max(-maxX, Math.min(maxX, panX));
    panY = Math.max(-maxY, Math.min(maxY, panY));
  }

  function render() {
    siapkanCanvasRetina();
    ctx.clearRect(0, 0, STAGE_SIZE, STAGE_SIZE);
    if (!img) return;

    clampPan();
    const s = baseScale() * zoom;
    ctx.save();
    ctx.translate(STAGE_SIZE / 2 + panX, STAGE_SIZE / 2 + panY);
    ctx.rotate((rotDeg * Math.PI) / 180);
    ctx.scale(s, s);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2, img.naturalWidth, img.naturalHeight);
    ctx.restore();

    if (zoomInput) zoomInput.value = String(zoom);
    if (zoomLabel) zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
  }

  function setZoom(nextZoom) {
    zoom = Math.max(1, Math.min(3, Number(nextZoom) || 1));
    render();
  }

  function resetPosisi() {
    zoom = 1;
    panX = 0;
    panY = 0;
    rotDeg = 0;
    render();
  }

  function bersihkanUrl() {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
  }

  function muatDariSumber(src, { crossOrigin = false } = {}) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      if (crossOrigin) image.crossOrigin = 'anonymous';
      image.onload = () => {
        img = image;
        resetPosisi();
        resolve();
      };
      image.onerror = () => reject(new Error('Gagal memuat gambar untuk dipotong.'));
      image.src = src;
    });
  }

  async function muatFile(file) {
    bersihkanUrl();
    objectUrl = URL.createObjectURL(file);
    await muatDariSumber(objectUrl);
  }

  async function muatUrl(url) {
    bersihkanUrl();
    await muatDariSumber(url, { crossOrigin: true });
  }

  function kosongkan() {
    bersihkanUrl();
    img = null;
    zoom = 1;
    panX = 0;
    panY = 0;
    rotDeg = 0;
    ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
    if (zoomInput) zoomInput.value = '1';
    if (zoomLabel) zoomLabel.textContent = '100%';
  }

  function eksporFile(namaFile = 'foto-profil.webp') {
    if (!img) return Promise.resolve(null);
    clampPan();

    const out = document.createElement('canvas');
    out.width = EXPORT_DIM;
    out.height = EXPORT_DIM;
    const octx = out.getContext('2d');
    const ratio = EXPORT_DIM / CROP_DIAM;
    const s = baseScale() * zoom * ratio;

    octx.fillStyle = '#ffffff';
    octx.fillRect(0, 0, EXPORT_DIM, EXPORT_DIM);
    octx.save();
    octx.translate(EXPORT_DIM / 2 + panX * ratio, EXPORT_DIM / 2 + panY * ratio);
    octx.rotate((rotDeg * Math.PI) / 180);
    octx.scale(s, s);
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2, img.naturalWidth, img.naturalHeight);
    octx.restore();

    const toBlob = (type, quality) =>
      new Promise((res) => out.toBlob((blob) => res(blob), type, quality));

    return toBlob('image/webp', 0.9).then(async (blob) => {
      const hasil = blob && blob.type === 'image/webp' ? blob : await toBlob('image/jpeg', 0.92);
      if (!hasil) throw new Error('Gagal memproses hasil potongan foto.');
      const ext = hasil.type === 'image/webp' ? 'webp' : 'jpg';
      const finalName = namaFile.replace(/\.[^.]+$/, '') + '.' + ext;
      return new File([hasil], finalName, { type: hasil.type });
    });
  }

  // ── Pointer Drag & Pinch-to-Zoom ────────────────────────────────────────────
  const jarakDuaPointer = () => {
    const arr = [...pointers.values()];
    if (arr.length < 2) return 0;
    return Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
  };

  stageEl.addEventListener('pointerdown', (e) => {
    if (!img) return;
    e.preventDefault();
    stageEl.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 1) {
      dragStart = { x: e.clientX, y: e.clientY, panX, panY };
      pinchStart = null;
    } else if (pointers.size === 2) {
      dragStart = null;
      pinchStart = { dist: jarakDuaPointer(), zoom };
    }
  });

  stageEl.addEventListener('pointermove', (e) => {
    if (!img || !pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 2 && pinchStart && pinchStart.dist > 0) {
      const dist = jarakDuaPointer();
      setZoom(pinchStart.zoom * (dist / pinchStart.dist));
    } else if (pointers.size === 1 && dragStart) {
      panX = dragStart.panX + (e.clientX - dragStart.x);
      panY = dragStart.panY + (e.clientY - dragStart.y);
      render();
    }
  });

  const selesaiPointer = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size === 1) {
      const p = [...pointers.values()][0];
      dragStart = { x: p.x, y: p.y, panX, panY };
      pinchStart = null;
    } else {
      dragStart = null;
      pinchStart = null;
    }
  };
  stageEl.addEventListener('pointerup', selesaiPointer);
  stageEl.addEventListener('pointercancel', selesaiPointer);

  // Wheel zoom di desktop
  stageEl.addEventListener('wheel', (e) => {
    if (!img) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.12 : -0.12;
    setZoom(zoom + delta);
  }, { passive: false });

  // Tombol kontrol zoom, putar, reset
  zoomInput?.addEventListener('input', () => setZoom(zoomInput.value));
  btnZoomIn?.addEventListener('click', () => setZoom(zoom + 0.2));
  btnZoomOut?.addEventListener('click', () => setZoom(zoom - 0.2));
  btnRotate?.addEventListener('click', () => {
    if (!img) return;
    rotDeg = (rotDeg + 90) % 360;
    render();
  });
  btnReset?.addEventListener('click', () => {
    if (!img) return;
    resetPosisi();
  });

  return {
    muatFile,
    muatUrl,
    kosongkan,
    eksporFile,
    adaGambar: () => Boolean(img),
  };
}
