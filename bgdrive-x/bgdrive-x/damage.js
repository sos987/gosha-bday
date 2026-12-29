// Visible car damage: dents, bare metal, broken lamps and a smoking bonnet. Looks only, the car drives as before.
'use strict';
function Damage({ wheels, car, S, scene, key }) {
  const RAD = .8, MAX = .36, made = {}; S.dents = {};
  // the body is cut into small triangles once, on the first knock, so that metal can fold
  function fine(g, lim) {
    const names = Object.keys(g.attributes), at = names.map(n => g.attributes[n]), out = names.map(() => []), ix = g.index, n = ix ? ix.count : at[0].count, pi = names.indexOf('position');
    const read = i => at.map(a => { const r = []; for (let k = 0; k < a.itemSize; k++) r.push(k === 0 ? a.getX(i) : k === 1 ? a.getY(i) : k === 2 ? a.getZ(i) : a.getW(i)); return r }), D = (a, b) => Math.hypot(a[pi][0] - b[pi][0], a[pi][1] - b[pi][1], a[pi][2] - b[pi][2]), mid = (a, b) => a.map((q, i) => q.map((v, k) => (v + b[i][k]) / 2));
    const cut = (a, b, c, d) => { const x = D(a, b), y = D(b, c), z = D(c, a), m = Math.max(x, y, z); if (m > lim && d < 12) { if (m === x) { const q = mid(a, b); cut(a, q, c, d + 1); cut(q, b, c, d + 1) } else if (m === y) { const q = mid(b, c); cut(a, b, q, d + 1); cut(a, q, c, d + 1) } else { const q = mid(c, a); cut(a, b, q, d + 1); cut(q, b, c, d + 1) } return } for (const v of [a, b, c]) v.forEach((q, i) => out[i].push(...q)) };
    for (let i = 0; i < n; i += 3) cut(...[0, 1, 2].map(k => read(ix ? ix.getX(i + k) : i + k)), 0);
    const r = new T.BufferGeometry(); names.forEach((m, i) => r.setAttribute(m, new T.BufferAttribute(new Float32Array(out[i]), at[i].itemSize))); return r
  }
  function prepare(k) {
    if (made[k]) return made[k]; const G = wheels[k], L = []; for (const m of G.children) { if (G.wh.includes(m) || m === G.driver || !m.isMesh || !m.geometry.attributes.position || m.material === W.mat.shade) continue; const g = fine(m.geometry, VK[k].hl > 3 ? .5 : .3); m.geometry = g; const o = {}; for (const n of ['position', 'normal', 'color', 'paint']) if (g.attributes[n]) o[n] = g.attributes[n].array.slice(); L.push({ g, o, lamp: m !== G.body && !!o.color && m.material.isMeshBasicMaterial }) } return made[k] = L
  }
  const h1 = (a, b, c) => { const q = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5; return q - Math.floor(q) - .5 };
  // folds about 15 cm wide, the same for coarse and fine meshes
  const fold = (x, y, z, s) => { x *= 6.5; y *= 6.5; z *= 6.5; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k; let r = 0; for (let n = 0; n < 8; n++) { const a = n & 1, b = n >> 1 & 1, c = n >> 2; r += h1(i + a + s, j + b, k + c - s) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w) } return r * 1.7 };
  function shape(k, L) {
    for (const { g, o, lamp } of prepare(k)) {
      const A = g.attributes, P = A.position.array, N = A.normal?.array, C = A.color?.array, T1 = A.paint?.array; P.set(o.position); N?.set(o.normal); C?.set(o.color); T1?.set(o.paint);
      if (L.length) for (let i = 0; i < P.length; i += 3) {
        const x = o.position[i], y = o.position[i + 1], z = o.position[i + 2]; let dx = 0, dz = 0, w = 0; for (const d of L) { const ex = x - d[0], ez = z - d[1], ey = (y - .62) * .75, r = Math.hypot(ex, ey, ez) / (RAD + d[4]); if (r >= 1) continue; const q = (1 - r * r) ** 2; dx += d[2] * d[4] * q; dz += d[3] * d[4] * q; w += q * d[4] / MAX } if (w < .02) continue;
        const a = fold(x, y, z, 1), b = fold(x, y, z, 5), c = fold(x, y, z, 9), m = Math.hypot(dx, dz), s = m > MAX ? MAX / m : 1, j = Math.min(1, w) * .11; w = Math.min(1, w);
        P[i] = x + dx * s + a * j; P[i + 1] = y + b * j * .8 - w * .03; P[i + 2] = z + dz * s + c * j; if (N) { N[i] += a * w * 1.1; N[i + 1] += b * w * 1.1; N[i + 2] += c * w * 1.1 }
        const v = i / 3; if (T1 && o.paint[v] > .5) { const t = clamp((w + a * .7 - .42) * 2.2, 0, .85); T1[v] = 1 - t; C[i] = C[i + 1] = C[i + 2] = .1 + .12 * (b + .5) } else if (C) { const t = 1 - (lamp ? .93 : .45) * clamp(w * 1.7 - .25, 0, 1); C[i] *= t; C[i + 1] *= t; C[i + 2] *= t }
      } for (const n in A) A[n].needsUpdate = true
    }
  }
  const list = () => S.dents[key()] ??= [], total = () => list().reduce((a, d) => a + d[4], 0), front = () => list().reduce((a, d) => a + (d[1] < -VK[car.k].hl * .45 ? d[4] : 0), 0); let shown = {}, ver = 0, last = -9, now = 0;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; { const c = cv.getContext('2d'), q = c.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#ffffffb0'); q.addColorStop(.5, '#ffffff50'); q.addColorStop(1, '#ffffff00'); c.fillStyle = q; c.fillRect(0, 0, 64, 64) }
  const tx = new T.CanvasTexture(cv), puffs = []; for (let i = 0; i < 9; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: tx, color: 0x9a9da0, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; s.t = i / 9; scene.add(s); puffs.push(s) }
  return {
    total, list,
    // at: world contact point with its normal pointing into the car; v: closing speed, m/s
    hit(v, at) {
      if (!at || v < 2.6 || now - last < .22) return; last = now; const f = [-Math.sin(car.h), -Math.cos(car.h)], V = VK[car.k], u = at.x - car.x, w = at.z - car.z, x = clamp(-u * f[1] + w * f[0], -V.hw, V.hw), z = clamp(-(u * f[0] + w * f[1]), -V.hl, V.hl), nx = -at.nx * f[1] + at.nz * f[0], nz = -(at.nx * f[0] + at.nz * f[1]), d = clamp((v - 1.8) * .02, .03, .24), L = list(), o = L.find(q => Math.hypot(q[0] - x, q[1] - z) < .5);
      if (o) { if (o[4] >= MAX) return; o[4] = +Math.min(MAX, o[4] + d * .7).toFixed(3) } else { if (L.length > 15) L.shift(); L.push([x, z, nx, nz, d].map(q => +q.toFixed(3))) } ver++
    },
    reset() { S.dents = {}; ver++ }, fix() { S.dents[key()] = []; ver++ }, clear(k) { S.dents[k] = []; ver++ }, cost: () => { const t = total(); return t ? Math.round((600 + t * 2600) / 100) * 100 : 0 },
    step(dt) {
      now += dt; const k = car.k, id = key() + ver; if (shown[k] !== id) { shown[k] = id; const L = list(); if (L.length || made[k]) shape(k, L) }
      const hurt = clamp((front() - .4) * 2.5, 0, 1), f = [-Math.sin(car.h), -Math.cos(car.h)], p = VK[k].hl * .72;
      for (const s of puffs) { if (hurt <= 0 && !s.visible) continue; s.t += dt * .55; if (s.t >= 1) { s.t %= 1; s.visible = hurt > 0; s.position.set(car.x + f[0] * p + (Math.random() - .5) * .5, car.y + .95, car.z + f[1] * p + (Math.random() - .5) * .5); s.k = hurt } if (s.visible) { s.position.y += dt * (1 + s.t * .5); s.position.x += dt * .35; s.scale.setScalar(.35 + s.t * 1.5); s.material.opacity = Math.sin(Math.PI * Math.sqrt(s.t)) * .5 * s.k } }
    }
  }
}
