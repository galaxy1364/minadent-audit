// Minadent Boot & Stale-Chunk Watchdog
// Runs before React mounts to detect and heal failed chunk imports and service worker caching issues.
(function () {
  'use strict';

  function purgeCachesAndReload() {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem('minadent_boot_reload_ts', String(Date.now()));
      }
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then(function (registrations) {
          registrations.forEach(function (reg) { reg.unregister(); });
        });
      }
      if (typeof caches !== 'undefined') {
        caches.keys().then(function (names) {
          return Promise.all(names.map(function (name) { return caches.delete(name); }));
        }).then(function () {
          window.location.reload(true);
        }).catch(function () {
          window.location.reload(true);
        });
      } else {
        window.location.reload(true);
      }
    } catch {
      window.location.reload(true);
    }
  }

  // 1. Capture same-origin /assets/ chunk loading failures ONLY while online.
  // Never wipe offline PWA caches when third-party CDNs (e.g. fonts) or offline requests fail.
  window.addEventListener('error', function (event) {
    var target = event.target;
    if (target && (target.tagName === 'SCRIPT' || target.tagName === 'LINK')) {
      var src = target.src || target.href || '';
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      var isSameOrigin = src.charAt(0) === '/' || src.indexOf(window.location.origin + '/') === 0;
      var isAppAsset = src.indexOf('/assets/') !== -1;
      if (!isSameOrigin || !isAppAsset) return;
      console.warn('[Minadent Boot Watchdog] Failed to load app asset:', src);
      var now = Date.now();
      var lastReload = 0;
      try {
        lastReload = parseInt(sessionStorage.getItem('minadent_boot_reload_ts') || '0', 10);
      } catch { /* ignore storage errors */ }
      if (now - lastReload > 12000) {
        purgeCachesAndReload();
      }
    }
  }, true);

  // 2. Wire refresh button
  function wireRefreshButton() {
    var btn = document.getElementById('minadent-force-refresh-btn');
    if (btn) {
      btn.style.display = 'block';
      btn.addEventListener('click', function () {
        purgeCachesAndReload();
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wireRefreshButton);
  } else {
    wireRefreshButton();
  }

  // 3. Fallback timer: if React fails to mount within 3.5s, ensure refresh button is enabled
  setTimeout(function () {
    wireRefreshButton();
  }, 3500);
})();
