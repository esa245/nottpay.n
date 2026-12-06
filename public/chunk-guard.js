(function () {
  if (typeof window === 'undefined') return;
  var RELOAD_KEY = 'nottpay_chunk_recover_ts';

  function isChunkErrorText(msg) {
    return /ChunkLoadError|Loading chunk [\w/-]+ failed|Failed to fetch dynamically imported module/i.test(
      String(msg || '')
    );
  }

  function recoverFromChunkError() {
    try {
      var now = Date.now();
      var last = Number(sessionStorage.getItem(RELOAD_KEY) || '0');
      if (now - last < 15000) return;
      sessionStorage.setItem(RELOAD_KEY, String(now));
    } catch {
      // ignore storage errors
    }

    var doReload = function () {
      window.location.reload();
    };

    if ('caches' in window) {
      caches
        .keys()
        .then(function (keys) {
          return Promise.all(
            keys.map(function (k) {
              return caches.delete(k);
            })
          );
        })
        .finally(doReload);
    } else {
      doReload();
    }
  }

  window.addEventListener(
    'error',
    function (event) {
      var msg =
        (event && event.message) ||
        (event && event.error && event.error.message) ||
        (event && event.error && event.error.name) ||
        '';
      var target = event && event.target;
      var isScriptChunk =
        target &&
        target.tagName === 'SCRIPT' &&
        typeof target.src === 'string' &&
        target.src.indexOf('/_next/static/chunks/') !== -1;

      if (isChunkErrorText(msg) || isScriptChunk) {
        recoverFromChunkError();
      }
    },
    true
  );

  window.addEventListener('unhandledrejection', function (event) {
    var reason = event && event.reason;
    var msg =
      (reason && (reason.message || reason.name)) ||
      (typeof reason === 'string' ? reason : '');
    if (isChunkErrorText(msg)) {
      recoverFromChunkError();
    }
  });
})();
