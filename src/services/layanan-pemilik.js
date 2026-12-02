import { API_BASE_URL } from '../utils/config.js';
import { getToken, clearSession } from '../utils/session.js';
import { buildHeaders } from './auth-service.js';

function buatQuery(parameter = {}) {
  const query = new URLSearchParams(
    Object.entries(parameter).filter(([, nilai]) => nilai !== undefined && nilai !== ''),
  ).toString();
  return query ? `?${query}` : '';
}

async function mintaPemilik(path, { headers = {}, ...opsi } = {}) {
  let respons;
  try {
    respons = await fetch(`${API_BASE_URL()}${path}`, {
      ...opsi,
      headers: { ...buildHeaders(true), ...headers },
    });
  } catch {
    throw new Error('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
  }

  if (respons.status === 401) {
    clearSession();
    window.location.replace('/auth/pemilik-login');
    throw new Error('Sesi berakhir. Silakan masuk kembali.');
  }

  const hasil = await respons.json().catch(() => null);
  if (!respons.ok || hasil?.status !== 'sukses') {
    throw new Error(hasil?.pesan ?? hasil?.message ?? 'Permintaan gagal. Silakan coba lagi.');
  }
  return hasil;
}

export async function masukPemilik(email, kataSandi, tokenTurnstile) {
  let respons;
  try {
    respons = await fetch(`${API_BASE_URL()}/api/auth/pemilik/login`, {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify({
        email,
        'kata-sandi': kataSandi,
        'cf-turnstile-response': tokenTurnstile,
      }),
    });
  } catch {
    throw new Error('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
  }

  const hasil = await respons.json().catch(() => null);
  if (!respons.ok || hasil?.status !== 'sukses') {
    throw new Error(hasil?.pesan ?? hasil?.message ?? 'Login gagal. Periksa kembali data Anda.');
  }
  return hasil.data;
}

export const ambilRingkasanPemilik = async () =>
  (await mintaPemilik('/api/pemilik/dashboard')).data;

export const ambilKamarPemilik = async (parameter = {}) =>
  (await mintaPemilik(`/api/pemilik/kamar${buatQuery(parameter)}`)).data;

export const ambilRingkasanKeuanganPemilik = async (parameter = {}) =>
  (await mintaPemilik(`/api/pemilik/keuangan/ringkasan${buatQuery(parameter)}`)).data;

export const ambilTransaksiPemilik = async (parameter = {}) =>
  (await mintaPemilik(`/api/pemilik/keuangan${buatQuery(parameter)}`)).data;

export const ambilTagihanPemilik = async (parameter = {}) =>
  (await mintaPemilik(`/api/pemilik/tagihan${buatQuery(parameter)}`)).data;

async function unduhPdfPemilik(path) {
  let respons;
  try {
    const token = getToken();
    respons = await fetch(`${API_BASE_URL()}${path}`, {
      headers: {
        Accept: 'application/pdf, application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch {
    throw new Error('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
  }
  if (respons.status === 401) {
    clearSession();
    window.location.replace('/auth/pemilik-login');
    throw new Error('Sesi berakhir. Silakan masuk kembali.');
  }
  if (!respons.ok) {
    const hasil = await respons.json().catch(() => null);
    throw new Error(hasil?.pesan ?? hasil?.message ?? `Gagal mengunduh PDF (HTTP ${respons.status}).`);
  }
  const tipeKonten = respons.headers.get('content-type')?.toLowerCase() ?? '';
  if (!tipeKonten.includes('application/pdf') && !tipeKonten.includes('application/octet-stream')) {
    throw new Error('Server tidak mengembalikan dokumen PDF.');
  }
  return respons.blob();
}

export const unduhInvoicePemilik = (id) =>
  unduhPdfPemilik(`/api/pemilik/generate/tagihan/${encodeURIComponent(id)}/pdf`);

export const unduhLaporanKeuanganPemilik = (parameter = {}) =>
  unduhPdfPemilik(`/api/pemilik/generate/keuangan/pdf${buatQuery(parameter)}`);
