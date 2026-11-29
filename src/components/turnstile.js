let scriptPromise;

function loadTurnstileScript() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const existingScript = document.querySelector(
      'script[src^="https://challenges.cloudflare.com/turnstile/"]',
    );
    const script = existingScript ?? document.createElement('script');

    const onLoad = () => {
      if (window.turnstile) resolve(window.turnstile);
      else reject(new Error('Turnstile tidak dapat dimuat.'));
    };
    const onError = () => reject(new Error('Turnstile tidak dapat dimuat.'));

    script.addEventListener('load', onLoad, { once: true });
    script.addEventListener('error', onError, { once: true });

    if (!existingScript) {
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      document.head.append(script);
    }
  }).catch((error) => {
    scriptPromise = undefined;
    throw error;
  });

  return scriptPromise;
}

export function mountTurnstile(container, {
  siteKey,
  action,
  required = true,
  onToken = () => {},
  onStatus = () => {},
}) {
  let api;
  let widgetId;
  let token = '';
  let destroyed = false;

  const setToken = (value) => {
    token = value;
    onToken(value);
  };
  const setStatus = (status, message) => onStatus(status, message);

  const render = async () => {
    setStatus('loading', 'Memuat verifikasi keamanan…');
    try {
      api = await loadTurnstileScript();
      if (destroyed) return;

      widgetId = api.render(container, {
        sitekey: siteKey,
        action,
        callback: (verifiedToken) => {
          setToken(verifiedToken);
          setStatus('verified', 'Verifikasi berhasil.');
        },
        'expired-callback': () => {
          setToken('');
          setStatus('expired', 'Verifikasi kedaluwarsa. Memuat verifikasi baru…');
          api.reset(widgetId);
        },
        'error-callback': () => {
          setToken('');
          setStatus('error', 'Verifikasi bermasalah. Coba muat ulang.');
          return true;
        },
      });
      setStatus('ready', 'Selesaikan verifikasi untuk masuk.');
    } catch {
      if (!destroyed) {
        setToken('');
        setStatus('error', 'Verifikasi tidak dapat dimuat. Periksa koneksi lalu coba lagi.');
      }
    }
  };

  if (!siteKey) {
    setStatus(
      required ? 'misconfigured' : 'disabled',
      required
        ? 'Verifikasi keamanan belum dikonfigurasi. Silakan coba lagi nanti.'
        : 'Verifikasi keamanan dinonaktifkan untuk development. chat dana untuk key nya',
    );
    return {
      isEnabled: false,
      isConfigured: !required,
      getToken: () => '',
      reset: () => {},
      retry: () => {},
      destroy: () => {},
    };
  }

  void render();

  return {
    isEnabled: true,
    isConfigured: true,
    getToken: () => token,
    reset: () => {
      setToken('');
      if (api && widgetId !== undefined) {
        setStatus('ready', 'Memuat verifikasi baru…');
        api.reset(widgetId);
      }
    },
    retry: async () => {
      if (api && widgetId !== undefined) {
        setToken('');
        api.reset(widgetId);
        setStatus('ready', 'Selesaikan verifikasi untuk masuk.');
        return;
      }
      await render();
    },
    destroy: () => {
      destroyed = true;
      if (api && widgetId !== undefined) api.remove(widgetId);
    },
  };
}
