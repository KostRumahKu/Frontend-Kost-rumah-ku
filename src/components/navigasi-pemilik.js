import { icon } from './icons.js';

const menuPemilik = [
  { id: 'ringkasan', label: 'Ringkasan', ikon: 'home', href: '/dashboard-pemilik' },
  { id: 'analisis', label: 'Analisis', ikon: 'facilities', href: '/pemilik/analisis' },
  { id: 'kamar', label: 'Kamar', ikon: 'rooms', href: '/pemilik/kamar' },
  { id: 'keuangan', label: 'Keuangan', ikon: 'order', href: '/pemilik/keuangan' },
  { id: 'tagihan', label: 'Tagihan', ikon: 'testimonial', href: '/pemilik/tagihan' },
];

function buatTautanMenu(item, aktif, seluler = false) {
  const tautan = document.createElement('a');
  tautan.href = item.href;
  tautan.setAttribute('aria-label', item.label);
  tautan.title = item.label;
  tautan.className = seluler
    ? 'flex h-12 flex-1 items-center justify-center rounded-full text-[var(--color-primary)] transition-colors aria-[current=page]:bg-white/70'
    : 'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-[var(--color-cream)] transition-colors hover:bg-white/10 aria-[current=page]:bg-[var(--color-cream)] aria-[current=page]:text-[var(--color-primary)]';
  if (aktif === item.id) tautan.setAttribute('aria-current', 'page');
  tautan.innerHTML = icon(item.ikon, seluler ? 'h-5 w-5' : 'h-5 w-5 shrink-0');
  if (!seluler) {
    const label = document.createElement('span');
    label.textContent = item.label;
    tautan.append(label);
  }
  return tautan;
}

export function pasangNavigasiPemilik({ sisi, bawah, aktif, saatKeluar }) {
  const wadahSisi = document.createElement('div');
  wadahSisi.className = 'flex h-full w-60 flex-col bg-[var(--color-primary)] text-[var(--color-cream)]';

  const merek = document.createElement('a');
  merek.href = '/dashboard-pemilik';
  merek.className = 'px-4 py-5 font-[family-name:var(--font-heading)] text-lg font-semibold';
  merek.textContent = 'KostRumahKu';

  const daftar = document.createElement('nav');
  daftar.setAttribute('aria-label', 'Navigasi pemilik');
  daftar.className = 'flex-1 px-2';
  const daftarTautan = document.createElement('ul');
  daftarTautan.className = 'space-y-1';
  menuPemilik.forEach((item) => {
    const baris = document.createElement('li');
    baris.append(buatTautanMenu(item, aktif));
    daftarTautan.append(baris);
  });
  daftar.append(daftarTautan);

  const tombolKeluar = document.createElement('button');
  tombolKeluar.type = 'button';
  tombolKeluar.className = 'mx-2 mb-4 rounded-lg px-3 py-2.5 text-left text-sm font-medium hover:bg-white/10';
  tombolKeluar.textContent = 'Keluar';
  tombolKeluar.addEventListener('click', saatKeluar);
  wadahSisi.append(merek, daftar, tombolKeluar);
  sisi.replaceChildren(wadahSisi);

  const navigasiSeluler = document.createElement('nav');
  navigasiSeluler.setAttribute('aria-label', 'Navigasi pemilik');
  navigasiSeluler.className = 'fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex gap-1 rounded-full border border-white/40 bg-[var(--color-cream)]/80 p-2 shadow-lg backdrop-blur-md md:hidden';
  menuPemilik.forEach((item) => navigasiSeluler.append(buatTautanMenu(item, aktif, true)));
  bawah.replaceChildren(navigasiSeluler);
}

