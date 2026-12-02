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
  const judulHalaman = el('h1', 'font-[family-name:var(--font-heading)] text-xl font-semibold md:text-2xl', judul);
  const salam = el('p', 'text-sm text-[var(--color-muted)]', sesi.nama ? `Halo, ${sesi.nama}` : 'Ringkasan operasional kost Anda.');
  const tombolKeluar = el('button', 'rounded-lg border border-[var(--color-primary)]/30 px-4 py-2 text-sm font-medium text-[var(--color-primary)] md:hidden', 'Keluar');
  tombolKeluar.type = 'button';
  tombolKeluar.addEventListener('click', keluarPemilik);
  identitas.append(judulHalaman, salam);
  header.append(identitas, tombolKeluar);

  const konten = el('main', 'min-h-0 flex-1 overflow-y-auto p-4 pb-28 md:p-8 md:pb-4');
  konten.id = 'konten-pemilik';
  konten.append(...isiAwal.childNodes);
  halaman.append(header, konten);

  const bawah = el('div', 'md:hidden');
  const akar = el('div', 'flex h-dvh w-full overflow-hidden bg-[var(--color-cream)] font-[family-name:var(--font-body)] text-[var(--color-ink)]');
  akar.append(sisi, halaman);

  document.body.className = 'm-0';
  isiAwal.replaceWith(akar);
  document.body.append(bawah);

  pasangNavigasiPemilik({ sisi, bawah, aktif, saatKeluar: keluarPemilik });
  return { sesi, konten };
}
