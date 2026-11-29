// Login owner + admin — /auth/admin-login
import { loginAdmin, loginOwner } from "../../services/auth-service.js";
import { saveSession } from '../../utils/session.js';
import { ROLE_HOME, TURNSTILE_REQUIRED, TURNSTILE_SITE_KEY } from '../../utils/config.js';
import { mountTurnstile } from '../../components/turnstile.js';

const form       = document.getElementById('login-form');
const emailInput = document.getElementById('email');
const sandiInput = document.getElementById('kata-sandi');
const toggleBtn  = document.getElementById('toggle-sandi');
const submitBtn  = document.getElementById('submit-btn');
const formError  = document.getElementById('form-error');
const emailError = document.getElementById('email-error');
const sandiError = document.getElementById('sandi-error');
const turnstileStatus = document.getElementById('turnstile-status');
const turnstileRetry = document.getElementById('turnstile-retry');

const turnstile = mountTurnstile(document.getElementById('turnstile-widget'), {
  siteKey: TURNSTILE_SITE_KEY(),
  required: TURNSTILE_REQUIRED(),
  action: 'admin_login',
  onToken: (token) => {
    if (token && formError.textContent === 'Selesaikan verifikasi keamanan sebelum masuk.') {
      clearError(formError);
    }
  },
  onStatus: (status, message) => {
    turnstileStatus.textContent = message;
    turnstileRetry.classList.toggle('hidden', status !== 'error');
  },
});

turnstileRetry.addEventListener('click', () => turnstile.retry());

toggleBtn.addEventListener('click', () => {
  const show = sandiInput.type === 'password';
  sandiInput.type       = show ? 'text' : 'password';
  toggleBtn.textContent = show ? 'Sembunyikan' : 'Tampilkan';
  toggleBtn.setAttribute('aria-pressed', String(show));
});

function showError(el, msg) { el.textContent = msg; el.classList.remove('hidden'); }
function clearError(el)     { el.textContent = '';  el.classList.add('hidden');    }
function setInvalid(input, v) { input.setAttribute('aria-invalid', String(v)); }
function setLoading(on) {
  submitBtn.disabled    = on;
  submitBtn.textContent = on ? 'Memproses…' : 'Masuk';
}

function validate(email, sandi) {
  let ok = true;
  [emailError, sandiError, formError].forEach(clearError);
  setInvalid(emailInput, false);
  setInvalid(sandiInput, false);
  if (!email) {
    showError(emailError, 'Email wajib diisi.'); setInvalid(emailInput, true); ok = false;
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showError(emailError, 'Format email tidak valid.'); setInvalid(emailInput, true); ok = false;
  }
  if (!sandi) {
    showError(sandiError, 'Kata sandi wajib diisi.'); setInvalid(sandiInput, true); ok = false;
  }
  return ok;
}

// Coba admin dulu, fallback ke pemilik

// ======DANA NOTES: ini staff????? gak pemilik aja =======
async function loginStaff(email, sandi) {
  try {
    return await loginAdmin(email, sandi);
  } catch { /* bukan admin, coba pemilik */ }
  return await loginOwner(email, sandi);
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = emailInput.value.trim();
  const sandi = sandiInput.value;
  if (!validate(email, sandi)) return;

  if (!turnstile.isConfigured) {
    showError(formError, 'Verifikasi keamanan belum dikonfigurasi. Silakan coba lagi nanti.');
    return;
  }

  if (turnstile.isEnabled && !turnstile.getToken()) {
    showError(formError, 'Selesaikan verifikasi keamanan sebelum masuk.');
    return;
  }

  setLoading(true);
  try {
    const data = await loginAdmin(email, sandi, turnstile.getToken()); // { token, peran, nama }
    saveSession({ token: data.token, peran: String(data.peran).toLowerCase(), nama: data.nama });
    const tujuan = ROLE_HOME[String(data.peran).toLowerCase()] ?? '/';
    window.location.href = tujuan;
  } catch (err) {
    showError(formError, err.message);
  } finally {
    turnstile.reset(); // reset turnstile agar meminta verifikasi lagi
    setLoading(false);
  }
});
