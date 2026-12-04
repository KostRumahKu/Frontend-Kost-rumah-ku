import { mountPenghuniNav } from '../../components/penghuni-nav.js';
import { requireRole, logout } from '../../utils/auth-guard.js';
import { konfirmasiKeluar } from '../../utils/confirm-dialog.js';
import { $, tampilPesan, urlAman, formatTanggalSaja, pasangDialog } from '../../utils/dom.js';
import {
  getTagihan,
  kirimPembayaran,
  getDaftarRekening,
} from '../../services/penyewa-service.js';
import { pasangUploaderGambar } from '../../services/upload-service.js';

let tagihanBelumLunas = [];
let rekeningList = [];
let uploaderBukti = null;
let totalTransferSekarang = 0;

const getIdTagihan = (t) => t?._id ?? t?.id ?? t?.['id-tagihan'] ?? '';

const normalStatus = (status) =>
  String(status ?? '').trim().toLowerCase().replace(/[\s_]+/g, '-');

const bisaDibayar = (status) => {
  const s = normalStatus(status);
  return ['belum-bayar', 'belum-lunas', 'menunggu-pembayaran', 'unpaid', 'pending', 'ditolak', 'terlambat'].includes(s);
};

const sesi = requireRole('penyewa');
if (sesi) init();

function extractTagihanList(data) {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== 'object') return [];
  for (const key of ['tagihan', 'riwayat', 'daftar', 'items', 'data']) {
    if (Array.isArray(data[key])) return data[key];
  }
  if (data._id || data.id || data['bulan-tagihan']) return [data];
  return [];
}

function formatRupiah2(angka) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(angka ?? 0));
}

function init() {
  mountPenghuniNav({
    sidebarEl: $('sidebar'),
    bottomEl:  $('bottom-nav'),
    active:    'pembayaran',
    onLogout:  logout,
  });
  $('logout-mobile').addEventListener('click', () => void konfirmasiKeluar(logout));

  const q = new URLSearchParams(window.location.search);
  const prefBulan = Number(q.get('bulan'));
  if (Number.isInteger(prefBulan) && prefBulan >= 1 && prefBulan <= 24) {
    $('jumlah-bulan').value = String(prefBulan);
  }

  $('pilih-tagihan').addEventListener('change', perbaruiRingkasan);
  $('jumlah-bulan').addEventListener('input', perbaruiRingkasan);

  $('btn-bulan-kurang')?.addEventListener('click', () => {
    const cur = Math.max(1, Number($('jumlah-bulan').value) || 1);
    $('jumlah-bulan').value = String(Math.max(1, cur - 1));
    perbaruiRingkasan();
  });
  $('btn-bulan-tambah')?.addEventListener('click', () => {
    const cur = Math.max(1, Number($('jumlah-bulan').value) || 1);
    $('jumlah-bulan').value = String(Math.min(24, cur + 1));
    perbaruiRingkasan();
  });

  document.querySelectorAll('[data-quick-bulan]').forEach((btn) => {
    btn.addEventListener('click', () => {
      $('jumlah-bulan').value = btn.dataset.quickBulan;
      perbaruiRingkasan();
    });
  });

  const updatePreview = (rawUrl) => {
    const url = urlAman(rawUrl);
    if (url) {
      $('preview-img').src = url;
      $('preview-wrap').classList.remove('hidden');
    } else {
      $('preview-wrap').classList.add('hidden');
    }
  };

  uploaderBukti = pasangUploaderGambar({
    inputFile: $('bukti-file'),
    dropzone: $('bukti-dropzone'),
    statusEl: $('bukti-upload-status'),
    progressWrap: $('bukti-progress-wrap'),
    progressBar: $('bukti-progress-bar'),
    folder: 'bukti-pembayaran',
    auth: true,
    onUploaded: ({ url }) => {
      $('bukti-url').value = url;
      updatePreview(url);
      tampilPesan('', '');
    },
    onError: (msg) => {
      if (msg) tampilPesan('error', msg);
    },
    onStateChange: (sedangUpload) => {
      $('btn-submit-bayar').disabled = sedangUpload;
    },
  });

  $('form-pembayaran').addEventListener('submit', submitPembayaran);
  $('btn-pay-ulang')?.addEventListener('click', muatData);
  const dlgQris = $('dlg-qris-zoom');
  if (dlgQris) pasangDialog(dlgQris);

  muatData();
}

function tagihanTerpilih() {
  const id = $('pilih-tagihan').value;
  return tagihanBelumLunas.find((t) => getIdTagihan(t) === id) ?? tagihanBelumLunas[0] ?? null;
}

function perbaruiRingkasan() {
  const t = tagihanTerpilih();
  if (!t) return;

  const bulan = Math.max(1, Math.min(24, Number($('jumlah-bulan').value) || 1));
  const perBulan = Number(t['jumlah-tagihan'] ?? 0);

  if ($('btn-bulan-kurang')) $('btn-bulan-kurang').disabled = bulan <= 1;
  if ($('btn-bulan-tambah')) $('btn-bulan-tambah').disabled = bulan >= 24;
  document.querySelectorAll('[data-quick-bulan]').forEach((btn) => {
    const aktif = Number(btn.dataset.quickBulan) === bulan;
    btn.className = aktif
      ? 'penghuni-tap cursor-pointer rounded-full border border-[var(--color-primary)] bg-[var(--color-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--color-cream)] shadow-xs transition-all active:scale-95'
      : 'penghuni-tap cursor-pointer rounded-full border border-[var(--color-primary)]/25 px-3 py-1.5 text-xs font-semibold text-[var(--color-primary)] transition-all active:scale-95 hover:bg-[var(--color-cream)]';
  });

  totalTransferSekarang = perBulan * bulan;
  const totalFormatted = formatRupiah2(totalTransferSekarang);

  $('sum-nomor').textContent    = t['nomor-tagihan'] ?? getIdTagihan(t) ?? '-';
  $('sum-periode').textContent  = t['bulan-tagihan'] ?? '-';
  $('sum-tempo').textContent    = formatTanggalSaja(t['tanggal-jatuh-tempo']);
  $('sum-perbulan').textContent = formatRupiah2(perBulan);
  $('sum-total').textContent    = totalFormatted;

  const detailTotal = $('detail-total-transfer');
  if (detailTotal) detailTotal.textContent = totalFormatted;
  const zoomTotal = $('qris-zoom-total');
  if (zoomTotal) zoomTotal.textContent = totalFormatted;
}

async function muatData() {
  const prefId = new URLSearchParams(window.location.search).get('id') ?? '';
  const errorBox = $('pay-load-error');
  errorBox?.classList.add('hidden');
  $('pay-konten').classList.add('hidden');
  $('pay-kosong').classList.add('hidden');
  $('pay-skeleton').classList.remove('hidden');

  try {
    const [dataTagihan, dataRekening] = await Promise.all([
      getTagihan(),
      getDaftarRekening().catch(() => []),
    ]);

    const rawList = extractTagihanList(dataTagihan);
    tagihanBelumLunas = rawList.filter((t) => bisaDibayar(t.status));
    rekeningList = Array.isArray(dataRekening)
      ? dataRekening
      : (Array.isArray(dataRekening?.rekening) ? dataRekening.rekening : []);

    $('pay-skeleton').classList.add('hidden');

    if (tagihanBelumLunas.length === 0) {
      $('pay-konten').classList.add('hidden');
      $('pay-kosong').classList.remove('hidden');
      return;
    }

    $('pay-kosong').classList.add('hidden');

    const select = $('pilih-tagihan');
    select.disabled = false;
    select.replaceChildren(
      ...tagihanBelumLunas.map((t) => {
        const label = `${t['bulan-tagihan'] ?? 'Tagihan'} — ${formatRupiah2(t['jumlah-tagihan'])}`;
        return new Option(label, getIdTagihan(t));
      })
    );

    if (prefId && tagihanBelumLunas.some((t) => getIdTagihan(t) === prefId)) {
      select.value = prefId;
    }

    perbaruiRingkasan();
    renderRekening();
    $('pay-konten').classList.remove('hidden');
  } catch (err) {
    $('pay-skeleton').classList.add('hidden');
    if (errorBox) {
      $('pay-load-error-teks').textContent = err.message;
      errorBox.classList.remove('hidden');
    } else {
      tampilPesan('error', err.message);
    }
  }
}

function normalJenis(jenis) {
  return String(jenis ?? '').trim().toLowerCase();
}

function labelJenisRekening(jenis) {
  const j = normalJenis(jenis);
  if (j === 'qris') return 'QRIS';
  if (j === 'transfer-bank') return 'Transfer Bank';
  if (j === 'e-wallet') return 'E-Wallet';
  return jenis ? String(jenis) : 'Transfer';
}

function buatSvgIkon(jenis) {
  const j = normalJenis(jenis);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('class', 'h-5 w-5 text-[var(--color-primary)]');
  svg.setAttribute('aria-hidden', 'true');

  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');

  if (j === 'qris') {
    path.setAttribute('d', 'M3.75 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0 1 3.75 9.375v-4.5ZM3.75 14.625c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5a1.125 1.125 0 0 1-1.125-1.125v-4.5ZM13.5 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0 1 13.5 9.375v-4.5ZM13.5 13.5h2.25v2.25H13.5V13.5Zm4.5 0h2.25v2.25H18V13.5Zm-4.5 4.5h2.25v2.25H13.5V18Zm4.5 0h2.25v2.25H18V18Z');
  } else if (j === 'e-wallet') {
    path.setAttribute('d', 'M21 12a2.25 2.25 0 0 0-2.25-2.25H5.25A2.25 2.25 0 0 0 3 12m18 0v6a2.25 2.25 0 0 1-2.25 2.25H5.25A2.25 2.25 0 0 1 3 18v-6m18 0V9M3 12V9m18 0a2.25 2.25 0 0 0-2.25-2.25H5.25A2.25 2.25 0 0 0 3 9m18 0V6a2.25 2.25 0 0 0-2.25-2.25H5.25A2.25 2.25 0 0 0 3 6v3');
  } else {
    path.setAttribute('d', 'M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6 9 6m-1.5 12V10.332A48.36 48.36 0 0 0 12 9.75c-2.551 0-5.056.2-7.5.582V21M3 21h18M12 6.75h.008v.008H12V6.75Z');
  }

  svg.append(path);
  return svg;
}

function buatIkonMetode(r) {
  const box = document.createElement('div');
  box.className = 'flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--color-primary)]/12 bg-white shadow-2xs';

  const logoUrl = urlAman(r['logo-bank']);
  if (logoUrl) {
    const img = document.createElement('img');
    img.src = logoUrl;
    img.alt = '';
    img.className = 'h-7 w-7 object-contain';
    img.addEventListener('error', () => {
      img.remove();
      box.append(buatSvgIkon(r.jenis));
    });
    box.append(img);
  } else {
    box.append(buatSvgIkon(r.jenis));
  }
  return box;
}

function pasangSalin(btn, teksGetter, labelAsli = 'Salin') {
  let timer = null;
  btn.addEventListener('click', (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    const nilai = typeof teksGetter === 'function' ? teksGetter() : teksGetter;
    if (!nilai) return;
    navigator.clipboard?.writeText(String(nilai));
    btn.textContent = 'Disalin ✓';
    btn.classList.add('border-green-300', 'bg-green-50', 'text-green-700');
    clearTimeout(timer);
    timer = setTimeout(() => {
      btn.textContent = labelAsli;
      btn.classList.remove('border-green-300', 'bg-green-50', 'text-green-700');
    }, 1500);
  });
}

function bukaZoomQris(r, qrisUrl) {
  const dlg = $('dlg-qris-zoom');
  if (!dlg || !qrisUrl) return;
  $('qris-zoom-judul').textContent = r['nama-bank'] ?? 'Kode QRIS';
  $('qris-zoom-pemilik').textContent = `a.n. ${r['nama-pemilik'] ?? '-'}`;
  $('qris-zoom-img').src = qrisUrl;
  $('qris-zoom-total').textContent = formatRupiah2(totalTransferSekarang);
  $('qris-zoom-nmid').textContent = r['nomor-rekening'] ? `NMID / ID: ${r['nomor-rekening']}` : '';
  dlg.showModal();
}

function renderDetailRekening(r) {
  const panel = $('rekening-detail');
  const hint = $('rekening-hint');
  if (!panel) return;

  hint?.classList.add('hidden');
  panel.replaceChildren();

  const jenis = normalJenis(r.jenis);
  const labelJenis = labelJenisRekening(r.jenis);
  const namaBank = r['nama-bank'] ?? '-';
  const namaPemilik = r['nama-pemilik'] ?? '-';
  const nomorRek = r['nomor-rekening'] ?? '-';
  const qrisUrl = urlAman(r['foto-qris']);

  const card = document.createElement('div');
  card.className = 'banner-slide-in rounded-2xl border border-[var(--color-primary)]/20 bg-[var(--color-cream)]/45 p-4 sm:p-5';

  // Header panel detail
  const header = document.createElement('div');
  header.className = 'flex items-center justify-between gap-3';

  const headerLeft = document.createElement('div');
  headerLeft.className = 'flex min-w-0 items-center gap-3';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'min-w-0';

  const titleRow = document.createElement('div');
  titleRow.className = 'flex flex-wrap items-center gap-2';

  const title = document.createElement('p');
  title.className = 'truncate text-sm font-bold text-[var(--color-ink)]';
  title.textContent = namaBank;

  const pillJenis = document.createElement('span');
  pillJenis.className = 'rounded-full bg-[var(--color-primary)]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-primary)]';
  pillJenis.textContent = labelJenis;

  titleRow.append(title, pillJenis);

  const subPemilik = document.createElement('p');
  subPemilik.className = 'mt-0.5 truncate text-xs text-[var(--color-muted)]';
  subPemilik.textContent = `a.n. ${namaPemilik}`;

  titleWrap.append(titleRow, subPemilik);
  headerLeft.append(buatIkonMetode(r), titleWrap);

  const statusDipilih = document.createElement('span');
  statusDipilih.className = 'shrink-0 rounded-full bg-green-100 px-2.5 py-1 text-[11px] font-semibold text-green-800';
  statusDipilih.textContent = 'Dipilih ✓';

  header.append(headerLeft, statusDipilih);
  card.append(header);

  // Kotak isi utama (QRIS besar ATAU nomor rekening/e-wallet)
  const bodyBox = document.createElement('div');
  bodyBox.className = 'mt-4 rounded-xl border border-[var(--color-primary)]/12 bg-white p-4 shadow-2xs';

  if (qrisUrl) {
    // Tampilan QRIS besar & mudah dipindai
    const qrisWrap = document.createElement('div');
    qrisWrap.className = 'flex flex-col items-center text-center';

    const qrFrame = document.createElement('button');
    qrFrame.type = 'button';
    qrFrame.title = 'Klik untuk memperbesar kode QRIS';
    qrFrame.className = 'group relative cursor-zoom-in overflow-hidden rounded-2xl border border-black/10 bg-white p-3 shadow-xs transition-all hover:border-[var(--color-primary)]/40 hover:shadow-md';

    const img = document.createElement('img');
    img.src = qrisUrl;
    img.alt = `QRIS ${namaBank}`;
    img.className = 'mx-auto w-64 max-w-full rounded-lg object-contain sm:w-80';
    img.addEventListener('error', () => {
      qrFrame.remove();
    });

    qrFrame.append(img);
    qrFrame.addEventListener('click', () => bukaZoomQris(r, qrisUrl));

    const nmidInfo = document.createElement('p');
    nmidInfo.className = 'mt-3 font-mono text-xs font-semibold text-[var(--color-primary)] break-all';
    nmidInfo.textContent = nomorRek;

    const btnRow = document.createElement('div');
    btnRow.className = 'mt-3 flex flex-wrap items-center justify-center gap-2';

    const btnZoom = document.createElement('button');
    btnZoom.type = 'button';
    btnZoom.className = 'penghuni-tap inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--color-cream)] transition-all active:scale-95 hover:bg-[var(--color-primary-dark)]';
    btnZoom.innerHTML = '<svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607ZM10.5 7.5v6m3-3h-6" /></svg><span>Perbesar QRIS</span>';
    btnZoom.addEventListener('click', () => bukaZoomQris(r, qrisUrl));

    const btnSalinNmid = document.createElement('button');
    btnSalinNmid.type = 'button';
    btnSalinNmid.className = 'penghuni-tap cursor-pointer rounded-lg border border-[var(--color-primary)]/25 bg-[var(--color-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--color-primary)] transition-all active:scale-95 hover:bg-[var(--color-cream)]';
    btnSalinNmid.textContent = 'Salin NMID';
    pasangSalin(btnSalinNmid, nomorRek, 'Salin NMID');

    btnRow.append(btnZoom, btnSalinNmid);
    qrisWrap.append(qrFrame, nmidInfo, btnRow);
    bodyBox.append(qrisWrap);
  } else {
    // Tampilan Transfer Bank / E-Wallet
    const rekLabel = document.createElement('p');
    rekLabel.className = 'text-[11px] font-semibold uppercase tracking-wide text-[var(--color-muted)]';
    rekLabel.textContent = jenis === 'e-wallet' ? 'Nomor E-Wallet Tujuan' : 'Nomor Rekening Tujuan';

    const rekRow = document.createElement('div');
    rekRow.className = 'mt-1.5 flex items-center justify-between gap-3';

    const norekEl = document.createElement('p');
    norekEl.className = 'font-mono text-base font-bold tracking-wide text-[var(--color-primary)] break-all sm:text-lg';
    norekEl.textContent = nomorRek;

    const btnSalin = document.createElement('button');
    btnSalin.type = 'button';
    btnSalin.className = 'penghuni-tap shrink-0 cursor-pointer rounded-lg border border-[var(--color-primary)]/25 bg-[var(--color-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--color-primary)] transition-all active:scale-95 hover:bg-[var(--color-cream)]';
    btnSalin.textContent = 'Salin';
    pasangSalin(btnSalin, nomorRek, 'Salin');

    rekRow.append(norekEl, btnSalin);

    const pemilikRow = document.createElement('div');
    pemilikRow.className = 'mt-3 flex items-center justify-between gap-2 border-t border-[var(--color-primary)]/10 pt-2.5 text-xs';

    const pemilikLbl = document.createElement('span');
    pemilikLbl.className = 'text-[var(--color-muted)]';
    pemilikLbl.textContent = 'Nama Pemilik Rekening';

    const pemilikVal = document.createElement('span');
    pemilikVal.className = 'font-semibold text-[var(--color-ink)]';
    pemilikVal.textContent = namaPemilik;

    pemilikRow.append(pemilikLbl, pemilikVal);
    bodyBox.append(rekLabel, rekRow, pemilikRow);
  }

  // Baris nominal transfer + salin nominal
  const nominalRow = document.createElement('div');
  nominalRow.className = 'mt-3.5 flex items-center justify-between gap-3 border-t border-[var(--color-primary)]/10 pt-3';

  const nominalLeft = document.createElement('div');
  const nominalLbl = document.createElement('p');
  nominalLbl.className = 'text-[11px] font-medium text-[var(--color-muted)]';
  nominalLbl.textContent = 'Total yang Harus Dibayar';

  const nominalVal = document.createElement('p');
  nominalVal.id = 'detail-total-transfer';
  nominalVal.className = 'text-sm font-bold text-[var(--color-primary)] sm:text-base';
  nominalVal.textContent = formatRupiah2(totalTransferSekarang);

  nominalLeft.append(nominalLbl, nominalVal);

  const btnSalinNominal = document.createElement('button');
  btnSalinNominal.type = 'button';
  btnSalinNominal.className = 'penghuni-tap shrink-0 cursor-pointer rounded-lg border border-[var(--color-primary)]/25 bg-[var(--color-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--color-primary)] transition-all active:scale-95 hover:bg-[var(--color-cream)]';
  btnSalinNominal.textContent = 'Salin Nominal';
  pasangSalin(btnSalinNominal, () => String(Math.round(totalTransferSekarang)), 'Salin Nominal');

  nominalRow.append(nominalLeft, btnSalinNominal);
  bodyBox.append(nominalRow);
  card.append(bodyBox);

  // Panduan / Deskripsi Cara Bayar
  const guide = document.createElement('div');
  guide.className = 'mt-3.5 rounded-xl bg-[var(--color-surface)]/80 px-3.5 py-3 text-xs text-[var(--color-muted)]';

  const guideTitle = document.createElement('p');
  guideTitle.className = 'font-semibold text-[var(--color-ink)]';
  guideTitle.textContent = 'Cara Pembayaran';

  const steps = qrisUrl
    ? [
      'Buka aplikasi mobile banking atau e-wallet (GoPay, OVO, DANA, ShopeePay, BCA, Mandiri, dll).',
      'Pilih menu Scan QR / QRIS, lalu pindai kode QRIS di atas (klik gambar untuk memperbesar).',
      'Masukkan nominal sesuai Total yang Harus Dibayar, selesaikan transaksi, lalu unggah bukti bayar di bawah.',
    ]
    : [
      `Buka aplikasi mobile banking, ATM, atau e-wallet kamu, lalu pilih menu transfer ke ${namaBank}.`,
      `Masukkan nomor tujuan ${nomorRek} a.n. ${namaPemilik} dan nominal sesuai Total yang Harus Dibayar.`,
      'Setelah transaksi berhasil, simpan struk / tangkapan layar lalu unggah pada langkah berikutnya.',
    ];

  const ol = document.createElement('ol');
  ol.className = 'mt-1.5 list-decimal space-y-1 pl-4 leading-relaxed';
  steps.forEach((teks) => {
    const li = document.createElement('li');
    li.textContent = teks;
    ol.append(li);
  });

  guide.append(guideTitle, ol);
  card.append(guide);

  panel.append(card);
  panel.classList.remove('hidden');
}

function renderRekening() {
  const wrap = $('daftar-rekening');
  const detail = $('rekening-detail');
  const hint = $('rekening-hint');

  detail?.classList.add('hidden');
  detail?.replaceChildren();

  if (rekeningList.length === 0) {
    hint?.classList.add('hidden');
    wrap.replaceChildren();
    const p = document.createElement('p');
    p.className = 'text-xs text-[var(--color-muted)]';
    p.textContent = 'Belum ada rekening pembayaran yang terdaftar.';
    wrap.append(p);
    return;
  }

  hint?.classList.remove('hidden');

  wrap.replaceChildren(...rekeningList.map((r) => {
    const idRek = r._id ?? r.id ?? '';
    const jenis = normalJenis(r.jenis);
    const labelJenis = labelJenisRekening(r.jenis);
    const norek = String(r['nomor-rekening'] ?? '').trim();

    const label = document.createElement('label');
    label.className = 'group relative flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--color-primary)]/18 bg-[var(--color-cream)]/35 px-3.5 py-2.5 transition-all hover:border-[var(--color-primary)]/45 hover:bg-[var(--color-cream)]/75 has-[:checked]:border-[var(--color-primary)] has-[:checked]:bg-[var(--color-cream)] has-[:checked]:ring-2 has-[:checked]:ring-[var(--color-primary)]/15';

    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'id-rekening';
    radio.value = idRek;
    radio.className = 'peer sr-only';
    radio.addEventListener('change', () => {
      if (radio.checked) renderDetailRekening(r);
    });

    const info = document.createElement('div');
    info.className = 'min-w-0 flex-1';

    const bank = document.createElement('p');
    bank.className = 'truncate text-sm font-bold text-[var(--color-ink)]';
    bank.textContent = r['nama-bank'] ?? '-';

    const sub = document.createElement('p');
    sub.className = 'mt-0.5 truncate text-[11px] text-[var(--color-muted)]';
    sub.textContent = jenis !== 'qris' && norek.length >= 4
      ? `${labelJenis} • •••• ${norek.slice(-4)}`
      : `${labelJenis} • Scan QR`;

    info.append(bank, sub);

    const indicator = document.createElement('span');
    indicator.className = 'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 border-[var(--color-primary)]/35 bg-white transition-colors peer-checked:border-[var(--color-primary)] peer-checked:bg-[var(--color-primary)]';
    indicator.innerHTML = '<span class="h-1.5 w-1.5 rounded-full bg-white"></span>';

    const chevron = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    chevron.setAttribute('viewBox', '0 0 24 24');
    chevron.setAttribute('fill', 'none');
    chevron.setAttribute('stroke', 'currentColor');
    chevron.setAttribute('stroke-width', '2');
    chevron.setAttribute('class', 'h-4 w-4 shrink-0 text-[var(--color-muted)] transition-transform peer-checked:rotate-90 peer-checked:text-[var(--color-primary)]');
    chevron.setAttribute('aria-hidden', 'true');
    const chevronPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    chevronPath.setAttribute('stroke-linecap', 'round');
    chevronPath.setAttribute('stroke-linejoin', 'round');
    chevronPath.setAttribute('d', 'm8.25 4.5 7.5 7.5-7.5 7.5');
    chevron.append(chevronPath);

    label.append(radio, buatIkonMetode(r), info, indicator, chevron);
    return label;
  }));
}

async function submitPembayaran(e) {
  e.preventDefault();
  tampilPesan('', '');

  const idTagihan = getIdTagihan(tagihanTerpilih());
  const jumlahBulanNum = Number($('jumlah-bulan').value);
  const idRekening = document.querySelector('input[name="id-rekening"]:checked')?.value ?? '';
  const buktiUrl = $('bukti-url').value.trim();

  if (!idTagihan) {
    tampilPesan('error', 'Tagihan dasar belum dipilih.');
    return;
  }
  if (!Number.isInteger(jumlahBulanNum) || jumlahBulanNum < 1 || jumlahBulanNum > 24) {
    tampilPesan('error', 'Jumlah bulan harus berupa angka antara 1 sampai 24.');
    return;
  }
  if (!idRekening) {
    tampilPesan('error', 'Pilih rekening tujuan pembayaran terlebih dahulu.');
    return;
  }
  if (uploaderBukti?.isUploading()) {
    tampilPesan('error', 'Tunggu hingga proses unggah bukti selesai.');
    return;
  }
  if (!urlAman(buktiUrl)) {
    tampilPesan('error', 'Unggah foto bukti pembayaran terlebih dahulu.');
    return;
  }

  const btn = $('btn-submit-bayar');
  btn.disabled = true;
  btn.textContent = 'Mengirim pembayaran...';

  try {
    await kirimPembayaran({
      'id-tagihan-Dasar': idTagihan,
      'jumlah-bulan': String(jumlahBulanNum),
      'bukti-pembayaran': buktiUrl,
      'id-rekening': idRekening,
    });
    tampilPesan('ok', 'Bukti pembayaran berhasil dikirim! Menunggu konfirmasi dari admin.');
    setTimeout(() => window.location.assign('/penghuni/tagihan'), 1200);
  } catch (err) {
    tampilPesan('error', err.message);
    btn.disabled = false;
    btn.textContent = 'Kirim Bukti Pembayaran';
  }
}
