// Halaman verifikasi OTP — /auth/verifikasi-otp
// Verifikasi OTP dan reset sandi dalam satu pengiriman form.
import { konfirmasiLupaSandi, lupaSandi } from '../../services/auth-service.js';
import { TURNSTILE_REQUIRED, TURNSTILE_SITE_KEY } from '../../utils/config.js';
import { mountTurnstile } from '../../components/turnstile.js';

const form      = document.getElementById('form-otp');
const otpInput  = document.getElementById('otp');
const otpError  = document.getElementById('otp-error');
const sandiInput = document.getElementById('sandi-baru');
const sandiError = document.getElementById('sandi-error');
const konfirmasiSandiInput = document.getElementById('konfirmasi-sandi');
const konfirmasiSandiError = document.getElementById('konfirmasi-sandi-error');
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
  submitBtn.textContent = on ? 'Memverifikasi & menyimpan…' : 'Verifikasi OTP & simpan sandi';
}

otpInput.addEventListener('input', () => {
  otpInput.value = otpInput.value.replace(/\D/g, '').slice(0, 6);
  clearError(otpError);
  setInvalid(otpInput, false);
});

sandiInput.addEventListener('input', () => {
  clearError(sandiError);
  setInvalid(sandiInput, false);
});

konfirmasiSandiInput.addEventListener('input', () => {
  clearError(konfirmasiSandiError);
  setInvalid(konfirmasiSandiInput, false);
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!email) return;
  clearError(formError);
  clearError(otpError);
  clearError(sandiError);
  clearError(konfirmasiSandiError);
  setInvalid(otpInput, false);
  setInvalid(sandiInput, false);
  setInvalid(konfirmasiSandiInput, false);

  const otp = otpInput.value.trim();
  if (!otp || !/^\d{6}$/.test(otp)) {
    showError(otpError, 'Kode OTP harus 6 digit angka.'); setInvalid(otpInput, true); return;
  }

  const sandiBaru = sandiInput.value;
  if (sandiBaru.length < 8) {
    showError(sandiError, 'Sandi baru minimal 8 karakter.'); setInvalid(sandiInput, true); return;
  }
  if (konfirmasiSandiInput.value !== sandiBaru) {
    showError(konfirmasiSandiError, 'Konfirmasi sandi tidak sama.'); setInvalid(konfirmasiSandiInput, true); return;
  }

  setLoading(true);
  try {
    await konfirmasiLupaSandi(email, otp, sandiBaru);
    sessionStorage.removeItem('reset-email');
    sessionStorage.removeItem('reset-otp');
    window.location.href = '/auth/penyewa-login?reset=sukses';
  } catch (err) {
    if (err.code === 'AUTH_INVALID_OTP' || err.code === 'AUTH_EXPIRED_OTP') {
      showError(otpError, err.message);
      setInvalid(otpInput, true);
    } else {
      showError(formError, err.message);
    }
  } finally {
    setLoading(false);
  }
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
    otpInput.value = '';
    clearError(otpError);
    setInvalid(otpInput, false);
    infoEl.textContent = 'Kode OTP baru sudah dikirim. Periksa semua folder emailmu, termasuk spam.';
  } catch (err) {
    showError(formError, err.message);
  } finally {
    turnstile.reset();
    kirimUlangBtn.disabled    = false;
    kirimUlangBtn.textContent = 'Kirim ulang OTP';
  }
});