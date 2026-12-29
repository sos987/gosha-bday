// Faces for everybody, and the couriers on bicycles
'use strict';
const YEL_ = 0xffcf4a, HAIRC = [0x3d2a1e, 0x15120f, 0xd8b368, 0x9a4a26, 0x8c8a88, 0x5a3c24, 0xc9c5bd];
// a plain smiley head at (0, y, 0) looking towards -z: two eyes, a mouth, simple hair
function face(m, o = {}) {
  const { y = 1.58, r = .15, skin = YEL_, hair = HAIRC[0], style = 'short', beard = '', mood = 'smile', glasses = 0, head = 1 } = o, k = r / .15, D = 0x3b2410, on = (x, dy, out = 0) => -(Math.sqrt(Math.max(.0004, r * r - x * x - (dy / 1.12) ** 2)) + out), dot = (x, dy, a, b, c, out = 0) => m.ball(x * k, y + dy * k, on(x * k, dy * k, out), a * k, c, 1, b / a, .35);
  const line = (P, w = .0085, c = D) => { for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [e, f] = P[i]; m.beam(a * k, y + b * k, on(a * k, b * k, .003), e * k, y + f * k, on(e * k, f * k, .003), w * k, c, 5) } }, arc = (w, y0, h, n = 7) => Array.from({ length: n }, (_, i) => { const u = i / (n - 1) * 2 - 1; return [u * w, y0 + h * (u * u - 1)] });
  if (head) m.ball(0, y, 0, r, skin, 1, 1.12, 1);
  if (mood === 'cool') { for (const s of [-1, 1]) dot(s * .055, .03, .044, .032, 0x15161a, .004); line([[-.02, .036], [.02, .036]], .009, 0x15161a) }
  else if (mood === 'happy') for (const s of [-1, 1]) line(arc(.026, .02, -.026, 5).map(([a, b]) => [a + s * .054, b]));
  else { dot(-.054, .03, .017, .027, D); if (mood === 'wink') line([[.032, .03], [.054, .036], [.078, .03]]); else dot(.054, .03, .017, .027, D) }
  if (mood === 'grin' || mood === 'happy') { dot(0, -.052, .058, .034, 0x7a1f1a); dot(0, -.036, .046, .012, 0xffffff, .012) } else if (mood === 'wow') dot(0, -.062, .022, .03, 0x7a1f1a); else if (mood === 'flat') line([[-.04, -.058], [0, -.06], [.04, -.058]]); else if (mood === 'sad') line(arc(.044, -.075, -.026)); else line(arc(.06, -.036, .04));
  if (mood === 'blush') for (const s of [-1, 1]) dot(s * .092, -.018, .02, .015, 0xf08a5a, .001);
  const H = (x, dy, z, s, sx = 1, sy = 1, sz = 1) => m.ball(x * k, y + dy * k, z * k, s * k, hair, sx, sy, sz);
  if (style !== 'bald') { H(0, .066, .03, .156, 1.03, .92, 1.0); if (style === 'long') { for (const s of [-1, 1]) H(s * .128, -.06, .045, .07, .55, 1.8, 1); H(0, -.05, .1, .125, 1.05, 1.4, .6) } if (style === 'fringe') H(0, .112, -.07, .08, 1.5, .5, .75); if (style === 'bun') H(0, .185, .06, .062); if (style === 'quiff') H(0, .16, -.07, .065, 1.25, .8, .9); if (style === 'curly') for (let i = 0; i < 7; i++) { const a = i * .9; H(Math.sin(a) * .115, .12 + (i % 2) * .03, .03 + Math.cos(a) * .09, .06) } if (style === 'tail') { H(0, .06, .165, .05); H(0, -.05, .195, .042, 1, 2, 1) } }
  if (beard === 'full') H(0, -.105, -.035, .098, 1.15, .6, .95); else if (beard === 'tash') { for (const s of [-1, 1]) dot(s * .026, -.026, .026, .011, hair, .006) } else if (beard === 'goat') H(0, -.135, -.075, .032, .9, 1.1, .8);
  if (glasses) { for (const s of [-1, 1]) { const g = new T.TorusGeometry(.036 * k, .0065 * k, 5, 14); m.add(g, glasses, m.at(s * .054 * k, y + .03 * k, on(.054 * k, .03 * k, .012))) } line([[-.018, .034], [.018, .034]], .006, glasses) }
  return m
}
const FACES = [['smile', 0, 'short'], ['blush', 2, 'long'], ['grin', 1, 'quiff'], ['flat', 4, 'bald', 'tash'], ['happy', 3, 'bun'], ['cool', 1, 'curly'], ['smile', 6, 'fringe', '', 0x7a2f22], ['wink', 5, 'tail'], ['wow', 1, 'short'], ['sad', 2, 'fringe']].map(([mood, h, style, beard = '', glasses = 0]) => ({ mood, hair: HAIRC[h], style, beard, glasses }));

// ---------- a few couriers who are always late
const Couriers = g => {
  const N = MOBILE ? 7 : 12, TEAL = 0x12b5cb, YEL = 0xffc21f, COLS = [TEAL, YEL], NAME = ['WOLT', 'GLOVO'], L = [], o = {}, now = () => g.time(), SAY = ['“Two minutes! I am two minutes away!”', '“Fifth floor, no lift. Of course.”', '“Watch it, the soup!”', '“This street was one-way yesterday!”', '“Pizza does not bounce, brate!”', '“Five stars, please!”'];
  const wheel = () => { const m = new Model(), t = new T.TorusGeometry(.33, .028, 6, 20); t.rotateY(Math.PI / 2); m.add(t, 0x1b1c1f); for (let i = 0; i < 6; i++) { const a = i * .5236; m.beam(0, Math.cos(a) * .32, Math.sin(a) * .32, 0, -Math.cos(a) * .32, -Math.sin(a) * .32, .006, 0xb9c0c4, 3) } return m.mesh(W.mat.solid) };
  const bagTex = i => tex(128, (c, s) => { c.fillStyle = i ? '#ffc21f' : '#12b5cb'; c.fillRect(0, 0, s, s); c.fillStyle = '#00000018'; c.fillRect(0, 0, s, 8); c.fillRect(0, s - 8, s, 8); c.fillStyle = i ? '#1f4a3c' : '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 ' + (i ? 32 : 38) + 'px "Sofia Sans Condensed","Arial Narrow",Arial,sans-serif'; c.fillText(NAME[i], s / 2, s / 2, s * .9) }, false), BM = [0, 1].map(i => new T.MeshLambertMaterial({ map: bagTex(i) }));
  const make = i => {
    const G = new T.Group(), k = i % 2, c = COLS[k], m = new Model(), F = [0x2b2f33, 0xc8202a, 0x2f7f5a, 0x1d3f94, 0x8c9499][i % 5], b = (p, q, r = .02, col = F) => m.beam(0, p[0], p[1], 0, q[0], q[1], r, col, 6);
    b([.34, .54], [.42, .06]); b([.42, .06], [.86, .2]); b([.42, .06], [.84, -.4]); b([.84, .16], [.84, -.38]); b([.34, .54], [.8, .18]); b([.94, -.42], [.34, -.56]); m.box(0, .9, .22, .14, .06, .26, 0x1b1c1f); b([.94, -.42], [1.03, -.44]); m.box(0, 1.02, -.46, .52, .03, .03, 0x1b1c1f); for (const s of [-1, 1]) m.box(s * .24, 1.02, -.42, .035, .04, .12, 0x3a3d40); m.ball(0, .95, -.5, .04, 0xffffff); m.ball(0, .8, .3, .03, 0xd4322c);
    // rider, leaning forward
    m.add(new T.BoxGeometry(.38, .56, .24), c, m.at(0, 1.22, .02, 0, -.5)); m.box(0, .9, .16, .32, .16, .28, 0x23262b); for (const s of [-1, 1]) { m.beam(s * .22, 1.42, -.1, s * .25, 1.06, -.42, .05, c, 6); m.ball(s * .25, 1.05, -.44, .05, YEL_) }
    const h = new Model(); face(h, { ...FACES[(i * 3 + 2) % FACES.length], y: 0, style: 'short' }); h.dome(0, .045, .01, .178, [0xf4f1ea, 0x23262b, 0xc8202a][i % 3], .85, 14); h.box(0, .06, -.15, .2, .025, .1, 0x23262b); const hm = h.mesh(W.mat.solid); hm.position.set(0, 1.62, -.2); G.add(m.mesh(W.mat.solid), hm);
    const bag = new T.Mesh(new T.BoxGeometry(.46, .5, .42), BM[k]); bag.position.set(0, 1.42, .38); bag.rotation.x = -.18; bag.castShadow = true; G.add(bag);
    const wh = [-.56, .54].map(z => { const w = wheel(); w.position.set(0, .34, z); G.add(w); return w }), legs = [-1, 1].map(s => { const q = new Model(); q.beam(0, 0, 0, 0, -.4, -.24, .07, 0x23262b, 6); q.beam(0, -.4, -.24, 0, -.74, .02, .055, 0x23262b, 6); q.box(0, -.8, -.05, .09, .08, .24, 0xf4f1ea); const w = q.mesh(W.mat.solid); w.position.set(s * .12, .92, .14); G.add(w); return w });
    G.visible = false; G.rotation.order = 'YXZ'; g.scene.add(G); return { G, wh, legs, hm, e: null, s: 0, d: 1, off: 0, want: 0, v: 0, top: 6, x: 0, z: 0, y: 0, h: 0, t: 0, ph: 0, st: 0, k, i }
  };
  for (let i = 0; i < N; i++) L.push(make(i));
  const free = (x, z) => W.shore(x, z) > 1.5 && !W.inside(x, z, W.h(x, z) + .5, .45) && !W.blocked(x, z, W.h(x, z) + .3, .3);
  const put = (q, e, s, d) => { q.e = e; q.s = s; q.d = d; q.off = q.want = (Math.random() - .5) * (e.w + 2); W.at(e, s, o); q.x = o.x - o.dz * q.off; q.z = o.z + o.dx * q.off; q.y = W.h(q.x, q.z) + .22; q.h = Math.atan2(-o.dx * d, -o.dz * d); q.v = 4; q.t = 1 + Math.random() * 2; q.stop = 0; q.ko = null; q.top = 5 + Math.random() * 4.5 };
  let said = 0;
  return { L, step(dt) {
    const p = g.pos(), cars = g.traffic(), me = g.car, mv = Math.hypot(me.vx, me.vz), foot = g.mode() === 'walk';
    for (const q of L) {
      if (!q.e || Math.hypot(q.x - p.x, q.z - p.z) > 190) { q.e = null; q.G.visible = false; const E = g.local(); if (!E.length || Math.random() > dt * 2.4) continue; const e = E[Math.random() * E.length | 0]; if (e.cls >= 3 || e.len < 25 || W.HWY.test(e.name)) continue; const s = Math.random() * e.len; W.at(e, s, o); const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < 35 || d > 150 || !free(o.x, o.z)) continue; put(q, e, s, Math.random() < .5 ? 1 : -1); continue }
      q.G.visible = true;
      if (q.ko) { const K = q.ko; K.t += dt; K.vy -= 15 * dt; const nx = q.x + K.vx * dt, nz = q.z + K.vz * dt; if (free(nx, nz)) { q.x = nx; q.z = nz } else { K.vx *= -.4; K.vz *= -.4 } q.y += K.vy * dt; const gy = W.h(q.x, q.z) + .24; if (q.y < gy) { q.y = gy; K.vy = K.vy < -3 ? -K.vy * .3 : 0; K.vx *= 1 - Math.min(1, 6 * dt); K.vz *= 1 - Math.min(1, 6 * dt); K.r += (1.45 * K.s - K.r) * Math.min(1, dt * 9) } else { K.r += K.s * 7 * dt } q.G.rotation.set(0, q.h += K.w * dt * (K.t < .8 ? 1 : 0), K.t > 2.6 ? K.r * Math.max(0, 1 - (K.t - 2.6) / .5) : K.r); q.G.position.set(q.x, q.y, q.z); if (K.t > 3.1) { q.ko = null; q.v = 0; q.top = 9 } continue }
      // decisions: swerve, stop to look at the phone, turn round, race
      if ((q.t -= dt) < 0) { const r = Math.random(); q.t = .7 + Math.random() * 2.6; if (r < .1) q.stop = .8 + Math.random() * 1.6; else if (r < .17) q.d *= -1; else { q.want = (Math.random() - .5) * (q.e.w + (q.e.cls ? 4.4 : 1)); q.top = 4 + Math.random() * 6.5 } }
      W.at(q.e, q.s, o); const fx = -Math.sin(q.h), fz = -Math.cos(q.h); let top = q.stop > 0 ? 0 : q.top; q.stop -= dt;
      for (const c of [...cars, me]) { const dx = c.x - q.x, dz = c.z - q.z, a = dx * fx + dz * fz, b = -dx * fz + dz * fx; if (a > -1 && a < 8 && Math.abs(b) < 1.7) { q.want = q.off + (b * q.d > 0 ? -2.4 : 2.4); top = Math.min(top, a < 3.4 ? 1.2 : 4) } }
      if (foot) { const dx = p.x - q.x, dz = p.z - q.z, a = dx * fx + dz * fz, b = -dx * fz + dz * fx; if (a > 0 && a < 7 && Math.abs(b) < 1.1) { q.want = q.off + (b * q.d > 0 ? -2 : 2); if (!q.rang) { q.rang = 4; g.snd('bell', .12, 1.5); if (now() > said && Math.random() < .5) { said = now() + 14; g.tip(SAY[Math.random() * SAY.length | 0], 3) } } } } q.rang = Math.max(0, (q.rang || 0) - dt);
      const lim = q.e.w / 2 + (q.e.cls ? 2.3 : .2); q.want = clamp(q.want, -lim, lim); q.v += clamp(top - q.v, -9 * dt, 3.6 * dt); q.off += clamp(q.want - q.off, -2.1 * dt, 2.1 * dt) * Math.min(1, q.v / 3); q.s += q.v * q.d * dt;
      if (q.s < 0 || q.s > q.e.len) { const n = q.s < 0 ? q.e.a : q.e.b, C = W.adj[n].filter(e => e !== q.e && e.cls < 3 && e.len > 4 && !W.HWY.test(e.name)), e = C[Math.random() * C.length | 0]; if (!e) { q.d *= -1; q.s = clamp(q.s, 0, q.e.len) } else { const D = e.a === n ? 1 : -1; if (D !== q.d) { q.off *= -1; q.want *= -1 } q.e = e; q.d = D; q.s = D > 0 ? .1 : e.len - .1 } }
      W.at(q.e, q.s, o); let tx = o.x - o.dz * q.off, tz = o.z + o.dx * q.off; if (!free(tx, tz)) { q.off *= .8; q.want = 0; tx = o.x - o.dz * q.off; tz = o.z + o.dx * q.off; if (!free(tx, tz)) { q.e = null; continue } }
      const dx = tx - q.x, dz = tz - q.z, D = Math.hypot(dx, dz), st = Math.min(D, (q.v + 1.5) * dt * 1.25); if (D > 9) { q.e = null; continue } if (D > .004) { const h = Math.atan2(-dx, -dz), t = Math.atan2(Math.sin(h - q.h), Math.cos(h - q.h)); q.h += t * Math.min(1, dt * 7); q.lean = (q.lean || 0) + (clamp(t * q.v * .3, -.5, .5) - (q.lean || 0)) * Math.min(1, dt * 6); q.x += dx / D * st; q.z += dz / D * st }
      const b = W.onBridge(q.x, q.z), ty = W.h(q.x, q.z) + (W.asphalt(q.x, q.z) < 0 ? .285 : .22); q.y += ((b && Math.abs(b.y - q.y) < 2 ? b.y : ty) - q.y) * Math.min(1, dt * 14); q.ph += q.v * dt; q.G.position.set(q.x, q.y, q.z); q.G.rotation.set(0, q.h, q.lean || 0); for (const w of q.wh) w.rotation.x = -q.ph / .34; q.legs.forEach((l, i) => { const a = q.ph * 1.5 + i * Math.PI; l.rotation.x = Math.sin(a) * .34; l.position.y = .94 + Math.cos(a) * .06 }); q.hm.rotation.x = q.stop > 0 ? .5 : 0;
      // knocked over by the player's car, pushed aside on foot
      if (g.mode() === 'car') { const K = VK[me.k], cx = -Math.sin(me.h), cz = -Math.cos(me.h), ax = q.x - me.x, az = q.z - me.z, a = ax * cx + az * cz, e = -ax * cz + az * cx; if (Math.abs(a) < K.hl + .5 && Math.abs(e) < K.hw + .35 && Math.abs(me.y - q.y) < 2) { if (mv > 2.2) { const s = Math.sign(e) || 1; q.ko = { t: 0, vx: me.vx * .8 - cz * s * 2, vz: me.vz * .8 + cx * s * 2, vy: 2.4 + Math.min(4, mv * .22), r: 0, s, w: 3 + Math.random() * 4 }; me.vx *= .9; me.vz *= .9; g.snd('metal', .4, 1.6); g.hit(q) } else { const s = Math.sign(e) || 1; q.x += -cz * s * .2; q.z += cx * s * .2 } } }
      else { const ax = p.x - q.x, az = p.z - q.z, d = Math.hypot(ax, az); if (d < .75 && d > .01 && Math.abs(p.y - q.y) < 1.5) { p.x += ax / d * (.75 - d); p.z += az / d * (.75 - d); q.v *= .6 } }
    }
  } }
};
