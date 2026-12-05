import { icon } from './icons.js';
import { mountMobileBottomNav } from './mobile-bottom-nav.js';

const menuPemilik = [
  { id: 'ringkasan', label: 'Ringkasan', icon: 'home', href: '/dashboard-pemilik' },
  { id: 'analisis', label: 'Analisis', icon: 'facilities', href: '/pemilik/analisis' },
  { id: 'kamar', label: 'Kamar', icon: 'rooms', href: '/pemilik/kamar' },
  { id: 'keuangan', label: 'Keuangan', icon: 'order', href: '/pemilik/keuangan' },
  { id: 'tagihan', label: 'Tagihan', icon: 'testimonial', href: '/pemilik/tagihan' },
];

function buatTautanMenu(item, aktif) {
  const tautan = document.createElement('a');
  tautan.href = item.href;
  tautan.setAttribute('aria-label', item.label);
  tautan.title = item.label;
  tautan.className = 'flex min-h-12 items-center gap-3 rounded-lg px-3 py-3 text-base font-medium text-[var(--color-cream)] transition-colors hover:bg-white/10 aria-[current=page]:bg-[var(--color-cream)] aria-[current=page]:text-[var(--color-primary)]';
  if (aktif === item.id) tautan.setAttribute('aria-current', 'page');
  tautan.innerHTML = icon(item.icon, 'h-5 w-5 shrink-0');
  const label = document.createElement('span');
  label.textContent = item.label;
  tautan.append(label);
  return tautan;
}

export function pasangNavigasiPemilik({ sisi, bawah, aktif, saatKeluar }) {
  const wadahSisi = document.createElement('div');
  wadahSisi.className = 'flex h-full w-64 flex-col bg-[var(--color-primary)] text-[var(--color-cream)]';

  const merek = document.createElement('a');
  merek.href = '/dashboard-pemilik';
  merek.className = 'px-4 py-5 font-[family-name:var(--font-heading)] text-lg font-semibold';
  merek.textContent = 'KostRumahKu';

  const daftar = document.createElement('nav');
  daftar.setAttribute('aria-label', 'Navigasi pemilik');
  daftar.className = 'flex-1 px-3';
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

  mountMobileBottomNav({
    rootEl: bawah,
    variant: 'owner',
    items: menuPemilik,
    active: aktif,
  });
}

