// Car radio: live Serbian stations. The list comes from the free Radio Browser directory; the sound comes straight from each station.
'use strict';
function CarRadio(g) {
  const HOSTS = ['all', 'de1', 'nl1', 'at1'], KEY = 'beograd-radio', el = new Audio(); el.preload = 'none'; let list = null, at = -1, on = false, token = 0, timer = 0, tries = 0, loading = false, vol = 0, held = false; const bad = new Set(), btn = document.querySelector('#brad');
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} } }, save = o => { try { localStorage.setItem(KEY, JSON.stringify({ ...load(), ...o })) } catch { } };
  // well-known names first, then whatever people listen to most
  const LIKE = [/^naxi radio(?! )|naxi.*96/i, /radio s ?1\b/i, /202/, /(beograd|београд) ?1\b/i, /nostalgi/i, /rock|rok\b/i, /studio b\b/i, /\bplay\b/i, /\btdi\b/i, /hit fm/i, /narodn|folk/i, /jazz|džez/i], tidy = s => String(s || '').replace(/\s+/g, ' ').replace(/\s*[\[(|].*$/, '').replace(/\b(https?|ssl|aac\+?|mp3|\d+ ?kbps|uživo|live|stream)\b/gi, '').replace(/\s*[-–,]\s*$/, '').trim().slice(0, 32);
  function choose(raw) {
    const seen = new Set(), all = []; for (const s of raw) { const url = String(s.url_resolved || s.url || ''), name = tidy(s.name), k = name.toLowerCase().replace(/[^\p{L}\d]/gu, ''); if (!/^https:\/\//i.test(url) || !k || seen.has(k) || seen.has(url)) continue; if (s.lastcheckok === 0 || s.lastcheckok === false) continue; const hls = +s.hls === 1 || /\.m3u8/i.test(url); if (hls && !el.canPlayType('application/vnd.apple.mpegurl')) continue; if (s.codec && !/mp3|aac|ogg|opus|unknown/i.test(s.codec)) continue; seen.add(k); seen.add(url); all.push({ id: s.stationuuid, name, url, rate: +s.bitrate || 0 }) }
    const out = [], fam = {}, add = s => { const f = s.name.toLowerCase().split(/[ .-]/)[0], q = f === 'radio' ? s.name.toLowerCase() : f; if (out.includes(s) || (fam[q] || 0) >= 3 || out.length >= 12) return; fam[q] = (fam[q] || 0) + 1; out.push(s) }; for (const r of LIKE) { const s = all.find(q => r.test(q.name) && !out.includes(q)); if (s) add(s) } all.forEach(add); return out
  }
  async function stations() {
    if (list) return list; const c = load(); if (c.list?.length && Date.now() - c.t < 432e5) return list = c.list;
    for (const h of HOSTS) { try { const ab = new AbortController(), t = setTimeout(() => ab.abort(), 7000), r = await fetch(`https://${h}.api.radio-browser.info/json/stations/search?countrycode=RS&is_https=true&hidebroken=true&order=clickcount&reverse=true&limit=150`, { signal: ab.signal }); clearTimeout(t); if (!r.ok) continue; const l = choose(await r.json()); if (l.length) { save({ list: l, t: Date.now() }); return list = l } } catch { } }
    return list = c.list?.length ? c.list : null
  }
  const show = () => { btn.classList.toggle('on', on); btn.textContent = on ? '♪ Radio' : 'Radio' };
  function off(quiet) { on = false; token++; clearTimeout(timer); el.pause(); el.removeAttribute('src'); el.load(); show(); if (!quiet) g.tip('Radio off', 2) }
  function play(i, auto) {
    if (!list?.length) return; if (!auto) { tries = 0; bad.clear() } at = (i + list.length) % list.length; const s = list[at], k = ++token; on = true; held = false; show(); clearTimeout(timer); if (!auto) g.tip('Tuning in to ' + s.name + '…', 6); let live = false; const fail = why => { if (k !== token) return; token++; clearTimeout(timer); bad.add(s.id); if (++tries >= Math.min(6, list.length)) { off(true); return g.tip('No station answered. Check your connection and try again.', 6) } let n = at + 1; while (bad.has(list[n % list.length].id) && n < at + list.length) n++; const nx = list[n % list.length]; g.tip(`${s.name} is not answering. Trying ${nx.name}…`, 5); play(n, true) };
    el.onplaying = () => { if (k !== token) return; clearTimeout(timer); if (!live) { live = true; tries = 0; save({ last: s.id }); g.tip('♪ ' + s.name, 5); if (s.id) fetch(`https://${HOSTS[0]}.api.radio-browser.info/json/url/${encodeURIComponent(s.id)}`).catch(() => { }) } }; el.onerror = () => fail('error'); el.onwaiting = () => { if (k !== token || held) return; clearTimeout(timer); timer = setTimeout(fail, 14000) };
    el.src = s.url; el.volume = vol = .001; timer = setTimeout(fail, 13000); el.play().catch(e => { if (k !== token || e.name === 'AbortError') return; if (e.name === 'NotAllowedError') { off(true); return g.tip('Tap Radio once more to allow sound.', 5) } fail(e.name) })
  }
  async function menu() {
    const X = g.X(); if (loading || X.isOpen()) return; if (!list) { loading = true; g.tip('Looking for stations…', 7); await stations(); loading = false } if (X.isOpen() || !g.started()) return; if (!list) return g.tip('The station list did not load. The radio needs the game to run on a normal website with internet.', 7);
    const last = load().last, order = list.map((s, i) => i).sort((a, b) => (list[b].id === last) - (list[a].id === last)); X.panel('Radio', on ? 'Now playing: ' + list[at].name : 'Live from Serbia. Pick a station.', [...(on ? [['Turn the radio off', null, () => { X.close(); off() }]] : []), ...order.map(i => [list[i].name + (on && i === at ? ' (playing)' : ''), null, () => { X.close(); play(i) }, on && i === at])], { label: 'Close', fn: X.close }); document.querySelector('#shop output').textContent = 'Live sound uses mobile data, roughly 60 MB an hour.'
  }
  btn.onclick = menu; addEventListener('keydown', e => { if (e.code === 'KeyB' && !e.repeat && g.started() && !g.X()?.isOpen()) on ? play(at + 1) : menu() });
  document.addEventListener('visibilitychange', () => { if (!on) return; if (document.hidden) { held = true; clearTimeout(timer); el.pause() } else if (held) play(at, true) });
  return {
    get on() { return on }, get name() { return on ? list[at].name : '' }, get list() { return list }, el, play, off, menu, choose,
    // loud in the car, fading as you walk away, silent while an officer is talking
    step(dt) { if (!on) return; const w = g.mode() === 'walk', d = w ? Math.hypot(g.car.x - g.man.x, g.car.z - g.man.z) : 0, t = g.mute() || g.police() ? 0 : w ? .4 * Math.max(0, 1 - d / 28) : .75; vol += (t - vol) * Math.min(1, dt * 4); el.volume = clamp(vol, 0, 1); el.muted = vol < .008; if (w && d > 45 && !held) { held = true; clearTimeout(timer); el.pause() } else if (held && !document.hidden && d < 35) play(at, true) }
  }
}
