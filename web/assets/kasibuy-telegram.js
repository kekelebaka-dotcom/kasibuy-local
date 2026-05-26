/* ============================================================
   KasiBuy — Telegram Bridge Runtime
   - URL builder for every intent
   - Device-aware behaviour (desktop / iOS / Android)
   - Tracking dispatcher (kasibuyEvents + dataLayer + /api/events beacon)
   - QR code component (uses qrcode-generator CDN, falls back gracefully)
   - Auto-binds [data-kb-telegram] anchors and [data-kb-qr] hosts
   ============================================================ */
(function () {
  'use strict';

  const BOT = 'KasiBuyBot';
  const APP_SHORTNAME = 'shop';
  const SUPPORT_BOT = 'KasiBuyBot';
  const QR_LIB = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';

  // ---------- Device detection ----------
  const ua = navigator.userAgent || '';
  const isIOS     = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
  const isAndroid = /Android/.test(ua);
  const isMobile  = isIOS || isAndroid || /Mobi|Mobile/.test(ua);
  const isDesktop = !isMobile;
  const device    = isDesktop ? 'desktop' : (isIOS ? 'ios' : isAndroid ? 'android' : 'mobile');

  // ---------- URL builder ----------
  function safeParam(v) {
    return (v == null ? '' : String(v)).replace(/[^A-Za-z0-9_\-]/g, '_').slice(0, 64);
  }
  function buildUrl(intent, payload) {
    const p = safeParam(payload);
    switch (intent) {
      case 'miniapp':
        return `https://t.me/${BOT}/${APP_SHORTNAME}${p ? '?startapp=' + p : ''}`;
      case 'seller':
        return `https://t.me/${BOT}?start=` + (p ? `sell_${p}` : 'sell');
      case 'campaign':
        return `https://t.me/${BOT}/${APP_SHORTNAME}?startapp=campaign_${p || 'home'}`;
      case 'support':
        return `https://t.me/${SUPPORT_BOT}?start=` + (p ? `support_${p}` : 'support');
      case 'partner':
        return `https://t.me/${BOT}?start=` + (p ? `partner_${p}` : 'partner');
      case 'bot':
      default:
        return `https://t.me/${BOT}` + (p ? `?start=${p}` : '');
    }
  }

  // ---------- Tracking ----------
  function track(event, props) {
    const detail = Object.assign({
      ts: Date.now(),
      device,
      path: location.pathname,
      referrer: document.referrer || null
    }, props || {});
    (window.kasibuyEvents = window.kasibuyEvents || []).push({ event, ...detail });
    if (window.dataLayer && typeof window.dataLayer.push === 'function') {
      window.dataLayer.push({ event, ...detail });
    }
    try {
      const payload = JSON.stringify({ event, ...detail });
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/events', new Blob([payload], { type: 'application/json' }));
      }
    } catch (_) { /* no-op */ }
    if (window.KB_DEBUG) console.log('[KB:track]', event, detail);
  }

  // ---------- CTA binder ----------
  function attachCTA(el) {
    if (el.__kbBound) return;
    el.__kbBound = true;

    const intent  = el.dataset.tgIntent  || 'bot';
    const payload = el.dataset.tgPayload || '';
    const label   = el.dataset.tgLabel   || intent;
    const surface = el.dataset.tgSurface || 'web';
    const url     = buildUrl(intent, payload);

    if (el.tagName === 'A') {
      el.href = url;
      if (!el.rel) el.rel = 'noopener';
      if (!el.target) el.target = '_blank';
      el.setAttribute('data-tg-url', url);
    }

    el.addEventListener('click', function () {
      track('telegram_cta_clicked', { intent, payload, label, surface, url });
      const fallbackId = el.dataset.tgFallback;
      if (fallbackId) {
        const fb = document.getElementById(fallbackId);
        if (fb && isDesktop) {
          fb.classList.add('open');
          track('tg_fallback_shown', { intent, payload, label, surface });
        }
      }
    });
  }

  // ---------- QR rendering ----------
  function renderQRInto(host, value, size) {
    if (typeof qrcode !== 'function') return false;
    try {
      const qr = qrcode(0, 'M');
      qr.addData(value);
      qr.make();
      const c = qr.getModuleCount();
      const cell = Math.floor(size / c);
      const total = cell * c;
      const margin = Math.floor((size - total) / 2);
      let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="QR code to open KasiBuy in Telegram">`;
      svg += `<rect width="${size}" height="${size}" fill="#FFFDF7"/>`;
      svg += `<g fill="#141414">`;
      for (let r = 0; r < c; r++) {
        for (let col = 0; col < c; col++) {
          if (qr.isDark(r, col)) {
            svg += `<rect x="${margin + col * cell}" y="${margin + r * cell}" width="${cell}" height="${cell}"/>`;
          }
        }
      }
      svg += `</g></svg>`;
      host.innerHTML = svg;
      host.classList.add('is-ready');
      host.classList.remove('is-loading', 'is-failed');
      return true;
    } catch (e) { return false; }
  }

  function bindQRs() {
    const hosts = document.querySelectorAll('[data-kb-qr]');
    if (!hosts.length) return;

    function attemptAll() {
      hosts.forEach(host => {
        if (host.__kbDone) return;
        const intent  = host.dataset.tgIntent  || 'bot';
        const payload = host.dataset.tgPayload || '';
        const size    = parseInt(host.dataset.size || '220', 10);
        const url     = buildUrl(intent, payload);
        host.setAttribute('data-tg-url', url);
        const ok = renderQRInto(host, url, size);
        if (ok) {
          host.__kbDone = true;
          track('tg_qr_render', { intent, payload, url });
        } else {
          host.classList.add('is-failed');
          host.classList.remove('is-loading');
          host.innerHTML =
            `<div class="qr-fallback">
               <strong>QR unavailable</strong>
               <span>Open this link on your phone:</span>
               <code>${url.replace('https://', '')}</code>
             </div>`;
        }
      });
    }

    hosts.forEach(h => h.classList.add('is-loading'));

    if (typeof qrcode === 'function') {
      attemptAll();
    } else {
      const s = document.createElement('script');
      s.src = QR_LIB;
      s.async = true;
      s.onload  = attemptAll;
      s.onerror = attemptAll;   // attemptAll will degrade to fallback
      document.head.appendChild(s);
    }
  }

  // ---------- Init ----------
  function init() {
    document.documentElement.dataset.device = device;
    document.documentElement.dataset.tgInstalledHint = isMobile ? 'maybe' : 'unlikely';

    document.querySelectorAll('[data-kb-telegram]').forEach(attachCTA);
    bindQRs();

    // Pageview event so funnels are anchored
    track('tg_bridge_view', { surface: 'web' });
  }

  // ---------- Public API ----------
  window.KB = window.KB || {};
  window.KB.telegram = {
    url: buildUrl,
    attach: attachCTA,
    device,
    isDesktop, isMobile, isIOS, isAndroid
  };
  window.KB.track = track;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
