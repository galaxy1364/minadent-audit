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

  // 1. Capture chunk loading failures
  window.addEventListener('error', function (event) {
    var target = event.target;
    if (target && (target.tagName === 'SCRIPT' || target.tagName === 'LINK')) {
      var src = target.src || target.href || '';
      console.warn('[Minadent Boot Watchdog] Failed to load asset:', src);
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
