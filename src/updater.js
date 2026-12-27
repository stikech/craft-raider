const CHECK_INTERVAL_MS = 45000;

function showUpdateToast(message) {
  const wrap = document.getElementById('toast-container');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  wrap.appendChild(el);
}

async function clearCaches() {
  if (!('caches' in window)) return;
  try {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
  } catch {
    // ignore
  }
}

export function initAutoUpdater(store) {
  const isSecure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (!isSecure) return;

  // Register Service Worker for offline play & fresh updates
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        reg.update().catch(() => {});
      })
      .catch(() => {});
  }

  let currentVersion = null;
  let updating = false;

  async function checkForUpdate() {
    if (updating) return;
    try {
      const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const nextVersion = data && typeof data.version === 'string' ? data.version.trim() : '';
      if (!nextVersion || nextVersion === 'dev') return;

      if (currentVersion === null) {
        currentVersion = nextVersion;
        return;
      }

      if (nextVersion !== currentVersion) {
        updating = true;
        try {
          store.save();
        } catch {
          // ignore
        }
        showUpdateToast('Доступно обновление! Обновляем игру...');
        await clearCaches();
        setTimeout(() => {
          location.reload();
        }, 1200);
      }
    } catch {
      // Offline or unreachable — skip silently
    }
  }

  checkForUpdate();
  setInterval(checkForUpdate, CHECK_INTERVAL_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkForUpdate();
    }
  });
}
