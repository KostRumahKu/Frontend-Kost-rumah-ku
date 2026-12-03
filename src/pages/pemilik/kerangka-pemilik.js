import { pasangNavigasiPemilik } from '../../components/navigasi-pemilik.js';
import { $, el } from '../../utils/dom.js';
import { wajibMasukPemilik, keluarPemilik } from '../../utils/penjaga-sesi-pemilik.js';

try {
  const respons = await fetch('/config');
  window.__ENV__ = respons.ok ? await respons.json() : {};
} catch {
  window.__ENV__ = {};
}

export function pasangKerangkaPemilik({ judul, aktif }) {
  const sesi = wajibMasukPemilik();
  if (!sesi) return null;

  const isiAwal = $('konten-halaman-pemilik');
  const sisi = el('aside', 'hidden shrink-0 md:block');
  const halaman = el('div', 'flex min-w-0 flex-1 flex-col');
  const header = el('header', 'flex shrink-0 items-center justify-between gap-3 border-b border-black/10 bg-[var(--color-surface)] px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-8 md:py-4');
  const identitas = el('div');
  const judulHalaman = el('h1', 'font-[family-name:var(--font-heading)] text-2xl font-semibold md:text-3xl', judul);
  const salam = el('p', 'text-base text-[var(--color-muted)]', sesi.nama ? `Halo, ${sesi.nama}` : 'Ringkasan operasional kost Anda.');
  const tombolKeluar = el('button', 'min-h-11 rounded-lg border border-[var(--color-primary)]/30 px-4 py-2 text-base font-medium text-[var(--color-primary)] md:hidden', 'Keluar');
  tombolKeluar.setAttribute('aria-label', 'Keluar dari akun pemilik');
  tombolKeluar.type = 'button';
  tombolKeluar.addEventListener('click', keluarPemilik);
  identitas.append(judulHalaman, salam);
  header.append(identitas, tombolKeluar);

  const tautanLewati = el('a', 'sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:text-base focus:font-semibold focus:text-[var(--color-primary)] focus:shadow-lg', 'Lewati navigasi, ke konten utama');
  tautanLewati.href = '#konten-pemilik';
  const konten = el('main', 'min-h-0 flex-1 overflow-y-auto p-4 pb-32 md:p-8 md:pb-4');
  konten.id = 'konten-pemilik';
  konten.tabIndex = -1;
  konten.append(...isiAwal.childNodes);
  halaman.append(tautanLewati, header, konten);

  const bawah = el('div', 'md:hidden');
  const akar = el('div', 'flex h-dvh w-full overflow-hidden bg-[var(--color-cream)] font-[family-name:var(--font-body)] text-[var(--color-ink)]');
  akar.append(sisi, halaman);

  document.body.className = 'owner-experience m-0';
  isiAwal.replaceWith(akar);
  document.body.append(bawah);

  pasangNavigasiPemilik({ sisi, bawah, aktif, saatKeluar: keluarPemilik });
  return { sesi, konten };
}
