import { mountPenghuniNav } from '../../components/penghuni-nav.js';
import { requireRole, logout } from '../../utils/auth-guard.js';
import { konfirmasiAksi, konfirmasiKeluar } from '../../utils/confirm-dialog.js';
import { getSession, saveSession } from '../../utils/session.js';
import { $, emailRegex, urlAman, pasangDialog, formatTanggalSaja } from '../../utils/dom.js';
import {
  getDashboardPenyewa,
  updateProfil,
  hapusFotoProfil,
  requestOtpEmail,
  verifyOtpEmail,
  gantiPassword,
} from '../../services/penyewa-service.js';
import { uploadGambarCloudinary, validasiFileGambar } from '../../services/upload-service.js';
import { buatAvatarCropper } from '../../utils/avatar-cropper.js';

let emailBaru = '';
let profilSaatIni = {};
let cropperFoto = null;
let sedangUploadFoto = false;

const se = (el, msg) => { el.textContent = msg; el.classList.remove('hidden'); };
const he = (el) => { el.textContent = ''; el.classList.add('hidden'); };
const setInvalid = (el, v) => el.setAttribute('aria-invalid', String(v));

function bersihkanNomorLokal(raw) {
  let digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.startsWith('62')) digits = digits.slice(2);
  while (digits.startsWith('0')) digits = digits.slice(1);
  return digits.slice(0, 14);
}

function getNomorDengan62(inputId) {
  const lokal = bersihkanNomorLokal($(inputId).value);
  return lokal ? `62${lokal}` : '';
}

function normalisasiPenuh62(raw) {
  const lokal = bersihkanNomorLokal(raw);
  return lokal ? `62${lokal}` : '';
}

function setWrapInvalid(wrapId, invalid) {
  const w = $(wrapId);
  if (!w) return;
  w.classList.toggle('border-red-500', Boolean(invalid));
  w.classList.toggle('border-[var(--color-primary)]/30', !invalid);
}

const sesi = requireRole('penyewa');
if (sesi) init();

function setPageMsg(type, msg) {
  he($('page-error'));
  he($('page-success'));
  if (type === 'ok')    se($('page-success'), msg);
  if (type === 'error') se($('page-error'), msg);
  if (msg) window.scrollTo({ top: 0, behavior: 'smooth' });
}

function setLoading(btn, on, label) {
  btn.disabled = on;
  btn.textContent = on ? 'Memproses…' : label;
}

function init() {
  mountPenghuniNav({
    sidebarEl: $('sidebar'),
    bottomEl:  $('bottom-nav'),
    active:    'profil',
    onLogout:  logout,
  });
  $('logout-mobile').addEventListener('click', () => void konfirmasiKeluar(logout));
  $('btn-keluar-profil')?.addEventListener('click', () => void konfirmasiKeluar(logout));
  pasangDialog($('dlg-foto'));
  pasangDialog($('dlg-edit-profil'));
  pasangDialog($('dlg-ganti-email'));
  pasangDialog($('dlg-ganti-password'));

  $('btn-buka-edit-profil')?.addEventListener('click', () => {
    he($('info-error'));
    he($('info-success'));
    $('f-nama').value         = profilSaatIni['nama-lengkap'] ?? '';
    $('f-telepon').value      = bersihkanNomorLokal(profilSaatIni['nomor-telepon']);
    $('f-darurat-nama').value = profilSaatIni['nama-kontak-darurat'] ?? '';
    $('f-darurat-telp').value = bersihkanNomorLokal(profilSaatIni['nomor-kontak-darurat']);
    $('dlg-edit-profil').showModal();
  });

  $('btn-buka-email')?.addEventListener('click', () => {
    he($('email-error'));
    he($('email-success'));
    $('dlg-ganti-email').showModal();
  });

  $('btn-buka-password')?.addEventListener('click', () => {
    he($('pw-error'));
    he($('pw-success'));
    $('form-password').reset();
    $('dlg-ganti-password').showModal();
  });

  document.querySelectorAll('[data-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = $(btn.dataset.toggle);
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.textContent = show ? 'Sembunyikan' : 'Tampilkan';
    });
  });

  $('btn-buka-foto')?.addEventListener('click', () => void bukaDialogFoto());
  $('btn-ganti-foto')?.addEventListener('click', () => {
    if ($('dlg-edit-profil')?.open) $('dlg-edit-profil').close();
    void bukaDialogFoto();
  });

  cropperFoto = buatAvatarCropper({
    stageEl:    $('crop-stage'),
    canvasEl:   $('crop-canvas'),
    zoomInput:  $('crop-zoom'),
    zoomLabel:  $('crop-zoom-label'),
    btnZoomIn:  $('btn-crop-in'),
    btnZoomOut: $('btn-crop-out'),
    btnRotate:  $('btn-crop-rotate'),
    btnReset:   $('btn-crop-reset'),
  });

  const inputFile = $('f-foto-file');
  const dropzone  = $('foto-dropzone');
  const bukaPilihFile = () => { if (!sedangUploadFoto) inputFile?.click(); };

  dropzone?.addEventListener('click', bukaPilihFile);
  dropzone?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      bukaPilihFile();
    }
  });
  $('btn-crop-ganti')?.addEventListener('click', bukaPilihFile);

  const prosesPilihFile = async (file) => {
    if (!file || sedangUploadFoto) return;
    he($('foto-error'));
    try {
      validasiFileGambar(file, 5);
      await cropperFoto.muatFile(file);
      tampilModeCrop(true);
    } catch (err) {
      se($('foto-error'), err.message);
    } finally {
      inputFile.value = '';
    }
  };

  inputFile?.addEventListener('change', () => {
    const file = inputFile.files?.[0];
    if (file) void prosesPilihFile(file);
  });

  ['dragenter', 'dragover'].forEach((ev) => {
    dropzone?.addEventListener(ev, (e) => {
      e.preventDefault();
      if (!sedangUploadFoto) dropzone.classList.add('border-[var(--color-primary)]', 'bg-[var(--color-cream)]');
    });
  });
  ['dragleave', 'drop'].forEach((ev) => {
    dropzone?.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.remove('border-[var(--color-primary)]', 'bg-[var(--color-cream)]');
    });
  });
  dropzone?.addEventListener('drop', (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (file) void prosesPilihFile(file);
  });

  $('form-foto').addEventListener('submit', simpanFotoProfil);
  $('btn-hapus-foto').addEventListener('click', aksiHapusFoto);

  $('form-info').addEventListener('submit', simpanInfoProfil);

  [
    ['f-telepon', 'f-telepon-err', 'wrap-f-telepon'],
    ['f-darurat-telp', 'f-darurat-telp-err', 'wrap-f-darurat-telp'],
  ].forEach(([inputId, errId, wrapId]) => {
    $(inputId).addEventListener('input', () => {
      const cleaned = bersihkanNomorLokal($(inputId).value);
      if ($(inputId).value !== cleaned) $(inputId).value = cleaned;
      he($(errId));
      setInvalid($(inputId), false);
      setWrapInvalid(wrapId, false);
    });
  });
  $('form-email-1').addEventListener('submit', submitRequestOtp);
  $('form-email-2').addEventListener('submit', submitVerifyOtp);
  $('btn-resend-otp').addEventListener('click', kirimUlangOtp);
  $('btn-back-email').addEventListener('click', () => {
    $('email-step-2').classList.add('hidden');
    $('email-step-1').classList.remove('hidden');
    he($('email-error'));
    he($('email-success'));
    emailBaru = '';
  });
  $('f-otp-email').addEventListener('input', () => {
    $('f-otp-email').value = $('f-otp-email').value.replace(/\D/g, '').slice(0, 6);
  });

  $('form-password').addEventListener('submit', submitGantiPassword);
  $('btn-profil-ulang')?.addEventListener('click', muatProfil);

  muatProfil();
}

function renderKontakDarurat(nama, telp) {
  const namaClean = String(nama ?? '').trim();
  const telpClean = String(telp ?? '').trim();
  if ($('profil-darurat-nama')) $('profil-darurat-nama').textContent = namaClean || 'Belum diisi';
  if ($('profil-darurat-telp')) $('profil-darurat-telp').textContent = telpClean || 'Belum diisi';
}

async function muatProfil() {
  const errorBox = $('profil-load-error');
  errorBox?.classList.add('hidden');
  $('profil-konten').classList.add('hidden');
  $('profil-skeleton').classList.remove('hidden');

  try {
    const data = await getDashboardPenyewa();
    const profil = data?.profil ?? data?.pengguna ?? data?.penyewa ?? {};
    const kamar = data?.kamar ?? data?.['info-kamar'] ?? data?.['detail-kamar'] ?? {};
    const sewa  = data?.sewa ?? data?.['info-sewa'] ?? data?.kontrak ?? {};
    profilSaatIni = { ...profil };

    $('profil-skeleton').classList.add('hidden');
    $('profil-konten').classList.remove('hidden');

    tampilFoto(profil['foto-profil']);
    $('profil-nama').textContent    = profil['nama-lengkap'] ?? sesi?.nama ?? '—';
    $('profil-email').textContent   = profil.email ?? '—';
    $('profil-telepon').textContent = profil['nomor-telepon'] ?? '—';

    const namaKamar = kamar?.['nama-kamar'] ?? kamar?.['nomor-kamar'] ?? profil['nama-kamar'] ?? profil['id-kamar'];
    const lantai = kamar?.lantai ?? sewa?.lantai ?? profil?.lantai;
    if (namaKamar) {
      const labelKamar = lantai ? `Kamar ${namaKamar} (Lantai ${lantai})` : `Kamar ${namaKamar}`;
      const badge = $('profil-kamar-badge');
      badge.textContent = lantai ? `Kamar ${namaKamar} • Lantai ${lantai}` : `Kamar ${namaKamar}`;
      badge.classList.remove('hidden');
      if ($('profil-kamar-teks')) $('profil-kamar-teks').textContent = labelKamar;
    } else if ($('profil-kamar-teks')) {
      $('profil-kamar-teks').textContent = 'Belum terhubung';
    }

    const tglMasukRaw =
      sewa?.['tanggal-mulai'] ??
      sewa?.['tanggal-masuk'] ??
      kamar?.['penghuni-aktif']?.['tanggal-masuk'] ??
      profil?.['tanggal-masuk'] ??
      profil?.['dibuat-pada'] ??
      profil?.createdAt ??
      data?.['dibuat-pada'];
    if ($('profil-tgl-masuk')) {
      $('profil-tgl-masuk').textContent = tglMasukRaw ? formatTanggalSaja(tglMasukRaw) : '—';
    }

    renderKontakDarurat(profil['nama-kontak-darurat'], profil['nomor-kontak-darurat']);

    $('f-nama').value         = profil['nama-lengkap'] ?? '';
    $('f-telepon').value      = bersihkanNomorLokal(profil['nomor-telepon']);
    $('f-darurat-nama').value = profil['nama-kontak-darurat'] ?? '';
    $('f-darurat-telp').value = bersihkanNomorLokal(profil['nomor-kontak-darurat']);

    const s = getSession();
    if (s && profil['nama-lengkap'] && s.nama !== profil['nama-lengkap']) {
      saveSession({ ...s, nama: profil['nama-lengkap'] });
    }
  } catch (err) {
    $('profil-skeleton').classList.add('hidden');
    if (errorBox) {
      $('profil-load-error-teks').textContent = err.message;
      errorBox.classList.remove('hidden');
    } else {
      se($('page-error'), err.message);
    }
  }
}

function sinkronAvatarMini(img, ph, safe) {
  if (!img || !ph) return;
  if (safe) {
    img.src = safe;
    img.classList.remove('hidden');
    ph.classList.add('hidden');
    ph.classList.remove('flex');
    img.onerror = () => {
      img.classList.add('hidden');
      ph.classList.remove('hidden');
      ph.classList.add('flex');
    };
  } else {
    img.removeAttribute('src');
    img.classList.add('hidden');
    ph.classList.remove('hidden');
    ph.classList.add('flex');
  }
}

function tampilFoto(url) {
  const img = $('foto-profil');
  const ph  = $('foto-placeholder');
  const btn = $('btn-hapus-foto');
  const safe = urlAman(url);

  sinkronAvatarMini($('edit-foto-preview'), $('edit-foto-ph'), safe);

  if (safe) {
    img.src = safe;
    img.classList.remove('hidden');
    ph.classList.add('hidden');
    ph.classList.remove('flex');
    btn.classList.remove('hidden');
    img.onerror = () => {
      img.classList.add('hidden');
      ph.classList.remove('hidden');
      ph.classList.add('flex');
      btn.classList.add('hidden');
    };
  } else {
    img.removeAttribute('src');
    img.classList.add('hidden');
    ph.classList.remove('hidden');
    ph.classList.add('flex');
    btn.classList.add('hidden');
  }
}

function tampilModeCrop(aktif) {
  $('foto-picker-wrap')?.classList.toggle('hidden', aktif);
  $('crop-editor-wrap')?.classList.toggle('hidden', !aktif);
}

function setProgressFoto(persen, teks = '', jenis = 'info') {
  const wrap   = $('foto-progress-wrap');
  const bar    = $('foto-progress-bar');
  const status = $('foto-upload-status');
  if (wrap && bar) {
    if (persen === null) {
      wrap.classList.add('hidden');
      bar.style.width = '0%';
    } else {
      wrap.classList.remove('hidden');
      bar.style.width = `${persen}%`;
    }
  }
  if (status) {
    status.textContent = teks;
    status.classList.toggle('hidden', !teks);
    status.classList.remove('text-red-700', 'text-green-700', 'text-[var(--color-muted)]');
    if (jenis === 'error') status.classList.add('text-red-700');
    else if (jenis === 'ok') status.classList.add('text-green-700');
    else status.classList.add('text-[var(--color-muted)]');
  }
}

function updatePreviewFoto(rawUrl) {
  sinkronAvatarMini($('foto-preview'), $('foto-preview-ph'), urlAman(rawUrl));
}

function bukaDialogFoto() {
  he($('foto-error'));
  setProgressFoto(null, '');
  cropperFoto?.kosongkan();
  const current = profilSaatIni['foto-profil'] ?? '';
  updatePreviewFoto(current);
  tampilModeCrop(false);
  $('dlg-foto').showModal();
}

async function simpanFotoProfil(e) {
  e.preventDefault();
  he($('foto-error'));

  if (sedangUploadFoto) {
    se($('foto-error'), 'Tunggu hingga proses unggah foto selesai.');
    return;
  }

  if (!cropperFoto?.adaGambar()) {
    se($('foto-error'), 'Pilih foto profil baru terlebih dahulu untuk diunggah.');
    return;
  }

  const nama = $('f-nama').value.trim() || profilSaatIni['nama-lengkap'] || '';
  const telepon = getNomorDengan62('f-telepon') || normalisasiPenuh62(profilSaatIni['nomor-telepon']);
  if (!nama || !telepon) {
    se($('foto-error'), 'Lengkapi nama lengkap dan nomor telepon terlebih dahulu.');
    return;
  }

  const btn = $('btn-simpan-foto');
  sedangUploadFoto = true;
  setLoading(btn, true, 'Simpan foto');

  try {
    setProgressFoto(10, 'Memproses potongan foto...', 'info');
    const filePotong = await cropperFoto.eksporFile('foto-profil.webp');
    const hasil = await uploadGambarCloudinary(filePotong, {
      folder: 'profil',
      auth: true,
      maxMB: 5,
      onProgress: (p) => setProgressFoto(p, `Mengunggah foto... ${p}%`, 'info'),
    });
    const fotoUrl = hasil.url;
    setProgressFoto(100, 'Menyimpan ke profil...', 'ok');

    if (!urlAman(fotoUrl)) {
      throw new Error('Gagal mendapatkan tautan foto yang valid setelah unggah.');
    }

    const payload = {
      'nama-lengkap': nama,
      'nomor-telepon': telepon,
      'foto-profil': fotoUrl,
    };
    const daruratNama = $('f-darurat-nama').value.trim() || profilSaatIni['nama-kontak-darurat'] || '';
    const daruratTelp = getNomorDengan62('f-darurat-telp') || normalisasiPenuh62(profilSaatIni['nomor-kontak-darurat']);
    if (daruratNama) payload['nama-kontak-darurat'] = daruratNama;
    if (daruratTelp) payload['nomor-kontak-darurat'] = daruratTelp;

    await updateProfil(payload);
    profilSaatIni['foto-profil'] = fotoUrl;
    tampilFoto(fotoUrl);
    cropperFoto?.kosongkan();
    $('dlg-foto').close();
    setPageMsg('ok', 'Foto profil berhasil diperbarui.');
  } catch (err) {
    setProgressFoto(null, '');
    se($('foto-error'), err.message);
  } finally {
    sedangUploadFoto = false;
    setLoading(btn, false, 'Simpan foto');
  }
}

async function aksiHapusFoto() {
  const yakin = await konfirmasiAksi({
    judul: 'Hapus Foto Profil?',
    pesan: 'Foto profilmu akan dihapus dan dikembalikan ke avatar default.',
    labelYa: 'Ya, Hapus',
    bahaya: true,
  });
  if (!yakin) return;
  const btn = $('btn-hapus-foto');
  setLoading(btn, true, 'Hapus foto');
  try {
    await hapusFotoProfil();
    profilSaatIni['foto-profil'] = '';
    cropperFoto?.kosongkan();
    tampilFoto(null);
    if ($('dlg-foto')?.open) $('dlg-foto').close();
    setPageMsg('ok', 'Foto profil berhasil dihapus.');
  } catch (err) {
    se($('foto-error'), err.message);
  } finally {
    setLoading(btn, false, 'Hapus foto');
  }
}

async function simpanInfoProfil(e) {
  e.preventDefault();
  he($('info-error'));
  he($('info-success'));
  he($('f-nama-err'));
  he($('f-telepon-err'));
  he($('f-darurat-telp-err'));
  setInvalid($('f-nama'), false);
  setInvalid($('f-telepon'), false);
  setInvalid($('f-darurat-telp'), false);
  setWrapInvalid('wrap-f-telepon', false);
  setWrapInvalid('wrap-f-darurat-telp', false);

  const nama = $('f-nama').value.trim();
  const telepon = getNomorDengan62('f-telepon');
  const daruratTelp = getNomorDengan62('f-darurat-telp');
  let ok = true;

  if (!nama) {
    se($('f-nama-err'), 'Nama lengkap wajib diisi.');
    setInvalid($('f-nama'), true);
    ok = false;
  }
  if (!telepon) {
    se($('f-telepon-err'), 'Nomor telepon wajib diisi (diawali 62).');
    setInvalid($('f-telepon'), true);
    setWrapInvalid('wrap-f-telepon', true);
    ok = false;
  } else if (!/^62\d{8,14}$/.test(telepon)) {
    se($('f-telepon-err'), 'Nomor telepon harus diawali 62 dan terdiri dari 10–16 digit.');
    setInvalid($('f-telepon'), true);
    setWrapInvalid('wrap-f-telepon', true);
    ok = false;
  }
  if (daruratTelp && !/^62\d{8,14}$/.test(daruratTelp)) {
    se($('f-darurat-telp-err'), 'Nomor kontak darurat harus diawali 62 dan terdiri dari 10–16 digit.');
    setInvalid($('f-darurat-telp'), true);
    setWrapInvalid('wrap-f-darurat-telp', true);
    ok = false;
  }
  if (!ok) return;

  const btn = $('btn-simpan-info');
  setLoading(btn, true, 'Simpan perubahan');
  try {
    const payload = {
      'nama-lengkap': nama,
      'nomor-telepon': telepon,
      'nama-kontak-darurat':  $('f-darurat-nama').value.trim() || undefined,
      'nomor-kontak-darurat': daruratTelp || undefined,
    };
    if (urlAman(profilSaatIni['foto-profil'])) {
      payload['foto-profil'] = profilSaatIni['foto-profil'];
    }

    await updateProfil(payload);
    profilSaatIni = { ...profilSaatIni, ...payload };
    $('profil-nama').textContent    = nama;
    $('profil-telepon').textContent = telepon;
    renderKontakDarurat(payload['nama-kontak-darurat'], payload['nomor-kontak-darurat']);

    const s = getSession();
    if (s) saveSession({ ...s, nama });

    $('dlg-edit-profil')?.close();
    setPageMsg('ok', 'Informasi profil berhasil diperbarui.');
  } catch (err) {
    se($('info-error'), err.message);
  } finally {
    setLoading(btn, false, 'Simpan perubahan');
  }
}

async function submitRequestOtp(e) {
  e.preventDefault();
  he($('email-error'));
  he($('email-success'));

  const email = $('f-email-baru').value.trim();
  if (!email || !emailRegex.test(email)) {
    setInvalid($('f-email-baru'), true);
    se($('email-error'), 'Format email tidak valid.');
    return;
  }
  setInvalid($('f-email-baru'), false);

  const btn = $('btn-req-otp');
  setLoading(btn, true, 'Kirim OTP');
  try {
    await requestOtpEmail(email);
    emailBaru = email;
    $('email-step-1').classList.add('hidden');
    $('email-step-2').classList.remove('hidden');
    $('f-otp-email').focus();
    se($('email-success'), `Kode OTP dikirim ke ${email}.`);
  } catch (err) {
    se($('email-error'), err.message);
  } finally {
    setLoading(btn, false, 'Kirim OTP');
  }
}

async function kirimUlangOtp() {
  if (!emailBaru) return;
  he($('email-error'));
  he($('email-success'));
  const btn = $('btn-resend-otp');
  setLoading(btn, true, 'Kirim ulang OTP');
  try {
    await requestOtpEmail(emailBaru);
    se($('email-success'), `Kode OTP baru telah dikirim ke ${emailBaru}.`);
  } catch (err) {
    se($('email-error'), err.message);
  } finally {
    setLoading(btn, false, 'Kirim ulang OTP');
  }
}

async function submitVerifyOtp(e) {
  e.preventDefault();
  he($('email-error'));
  he($('email-success'));

  const otp = $('f-otp-email').value.trim();
  if (!/^\d{6}$/.test(otp)) {
    setInvalid($('f-otp-email'), true);
    se($('email-error'), 'Kode OTP harus 6 digit angka.');
    return;
  }
  setInvalid($('f-otp-email'), false);

  const btn = $('btn-verify-otp');
  setLoading(btn, true, 'Verifikasi');
  try {
    await verifyOtpEmail(emailBaru, otp);
    profilSaatIni.email = emailBaru;
    $('profil-email').textContent = emailBaru;
    $('email-step-2').classList.add('hidden');
    $('email-step-1').classList.remove('hidden');
    $('f-email-baru').value = '';
    $('f-otp-email').value = '';
    emailBaru = '';
    $('dlg-ganti-email')?.close();
    setPageMsg('ok', 'Email berhasil diperbarui.');
  } catch (err) {
    se($('email-error'), err.message);
  } finally {
    setLoading(btn, false, 'Verifikasi');
  }
}

async function submitGantiPassword(e) {
  e.preventDefault();
  he($('pw-error'));
  he($('pw-success'));
  setInvalid($('f-pw-lama'), false);
  setInvalid($('f-pw-baru'), false);
  setInvalid($('f-pw-konfirmasi'), false);

  const pwLama = $('f-pw-lama').value;
  const pwBaru = $('f-pw-baru').value;
  const pwKonf = $('f-pw-konfirmasi').value;

  if (!pwLama) {
    setInvalid($('f-pw-lama'), true);
    se($('pw-error'), 'Password lama wajib diisi.');
    $('f-pw-lama').focus();
    return;
  }
  if (pwBaru.length < 8) {
    setInvalid($('f-pw-baru'), true);
    se($('pw-error'), 'Password baru minimal 8 karakter.');
    $('f-pw-baru').focus();
    return;
  }
  if (pwBaru !== pwKonf) {
    setInvalid($('f-pw-konfirmasi'), true);
    se($('pw-error'), 'Konfirmasi password baru tidak cocok.');
    $('f-pw-konfirmasi').focus();
    return;
  }

  const btn = $('btn-ganti-pw');
  setLoading(btn, true, 'Simpan kata sandi');
  try {
    await gantiPassword(pwLama, pwBaru);
    $('form-password').reset();
    $('dlg-ganti-password')?.close();
    setPageMsg('ok', 'Kata sandi berhasil diperbarui.');
  } catch (err) {
    se($('pw-error'), err.message);
  } finally {
    setLoading(btn, false, 'Simpan kata sandi');
  }
}
