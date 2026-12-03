import { $, el, badge } from '../../utils/dom.js';

const warnaStatus = {
  kosong: 'hijau',
  terisi: 'hijau',
  lunas: 'hijau',
  dipesan: 'kuning',
  'menunggu-validasi': 'kuning',
  perbaikan: 'merah',
  terlambat: 'merah',
  'belum-bayar': 'merah',
  dibatalkan: 'abu',
};

export function tampilkanGalat(id, pesan = '') {
  const elemen = $(id);
  elemen.textContent = pesan;
  elemen.classList.toggle('hidden', !pesan);
}

export function lencanaStatus(status) {
  const kunci = String(status ?? '').toLowerCase();
  const hasil = badge(kunci.replaceAll('-', ' '), warnaStatus[kunci] ?? 'abu');
  hasil.classList.replace('text-xs', 'text-sm');
  hasil.classList.replace('py-1', 'py-1.5');
  return hasil;
}

export function tombolUnduh(label, tindakan) {
  const tombol = el('button', 'min-h-11 rounded-lg border border-[var(--color-primary)]/30 px-3 py-2 text-sm font-semibold text-[var(--color-primary)] hover:bg-[var(--color-primary)]/5', label);
  tombol.type = 'button';
  tombol.addEventListener('click', tindakan);
  return tombol;
}

export function simpanBerkas(berkas, nama) {
  const alamat = URL.createObjectURL(berkas);
  const tautan = el('a');
  tautan.href = alamat;
  tautan.download = nama;
  tautan.click();
  setTimeout(() => URL.revokeObjectURL(alamat), 1000);
}
