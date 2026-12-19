(function () {
  function isReload() {
    try {
      var entries = performance.getEntriesByType && performance.getEntriesByType('navigation');
      if (entries && entries[0] && entries[0].type) {
        return entries[0].type === 'reload';
      }
      return !!(window.performance && performance.navigation && performance.navigation.type === 1);
    } catch (e) {
      return false;
    }
  }

  function hasCacheBustParam() {
    try {
      return new URL(window.location.href).searchParams.has('_r');
    } catch (e) {
      return false;
    }
  }

  var cacheBustLoad = hasCacheBustParam();
  var shouldLandAtTop = !window.location.hash && (isReload() || cacheBustLoad);

  function setScrollRestoration(mode) {
    try {
      if ('scrollRestoration' in history) {
        history.scrollRestoration = mode;
      }
    } catch (e) { /* ignore */ }
  }

  function resetScrollIfNeeded() {
    if (!shouldLandAtTop || window.location.hash) return;
    setScrollRestoration('manual');
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
  }

  function finishReloadLanding() {
    resetScrollIfNeeded();
    setScrollRestoration('auto');
  }

  resetScrollIfNeeded();
  window.addEventListener('load', function () {
    resetScrollIfNeeded();
    setTimeout(finishReloadLanding, 50);
  });
  window.addEventListener('pageshow', function () {
    resetScrollIfNeeded();
    setTimeout(resetScrollIfNeeded, 0);
    setTimeout(finishReloadLanding, 50);
  });

  try {
    var KEY = 'ph_fresh_session';
    var url = new URL(window.location.href);
    if (url.searchParams.has('_r')) {
      url.searchParams.delete('_r');
      history.replaceState(null, '', url.pathname + url.search + url.hash);
      sessionStorage.setItem(KEY, '1');
      resetScrollIfNeeded();
      return;
    }
    if (sessionStorage.getItem(KEY)) return;
    url.searchParams.set('_r', String(Date.now()));
    window.location.replace(url.toString());
  } catch (e) { /* ignore */ }
})();
