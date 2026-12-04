import { mountPenghuniNav } from '../../components/penghuni-nav.js';
import { requireRole, logout } from '../../utils/auth-guard.js';
import { konfirmasiKeluar } from '../../utils/confirm-dialog.js';
import { getSession, saveSession } from '../../utils/session.js';
import { formatRupiah, formatTanggal } from '../../utils/format.js';
import { $, urlAman, pasangDialog } from '../../utils/dom.js';
import { pasangGeserCarousel, gulirCarouselKeIndex } from '../../utils/carousel-drag.js';
import { apiFetch } from '../../services/api.js';
import {
  getDashboardPenyewa,
  getTagihan,
  getPengumuman,
  getReviewPenyewa,
  buatReviewPenyewa,
  ubahReviewPenyewa,
  matikanPengingatReview,
} from '../../services/penyewa-service.js';

let reviewSaatIni = null;
let reviewPengaturanMatikan = false;
let bintangTerpilih = 0;
let bintangHover = 0;
let tanggalMasukPenyewa = null;
let kunciUserReview = 'penyewa';
let modeDialogReview = 'form'; // 'ajakan' | 'form'

const sesi = requireRole('penyewa');
if (sesi) init(sesi);

function init(sesi) {
  mountPenghuniNav({
    sidebarEl: $('sidebar'),
    bottomEl:  $('bottom-nav'),
    active:    'dashboard',
    onLogout:  logout,
  });

  $('logout-mobile').addEventListener('click', () => void konfirmasiKeluar(logout));
  $('btn-dash-ulang').addEventListener('click', () => {
    muatDashboard();
    muatPengumuman();
  });
  pasangDialog($('dlg-pengumuman-dash'));
  pasangIndikatorCarousel();
  pasangReviewUI();

  updateSapaan(sesi.nama);

  muatDashboard();
  muatPengumuman();
}

function pasangIndikatorCarousel() {
  const track = $('dash-stat-carousel');
  const dotsWrap = $('dash-stat-dots');
  if (!track || !dotsWrap) return;

  pasangGeserCarousel(track);

  const dots = [...dotsWrap.querySelectorAll('[data-dot]')];
  const cards = [...track.children];
  let raf = 0;

  const cariAktif = () => {
    const center = track.scrollLeft + track.clientWidth / 2;
    let aktifIdx = 0;
    let jarakMin = Infinity;
    cards.forEach((card, idx) => {
      const cardCenter = card.offsetLeft + card.offsetWidth / 2;
      const d = Math.abs(cardCenter - center);
      if (d < jarakMin) { jarakMin = d; aktifIdx = idx; }
    });
    return aktifIdx;
  };

  const updateDots = () => {
    raf = 0;
    const aktifIdx = cariAktif();
    dots.forEach((dot, idx) => {
      const aktif = idx === aktifIdx;
      dot.classList.toggle('w-6', aktif);
      dot.classList.toggle('w-2', !aktif);
      dot.classList.toggle('bg-[var(--color-primary)]', aktif);
      dot.classList.toggle('bg-[var(--color-primary)]/25', !aktif);
    });
  };

  dots.forEach((dot, idx) => {
    dot.addEventListener('click', () => gulirCarouselKeIndex(track, idx));
  });

  $('btn-dash-stat-prev')?.addEventListener('click', () => {
    gulirCarouselKeIndex(track, Math.max(0, cariAktif() - 1));
  });
  $('btn-dash-stat-next')?.addEventListener('click', () => {
    gulirCarouselKeIndex(track, Math.min(cards.length - 1, cariAktif() + 1));
  });

  track.addEventListener('scroll', () => {
    if (!raf) raf = window.requestAnimationFrame(updateDots);
  }, { passive: true });
}

function updateSapaan(nama) {
  const bersih = (nama ?? '').trim();
  $('nama-penyewa').textContent = bersih || '—';
  $('salam').textContent = bersih ? `Halo, ${bersih.split(' ')[0]}` : '';
}

// ── Format tanggal singkat (DD/MM/YYYY) ───────────────────────────────────────
function formatTanggalSingkat(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

function tambahBulan(date, bulan = 1) {
  const d = new Date(date.getTime());
  const hariAsli = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + Math.max(1, Number(bulan) || 1));
  const hariTerakhir = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(hariAsli, hariTerakhir));
  return d;
}

function hitungAkhirTagihanLunas(tagihan, hargaBulanan) {
  if (!tagihan) return null;
  const dasar = tagihan['tanggal-jatuh-tempo'] ?? tagihan['tanggal-mulai'] ?? tagihan['dibuat-pada'];
  if (!dasar) return null;
  const d = new Date(dasar);
  if (Number.isNaN(d.getTime())) return null;

  let bulan = Number(tagihan['durasi-bulan'] ?? tagihan['jumlah-bulan'] ?? 0);
  if (!bulan && Number(hargaBulanan) > 0 && Number(tagihan['jumlah-tagihan']) > 0) {
    const rasio = Number(tagihan['jumlah-tagihan']) / Number(hargaBulanan);
    if (Number.isInteger(rasio) && rasio >= 1 && rasio <= 24) bulan = rasio;
  }
  return tambahBulan(d, bulan || 1);
}

const BULAN_MAP = {
  januari: 0, februari: 1, febuari: 1, maret: 2, april: 3, mei: 4, juni: 5,
  juli: 6, agustus: 7, september: 8, oktober: 9, november: 10, desember: 11,
};

function parsePeriodeBulan(str) {
  const clean = String(str ?? '').trim().toLowerCase();
  const m = clean.match(/([a-z]+)\s+(\d{4})/);
  if (m && BULAN_MAP[m[1]] !== undefined) {
    return { month: BULAN_MAP[m[1]], year: Number(m[2]) };
  }
  const iso = clean.match(/^(\d{4})-(\d{2})/);
  if (iso) {
    return { month: Number(iso[2]) - 1, year: Number(iso[1]) };
  }
  return null;
}

function cocokBulanIni(nilaiBulan) {
  const p = parsePeriodeBulan(nilaiBulan);
  if (!p) return false;
  const now = new Date();
  return p.month === now.getMonth() && p.year === now.getFullYear();
}

function waktuPeriodeTagihan(t) {
  const p = parsePeriodeBulan(t?.['bulan-tagihan']);
  if (p) {
    // Gunakan tanggal jatuh tempo jika bulan & tahunnya sama, atau akhir bulan tersebut
    if (t?.['tanggal-jatuh-tempo']) {
      const jt = new Date(t['tanggal-jatuh-tempo']);
      if (!Number.isNaN(jt.getTime())) return jt.getTime();
    }
    return new Date(p.year, p.month + 1, 0).getTime();
  }
  if (t?.['tanggal-jatuh-tempo']) {
    const jt = new Date(t['tanggal-jatuh-tempo']);
    if (!Number.isNaN(jt.getTime())) return jt.getTime();
  }
  if (t?.['dibuat-pada']) {
    const dp = new Date(t['dibuat-pada']);
    if (!Number.isNaN(dp.getTime())) return dp.getTime();
  }
  return 0;
}

const normalStatus = (s) => String(s ?? '').trim().toLowerCase().replace(/[\s_]+/g, '-');

function extractList(data, keys = ['tagihan', 'riwayat', 'kamar', 'daftar', 'items', 'data']) {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== 'object') return [];
  for (const k of keys) {
    if (Array.isArray(data[k])) return data[k];
  }
  return [];
}

function pickFirst(...vals) {
  for (const v of vals) {
    if (v !== undefined && v !== null && v !== '') return v;
  }
  return null;
}

// ── Dashboard (Informasi Sewa + Ringkasan Tagihan) ────────────────────────────
async function muatDashboard() {
  const skeleton = $('info-sewa-skeleton');
  const infoEl   = $('info-sewa');
  const kosongEl = $('info-sewa-kosong');
  const errorEl  = $('dash-error');

  errorEl.classList.add('hidden');
  infoEl.classList.add('hidden');
  kosongEl.classList.add('hidden');
  skeleton.classList.remove('hidden');

  try {
    const [data, rawTagihan, rawKamarPublik] = await Promise.all([
      getDashboardPenyewa(),
      getTagihan().catch(() => []),
      apiFetch('/api/public/data-kamar', { auth: false }).catch(() => []),
    ]);

    skeleton.classList.add('hidden');

    // Urutkan tagihan berdasarkan periode paling jauh ke paling lama
    const tagihanList = [...extractList(rawTagihan)].sort(
      (a, b) => waktuPeriodeTagihan(b) - waktuPeriodeTagihan(a)
    );
    const kamarPublikList = extractList(rawKamarPublik);

    perbaruiKartuTagihan(tagihanList);

    const profil =
      data?.profil ??
      data?.pengguna ??
      data?.penyewa ??
      data?.user ??
      (data?.['nama-lengkap'] || data?.email ? data : {}) ??
      {};

    if (profil['nama-lengkap']) {
      updateSapaan(profil['nama-lengkap']);
      const s = getSession();
      if (s && s.nama !== profil['nama-lengkap']) {
        saveSession({ ...s, nama: profil['nama-lengkap'] });
      }
    }

    const kamarObj =
      data?.kamar ??
      data?.['info-kamar'] ??
      data?.['detail-kamar'] ??
      data?.['data-kamar'] ??
      data?.['informasi-kamar'] ??
      {};

    const sewaObj =
      data?.sewa ??
      data?.['info-sewa'] ??
      data?.['informasi-sewa'] ??
      data?.['detail-sewa'] ??
      data?.['data-sewa'] ??
      data?.kontrak ??
      {};

    const tagihanTerbaru = tagihanList[0] ?? {};
    const idKamarRaw = pickFirst(
      kamarObj['id-kamar'],
      kamarObj._id,
      kamarObj.id,
      sewaObj['id-kamar'],
      profil['id-kamar'],
      data?.['id-kamar'],
      tagihanTerbaru['id-kamar'],
      kamarObj['nama-kamar'],
      kamarObj['nomor-kamar'],
      sewaObj['nama-kamar'],
      profil['nama-kamar'],
      tagihanTerbaru['nama-kamar'],
    );

    const idStr = idKamarRaw !== null ? String(idKamarRaw).trim().toLowerCase() : '';
    const emailUser = String(profil.email ?? '').trim().toLowerCase();
    const idUser = String(profil._id ?? profil.id ?? '').trim();

    const kamarMatch = kamarPublikList.find((r) => {
      if (!r || typeof r !== 'object') return false;
      const kandidatIds = [r._id, r.id, r['id-kamar'], r['nama-kamar'], r['nomor-kamar']]
        .filter((x) => x !== undefined && x !== null)
        .map((x) => String(x).trim().toLowerCase());
      if (idStr && kandidatIds.includes(idStr)) return true;

      const penghuni = r['penghuni-aktif'];
      if (penghuni && typeof penghuni === 'object') {
        if (idUser && String(penghuni._id ?? penghuni.id ?? '') === idUser) return true;
        if (emailUser && String(penghuni.email ?? '').toLowerCase() === emailUser) return true;
      }
      return false;
    }) ?? {};

    const penghuniAktifKamar = kamarObj['penghuni-aktif'] ?? kamarMatch['penghuni-aktif'] ?? {};

    const tipeKamar = pickFirst(
      kamarObj['tipe-kamar'],
      kamarObj.tipe,
      sewaObj['tipe-kamar'],
      kamarMatch['tipe-kamar'],
      kamarMatch.tipe,
      profil['tipe-kamar'],
      data?.['tipe-kamar'],
    );

    const nomorKamar = pickFirst(
      kamarObj['nama-kamar'],
      kamarObj['nomor-kamar'],
      kamarObj.nomor,
      sewaObj['nama-kamar'],
      sewaObj['nomor-kamar'],
      kamarMatch['nama-kamar'],
      kamarMatch['nomor-kamar'],
      profil['nama-kamar'],
      data?.['nama-kamar'],
      idKamarRaw,
    );

    let lantai = pickFirst(
      kamarObj.lantai,
      kamarObj['lantai-kamar'],
      sewaObj.lantai,
      kamarMatch.lantai,
      profil.lantai,
      data?.lantai,
    );
    if (!lantai && nomorKamar && /^\d{4}$/.test(String(nomorKamar))) {
      lantai = String(nomorKamar).charAt(0);
    }

    const harga = pickFirst(
      kamarObj.harga,
      kamarObj['harga-sewa'],
      sewaObj.harga,
      sewaObj['harga-sewa'],
      kamarMatch.harga,
      profil.harga,
      data?.harga,
      tagihanTerbaru['jumlah-tagihan'],
    );

    // Cari batas akhir masa sewa:
    // Prioritaskan tanggal berakhir paling jauh antara data sewa, (tanggal-mulai + durasi),
    // dan akhir periode dari tagihan terjauh yang sudah LUNAS (+ durasi bulan tagihan)
    const tagihanLunasTerjauh = tagihanList.find((t) =>
      ['lunas', 'paid', 'terverifikasi'].includes(normalStatus(t.status))
    );

    const tglMulaiSewa = pickFirst(
      sewaObj['tanggal-mulai'],
      sewaObj['mulai-sewa'],
      penghuniAktifKamar['tanggal-mulai'],
      profil['tanggal-mulai'],
      data?.['tanggal-mulai'],
    );
    const durasiSewa = Number(pickFirst(
      sewaObj['durasi-bulan'],
      penghuniAktifKamar['durasi-bulan'],
      profil['durasi-bulan'],
      data?.['durasi-bulan'],
      0,
    ));
    const akhirDariMulai =
      tglMulaiSewa && durasiSewa > 0 && !Number.isNaN(new Date(tglMulaiSewa).getTime())
        ? tambahBulan(new Date(tglMulaiSewa), durasiSewa)
        : null;

    const akhirDariTagihanLunas = hitungAkhirTagihanLunas(tagihanLunasTerjauh, harga);

    const kandidatAkhir = [
      sewaObj['tanggal-berakhir'],
      sewaObj['tanggal-habis'],
      sewaObj['tanggal-selesai'],
      sewaObj['akhir-sewa'],
      sewaObj['selesai-sewa'],
      sewaObj.tanggalBerakhir,
      kamarObj['tanggal-berakhir'],
      penghuniAktifKamar['tanggal-berakhir'],
      penghuniAktifKamar['tanggal-habis'],
      profil['tanggal-berakhir'],
      data?.['tanggal-berakhir'],
      data?.['tanggal-habis'],
      akhirDariMulai,
      akhirDariTagihanLunas,
    ]
      .filter(Boolean)
      .map((val) => (val instanceof Date ? val : new Date(val)))
      .filter((d) => !Number.isNaN(d.getTime()))
      .sort((a, b) => b.getTime() - a.getTime());

    // Jika belum ada tagihan lunas tapi ada tagihan aktif, gunakan jatuh tempo tagihan aktif
    const tglBerakhir =
      kandidatAkhir[0]?.toISOString() ??
      tagihanTerbaru['tanggal-jatuh-tempo'] ??
      null;

    const fotoUrl = urlAman(
      kamarObj.foto ??
      sewaObj.foto ??
      kamarMatch.foto ??
      data?.foto
    );

    // Simpan identitas & tanggal masuk pertama penyewa untuk logika popup review H+3
    kunciUserReview = String(idUser || emailUser || sesi?.email || 'penyewa').toLowerCase();
    tanggalMasukPenyewa = pickFirst(
      tglMulaiSewa,
      profil['dibuat-pada'],
      profil.createdAt,
      sewaObj['dibuat-pada'],
      sewaObj.createdAt,
      data?.['dibuat-pada'],
      data?.createdAt,
    );
    muatReviewPenyewa();

    const adaDataSewa = Boolean(
      tipeKamar || nomorKamar || lantai || harga || tglBerakhir || tagihanList.length > 0
    );

    if (!adaDataSewa) {
      kosongEl.classList.remove('hidden');
      return;
    }

    // Render Foto Kamar
    const fotoWrap        = $('foto-kamar-wrap');
    const fotoImg         = $('foto-kamar');
    const fotoPlaceholder = $('foto-placeholder');

    if (nomorKamar) {
      $('foto-placeholder-label').textContent = `Kamar ${nomorKamar}`;
    }

    if (fotoUrl) {
      fotoImg.src = fotoUrl;
      fotoImg.onerror = () => {
        fotoWrap.classList.add('hidden');
        fotoPlaceholder.classList.replace('hidden', 'flex');
      };
      fotoWrap.classList.replace('hidden', 'block');
    } else {
      fotoPlaceholder.classList.replace('hidden', 'flex');
    }

    // Render Detail Kamar & Sewa
    $('sewa-tipe').textContent   = tipeKamar ?? 'Standard';
    $('sewa-lantai').textContent = lantai ? `${lantai}` : '-';
    $('sewa-nomor').textContent  = nomorKamar ?? '-';
    $('sewa-harga').textContent  = harga ? `${formatRupiah(harga)} / bulan` : '-';

    // Update kartu ringkasan Kamarku di bagian atas
    if (nomorKamar) {
      $('stat-kamar-judul').textContent = `Kamar ${nomorKamar}`;
      const subParts = [
        tipeKamar ? `Tipe ${tipeKamar}` : null,
        lantai ? `Lantai ${lantai}` : null,
      ].filter(Boolean);
      if (subParts.length > 0) {
        $('stat-kamar-sub').textContent = subParts.join(' • ');
      }
    }

    const berakhirFmt = formatTanggalSingkat(tglBerakhir);
    if (berakhirFmt) {
      $('sewa-periode').textContent = `s.d. ${berakhirFmt}`;
    } else if (tagihanLunasTerjauh?.['bulan-tagihan']) {
      $('sewa-periode').textContent = `s.d. ${tagihanLunasTerjauh['bulan-tagihan']}`;
    } else if (tagihanTerbaru['bulan-tagihan']) {
      $('sewa-periode').textContent = `s.d. ${tagihanTerbaru['bulan-tagihan']}`;
    } else {
      $('sewa-periode').textContent = 'Aktif';
    }

    // Status badge
    const statusEl  = $('sewa-status');
    const statusRaw = pickFirst(sewaObj.status, kamarObj.status, profil.status, 'Sedang Disewa');
    const statusKey = normalStatus(statusRaw);
    const statusMap = {
      terisi:          { label: 'Sedang Disewa', cls: 'inline-flex rounded-full bg-green-100 px-3 py-0.5 text-xs font-semibold text-green-800' },
      'sedang-disewa': { label: 'Sedang Disewa', cls: 'inline-flex rounded-full bg-green-100 px-3 py-0.5 text-xs font-semibold text-green-800' },
      aktif:           { label: 'Sedang Disewa', cls: 'inline-flex rounded-full bg-green-100 px-3 py-0.5 text-xs font-semibold text-green-800' },
      dipesan:         { label: 'Dipesan',       cls: 'inline-flex rounded-full bg-amber-100 px-3 py-0.5 text-xs font-semibold text-amber-800' },
    };
    const st = statusMap[statusKey] ?? {
      label: statusRaw,
      cls: 'inline-flex rounded-full bg-green-100 px-3 py-0.5 text-xs font-semibold text-green-800',
    };
    const badge = document.createElement('span');
    badge.className   = st.cls;
    badge.textContent = st.label;
    statusEl.replaceChildren(badge);

    infoEl.classList.remove('hidden');
  } catch (err) {
    skeleton.classList.add('hidden');
    $('dash-error-teks').textContent = err.message;
    errorEl.classList.remove('hidden');
    muatReviewPenyewa();
  }
}

// ── Ringkasan pada Kartu Tagihan di Dashboard ─────────────────────────────────
function perbaruiKartuTagihan(tagihanList) {
  if (!Array.isArray(tagihanList) || tagihanList.length === 0) {
    $('stat-tagihan-nominal').textContent = 'Rp 0';
    $('stat-tagihan-sub').textContent = 'Belum ada tagihan tercatat';
    return;
  }

  const isBelumBayar = (t) =>
    ['belum-bayar', 'belum-lunas', 'menunggu-pembayaran', 'unpaid', 'pending', 'ditolak', 'terlambat'].includes(
      normalStatus(t.status)
    );

  const tagihanBulanIni = tagihanList.find((t) => cocokBulanIni(t['bulan-tagihan']));
  const tagihanBelumBayar = tagihanList.find(isBelumBayar);

  // Jika bulan ini belum bayar → tampilkan Tagihan Bulan Ini
  // Jika bulan ini sudah lunas tapi ada tagihan bulan berikutnya (mis. hasil pengajuan) → tampilkan Tagihan Bulan Berikutnya
  let aktif = null;
  let labelKartu = 'Tagihan Bulan Ini';

  if (tagihanBulanIni && isBelumBayar(tagihanBulanIni)) {
    aktif = tagihanBulanIni;
    labelKartu = 'Tagihan Bulan Ini';
  } else if (tagihanBelumBayar) {
    aktif = tagihanBelumBayar;
    labelKartu = cocokBulanIni(tagihanBelumBayar['bulan-tagihan'])
      ? 'Tagihan Bulan Ini'
      : 'Tagihan Bulan Berikutnya';
  } else if (tagihanBulanIni) {
    aktif = tagihanBulanIni;
    labelKartu = 'Tagihan Bulan Ini';
  } else {
    aktif = tagihanList[0];
    labelKartu = cocokBulanIni(aktif?.['bulan-tagihan'])
      ? 'Tagihan Bulan Ini'
      : 'Tagihan Bulan Berikutnya';
  }

  if (aktif) {
    $('stat-tagihan-label').textContent   = labelKartu;
    $('stat-tagihan-nominal').textContent = formatRupiah(aktif['jumlah-tagihan']);
    $('stat-tagihan-sub').textContent     = `Periode ${aktif['bulan-tagihan'] ?? '-'}`;

    const tempoEl = $('stat-tagihan-tempo');
    if (tempoEl) {
      const tglTempo = aktif['tanggal-jatuh-tempo'] ? formatTanggal(aktif['tanggal-jatuh-tempo']) : '';
      if (tglTempo && tglTempo !== '-') {
        tempoEl.textContent = `Jatuh tempo: ${tglTempo}`;
        tempoEl.classList.remove('hidden');
        tempoEl.classList.add('flex');
      } else {
        tempoEl.classList.add('hidden');
        tempoEl.classList.remove('flex');
      }
    }

    const badge = $('stat-tagihan-badge');
    const st = normalStatus(aktif.status);
    const sedangVerifikasi = ['menunggu-konfirmasi', 'menunggu-verifikasi', 'menunggu'].includes(st);
    const btnBayar = $('btn-dash-bayar');
    if (st === 'lunas') {
      badge.textContent = 'Lunas';
      badge.className = 'inline-flex rounded-full bg-green-100 px-2.5 py-1 text-[11px] font-semibold text-green-800';
      if (btnBayar) {
        btnBayar.href = '/penghuni/tagihan';
        btnBayar.textContent = 'Lihat Tagihan';
        btnBayar.className = 'penghuni-tap inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--color-primary)]/30 bg-[var(--color-cream)]/60 px-4 py-2.5 text-sm font-semibold text-[var(--color-primary)] transition-all duration-200 hover:bg-[var(--color-primary)] hover:text-[var(--color-cream)] active:scale-[0.98]';
      }
    } else if (sedangVerifikasi) {
      badge.textContent = 'Verifikasi';
      badge.className = 'inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-800';
      if (btnBayar) {
        btnBayar.href = '/penghuni/tagihan';
        btnBayar.textContent = 'Pantau Status Tagihan';
        btnBayar.className = 'penghuni-tap inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--color-primary)]/30 bg-[var(--color-cream)]/60 px-4 py-2.5 text-sm font-semibold text-[var(--color-primary)] transition-all duration-200 hover:bg-[var(--color-primary)] hover:text-[var(--color-cream)] active:scale-[0.98]';
      }
    } else {
      badge.textContent = 'Belum Bayar';
      badge.className = 'inline-flex rounded-full bg-red-100 px-2.5 py-1 text-[11px] font-semibold text-red-700';
      if (btnBayar) {
        const idTagihan = aktif._id ?? aktif.id ?? aktif['id-tagihan'] ?? '';
        btnBayar.href = idTagihan
          ? `/penghuni/pembayaran?id=${encodeURIComponent(idTagihan)}`
          : '/penghuni/pembayaran';
        btnBayar.textContent = 'Bayar Sekarang';
        btnBayar.className = 'penghuni-tap inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--color-cream)] shadow-xs transition-all duration-200 hover:bg-[var(--color-primary-dark)] active:scale-[0.98]';
      }
    }
  }
}

// ── Pengumuman terbaru ────────────────────────────────────────────────────────
function bukaDetailPengumuman(item) {
  $('dlg-p-judul').textContent   = item.judul ?? 'Pengumuman';
  $('dlg-p-tanggal').textContent = formatTanggal(item['dibuat-pada']) || '-';

  const body = $('dlg-p-body');
  body.replaceChildren();

  const imgUrl = urlAman(item.gambar);
  if (imgUrl) {
    const img = document.createElement('img');
    img.src = imgUrl;
    img.alt = item.judul ?? 'Gambar pengumuman';
    img.className = 'max-h-56 w-full rounded-xl object-cover';
    img.addEventListener('error', () => img.remove());
    body.append(img);
  }

  const p = document.createElement('p');
  p.className = 'whitespace-pre-line text-sm text-[var(--color-ink)]';
  p.textContent = item.pesan ?? '-';
  body.append(p);

  $('dlg-pengumuman-dash').showModal();
}

async function muatPengumuman() {
  const listEl = $('list-pengumuman');

  try {
    const data = await getPengumuman('aktif');
    const list = Array.isArray(data) ? data : (Array.isArray(data?.pengumuman) ? data.pengumuman : []);

    listEl.replaceChildren();

    $('stat-pengumuman-jumlah').textContent = `${list.length} Pengumuman`;
    if (list[0]?.judul) {
      $('stat-pengumuman-sub').textContent = list[0].judul;
    }

    if (list.length === 0) {
      const kosong = document.createElement('p');
      kosong.className   = 'py-5 text-center text-sm text-[var(--color-muted)]';
      kosong.textContent = 'Belum ada pengumuman aktif.';
      listEl.append(kosong);
      return;
    }

    const urut = [...list]
      .sort((a, b) => new Date(b['dibuat-pada'] ?? 0) - new Date(a['dibuat-pada'] ?? 0))
      .slice(0, 4);

    urut.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'penghuni-tap group flex w-full cursor-pointer items-center gap-3 py-3 text-left transition-colors hover:bg-[var(--color-cream)]/45 -mx-2 px-2 rounded-xl';
      btn.addEventListener('click', () => bukaDetailPengumuman(item));

      const dot = document.createElement('span');
      dot.className = 'h-2 w-2 shrink-0 rounded-full bg-[var(--color-primary)]';
      dot.setAttribute('aria-hidden', 'true');

      const textWrap = document.createElement('div');
      textWrap.className = 'min-w-0 flex-1';

      const judul = document.createElement('p');
      judul.className   = 'truncate text-sm font-semibold text-[var(--color-ink)]';
      judul.textContent = item.judul;

      const tanggal = document.createElement('p');
      tanggal.className = 'mt-0.5 text-xs text-[var(--color-muted)]';
      const d = new Date(item['dibuat-pada']);
      tanggal.textContent = Number.isNaN(d.getTime())
        ? '-'
        : new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(d);

      textWrap.append(judul, tanggal);

      const chevron = document.createElement('span');
      chevron.className = 'shrink-0 text-[var(--color-muted)]/70 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-[var(--color-primary)]';
      chevron.setAttribute('aria-hidden', 'true');
      chevron.innerHTML = '<svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>';

      btn.append(dot, textWrap, chevron);
      listEl.append(btn);
    });
  } catch {
    listEl.replaceChildren();
    const err = document.createElement('p');
    err.className   = 'py-4 text-center text-xs text-[var(--color-muted)]';
    err.textContent = 'Gagal memuat pengumuman.';
    listEl.append(err);
  }
}

// ── Review Penyewa (Lihat, Buat, Ubah — Tanpa Hapus + Popup Otomatis H+3) ────
const LABEL_BINTANG = {
  1: '1 / 5 — Sangat Kurang',
  2: '2 / 5 — Kurang Nyaman',
  3: '3 / 5 — Cukup Nyaman',
  4: '4 / 5 — Nyaman',
  5: '5 / 5 — Sangat Nyaman!',
};

const STAR_MINI_ON  = '<svg class="h-4 w-4 fill-current" viewBox="0 0 20 20" aria-hidden="true"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.958a1 1 0 0 0 .95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.368 2.447a1 1 0 0 0-.364 1.118l1.287 3.957c.3.922-.755 1.688-1.54 1.118l-3.368-2.447a1 1 0 0 0-1.175 0l-3.368 2.447c-.784.57-1.838-.196-1.539-1.118l1.287-3.957a1 1 0 0 0-.364-1.118L2.063 9.385c-.783-.57-.38-1.81.588-1.81h4.162a1 1 0 0 0 .95-.69l1.286-3.958Z" /></svg>';
const STAR_MINI_OFF = '<svg class="h-4 w-4 fill-current text-[var(--color-primary)]/18" viewBox="0 0 20 20" aria-hidden="true"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.958a1 1 0 0 0 .95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.368 2.447a1 1 0 0 0-.364 1.118l1.287 3.957c.3.922-.755 1.688-1.54 1.118l-3.368-2.447a1 1 0 0 0-1.175 0l-3.368 2.447c-.784.57-1.838-.196-1.539-1.118l1.287-3.957a1 1 0 0 0-.364-1.118L2.063 9.385c-.783-.57-.38-1.81.588-1.81h4.162a1 1 0 0 0 .95-.69l1.286-3.958Z" /></svg>';

function ekstrakReviewObj(raw) {
  if (!raw) return null;
  if (Array.isArray(raw)) return raw[0] ?? null;
  if (typeof raw !== 'object') return null;
  for (const k of ['review', 'ulasan', 'data']) {
    if (raw[k] && typeof raw[k] === 'object') {
      return Array.isArray(raw[k]) ? (raw[k][0] ?? null) : raw[k];
    }
  }
  return raw;
}

function punyaIsiReview(r) {
  if (!r || typeof r !== 'object') return false;
  const b = Number(r.bintang ?? r.rating ?? 0);
  const d = String(r.deskripsi ?? r.ulasan ?? '').trim();
  return b >= 1 && d.length > 0;
}

function selisihHariKalender(tglAwal) {
  if (!tglAwal) return 0;
  const d = new Date(tglAwal);
  if (Number.isNaN(d.getTime())) return 0;
  const awal = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const now = new Date();
  const hariIni = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.floor((hariIni - awal) / (1000 * 60 * 60 * 24));
}

function ambilTimestampMasukPertama() {
  if (tanggalMasukPenyewa && !Number.isNaN(new Date(tanggalMasukPenyewa).getTime())) {
    return tanggalMasukPenyewa;
  }
  const key = `penghuni-first-seen:${kunciUserReview}`;
  try {
    const tersimpan = localStorage.getItem(key);
    if (tersimpan) return tersimpan;
    const sekarang = new Date().toISOString();
    localStorage.setItem(key, sekarang);
    return sekarang;
  } catch {
    return new Date().toISOString();
  }
}

function renderBintangPicker() {
  const aktif = bintangHover || bintangTerpilih;
  document.querySelectorAll('#review-stars [data-star]').forEach((btn) => {
    const val = Number(btn.dataset.star);
    const menyala = val <= aktif;
    btn.classList.toggle('text-amber-500', menyala);
    btn.classList.toggle('text-[var(--color-primary)]/20', !menyala);
    btn.setAttribute('aria-checked', String(val === bintangTerpilih));
  });
  $('review-star-label').textContent = aktif
    ? (LABEL_BINTANG[aktif] ?? `${aktif} / 5`)
    : 'Pilih jumlah bintang (1–5)';
}

function renderKartuReview() {
  const skel   = $('review-skeleton');
  const kosong = $('review-kosong');
  const terisi = $('review-terisi');
  const btnTop = $('btn-buka-review');

  skel?.classList.add('hidden');

  if (punyaIsiReview(reviewSaatIni)) {
    const b = Math.max(1, Math.min(5, Math.round(Number(reviewSaatIni.bintang ?? reviewSaatIni.rating ?? 5))));
    const teks = String(reviewSaatIni.deskripsi ?? reviewSaatIni.ulasan ?? '').trim();
    const tgl = reviewSaatIni['diperbarui-pada'] ?? reviewSaatIni.updatedAt ?? reviewSaatIni['dibuat-pada'] ?? reviewSaatIni.createdAt;

    $('review-card-stars').innerHTML = STAR_MINI_ON.repeat(b) + STAR_MINI_OFF.repeat(5 - b);
    $('review-card-rating').textContent = `${b}.0 / 5`;
    $('review-card-tanggal').textContent = tgl ? formatTanggal(tgl) : '';
    $('review-card-teks').textContent = teks;

    kosong.classList.add('hidden');
    kosong.classList.remove('flex');
    terisi.classList.remove('hidden');

    btnTop.textContent = 'Ubah Ulasan';
    btnTop.classList.remove('hidden');
  } else {
    terisi.classList.add('hidden');
    kosong.classList.remove('hidden');
    kosong.classList.add('flex');

    btnTop.textContent = 'Tulis Ulasan';
    btnTop.classList.add('hidden');
  }
}

function tanggalTambahHariIso(hari = 3) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + hari);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

function sudahLewatSnooze(snoozeIso) {
  if (!snoozeIso) return true;
  const m = String(snoozeIso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return true;
  const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const now = new Date();
  const hariIni = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return hariIni >= target;
}

function tampilkanLangkahDialog(mode, hariTinggal = 3) {
  modeDialogReview = mode;
  const stepAjakan = $('review-step-ajakan');
  const stepForm   = $('form-review-penyewa');
  const isAjakan   = mode === 'ajakan';

  stepAjakan?.classList.toggle('hidden', !isAjakan);
  stepForm?.classList.toggle('hidden', isAjakan);

  if (isAjakan) {
    const jmlHari = Math.max(3, Number(hariTinggal) || 3);
    $('dlg-a-pill').textContent = `Sudah ${jmlHari} Hari di KostRumahKu!`;
    $('dlg-a-judul').textContent = `Sudah ${jmlHari} Hari Kamu Tinggal di Sini!`;
    $('dlg-a-sub').textContent =
      `Sudah ${jmlHari} hari kamu menjadi bagian dari KostRumahKu. Yuk luangkan sebentar untuk membagikan pengalaman tinggalmu — ulasanmu sangat membantu kami dan calon penghuni lain.`;
    $('review-jangan-ingatkan').checked = false;
  } else {
    const isEdit = punyaIsiReview(reviewSaatIni);
    const errEl = $('review-form-error');
    errEl.textContent = '';
    errEl.classList.add('hidden');

    bintangTerpilih = isEdit ? Number(reviewSaatIni.bintang ?? reviewSaatIni.rating ?? 0) : 0;
    bintangHover = 0;
    renderBintangPicker();

    const textarea = $('review-deskripsi');
    textarea.value = isEdit ? String(reviewSaatIni.deskripsi ?? reviewSaatIni.ulasan ?? '') : '';
    $('review-char-count').textContent = `${textarea.value.length} / 500`;

    $('dlg-r-pill').textContent = isEdit ? 'Ubah Ulasan' : 'Ulasan Penghuni';
    $('dlg-r-judul').textContent = isEdit
      ? 'Perbarui Ulasanmu'
      : 'Bagaimana Pengalamanmu di KostRumahKu?';
    $('dlg-r-sub').textContent = isEdit
      ? 'Kamu bisa memperbarui penilaian bintang atau isi ulasanmu kapan saja.'
      : 'Beri penilaian bintang 1–5 dan tuliskan kesanmu selama tinggal di sini.';
    $('btn-review-kirim').textContent = isEdit ? 'Simpan Perubahan' : 'Kirim Ulasan';
  }
}

function bukaPopupReview({ mode = 'form', hariTinggal = 3 } = {}) {
  const dlg = $('dlg-review-penyewa');
  if (!dlg || dlg.open) return;
  tampilkanLangkahDialog(mode, hariTinggal);
  dlg.showModal();
}

async function tutupPopupReview() {
  const dlg = $('dlg-review-penyewa');
  const cb = $('review-jangan-ingatkan');
  const btnNanti = $('btn-review-nanti');

  if (modeDialogReview === 'ajakan') {
    if (cb?.checked) {
      // Centang "Jangan ingatkan saya lagi" -> simpan di backend agar tidak pernah muncul lagi
      btnNanti.disabled = true;
      btnNanti.textContent = 'Menyimpan...';
      try {
        await matikanPengingatReview();
        reviewPengaturanMatikan = true;
        try {
          localStorage.setItem(`penghuni-review-mute:${kunciUserReview}`, '1');
          localStorage.removeItem(`penghuni-review-snooze:${kunciUserReview}`);
        } catch { /* noop */ }
      } catch {
        try { localStorage.setItem(`penghuni-review-mute:${kunciUserReview}`, '1'); } catch { /* noop */ }
      } finally {
        btnNanti.disabled = false;
        btnNanti.textContent = 'Nanti Saja';
      }
    } else {
      // Klik "Nanti Saja" tanpa centang -> tunda 3 hari lagi (mis. H+3 -> muncul lagi di H+6)
      try {
        localStorage.setItem(`penghuni-review-snooze:${kunciUserReview}`, tanggalTambahHariIso(3));
      } catch { /* noop */ }
    }
  }

  if (dlg?.open) dlg.close();
}

function pasangReviewUI() {
  const dlg = $('dlg-review-penyewa');
  const form = $('form-review-penyewa');
  const textarea = $('review-deskripsi');
  if (!dlg || !form) return;

  // Tutup saat klik backdrop di luar dialog atau tekan Esc
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) void tutupPopupReview();
  });
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    void tutupPopupReview();
  });

  dlg.querySelectorAll('[data-review-close]').forEach((btn) => {
    btn.addEventListener('click', () => void tutupPopupReview());
  });
  $('btn-review-nanti')?.addEventListener('click', () => void tutupPopupReview());
  $('btn-review-batal')?.addEventListener('click', () => {
    if (dlg.open) dlg.close();
  });

  // Klik "Review Sekarang" di popup ajakan -> masuk ke form review
  $('btn-review-sekarang')?.addEventListener('click', () => {
    tampilkanLangkahDialog('form');
  });

  // Buka langsung form review dari kartu Ulasanku di Dashboard
  $('btn-buka-review')?.addEventListener('click', () => bukaPopupReview({ mode: 'form' }));
  $('btn-tulis-review-kosong')?.addEventListener('click', () => bukaPopupReview({ mode: 'form' }));

  // Interaksi bintang 1–5
  document.querySelectorAll('#review-stars [data-star]').forEach((btn) => {
    const val = Number(btn.dataset.star);
    btn.addEventListener('mouseenter', () => { bintangHover = val; renderBintangPicker(); });
    btn.addEventListener('mouseleave', () => { bintangHover = 0; renderBintangPicker(); });
    btn.addEventListener('click', () => {
      bintangTerpilih = val;
      bintangHover = 0;
      renderBintangPicker();
      $('review-form-error').classList.add('hidden');
    });
  });

  textarea?.addEventListener('input', () => {
    $('review-char-count').textContent = `${textarea.value.length} / 500`;
  });

  // Submit Buat / Ubah Review
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = $('review-form-error');
    errEl.classList.add('hidden');

    const deskripsi = textarea.value.trim();
    if (bintangTerpilih < 1 || bintangTerpilih > 5) {
      errEl.textContent = 'Silakan pilih penilaian bintang antara 1 sampai 5 terlebih dahulu.';
      errEl.classList.remove('hidden');
      return;
    }
    if (!deskripsi) {
      errEl.textContent = 'Tuliskan ulasanmu terlebih dahulu sebelum mengirim.';
      errEl.classList.remove('hidden');
      textarea.focus();
      return;
    }

    const isEdit = punyaIsiReview(reviewSaatIni);
    const btnKirim = $('btn-review-kirim');
    const labelAwal = btnKirim.textContent;
    btnKirim.disabled = true;
    btnKirim.textContent = 'Menyimpan...';

    try {
      const res = isEdit
        ? await ubahReviewPenyewa({ bintang: bintangTerpilih, deskripsi })
        : await buatReviewPenyewa({ bintang: bintangTerpilih, deskripsi });

      const updated = ekstrakReviewObj(res);
      reviewSaatIni = {
        ...(reviewSaatIni ?? {}),
        ...(updated && typeof updated === 'object' ? updated : {}),
        bintang: bintangTerpilih,
        deskripsi,
        terisi: true,
        'diperbarui-pada': new Date().toISOString(),
      };
      reviewPengaturanMatikan = true;
      try { localStorage.removeItem(`penghuni-review-snooze:${kunciUserReview}`); } catch { /* noop */ }
      renderKartuReview();
      dlg.close();
    } catch (err) {
      errEl.textContent = err.message || 'Gagal menyimpan ulasan. Silakan coba lagi.';
      errEl.classList.remove('hidden');
    } finally {
      btnKirim.disabled = false;
      btnKirim.textContent = labelAwal;
    }
  });
}

async function muatReviewPenyewa() {
  try {
    const raw = await getReviewPenyewa();
    const obj = ekstrakReviewObj(raw);
    reviewSaatIni = obj;
    reviewPengaturanMatikan = Boolean(
      obj?.terisi === true ||
      obj?.pengaturan === true ||
      obj?.['jangan-ingatkan'] === true ||
      obj?.janganIngatkan === true ||
      raw?.terisi === true ||
      raw?.pengaturan === true ||
      punyaIsiReview(obj)
    );
  } catch {
    reviewSaatIni = null;
    reviewPengaturanMatikan = false;
  }

  renderKartuReview();

  // Cek apakah popup ajakan perlu muncul otomatis:
  // - Belum pernah review & pengaturan backend belum true
  // - Tidak pernah centang "Jangan ingatkan saya lagi"
  // - Sudah minimal 3 hari sejak masuk pertama kali (mis. masuk tgl 3 -> tgl 6)
  // - Jika sebelumnya klik "Nanti Saja", baru muncul lagi 3 hari kemudian (mis. H+6, H+9, dst)
  let mutedLokal = false;
  let snoozeUntil = null;
  try {
    mutedLokal = localStorage.getItem(`penghuni-review-mute:${kunciUserReview}`) === '1';
    snoozeUntil = localStorage.getItem(`penghuni-review-snooze:${kunciUserReview}`);
  } catch { /* noop */ }

  const tglMasuk = ambilTimestampMasukPertama();
  const hariSejakMasuk = selisihHariKalender(tglMasuk);

  if (
    !punyaIsiReview(reviewSaatIni) &&
    !reviewPengaturanMatikan &&
    !mutedLokal &&
    hariSejakMasuk >= 3 &&
    sudahLewatSnooze(snoozeUntil)
  ) {
    window.setTimeout(() => bukaPopupReview({ mode: 'ajakan', hariTinggal: hariSejakMasuk }), 700);
  }
}
