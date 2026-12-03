import { el } from '../utils/dom.js';

function garis(ukuran = 'w-3/4') {
  const elemen = el('div', `h-4 ${ukuran} rounded bg-[var(--color-primary)]/10`);
  elemen.setAttribute('aria-hidden', 'true');
  return elemen;
}

function kartuSkeleton() {
  const kartu = el('article', 'animate-pulse rounded-xl bg-[var(--color-surface)] p-4 shadow-sm md:p-5');
  kartu.setAttribute('aria-hidden', 'true');
  kartu.append(
    garis('w-2/5'),
    el('div', 'mt-4 h-8 w-3/5 rounded bg-[var(--color-primary)]/15'),
    el('div', 'mt-3 h-3 w-4/5 rounded bg-[var(--color-primary)]/10'),
  );
  return kartu;
}

export function tampilkanSkeletonKartu(wadah, jumlah = 4) {
  wadah.setAttribute('aria-busy', 'true');
  wadah.replaceChildren(...Array.from({ length: jumlah }, kartuSkeleton));
}

export function tampilkanSkeletonGrafik(wadah) {
  const kartuKas = el('div', 'animate-pulse rounded-xl bg-[var(--color-surface)] p-4 shadow-sm md:p-5');
  kartuKas.setAttribute('aria-hidden', 'true');
  kartuKas.append(garis('w-2/5'), garis('mt-2 w-3/5'));
  const grafik = el('div', 'mt-5 flex h-56 items-end justify-around gap-3 rounded-lg bg-[var(--color-cream)] p-5');
  [42, 68, 34, 82, 56, 73].forEach((tinggi) => {
    const batang = el('div', 'w-6 rounded-t bg-[var(--color-primary)]/15');
    batang.style.height = `${tinggi}%`;
    grafik.append(batang);
  });
  kartuKas.append(grafik);

  const kartuKamar = el('div', 'animate-pulse rounded-xl bg-[var(--color-surface)] p-4 shadow-sm md:p-5');
  kartuKamar.setAttribute('aria-hidden', 'true');
  kartuKamar.append(garis('w-2/5'), garis('mt-2 w-3/5'));
  const isiKamar = el('div', 'mt-5 flex items-center justify-center gap-5');
  isiKamar.append(el('div', 'h-36 w-36 shrink-0 rounded-full border-[18px] border-[var(--color-primary)]/10'));
  const daftar = el('div', 'w-2/5 space-y-4');
  daftar.append(garis('w-full'), garis('w-4/5'), garis('w-full'), garis('w-3/4'));
  isiKamar.append(daftar);
  kartuKamar.append(isiKamar);

  wadah.setAttribute('aria-busy', 'true');
  wadah.replaceChildren(kartuKas, kartuKamar);
}

export function tampilkanSkeletonTabel(tbody, jumlahKolom, jumlahBaris = 5, labelKolom = []) {
  const baris = Array.from({ length: jumlahBaris }, (_, indeksBaris) => {
    const tr = el('tr', 'border-b border-[var(--color-primary)]/10');
    tr.setAttribute('aria-hidden', 'true');
    for (let indeksKolom = 0; indeksKolom < jumlahKolom; indeksKolom += 1) {
      const td = el('td', 'px-3 py-3');
      if (labelKolom[indeksKolom]) td.dataset.label = labelKolom[indeksKolom];
      const ukuran = indeksKolom === 0 ? 'w-3/4' : indeksBaris % 2 ? 'w-2/5' : 'w-3/5';
      td.append(garis(ukuran));
      tr.append(td);
    }
    return tr;
  });
  tbody.setAttribute('aria-busy', 'true');
  tbody.replaceChildren(...baris);
}

export function tandaiSelesaiMemuat(wadah) {
  wadah.setAttribute('aria-busy', 'false');
}
