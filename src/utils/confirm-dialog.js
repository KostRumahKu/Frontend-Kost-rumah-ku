// Dialog konfirmasi custom bergaya KostRumahKu (bottom-sheet di mobile, modal tengah di desktop)

let dlgSingleton = null;

function pastikanDialog() {
  if (dlgSingleton && document.body.contains(dlgSingleton)) return dlgSingleton;

  const dlg = document.createElement('dialog');
  dlg.id = 'dlg-konfirmasi-global';
  dlg.className =
    'penghuni-sheet m-auto w-[calc(100%-1.5rem)] max-w-sm overflow-hidden rounded-2xl bg-[var(--color-surface)] p-0 text-[var(--color-ink)] shadow-2xl backdrop:bg-black/55';

  dlg.innerHTML = `
    <div class="p-5 sm:p-6">
      <div class="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[var(--color-primary)]/20 sm:hidden" aria-hidden="true"></div>
      <div class="flex items-start gap-3.5">
        <div data-cf-icon class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"></div>
        <div class="min-w-0 flex-1">
          <h3 data-cf-judul class="font-[family-name:var(--font-heading)] text-lg font-semibold leading-snug text-[var(--color-primary)]"></h3>
          <p data-cf-pesan class="mt-1 text-sm leading-relaxed text-[var(--color-muted)]"></p>
        </div>
      </div>
      <div class="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
        <button type="button" data-cf-batal
          class="penghuni-tap w-full cursor-pointer rounded-xl border border-[var(--color-primary)]/25 bg-white px-4 py-2.5 text-sm font-medium text-[var(--color-primary)] transition-all hover:bg-[var(--color-cream)]/60 active:scale-[0.98] sm:w-auto">
          Batal
        </button>
        <button type="button" data-cf-ya
          class="penghuni-tap w-full cursor-pointer rounded-xl px-5 py-2.5 text-sm font-semibold shadow-xs transition-all active:scale-[0.98] sm:w-auto">
          Ya, Lanjutkan
        </button>
      </div>
    </div>`;

  document.body.append(dlg);
  dlgSingleton = dlg;
  return dlg;
}

const ICON_BAHAYA =
  '<svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" /></svg>';

const ICON_INFO =
  '<svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 5.25h.008v.008H12v-.008Z" /></svg>';

/**
 * Menampilkan modal konfirmasi custom.
 * @returns {Promise<boolean>}
 */
export function konfirmasiAksi({
  judul = 'Konfirmasi',
  pesan = 'Apakah kamu yakin ingin melanjutkan?',
  labelYa = 'Ya, Lanjutkan',
  labelBatal = 'Batal',
  bahaya = false,
} = {}) {
  const dlg = pastikanDialog();
  const iconEl  = dlg.querySelector('[data-cf-icon]');
  const judulEl = dlg.querySelector('[data-cf-judul]');
  const pesanEl = dlg.querySelector('[data-cf-pesan]');
  const btnYa   = dlg.querySelector('[data-cf-ya]');
  const btnBtl  = dlg.querySelector('[data-cf-batal]');

  judulEl.textContent = judul;
  pesanEl.textContent = pesan;
  btnYa.textContent   = labelYa;
  btnBtl.textContent  = labelBatal;

  if (bahaya) {
    iconEl.className = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700';
    iconEl.innerHTML = ICON_BAHAYA;
    btnYa.className  = 'penghuni-tap w-full cursor-pointer rounded-xl bg-red-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-red-800 active:scale-[0.98] sm:w-auto';
  } else {
    iconEl.className = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-cream)] text-[var(--color-primary)]';
    iconEl.innerHTML = ICON_INFO;
    btnYa.className  = 'penghuni-tap w-full cursor-pointer rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--color-cream)] shadow-xs transition-all hover:bg-[var(--color-primary-dark)] active:scale-[0.98] sm:w-auto';
  }

  return new Promise((resolve) => {
    let selesai = false;
    const tutup = (hasil) => {
      if (selesai) return;
      selesai = true;
      btnYa.removeEventListener('click', onYa);
      btnBtl.removeEventListener('click', onBatal);
      dlg.removeEventListener('click', onBackdrop);
      dlg.removeEventListener('cancel', onCancel);
      if (dlg.open) dlg.close();
      resolve(hasil);
    };

    const onYa = () => tutup(true);
    const onBatal = () => tutup(false);
    const onBackdrop = (e) => { if (e.target === dlg) tutup(false); };
    const onCancel = (e) => { e.preventDefault(); tutup(false); };

    btnYa.addEventListener('click', onYa);
    btnBtl.addEventListener('click', onBatal);
    dlg.addEventListener('click', onBackdrop);
    dlg.addEventListener('cancel', onCancel);

    if (!dlg.open) dlg.showModal();
  });
}

export async function konfirmasiKeluar(onLogout) {
  const ok = await konfirmasiAksi({
    judul: 'Keluar dari Akun?',
    pesan: 'Kamu perlu masuk kembali dengan email dan kata sandi untuk mengakses portal penghuni.',
    labelYa: 'Ya, Keluar',
    labelBatal: 'Batal',
    bahaya: true,
  });
  if (ok) onLogout?.();
}
