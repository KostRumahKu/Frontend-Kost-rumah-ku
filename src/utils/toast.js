// Notifikasi pop-up melayang (toast) bergaya KostRumahKu — selalu terlihat tanpa perlu scroll ke atas.

const ICON_OK =
  '<svg class="h-4.5 w-4.5" fill="none" stroke="currentColor" stroke-width="2.4" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="m4.5 12.75 6 6 9-13.5" /></svg>';

const ICON_ERROR =
  '<svg class="h-4.5 w-4.5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m0 3.75h.008v.008H12v-.008ZM21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg>';

const ICON_INFO =
  '<svg class="h-4.5 w-4.5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" /></svg>';

const ICON_CLOSE =
  '<svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>';

function pastikanWadahToast() {
  let box = document.getElementById('kost-toast-root');
  if (box) return box;

  box = document.createElement('div');
  box.id = 'kost-toast-root';
  box.className =
    'pointer-events-none fixed left-1/2 top-[max(1rem,env(safe-area-inset-top))] z-[80] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 flex-col gap-2.5 sm:left-auto sm:right-6 sm:top-6 sm:translate-x-0';
  document.body.append(box);
  return box;
}

/**
 * Tampilkan pop-up notifikasi melayang.
 * @param {'ok'|'success'|'error'|'info'} jenis
 * @param {string} teks
 * @param {{ judul?: string, durasi?: number }} [opts]
 */
export function tampilToast(jenis, teks, opts = {}) {
  const pesan = String(teks ?? '').trim();
  if (!pesan) return;

  const tipe = jenis === 'ok' || jenis === 'success'
    ? 'ok'
    : (jenis === 'error' ? 'error' : 'info');

  const root = pastikanWadahToast();
  // Batasi maksimal 2 toast aktif bersamaan agar layar mobile tetap lega
  while (root.children.length >= 2) {
    root.firstElementChild?.remove();
  }

  const card = document.createElement('div');
  card.setAttribute('role', tipe === 'error' ? 'alert' : 'status');
  card.setAttribute('aria-live', tipe === 'error' ? 'assertive' : 'polite');

  const tema = tipe === 'ok'
    ? {
      border: 'border-green-200/90',
      iconWrap: 'bg-green-100 text-green-700',
      icon: ICON_OK,
      judul: opts.judul ?? 'Berhasil',
      judulCls: 'text-green-900',
      durasi: opts.durasi ?? 3000,
    }
    : tipe === 'error'
      ? {
        border: 'border-red-200/90',
        iconWrap: 'bg-red-100 text-red-700',
        icon: ICON_ERROR,
        judul: opts.judul ?? 'Perhatian',
        judulCls: 'text-red-900',
        durasi: opts.durasi ?? 3000,
      }
      : {
        border: 'border-[var(--color-primary)]/20',
        iconWrap: 'bg-[var(--color-cream)] text-[var(--color-primary)]',
        icon: ICON_INFO,
        judul: opts.judul ?? 'Informasi',
        judulCls: 'text-[var(--color-primary)]',
        durasi: opts.durasi ?? 3000,
      };

  card.className = `toast-pop-in pointer-events-auto flex items-start gap-3 rounded-2xl border ${tema.border} bg-[var(--color-surface)]/98 px-4 py-3.5 text-[var(--color-ink)] shadow-xl backdrop-blur-md`;

  const iconEl = document.createElement('span');
  iconEl.className = `mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${tema.iconWrap}`;
  iconEl.innerHTML = tema.icon;

  const body = document.createElement('div');
  body.className = 'min-w-0 flex-1';

  const titleEl = document.createElement('p');
  titleEl.className = `text-xs font-bold leading-snug ${tema.judulCls}`;
  titleEl.textContent = tema.judul;

  const msgEl = document.createElement('p');
  msgEl.className = 'mt-0.5 text-xs leading-relaxed text-[var(--color-ink)]/90 sm:text-[13px]';
  msgEl.textContent = pesan;

  body.append(titleEl, msgEl);

  const btnTutup = document.createElement('button');
  btnTutup.type = 'button';
  btnTutup.setAttribute('aria-label', 'Tutup notifikasi');
  btnTutup.className = 'penyewa-tap -mr-1 -mt-0.5 flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--color-muted)] transition-colors hover:bg-black/5 hover:text-[var(--color-ink)]';
  btnTutup.innerHTML = ICON_CLOSE;

  let closed = false;
  let timer = null;

  const tutup = () => {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    card.classList.remove('toast-pop-in');
    card.classList.add('toast-pop-out');
    window.setTimeout(() => card.remove(), 220);
  };

  btnTutup.addEventListener('click', tutup);
  card.addEventListener('pointerenter', () => clearTimeout(timer));
  card.addEventListener('pointerleave', () => {
    if (!closed) timer = window.setTimeout(tutup, 2000);
  });

  card.append(iconEl, body, btnTutup);
  root.append(card);

  if (tema.durasi > 0) {
    timer = window.setTimeout(tutup, tema.durasi);
  }
}
