// Service upload gambar ke Cloudinary menggunakan Signed Direct Upload (/upload/sign)
// - CLOUDINARY_API_SECRET tidak pernah dikirim ke browser.
// - Validasi tipe MIME & batas ukuran dilakukan di sisi client sebelum upload.
// - Mendukung progress real-time via XMLHttpRequest.
import { getToken } from '../utils/session.js';

const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

export function validasiFileGambar(file, maxMB = 5) {
  if (!(file instanceof File)) {
    throw new Error('File gambar tidak valid.');
  }
  if (!ALLOWED_MIME.has(String(file.type || '').toLowerCase())) {
    throw new Error('Format file tidak didukung. Gunakan gambar JPG, PNG, WebP, GIF, atau AVIF.');
  }
  const maxBytes = maxMB * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(`Ukuran gambar terlalu besar (maksimal ${maxMB} MB).`);
  }
}

async function mintaSignatureUpload(folder, auth = false) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  let res;
  try {
    res = await fetch('/upload/sign', {
      method: 'POST',
      headers,
      body: JSON.stringify({ folder }),
    });
  } catch {
    throw new Error('Tidak dapat terhubung ke server untuk menyiapkan unggahan gambar.');
  }

  const json = await res.json().catch(() => null);
  if (!res.ok || json?.status !== 'sukses' || !json?.data) {
    throw new Error(json?.pesan ?? json?.message ?? 'Gagal menyiapkan unggahan Cloudinary.');
  }
  return json.data;
}

/**
 * Unggah 1 file gambar langsung ke Cloudinary dan kembalikan secure_url HTTPS.
 * @param {File} file
 * @param {object} opts
 * @param {string} opts.folder - Salah satu folder allowlist ('bukti-booking'|'bukti-pembayaran'|'profil'|'kamar'|'pengumuman')
 * @param {boolean} [opts.auth=false] - Sertakan Bearer token login
 * @param {number} [opts.maxMB=5] - Batas maksimal ukuran file (MB)
 * @param {(persen: number) => void} [opts.onProgress] - Callback progres 0..100
 */
export async function uploadGambarCloudinary(
  file,
  { folder, auth = false, maxMB = 5, onProgress } = {}
) {
  validasiFileGambar(file, maxMB);

  const cfg = await mintaSignatureUpload(folder, auth);
  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`;

  const fd = new FormData();
  fd.append('file', file);
  fd.append('folder', cfg.folder);

  if (cfg.mode === 'signed') {
    fd.append('api_key', cfg.apiKey);
    fd.append('timestamp', String(cfg.timestamp));
    fd.append('signature', cfg.signature);
    if (cfg.uploadPreset) fd.append('upload_preset', cfg.uploadPreset);
  } else {
    fd.append('upload_preset', cfg.uploadPreset);
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint);

    xhr.upload.addEventListener('progress', (ev) => {
      if (ev.lengthComputable && typeof onProgress === 'function') {
        onProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
      }
    });

    xhr.addEventListener('load', () => {
      let json = null;
      try { json = JSON.parse(xhr.responseText); } catch { /* abaikan */ }

      if (xhr.status >= 200 && xhr.status < 300 && json?.secure_url) {
        onProgress?.(100);
        resolve({
          url: json.secure_url,
          publicId: json.public_id ?? '',
          width: json.width ?? null,
          height: json.height ?? null,
          bytes: json.bytes ?? file.size,
          format: json.format ?? '',
        });
        return;
      }

      const pesanCloud = json?.error?.message ?? 'Gagal mengunggah gambar ke Cloudinary.';
      reject(new Error(pesanCloud));
    });

    xhr.addEventListener('error', () => {
      reject(new Error('Koneksi ke Cloudinary terputus. Periksa jaringan internetmu lalu coba lagi.'));
    });

    xhr.addEventListener('abort', () => {
      reject(new Error('Unggahan gambar dibatalkan.'));
    });

    xhr.send(fd);
  });
}

/**
 * Pasang interaksi Drag & Drop + Pilih File untuk mengunggah gambar ke Cloudinary.
 * Mendukung mode tunggal (isi input URL) dan mode multi-file (tambahkan ke textarea per baris).
 */
export function pasangUploaderGambar({
  inputFile,
  dropzone,
  statusEl,
  progressWrap,
  progressBar,
  folder,
  auth = false,
  maxMB = 5,
  multiple = false,
  onUploaded,
  onError,
  onStateChange,
}) {
  if (!inputFile || !dropzone) return { isUploading: () => false };

  let uploading = false;

  const setStatus = (msg, jenis = 'info') => {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.classList.toggle('hidden', !msg);
    statusEl.classList.remove('text-red-700', 'text-green-700', 'text-[var(--color-muted)]');
    if (jenis === 'error') statusEl.classList.add('text-red-700');
    else if (jenis === 'ok') statusEl.classList.add('text-green-700');
    else statusEl.classList.add('text-[var(--color-muted)]');
  };

  const setProgress = (pct) => {
    if (!progressWrap || !progressBar) return;
    if (pct === null) {
      progressWrap.classList.add('hidden');
      progressBar.style.width = '0%';
      return;
    }
    progressWrap.classList.remove('hidden');
    progressBar.style.width = `${pct}%`;
  };

  async function prosesFiles(fileList) {
    const files = [...(fileList ?? [])].filter(Boolean);
    if (files.length === 0 || uploading) return;

    const targetFiles = multiple ? files : [files[0]];
    uploading = true;
    onStateChange?.(true);
    onError?.('');

    try {
      const hasilList = [];
      for (let i = 0; i < targetFiles.length; i++) {
        const file = targetFiles[i];
        const prefix = targetFiles.length > 1 ? `(${i + 1}/${targetFiles.length}) ` : '';
        setStatus(`${prefix}Mengunggah ${file.name}... 0%`, 'info');
        setProgress(5);

        const res = await uploadGambarCloudinary(file, {
          folder,
          auth,
          maxMB,
          onProgress: (p) => {
            setStatus(`${prefix}Mengunggah ${file.name}... ${p}%`, 'info');
            setProgress(p);
          },
        });
        hasilList.push(res);
      }

      setStatus(
        hasilList.length > 1
          ? `${hasilList.length} gambar berhasil diunggah ke Cloudinary.`
          : 'Gambar berhasil diunggah ke Cloudinary.',
        'ok'
      );
      setTimeout(() => setProgress(null), 600);
      onUploaded?.(multiple ? hasilList : hasilList[0]);
    } catch (err) {
      setProgress(null);
      setStatus(err.message, 'error');
      onError?.(err.message);
    } finally {
      uploading = false;
      inputFile.value = '';
      onStateChange?.(false);
    }
  }

  dropzone.addEventListener('click', (e) => {
    if (e.target === inputFile || uploading) return;
    inputFile.click();
  });

  dropzone.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
      e.preventDefault();
      inputFile.click();
    }
  });

  inputFile.addEventListener('change', () => prosesFiles(inputFile.files));

  ['dragenter', 'dragover'].forEach((evName) => {
    dropzone.addEventListener(evName, (e) => {
      e.preventDefault();
      if (!uploading) dropzone.classList.add('border-[var(--color-primary)]', 'bg-[var(--color-cream)]');
    });
  });

  ['dragleave', 'drop'].forEach((evName) => {
    dropzone.addEventListener(evName, (e) => {
      e.preventDefault();
      dropzone.classList.remove('border-[var(--color-primary)]', 'bg-[var(--color-cream)]');
    });
  });

  dropzone.addEventListener('drop', (e) => {
    if (e.dataTransfer?.files?.length) prosesFiles(e.dataTransfer.files);
  });

  return {
    isUploading: () => uploading,
    reset: () => {
      setStatus('');
      setProgress(null);
      inputFile.value = '';
    },
  };
}
