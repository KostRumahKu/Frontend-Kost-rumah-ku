// Halaman verifikasi OTP — /auth/verifikasi-otp
// Step 2: masukkan OTP, simpan ke sessionStorage, redirect ke /auth/sandi-baru
import { lupaSandi } from '../../services/auth-service.js';
import { TURNSTILE_REQUIRED, TURNSTILE_SITE_KEY } from '../../utils/config.js';
import { mountTurnstile } from '../../components/turnstile.js';

const form      = document.getElementById('form-otp');
const otpInput  = document.getElementById('otp');
const otpError  = document.getElementById('otp-error');
const formError = document.getElementById('form-error');
const infoEl    = document.getElementById('info');
const submitBtn = document.getElementById('submit-btn');
const kirimUlangBtn = document.getElementById('btn-kirim-ulang');
const turnstileStatus = document.getElementById('turnstile-status');
const turnstileRetry = document.getElementById('turnstile-retry');

const turnstile = mountTurnstile(document.getElementById('turnstile-widget'), {
  siteKey: TURNSTILE_SITE_KEY(),
  required: TURNSTILE_REQUIRED(),
  action: 'password_reset_request',
  onToken: (token) => {
    if (token && formError.textContent === 'Selesaikan verifikasi keamanan sebelum meminta OTP baru.') {
      clearError(formError);
    }
  },
  onStatus: (status, message) => {
    turnstileStatus.textContent = message;
    turnstileRetry.classList.toggle('hidden', status !== 'error');
  },
});

turnstileRetry.addEventListener('click', () => turnstile.retry());

// Ambil email dari step sebelumnya
const email = sessionStorage.getItem('reset-email');
if (!email) {
  // Kalau tidak ada email, balik ke step 1
  window.location.replace('/auth/lupa-sandi');
}

// Teks info mengikuti HTML (tidak ditimpa di sini)

function showError(el, msg) { el.textContent = msg; el.classList.remove('hidden'); }
function clearError(el)     { el.textContent = '';  el.classList.add('hidden');    }
function setInvalid(input, v) { input.setAttribute('aria-invalid', String(v)); }
function setLoading(on) {
  submitBtn.disabled    = on;
  submitBtn.textContent = on ? 'Memverifikasi…' : 'Verifikasi';
}

// Hanya terima angka
otpInput.addEventListener('input', () => {
  otpInput.value = otpInput.value.replace(/\D/g, '').slice(0, 6);
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!email) return;
  clearError(formError);
  clearError(otpError);
  setInvalid(otpInput, false);

  const otp = otpInput.value.trim();
  if (!otp || !/^\d{6}$/.test(otp)) {
    showError(otpError, 'Kode OTP harus 6 digit angka.'); setInvalid(otpInput, true); return;
  }

  // Simpan OTP untuk dipakai di step berikutnya
  sessionStorage.setItem('reset-otp', otp);
  window.location.href = '/auth/sandi-baru';
});

// Kirim ulang OTP
kirimUlangBtn.addEventListener('click', async () => {
  if (!email) return;
  clearError(formError);
  if (!turnstile.isConfigured) {
    showError(formError, 'Verifikasi keamanan belum dikonfigurasi. Silakan coba lagi nanti.');
    return;
  }
  if (turnstile.isEnabled && !turnstile.getToken()) {
    showError(formError, 'Selesaikan verifikasi keamanan sebelum meminta OTP baru.');
    return;
  }

  kirimUlangBtn.disabled    = true;
  kirimUlangBtn.textContent = 'Mengirim…';
  try {
    await lupaSandi(email, turnstile.getToken());
    infoEl.textContent = 'Kode OTP baru sudah dikirim. Periksa semua folder emailmu, termasuk spam.';
  } catch (err) {
    showError(formError, err.message);
  } finally {
    turnstile.reset();
    kirimUlangBtn.disabled    = false;
    kirimUlangBtn.textContent = 'Kirim ulang OTP';
  }
});