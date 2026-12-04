// Logic for pages/informasi.html — Halaman Informasi Publik (Lokasi, Kontak Pengelola, & Peraturan Kost)
import { mountNavbar } from '../components/navbar.js';
import { landingNavItems, mountMobileBottomNav } from '../components/mobile-bottom-nav.js';
import { getSemuaPeraturanPublik } from '../services/public-service.js';
import { $, urlAman } from '../utils/dom.js';

mountNavbar({
  topEl: $('top-nav'),
  active: 'informasi',
  actions: [
    { label: 'Masuk', href: '/auth/penyewa-login', solid: true },
  ],
});

mountMobileBottomNav({
  rootEl: $('bottom-nav'),
  variant: 'landing',
  items: landingNavItems,
  active: 'informasi',
});

document.querySelectorAll('[data-copy]').forEach((btn) => {
  btn.addEventListener('click', () => {
    navigator.clipboard?.writeText(btn.dataset.copy ?? '');
    const awal = btn.textContent;
    btn.textContent = 'Disalin ✓';
    btn.classList.add('border-green-300', 'bg-green-50', 'text-green-700');
    setTimeout(() => {
      btn.textContent = awal;
      btn.classList.remove('border-green-300', 'bg-green-50', 'text-green-700');
    }, 1500);
  });
});

async function muatPeraturanPublik() {
  const skeleton = $('peraturan-skeleton');
  const listEl   = $('peraturan-list');
  const kosongEl = $('peraturan-kosong');
  const errorBox = $('peraturan-error');
  if (!skeleton || !listEl || !kosongEl) return;

  errorBox?.classList.add('hidden');
  kosongEl.classList.add('hidden');
  listEl.classList.add('hidden');
  listEl.classList.remove('grid');
  skeleton.classList.remove('hidden');

  try {
    const list = await getSemuaPeraturanPublik();
    skeleton.classList.add('hidden');

    if (list.length === 0) {
      kosongEl.classList.remove('hidden');
      return;
    }

    listEl.replaceChildren(...list.map((item, idx) => {
      const li = document.createElement('li');
      li.className = 'flex items-start gap-3 rounded-xl bg-[var(--color-cream)]/60 p-3.5';

      const num = document.createElement('span');
      num.className = 'flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)] text-xs font-semibold text-[var(--color-cream)]';
      num.textContent = String(idx + 1);

      const content = document.createElement('div');
      content.className = 'min-w-0 flex-1';

      const teks = typeof item === 'string'
        ? item
        : (item.deskripsi ?? item.isi ?? item.peraturan ?? item.judul ?? '-');

      const desc = document.createElement('p');
      desc.className = 'whitespace-pre-line text-sm leading-relaxed text-[var(--color-ink)]';
      desc.textContent = teks;
      content.append(desc);

      const imgUrl = typeof item === 'object' ? urlAman(item?.gambar ?? item?.foto) : null;
      if (imgUrl) {
        const img = document.createElement('img');
        img.src = imgUrl;
        img.alt = 'Gambar peraturan kost';
        img.loading = 'lazy';
        img.className = 'mt-2.5 max-h-40 rounded-lg border border-black/10 bg-white object-cover';
        img.addEventListener('error', () => img.remove());
        content.append(img);
      }

      li.append(num, content);
      return li;
    }));

    listEl.classList.remove('hidden');
    listEl.classList.add('grid');
  } catch (err) {
    skeleton.classList.add('hidden');
    if (errorBox) {
      $('peraturan-error-teks').textContent = err?.message || 'Gagal memuat daftar peraturan kost saat ini.';
      errorBox.classList.remove('hidden');
    } else {
      kosongEl.textContent = 'Gagal memuat daftar peraturan kost saat ini.';
      kosongEl.classList.remove('hidden');
    }
  }
}

$('btn-peraturan-ulang')?.addEventListener('click', muatPeraturanPublik);
muatPeraturanPublik();
