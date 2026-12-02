import { clearSession, getSession } from './session.js';

export function wajibMasukPemilik() {
  const sesi = getSession();
  if (!sesi?.token) {
    window.location.replace('/auth/pemilik-login');
    return null;
  }
  if (String(sesi.peran).toLowerCase() !== 'pemilik') {
    window.location.replace('/');
    return null;
  }
  return sesi;
}

export function keluarPemilik() {
  clearSession();
  fetch('/session/clear', { method: 'POST' }).catch(() => {});
  window.location.assign('/auth/pemilik-login');
}
