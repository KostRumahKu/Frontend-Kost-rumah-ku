import { mountTurnstile } from '../../components/turnstile.js';
import { TURNSTILE_REQUIRED, TURNSTILE_SITE_KEY } from '../../utils/config.js';
import { saveSession } from '../../utils/session.js';
import { masukPemilik } from '../../services/layanan-pemilik.js';

const formMasuk = document.getElementById('form-masuk-pemilik');
const inputEmail = document.getElementById('email');
const inputSandi = document.getElementById('kata-sandi');
const tombolLihatSandi = document.getElementById('tombol-lihat-sandi');
const tombolMasuk = document.getElementById('tombol-masuk');
const pesanGagal = document.getElementById('pesan-gagal');
const galatEmail = document.getElementById('galat-email');
const galatSandi = document.getElementById('galat-sandi');
const statusTurnstile = document.getElementById('status-turnstile');
const cobaLagiTurnstile = document.getElementById('coba-lagi-turnstile');

const verifikasi = mountTurnstile(document.getElementById('verifikasi-turnstile'), {
  siteKey: TURNSTILE_SITE_KEY(),
  required: TURNSTILE_REQUIRED(),
  action: 'pemilik_login',
  onToken: (token) => {
    if (token && pesanGagal.textContent === 'Selesaikan verifikasi keamanan sebelum masuk.') {
      tampilPesan(pesanGagal, '');
    }
  },
  onStatus: (status, message) => {
    statusTurnstile.textContent = message;
    cobaLagiTurnstile.classList.toggle('hidden', status !== 'error');
  },
});

cobaLagiTurnstile.addEventListener('click', () => verifikasi.retry());
tombolLihatSandi.addEventListener('click', () => {
  const terlihat = inputSandi.type === 'password';
  inputSandi.type = terlihat ? 'text' : 'password';
  tombolLihatSandi.textContent = terlihat ? 'Sembunyikan' : 'Tampilkan';
  tombolLihatSandi.setAttribute('aria-pressed', String(terlihat));
});

function tampilPesan(elemen, pesan) {
  elemen.textContent = pesan;
  elemen.classList.toggle('hidden', !pesan);
}

function validasi(email, sandi) {
  let valid = true;
  [galatEmail, galatSandi, pesanGagal].forEach((elemen) => tampilPesan(elemen, ''));
  inputEmail.setAttribute('aria-invalid', 'false');
  inputSandi.setAttribute('aria-invalid', 'false');

  if (!email) {
    tampilPesan(galatEmail, 'Email wajib diisi.');
    inputEmail.setAttribute('aria-invalid', 'true');
    valid = false;
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    tampilPesan(galatEmail, 'Format email tidak valid.');
    inputEmail.setAttribute('aria-invalid', 'true');
    valid = false;
  }
  if (!sandi) {
    tampilPesan(galatSandi, 'Kata sandi wajib diisi.');
    inputSandi.setAttribute('aria-invalid', 'true');
    valid = false;
  }
  return valid;
}

formMasuk.addEventListener('submit', async (event) => {
  event.preventDefault();
  const email = inputEmail.value.trim();
  const sandi = inputSandi.value;
  if (!validasi(email, sandi)) return;

  if (!verifikasi.isConfigured) {
    tampilPesan(pesanGagal, 'Verifikasi keamanan belum dikonfigurasi. Silakan coba lagi nanti.');
    return;
  }
  if (verifikasi.isEnabled && !verifikasi.getToken()) {
    tampilPesan(pesanGagal, 'Selesaikan verifikasi keamanan sebelum masuk.');
    return;
  }

  tombolMasuk.disabled = true;
  tombolMasuk.textContent = 'Memproses…';
  try {
    const data = await masukPemilik(email, sandi, verifikasi.getToken());
    saveSession({ token: data.token, peran: data.peran, nama: data.nama });
    window.location.assign('/dashboard-pemilik');
  } catch (error) {
    tampilPesan(pesanGagal, error.message);
  } finally {
    verifikasi.reset();
    tombolMasuk.disabled = false;
    tombolMasuk.textContent = 'Masuk';
  }
});
