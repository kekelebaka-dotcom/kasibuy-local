/* KasiBuy — minimal interactions */
(function () {
  'use strict';

  // Mobile nav drawer
  const drawer = document.querySelector('[data-mobile-nav]');
  const openers = document.querySelectorAll('[data-nav-open]');
  const closers = document.querySelectorAll('[data-nav-close]');
  const scrim   = drawer?.querySelector('.mobile-nav-scrim');

  function openNav() {
    if (!drawer) return;
    drawer.classList.add('open');
    document.body.classList.add('nav-open');
    drawer.setAttribute('aria-hidden', 'false');
  }
  function closeNav() {
    if (!drawer) return;
    drawer.classList.remove('open');
    document.body.classList.remove('nav-open');
    drawer.setAttribute('aria-hidden', 'true');
  }
  openers.forEach(b => b.addEventListener('click', openNav));
  closers.forEach(b => b.addEventListener('click', closeNav));
  scrim?.addEventListener('click', closeNav);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeNav(); });

  // Animated stats (count-up when in view)
  const stats = document.querySelectorAll('[data-count-to]');
  if ('IntersectionObserver' in window && stats.length) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const to = parseFloat(el.dataset.countTo);
        const suffix = el.dataset.suffix || '';
        const prefix = el.dataset.prefix || '';
        const decimals = parseInt(el.dataset.decimals || '0', 10);
        const dur = 1200;
        const start = performance.now();
        function tick(now) {
          const p = Math.min(1, (now - start) / dur);
          const eased = 1 - Math.pow(1 - p, 3);
          const v = to * eased;
          el.textContent = prefix + v.toLocaleString(undefined, {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
          }) + suffix;
          if (p < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
        io.unobserve(el);
      });
    }, { threshold: 0.4 });
    stats.forEach(s => io.observe(s));
  }

  // Year stamp
  document.querySelectorAll('[data-year]').forEach(el => {
    el.textContent = new Date().getFullYear();
  });

  // Generic event tracker for [data-kb-track]
  // Fires named events to window.kasibuyEvents, window.dataLayer, and /api/events.
  function emit(event, props) {
    if (window.KB && typeof window.KB.track === 'function') return window.KB.track(event, props);
    const detail = Object.assign({ ts: Date.now(), path: location.pathname }, props || {});
    (window.kasibuyEvents = window.kasibuyEvents || []).push({ event, ...detail });
    if (window.dataLayer && typeof window.dataLayer.push === 'function') {
      window.dataLayer.push({ event, ...detail });
    }
    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/events',
          new Blob([JSON.stringify({ event, ...detail })], { type: 'application/json' }));
      }
    } catch (_) { /* no-op */ }
  }
  window.KB = window.KB || {};
  if (!window.KB.emit) window.KB.emit = emit;

  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-kb-track]');
    if (!el) return;
    emit(el.dataset.kbTrack, {
      label: el.dataset.kbLabel || null,
      payload: el.dataset.kbPayload || null,
      surface: 'web'
    });
  }, true);

  // Page-level event: anything with data-kb-pageview fires its event on load
  document.querySelectorAll('[data-kb-pageview]').forEach(el => {
    emit(el.dataset.kbPageview, { surface: 'web' });
  });
})();
