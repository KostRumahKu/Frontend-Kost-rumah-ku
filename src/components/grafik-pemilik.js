import { el } from '../utils/dom.js';
import { formatRupiah } from '../utils/format.js';

const ruangSvg = 'http://www.w3.org/2000/svg';
const statusKamar = [
  { kunci: 'terisi', label: 'Terisi', warna: '#5c3b28' },
  { kunci: 'kosong', label: 'Kosong', warna: '#b5835a' },
  { kunci: 'dipesan', label: 'Dipesan', warna: '#d8b46a' },
  { kunci: 'perbaikan', label: 'Perbaikan', warna: '#a94b3c' },
];

function buatSvg(nama, atribut = {}) {
  const elemen = document.createElementNS(ruangSvg, nama);
  Object.entries(atribut).forEach(([kunci, nilai]) => elemen.setAttribute(kunci, String(nilai)));
  return elemen;
}

function buatKartu(judul, keterangan) {
  const kartu = el('article', 'min-w-0 rounded-xl bg-[var(--color-surface)] p-4 shadow-sm md:p-5');
  kartu.append(
    el('h3', 'font-[family-name:var(--font-heading)] text-base font-semibold', judul),
    el('p', 'mt-1 text-sm leading-relaxed text-[var(--color-muted)]', keterangan),
  );
  return kartu;
}

function lengkapiBulan(daftar) {
  const berdasarkanBulan = new Map(daftar.map((baris) => [baris.periode, baris]));
  const sekarang = new Date();
  const hasil = [];
  for (let mundur = 5; mundur >= 0; mundur -= 1) {
    const tanggal = new Date(sekarang.getFullYear(), sekarang.getMonth() - mundur, 1);
    const periode = `${tanggal.getFullYear()}-${String(tanggal.getMonth() + 1).padStart(2, '0')}`;
    hasil.push(berdasarkanBulan.get(periode) ?? {
      periode,
      label: new Intl.DateTimeFormat('id-ID', { month: 'short', year: 'numeric' }).format(tanggal),
      pemasukan: 0,
      pengeluaran: 0,
    });
  }
  return hasil;
}

function labelBulan(baris) {
  if (baris.label) return String(baris.label).split(' ')[0];
  const [tahun, bulan] = String(baris.periode ?? '').split('-').map(Number);
  return tahun && bulan
    ? new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(new Date(tahun, bulan - 1, 1))
    : '-';
}

function buatRingkasanKasSeluler(daftar) {
  const ringkasan = el('ul', 'space-y-2 sm:hidden');
  daftar.forEach((baris) => {
    const item = el('li', 'rounded-lg bg-[var(--color-cream)] p-3');
    item.append(
      el('h4', 'mb-2 text-base font-semibold', baris.label ?? labelBulan(baris)),
    );
    const nilai = el('div', 'grid grid-cols-1 gap-1');
    nilai.append(
      el('p', 'text-base leading-relaxed text-[var(--color-muted)]', `Pemasukan: ${formatRupiah(Number(baris.pemasukan) || 0)}`),
      el('p', 'text-base leading-relaxed text-[var(--color-muted)]', `Pengeluaran: ${formatRupiah(Number(baris.pengeluaran) || 0)}`),
    );
    item.append(nilai);
    ringkasan.append(item);
  });
  return ringkasan;
}

function nilaiSumbu(nilai) {
  if (nilai >= 1_000_000) return `Rp ${(nilai / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
  if (nilai >= 1_000) return `Rp ${(nilai / 1_000).toLocaleString('id-ID', { maximumFractionDigits: 0 })} rb`;
  return `Rp ${nilai.toLocaleString('id-ID')}`;
}

function buatGrafikKas(daftarBulan) {
  const wadah = el('div', 'mt-4');
  const daftar = lengkapiBulan(daftarBulan);
  if (daftar.every((baris) => !Number(baris.pemasukan) && !Number(baris.pengeluaran))) {
    wadah.append(el('p', 'rounded-lg bg-[var(--color-cream)] p-5 text-center text-base text-[var(--color-muted)]', 'Belum ada transaksi keuangan dalam enam bulan terakhir.'));
    return wadah;
  }

  const lebar = 720;
  const tinggi = 280;
  const batas = { atas: 16, kanan: 12, bawah: 42, kiri: 82 };
  const lebarGrafik = lebar - batas.kiri - batas.kanan;
  const tinggiGrafik = tinggi - batas.atas - batas.bawah;
  const nilaiMaksimum = Math.max(...daftar.flatMap((baris) => [
    Number(baris.pemasukan) || 0,
    Number(baris.pengeluaran) || 0,
  ]));
  const besaran = 10 ** Math.floor(Math.log10(nilaiMaksimum));
  const relatif = nilaiMaksimum / besaran;
  const batasNilai = (relatif <= 1 ? 1 : relatif <= 2 ? 2 : relatif <= 5 ? 5 : 10) * besaran;
  const grafik = buatSvg('svg', {
    viewBox: `0 0 ${lebar} ${tinggi}`,
    role: 'img',
    'aria-label': 'Grafik pemasukan dan pengeluaran per bulan',
    class: 'hidden h-auto w-full overflow-visible sm:block',
  });

  for (let indeks = 0; indeks <= 4; indeks += 1) {
    const nilai = (batasNilai / 4) * indeks;
    const y = batas.atas + tinggiGrafik - (nilai / batasNilai) * tinggiGrafik;
    grafik.append(buatSvg('line', {
      x1: batas.kiri, y1: y, x2: lebar - batas.kanan, y2: y,
      stroke: '#5c3b28', 'stroke-opacity': indeks === 0 ? 0.24 : 0.1,
    }));
    const teks = buatSvg('text', {
      x: batas.kiri - 10, y: y + 4, 'text-anchor': 'end',
      fill: '#7a6455', 'font-size': 13,
    });
    teks.textContent = nilaiSumbu(nilai);
    grafik.append(teks);
  }

  const lebarKelompok = lebarGrafik / daftar.length;
  const lebarBatang = Math.min(24, lebarKelompok * 0.27);
  daftar.forEach((baris, indeks) => {
    const tengah = batas.kiri + lebarKelompok * (indeks + 0.5);
    [
      { kunci: 'pemasukan', nama: 'Pemasukan', warna: '#5c3b28' },
      { kunci: 'pengeluaran', nama: 'Pengeluaran', warna: '#c98c5d' },
    ].forEach((jenis, nomor) => {
      const nilai = Math.max(0, Number(baris[jenis.kunci]) || 0);
      const tinggiBatang = (nilai / batasNilai) * tinggiGrafik;
      const batang = buatSvg('rect', {
        x: tengah + (nomor === 0 ? -lebarBatang - 2 : 2),
        y: batas.atas + tinggiGrafik - tinggiBatang,
        width: lebarBatang,
        height: Math.max(tinggiBatang, 1),
        rx: 4,
        fill: jenis.warna,
      });
      const keterangan = buatSvg('title');
      keterangan.textContent = `${labelBulan(baris)} — ${jenis.nama}: ${formatRupiah(nilai)}`;
      batang.append(keterangan);
      grafik.append(batang);
    });
    const teksBulan = buatSvg('text', {
      x: tengah, y: tinggi - 12, 'text-anchor': 'middle',
      fill: '#7a6455', 'font-size': 14,
    });
    teksBulan.textContent = labelBulan(baris);
    grafik.append(teksBulan);
  });
  wadah.append(grafik, buatRingkasanKasSeluler(daftar));
  return wadah;
}

function buatGrafikKamar(ringkasan = {}) {
  const kartu = buatKartu('Status kamar', 'Komposisi kamar berdasarkan status saat ini.');
  const jumlahKamar = Math.max(0, Number(ringkasan['total-kamar']) || 0);
  const ukuran = 180;
  const tengah = ukuran / 2;
  const jari = 62;
  const keliling = 2 * Math.PI * jari;
  const grafik = buatSvg('svg', {
    viewBox: `0 0 ${ukuran} ${ukuran}`,
    role: 'img',
    'aria-label': `Status dari ${jumlahKamar} kamar`,
    class: 'h-auto w-full',
  });
  grafik.append(buatSvg('circle', {
    cx: tengah, cy: tengah, r: jari, fill: 'none',
    stroke: '#eee4d5', 'stroke-width': 20,
  }));
  let jarak = 0;
  statusKamar.forEach((status) => {
    const jumlah = Math.max(0, Number(ringkasan[status.kunci]) || 0);
    const bagian = jumlahKamar ? jumlah / jumlahKamar : 0;
    if (!bagian) return;
    grafik.append(buatSvg('circle', {
      cx: tengah, cy: tengah, r: jari, fill: 'none',
      stroke: status.warna, 'stroke-width': 20,
      'stroke-dasharray': `${keliling * bagian} ${keliling}`,
      'stroke-dashoffset': -jarak,
      transform: `rotate(-90 ${tengah} ${tengah})`,
    }));
    jarak += keliling * bagian;
  });

  const teksJumlah = buatSvg('text', {
    x: tengah, y: tengah - 2, 'text-anchor': 'middle',
    fill: '#2b1d14', 'font-size': 29, 'font-weight': 600,
  });
  teksJumlah.textContent = String(jumlahKamar);
  const teksJudul = buatSvg('text', {
    x: tengah, y: tengah + 19, 'text-anchor': 'middle',
    fill: '#7a6455', 'font-size': 14,
  });
  teksJudul.textContent = 'total kamar';

  const isi = el('div', 'mt-4 grid grid-cols-[150px_1fr] items-center gap-4 sm:grid-cols-[180px_1fr]');
  const daftar = el('ul', 'space-y-3');
  statusKamar.forEach((status) => {
    const jumlah = Math.max(0, Number(ringkasan[status.kunci]) || 0);
    const persen = jumlahKamar ? Math.round((jumlah / jumlahKamar) * 100) : 0;
    const baris = el('li', 'flex items-center justify-between gap-2 text-sm');
    const label = el('span', 'flex min-w-0 items-center gap-2 text-[var(--color-muted)]');
    const titik = el('span', 'h-2.5 w-2.5 shrink-0 rounded-full');
    titik.style.backgroundColor = status.warna;
    titik.setAttribute('aria-hidden', 'true');
    label.append(titik, el('span', 'truncate', status.label));
    baris.append(label, el('span', 'shrink-0 text-sm font-semibold text-[var(--color-ink)]', `${jumlah} kamar · ${persen}%`));
    daftar.append(baris);
  });
  grafik.append(teksJumlah, teksJudul);
  isi.append(grafik, daftar);
  kartu.append(isi);
  return kartu;
}

export function pasangGrafikPemilik(wadah, { bulanan = [], okupansi = {}, galat = '' } = {}) {
  const kartuKas = buatKartu('Arus kas enam bulan', 'Perbandingan pemasukan dan pengeluaran bulanan.');
  if (galat) {
    kartuKas.append(el('p', 'mt-4 rounded-lg bg-red-50 p-4 text-base text-red-800', galat));
  } else {
    const legenda = el('div', 'mt-4 flex flex-wrap gap-x-5 gap-y-2');
    [
      { label: 'Pemasukan', warna: '#5c3b28' },
      { label: 'Pengeluaran', warna: '#c98c5d' },
    ].forEach((item) => {
      const entri = el('span', 'flex items-center gap-2 text-sm text-[var(--color-muted)]');
      const contoh = el('span', 'h-2.5 w-2.5 rounded-sm');
      contoh.style.backgroundColor = item.warna;
      contoh.setAttribute('aria-hidden', 'true');
      entri.append(contoh, el('span', '', item.label));
      legenda.append(entri);
    });
    kartuKas.append(legenda, buatGrafikKas(bulanan));
  }
  wadah.replaceChildren(kartuKas, buatGrafikKamar(okupansi));
}
