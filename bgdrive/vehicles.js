// Vehicle models and rigid-body contact between oriented boxes.
'use strict';
const PAINT = 0xfe01fd; // parts in this colour take the car's own paint
const VK = { // half width, half length, mass, wheel positions, wheel radius, engine, top speed, turning
  hatch: { hw: .86, hl: 1.95, m: 950, wb: [1.24, -1.3], tr: .745, r: .33, acc: 10.5, top: 46, turn: 1 },
  sedan: { hw: .94, hl: 2.3, m: 1350, wb: [1.4, -1.36], tr: .8, r: .33, acc: 12, top: 54, turn: .95 },
  van: { hw: 1.02, hl: 2.5, m: 1900, wb: [1.55, -1.5], tr: .86, r: .35, acc: 9, top: 42, turn: .85 },
  bus: { hw: 1.27, hl: 5.75, m: 9500, wb: [3.5, -3.1], tr: 1.08, r: .48, acc: 6, top: 28, turn: .55 },
  tram: { hw: 1.2, hl: 3.86, m: 30000, wb: [2.1, -2.1], tr: .8, r: .34, acc: 5, top: 20, turn: .4 }
};
const KINDS = Object.keys(VK);
function paintMat() {
  const m = new T.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x4a4a4a });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float paint;').replace('#include <color_vertex>', 'vColor=vec3(1.0)*color;\n#ifdef USE_INSTANCING_COLOR\nvColor=mix(vColor,instanceColor,paint);\n#endif') };
  return m
}
function wheelInto(m, x, y, z, r, w) {
  const add = (g, c) => { g.rotateZ(Math.PI / 2); m.add(g, c, m.at(x, y, z)) };
  add(new T.CylinderGeometry(r, r, w, 16), 0x1b1b1d); add(new T.CylinderGeometry(r * .66, r * .66, w + .02, 14), 0xb9bec2); add(new T.CylinderGeometry(r * .5, r * .5, w + .03, 5), 0x4a4f54); add(new T.CylinderGeometry(r * .16, r * .16, w + .05, 8), 0xe2e5e7)
}
function wheelGeo(kind) { const v = VK[kind], m = new Model(); wheelInto(m, 0, 0, 0, v.r, kind === 'bus' ? .32 : .21); return m.mesh().geometry }
function paintAttr(g) { const c = g.attributes.color, p = new Float32Array(c.count), k = lin(PAINT); for (let i = 0; i < c.count; i++) if (Math.abs(c.getX(i) - k.r) + Math.abs(c.getY(i) - k.g) + Math.abs(c.getZ(i) - k.b) < .002) { p[i] = 1; c.setXYZ(i, 1, 1, 1) } g.setAttribute('paint', new T.BufferAttribute(p, 1)); return g }
function carGeo(kind, wheels = true) {
  const v = VK[kind], m = new Model(), tram = kind === 'tram', bus = kind === 'bus' || tram, W2 = v.hw - .07;
  // quad on a tapered cabin face: corners bl, br, tr, tl; u,v window inside it; pushed out slightly
  const V3 = (x, y, z) => new T.Vector3(x, y, z);
  const pane = (q, u0, u1, v0, v1, c, d = .012) => { const at = (u, w) => q[0].clone().lerp(q[1], u).lerp(q[3].clone().lerp(q[2], u), w), n = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])).normalize().multiplyScalar(d), p = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)].map(a => a.add(n)), g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap(i => p[i].toArray()), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(12), 2)); g.computeVertexNormals(); m.add(g, c) };
  const GL = 0x18242d, TR = 0x202326, sill = bus ? .34 : .24;
  // lower body: side outline with wheel arches; +x of the outline becomes forward (-z)
  const side = (top, wd, col) => { const s = new T.Shape(), R = v.r + .07; s.moveTo(-v.hl + .06, sill + .1); for (const [x, y] of top) s.lineTo(x, y); s.lineTo(v.hl - .06, sill + .1); s.lineTo(v.hl - .16, sill); for (const c of v.wb) { const d = Math.sqrt(Math.max(.01, R * R - (sill - v.r) ** 2)), a = Math.atan2(sill - v.r, d); s.lineTo(c + d, sill); s.absarc(c, v.r, R, a, Math.PI - a, false) } s.lineTo(-v.hl + .16, sill); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: wd * 2 - .1, bevelEnabled: true, bevelSize: .045, bevelThickness: .05, bevelSegments: 2, curveSegments: 9 }); g.translate(0, 0, -wd + .05); g.rotateY(Math.PI / 2); m.add(g, col) };
  if (bus) {
    side([[-v.hl, 1.2], [-v.hl, 2.9], [-v.hl + .15, 3.05], [v.hl - .25, 3.05], [v.hl - .02, 2.7], [v.hl, 1.1]], W2 + .05, PAINT); const x = v.hw + .005, z0 = -v.hl, z1 = v.hl;
    for (const s of [-1, 1]) { const q = s > 0 ? [V3(x, 1.25, z1 - .5), V3(x, 1.25, z0 + .9), V3(x, 2.5, z0 + .9), V3(x, 2.5, z1 - .5)] : [V3(-x, 1.25, z0 + .9), V3(-x, 1.25, z1 - .5), V3(-x, 2.5, z1 - .5), V3(-x, 2.5, z0 + .9)]; const nw = tram ? 4 : 7; for (let i = 0; i < nw; i++) pane(q, i / nw + .006, (i + 1) / nw - .006, 0, 1, GL); if (s > 0) for (const z of tram ? [-1.9, 1.9] : [-4.7, 0, 3.9]) { const d = [V3(x, .5, z + .65), V3(x, .5, z - .65), V3(x, 2.5, z - .65), V3(x, 2.5, z + .65)]; pane(d, 0, 1, 0, 1, 0xe8e8e2, .02); pane(d, .05, .47, .05, .96, GL, .03); pane(d, .53, .95, .05, .96, GL, .03) } m.box(s * (x - .02), .62, 0, .05, .16, v.hl * 1.9, 0xf4f1ea) }
    const f = [V3(-1.15, .95, z0 - .03), V3(1.15, .95, z0 - .03), V3(1.12, 2.55, z0 - .03), V3(-1.12, 2.55, z0 - .03)].reverse(); pane([f[2], f[3], f[0], f[1]].map(p => p.clone()), 0, 1, 0, 1, GL, 0); m.box(0, 1, z0 - .04, 2.2, 1.55, .06, GL); m.box(0, 2.62, z0 - .03, 1.7, .3, .08, 0x101010); m.box(0, 2.68, z0 - .08, 1.4, .17, .02, 0xffb52e); m.box(0, 1.5, z1 + .02, 1.9, .9, .06, GL); for (const s of [-1, 1]) { m.box(s * 1.38, 1.9, z0 - .2, .1, .5, .22, TR); m.box(s * .55, 1.02, z0 - .1, .03, .9, .03, TR) } m.box(0, .36, z0 - .02, 2.4, .3, .1, TR); if (tram) { m.box(0, 2.62, 0, 2.5, .2, v.hl * 1.92, 0xf4ead0); m.box(0, .5, v.hl, 1.9, 2.3, .5, 0x26292c); for (const s of [-1, 1]) { m.beam(s * .6, 3.2, 1, s * .5, 4.3, -.6, .04, TR, 4); m.beam(s * .5, 4.3, -.6, s * .6, 5.2, .7, .04, TR, 4) } m.box(0, 5.2, .7, 1.7, .06, .25, TR) } m.box(0, 3.05, tram ? 1.4 : 1.6, 1.7, .26, tram ? 2 : 3, 0xe6e6e2); if (!tram) m.box(0, 3.05, -2.6, 1.5, .2, 1.6, 0xe6e6e2); m.box(0, .55, z0 - .08, .52, .12, .03, 0xf4f4f0); m.box(0, .75, z1 + .06, .52, .12, .03, 0xf4f4f0)
  } else {
    const P = { hatch: { top: [[-1.95, .6], [-1.93, .87], [.98, .9], [1.88, .84], [1.94, .58]], c: [-1.88, -1.62, .42, .98], rf: 1.43, wb: .8, wt: .69, bl: .865, d: [.62, -.62] }, sedan: { top: [[-2.28, .62], [-2.24, .93], [-1.45, .95], [1.05, .94], [2.12, .78], [2.28, .56]], c: [-1.62, -1.05, .3, 1.16], rf: 1.43, wb: .87, wt: .64, bl: .915, d: [.2, -.75] }, van: { top: [[-2.48, .7], [-2.46, 1.12], [1.6, 1.1], [2.36, .92], [2.48, .6]], c: [-2.42, -2.34, 1.02, 1.74], rf: 2.02, wb: .95, wt: .82, bl: 1.08, d: [.72, -.45] } }[kind], [c0, c1, c2, c3] = P.c, b = P.bl, t = P.rf;
    side(P.top, W2 + .05, PAINT);
    const B = [V3(-P.wb, b, -c0), V3(P.wb, b, -c0), V3(P.wb, b, -c3), V3(-P.wb, b, -c3)], U = [V3(-P.wt, t, -c1), V3(P.wt, t, -c1), V3(P.wt, t, -c2), V3(-P.wt, t, -c2)];
    const back = [B[0], B[1], U[1], U[0]], right = [B[1], B[2], U[2], U[1]], front = [B[2], B[3], U[3], U[2]], left = [B[3], B[0], U[0], U[3]], roof = [U[0], U[1], U[2], U[3]]; for (const q of [back, right, front, left, roof]) pane(q, 0, 1, 0, 1, PAINT, 0); pane(roof, .06, .94, .05, .95, PAINT, .035);
    pane(front, .05, .95, .06, .93, GL); pane(back, .08, .92, kind === 'van' ? .35 : .12, .9, GL); const cuts = kind === 'van' ? [[.05, .3], [.34, .62], [.7, .93]] : kind === 'sedan' ? [[.1, .36], [.38, .62], [.645, .9]] : [[.08, .43], [.475, .88]]; for (const [a, c] of cuts) { pane(right, a, c, .1, .86, GL); pane(left, 1 - c, 1 - a, .1, .86, GL) }
    for (const s of [-1, 1]) { const x = s * (v.hw - .012); for (const d of [...P.d, c3 - .12]) m.box(x, sill + .12, -d, .02, b - sill - .14, .022, TR); for (const d of P.d) m.box(s * (v.hw - .002), b - .13, -d + .17, .035, .035, .17, kind === 'van' ? TR : 0xc9cdd0); m.box(x, .48, 0, .035, .07, v.wb[0] - v.wb[1] - v.r * 2.5, TR); m.box(s * (P.wb + .11), b + .06, -c3 + .28, .19, .13, .1, PAINT); m.box(s * (P.wb + .11), b + .075, -c3 + .335, .15, .1, .01, 0x9fb4be); m.box(s * .1, b + .03, -c3 - .02, .5, .015, .02, TR) }
    const F = -v.hl, K = v.hl, fb = kind === 'van' ? .62 : .56; m.box(0, sill + .05, F - .015, v.hw * 1.92, .19, .16, TR); m.box(0, sill + .05, K + .015, v.hw * 1.92, .19, .16, TR); m.box(0, fb, F - .01, v.hw * .95, .16, .06, 0x121416); for (let i = 0; i < 3; i++) m.box(0, fb + .025 + i * .05, F - .045, v.hw * .92, .014, .02, 0xaab0b4); m.box(0, sill + .08, F - .1, .52, .115, .02, 0xf6f6f2); m.box(-.24, sill + .08, F - .113, .045, .115, .005, 0x1f4fa0); m.box(0, .6, K + .04, .52, .115, .02, 0xf6f6f2); m.box(-.24, .6, K + .052, .045, .115, .005, 0x1f4fa0);
    for (const s of [-1, 1]) { m.box(s * v.hw * .74, fb - .01, F - .012, v.hw * .42, .2, .1, 0x2a2e31); m.box(s * v.hw * .9, fb, F - .03, .1, .13, .09, 0xf08a1c) } m.box(-.45, sill - .02, K + .08, .07, .07, .14, 0x6a6e72); m.box(0, sill + .02, 0, v.hw * 1.5, .22, v.hl * 1.7, 0x161718); if (kind === 'van') { for (const s of [-1, 1]) m.box(s * .5, t + .03, -(c1 + c2) / 2, .05, .06, c2 - c1 - .3, TR); m.box(0, .7, K + .03, .03, 1.2, .02, TR) }
    if (kind === 'hatch') { // well-used eighties runabout: cream side stripe, roof rails, fog lamps, mudflaps, aerial
      for (const s of [-1, 1]) { m.box(s * (v.hw - .004), .7, .1, .02, .05, 3.3, 0xf1e6c8); m.box(s * (v.hw - .004), .635, .1, .02, .022, 3.3, 0xf1e6c8); m.box(s * .56, t + .03, .6, .035, .07, 1.7, 0xb9bfc3); m.cyl(s * .42, sill + .25, F - .14, .075, .075, .07, 0xf3e7a8, 12); for (const c of v.wb) m.box(s * v.tr, .1, -c + v.r + .09, .24, .27, .02, TR) } for (const z of [0, 1.2]) m.box(0, t + .09, z, 1.2, .03, .05, 0xb9bfc3); m.beam(-.62, .9, -.95, -.7, 1.75, -.7, .008, TR, 4); for (let i = 0; i < 4; i++) m.box(0, .905, -1.18 - i * .09, .5, .012, .035, TR); m.box(0, .74, K + .03, 1.05, .035, .03, 0xb9bfc3)
    }
  }
  for (const z of v.wb) m.box(0, .16, -z, v.hw * 1.7, .5, v.r * 2, 0x0e0f10);
  if (wheels) for (const x of [-1, 1]) for (const z of v.wb) wheelInto(m, x * v.tr, v.r, -z, v.r, bus ? .32 : .21);
  const g = m.mesh(W.mat.solid).geometry; return paintAttr(g)
}
function lampsGeo(kind, part) { // part: 'head', 'tail' or both
  const v = VK[kind], m = new Model(), y = VK[kind].hw > 1.1 ? .72 : kind === 'van' ? .64 : .57, x = v.hw * (VK[kind].hw > 1.1 ? .78 : .72); for (const s of [-1, 1]) { if (part !== 'tail') m.box(s * x, y, -v.hl - .045, v.hw * .3, .14, .07, 0xfff6dc); if (part !== 'head') { m.box(s * v.hw * .82, y + .08, v.hl + .015, v.hw * .22, .2, .07, 0xd81f1a); m.box(s * v.hw * .82, y + .02, v.hl + .02, v.hw * .22, .05, .07, 0xf5a623) } } return m.mesh().geometry
}

// ---------- contacts. Bodies: {x, z, h, vx, vz, w, k}; forward is (-sin h, -cos h)
const Phys = {
  corners(b, k = VK[b.k]) { const f = [-Math.sin(b.h), -Math.cos(b.h)], o = []; for (const [a, c] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) o.push([b.x + f[0] * k.hl * a - f[1] * k.hw * c, b.z + f[1] * k.hl * a + f[0] * k.hw * c]); return o },
  // overlap of two boxes: normal from b to a, depth and contact point, or null
  hit(a, b) {
    const A = VK[a.k], B = VK[b.k], dx = a.x - b.x, dz = a.z - b.z, R = A.hl + B.hl + .3; if (dx * dx + dz * dz > R * R) return null; const ca = this.corners(a), cb = this.corners(b); let best = 1e9, nx = 0, nz = 0;
    for (const h of [a.h, a.h + Math.PI / 2, b.h, b.h + Math.PI / 2]) { let x = -Math.sin(h), z = -Math.cos(h); if (dx * x + dz * z < 0) { x = -x; z = -z } let mn = 1e9, mx = -1e9; for (const c of ca) mn = Math.min(mn, c[0] * x + c[1] * z); for (const c of cb) mx = Math.max(mx, c[0] * x + c[1] * z); const d = mx - mn; if (d <= 0) return null; if (d < best) { best = d; nx = x; nz = z } }
    const inside = (p, q, K) => { const f = [-Math.sin(q.h), -Math.cos(q.h)], u = p[0] - q.x, v = p[1] - q.z; return Math.abs(u * f[0] + v * f[1]) < K.hl + .02 && Math.abs(-u * f[1] + v * f[0]) < K.hw + .02 }; let px = 0, pz = 0, n = 0; for (const c of ca) if (inside(c, b, B)) { px += c[0]; pz += c[1]; n++ } for (const c of cb) if (inside(c, a, A)) { px += c[0]; pz += c[1]; n++ } if (!n) { px = (a.x + b.x) / 2; pz = (a.z + b.z) / 2; n = 1 } return { nx, nz, d: best, x: px / n, z: pz / n }
  },
  // impulse at a contact; b may be null for fixed objects. Returns closing speed
  push(a, b, c, e = .22, mu = .28) {
    const A = VK[a.k], B = b && VK[b.k], ia = 1 / A.m, ib = b ? 1 / B.m : 0, Ia = 3 / (A.m * (A.hw ** 2 + A.hl ** 2)), Ib = b ? 3 / (B.m * (B.hw ** 2 + B.hl ** 2)) : 0, s = c.d / (ia + ib) * .85; a.x += c.nx * s * ia; a.z += c.nz * s * ia; if (b) { b.x -= c.nx * s * ib; b.z -= c.nz * s * ib }
    const ax = c.x - a.x, az = c.z - a.z, bx = b ? c.x - b.x : 0, bz = b ? c.z - b.z : 0, vel = () => [a.vx + a.w * az - (b ? b.vx + b.w * bz : 0), a.vz - a.w * ax - (b ? b.vz - b.w * bx : 0)]; let [vx, vz] = vel(); const vn = vx * c.nx + vz * c.nz; if (vn >= 0) return 0;
    const cr = (x, z, nx, nz) => z * nx - x * nz, app = (nx, nz, j) => { a.vx += nx * j * ia; a.vz += nz * j * ia; a.w += cr(ax, az, nx, nz) * j * Ia; if (b) { b.vx -= nx * j * ib; b.vz -= nz * j * ib; b.w -= cr(bx, bz, nx, nz) * j * Ib } }, K = (nx, nz) => ia + ib + cr(ax, az, nx, nz) ** 2 * Ia + cr(bx, bz, nx, nz) ** 2 * Ib; const j = -(1 + e) * vn / K(c.nx, c.nz); app(c.nx, c.nz, j);
    [vx, vz] = vel(); const tx = -c.nz, tz = c.nx, vt = vx * tx + vz * tz; app(tx, tz, clamp(-vt / K(tx, tz), -mu * j, mu * j)); a.w = clamp(a.w, -5, 5); if (b) b.w = clamp(b.w, -5, 5); return -vn
  },
  // posts, trees: circle against box
  post(a, x, z, r) { const A = VK[a.k], f = [-Math.sin(a.h), -Math.cos(a.h)], u = x - a.x, v = z - a.z, p = u * f[0] + v * f[1], q = -u * f[1] + v * f[0]; if (Math.abs(p) > A.hl + r || Math.abs(q) > A.hw + r) return 0; const cp = clamp(p, -A.hl, A.hl), cq = clamp(q, -A.hw, A.hw), dp = p - cp, dq = q - cq, d = Math.hypot(dp, dq); if (d >= r || d < 1e-4) return 0; const np = -dp / d, nq = -dq / d; return this.push(a, null, { nx: f[0] * np - f[1] * nq, nz: f[1] * np + f[0] * nq, d: r - d, x: a.x + f[0] * cp - f[1] * cq, z: a.z + f[1] * cp + f[0] * cq }) },
  // buildings, walls: sample points round the outline
  walls(a, y) { const A = VK[a.k], n = A.hl > 4 ? 6 : 2; let hit = 0; for (let it = 0; it < 2; it++) { const f = [-Math.sin(a.h), -Math.cos(a.h)]; let best = null; for (let i = -n; i <= n; i++) for (const s of [-1, 1]) { const p = i / n * (A.hl - .12), q = s * (A.hw - .12), o = { x: a.x + f[0] * p - f[1] * q, z: a.z + f[1] * p + f[0] * q }, ox = o.x, oz = o.z, h = W.collide(o, .12, y); if (h) { const d = Math.hypot(o.x - ox, o.z - oz); if (!best || d > best.d) best = { nx: h.x, nz: h.z, d, x: ox, z: oz } } } if (!best) break; best.d /= .85; hit = Math.max(hit, this.push(a, null, best, .15, .2)) } return hit }
};

// soft contact shadow, drawn under every vehicle and person
function shadowMat() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), d = g.createImageData(64, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const u = Math.max(0, Math.abs(x - 31.5) / 31.5 - .62) / .38, v = Math.max(0, Math.abs(y - 31.5) / 31.5 - .74) / .26, a = Math.max(0, 1 - Math.hypot(u, v)); d.data[(y * 64 + x) * 4 + 3] = a * a * (3 - 2 * a) * 185 } g.putImageData(d, 0, 0); return new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -28 }) }
function shadowGeo(kind) { const v = VK[kind], g = new T.PlaneGeometry(v.hw * 2.75, v.hl * 2.5); g.rotateX(-Math.PI / 2); g.translate(0, .035, 0); return g }
