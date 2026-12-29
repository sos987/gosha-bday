// Visitor statistics. Off until a code is given in index.html:  window.BGD_STATS = 'yourcode'
// Uses GoatCounter (goatcounter.com): no cookies, nothing personal, only what was done in the game and how often.
'use strict';
const STATS = (() => {
  const code = String(window.BGD_STATS || '').trim().replace(/^https?:\/\//, '').replace(/\.goatcounter\.com.*$/, ''), here = location.hostname, on = !!code && /^[\w-]+$/.test(code) && !/claude|localhost|^127\.|^$/.test(here) && navigator.doNotTrack !== '1', seen = new Set(), t0 = Date.now(); let n = 0;
  const send = (p, title, event) => { if (!on || n++ > 80) return; try { const q = new URLSearchParams({ p, t: title || p, s: [screen.width, screen.height, devicePixelRatio || 1].join(','), rnd: Math.random().toString(36).slice(2, 9) }); if (event) q.set('e', 'true'); else if (document.referrer) q.set('r', document.referrer); new Image().src = `https://${code}.goatcounter.com/count?${q}` } catch { } };
  // each thing is counted once per visit
  const event = (name, title) => { const k = String(name).toLowerCase().replace(/[^a-z0-9/_-]+/g, '-'); if (seen.has(k)) return; seen.add(k); send(k, title || name, true) };
  send(location.pathname, document.title);
  addEventListener('error', e => event('error/' + String(e.message || 'script').slice(0, 60)));
  return { on, event, seen, start(touch) { event(touch ? 'start/phone' : 'start/computer'); for (const m of [1, 3, 5, 10, 20, 40]) setTimeout(() => document.hidden || event('minutes/' + String(m).padStart(2, '0'), m + ' minutes of play'), m * 6e4) }, loaded() { const s = (Date.now() - t0) / 1000; event('loaded/' + (s < 5 ? 'under-5s' : s < 10 ? '5-10s' : s < 20 ? '10-20s' : 'over-20s')) } }
})();
