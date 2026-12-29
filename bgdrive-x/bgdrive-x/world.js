// World: map data, terrain, water, roads, buildings, bridges, street props.
// Units are metres. x = east, z = south, y = up; origin near Branko's Bridge.
'use strict';
const T = THREE, W = {};
const LO = 20.4455, LA = 44.816;
const P = (lon, lat) => [(lon - LO) * 78970, -(lat - LA) * 111130];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v) };
const hash = n => { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n) };
const lin = h => new T.Color(h).convertSRGBToLinear();
const VER = (document.currentScript?.src.match(/\?v=\d+/) || [''])[0]; // same version tag for the map files
const MOBILE = matchMedia('(pointer:coarse)').matches;

// ---------- polygon helpers
function inPoly(p, x, z) { let r = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) r = !r } return r }
function segD(x, z, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - ax - dx * t, z - az - dz * t) }
function polyD(p, x, z) { let d = 1e9; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) d = Math.min(d, segD(x, z, p[j], p[j + 1], p[i], p[i + 1])); return d }
const sdPoly = (p, x, z) => polyD(p, x, z) * (inPoly(p, x, z) ? 1 : -1);

// ---------- loading
W.load = async function (onProgress) {
  const files = [['world.json', 180e3], ['roads.json', 1690e3], ['buildings.json', 4300e3], ['heights.json', 334e3]], total = files.reduce((a, f) => a + f[1], 0); let got = 0;
  const res = await Promise.all(files.map(async ([f]) => {
    const r = await fetch(f + VER); if (!r.ok) throw Error(f + ' ' + r.status);
    if (!r.body) return r.json();
    const rd = r.body.getReader(), parts = [];
    for (; ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProgress(Math.min(1, got / total)) }
    return JSON.parse(await new Blob(parts).text());
  }));
  Object.assign(W, Object.fromEntries(res[0])); W.rawRoads = res[1]; W.blds = res[2]; W.hm = res[3];
};

// ---------- terrain: measured ground heights (open European elevation model), metres above the river
const LOW = [[20.4440, 44.8300], [20.4550, 44.8300], [20.4553, 44.8266], [20.4530, 44.8260], [20.4490, 44.8252], [20.4470, 44.8238], [20.4467, 44.8222], [20.4484, 44.8203], [20.4497, 44.8186], [20.4503, 44.8165], [20.4506, 44.8140], [20.4480, 44.8130]].flatMap(a => P(...a));
const GS = 25;
W.terrain = function () {
  const [bx0, bz0, bx1, bz1] = W.bounds, M = 600, x0 = bx0 - M, z0 = bz0 - M, nx = Math.ceil((bx1 - bx0 + 2 * M) / GS) + 1, nz = Math.ceil((bz1 - bz0 + 2 * M) / GS) + 1;
  // coarse fields (50 m): shore distance and base height
  const Q = W.hm, HD = new Float32Array(Q.nx * Q.nz); { let v = 0; for (let k = 0; k < HD.length; k++) { let c = Q.d.charCodeAt(k); if (c === 126) c = 92; v += c - 80; HD[k] = v * Q.step } } delete W.hm;
  const ht = (x, z) => { const u = clamp((x - Q.x0) / Q.cell, 0, Q.nx - 1.01), v = clamp((z - Q.z0) / Q.cell, 0, Q.nz - 1.01), i = u | 0, j = v | 0, p = u - i, q = v - j, k = j * Q.nx + i; return lerp(lerp(HD[k], HD[k + 1], p), lerp(HD[k + Q.nx], HD[k + Q.nx + 1], p), q) };
  const C = 50, cx = Math.ceil(nx * GS / C) + 2, cz = Math.ceil(nz * GS / C) + 2, sd = new Float32Array(cx * cz), bh = new Float32Array(cx * cz);
  const LB = W.land.map(l => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < l.length; i += 2) { a = Math.min(a, l[i]); c = Math.max(c, l[i]); b = Math.min(b, l[i + 1]); d = Math.max(d, l[i + 1]) } return [a, b, c, d] }), shoreAt = (x, z) => { let s = -1e9; W.land.forEach((l, i) => { const q = LB[i], o = Math.max(q[0] - x, x - q[2], q[1] - z, z - q[3]); if (o > 500 || -o < s) return; s = Math.max(s, sdPoly(l, x, z)) }); return s < -1e8 ? -500 : s }, QN = 5, qx = Math.ceil(cx / QN) + 2, qz = Math.ceil(cz / QN) + 2, far = new Float32Array(qx * qz); for (let j = 0; j < qz; j++) for (let i = 0; i < qx; i++) far[j * qx + i] = shoreAt(x0 + i * QN * C, z0 + j * QN * C);
  for (let j = 0; j < cz; j++) for (let i = 0; i < cx; i++) {
    const x = x0 + i * C, z = z0 + j * C, fk = (j / QN | 0) * qx + (i / QN | 0), fu = i % QN / QN, fv = j % QN / QN, fe = lerp(lerp(far[fk], far[fk + 1], fu), lerp(far[fk + qx], far[fk + qx + 1], fu), fv); sd[j * cx + i] = Math.abs(fe) > 420 ? fe : shoreAt(x, z); // exact near the water, interpolated far from it
    bh[j * cx + i] = ht(x, z);
  }
  const co = (f, x, z) => { const u = clamp((x - x0) / C, 0, cx - 1.01), v = clamp((z - z0) / C, 0, cz - 1.01), i = u | 0, j = v | 0, p = u - i, q = v - j, k = j * cx + i; return lerp(lerp(f[k], f[k + 1], p), lerp(f[k + cx], f[k + cx + 1], p), q) };
  W.shore = (x, z) => co(sd, x, z);
  const H = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * GS, z = z0 + j * GS, s = co(sd, x, z); let h;
    if (s < 0) h = Math.max(-6, s * .25); else {
      h = co(bh, x, z);
      if (x > 0 && x < 900 && z > -1700 && z < 350) { const d = -sdPoly(LOW, x, z); h = d < 0 ? Math.min(h, 6) : lerp(Math.min(h, 6), h, sstep(6, 32, d)) }
      h = Math.max(1.6, h) * sstep(-12, 34, s) + Math.min(1, s * .05);
    }
    H[j * nx + i] = h;
  }
  const raw = (x, z) => { const u = clamp((x - x0) / GS, 0, nx - 1.001), v = clamp((z - z0) / GS, 0, nz - 1.001), i = u | 0, j = v | 0, p = u - i, q = v - j, k = j * nx + i; const a = H[k], b = H[k + 1], c = H[k + nx], d = H[k + nx + 1]; return p + q < 1 ? a + (b - a) * p + (c - a) * q : d + (c - d) * (1 - p) + (b - d) * (1 - q) };
  W.h = raw;
  for (const m of W.landmarks) { // level the ground under landmarks
    const r = Math.hypot(m[5], m[6]) / 2 + 8, h0 = raw(m[3], m[4]); if (r < 14) continue; m.y = h0;
    const R = r + 45; for (let j = Math.floor((m[4] - R - z0) / GS); j <= (m[4] + R - z0) / GS + 1; j++)for (let i = Math.floor((m[3] - R - x0) / GS); i <= (m[3] + R - x0) / GS + 1; i++) {
      const k = j * nx + i; if (H[k] < 1) continue; const d = Math.hypot(x0 + i * GS - m[3], z0 + j * GS - m[4]); H[k] = lerp(h0, H[k], sstep(r + 12, R, d))
    }
  }
  { // the airport lies flat
    const S = [...(W.runway || []), ...(W.apron || []).map(p => [p[0], p[1], p[p.length >> 2 << 1], p[(p.length >> 2 << 1) + 1]])]; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const s of S) { a = Math.min(a, s[0], s[2]); c = Math.max(c, s[0], s[2]); b = Math.min(b, s[1], s[3]); d = Math.max(d, s[1], s[3]) }
    for (let j = Math.max(0, Math.floor((b - 420 - z0) / GS)); j <= Math.min(nz - 1, (d + 420 - z0) / GS); j++) for (let i = Math.max(0, Math.floor((a - 420 - x0) / GS)); i <= Math.min(nx - 1, (c + 420 - x0) / GS); i++) { let q = 1e9; for (const s of S) q = Math.min(q, segD(x0 + i * GS, z0 + j * GS, s[0], s[1], s[2], s[3])); if (q < 420) H[j * nx + i] = lerp(25, H[j * nx + i], sstep(170, 420, q)) } for (const m of W.landmarks) if (m[0] === 'airport') m.y = raw(m[3], m[4]) }
  { // tunnel hill: portals at street level, Terazije about 9 m above
    const e = W.edges.find(q => q.cls === 4); if (e) { const n = e.x.length - 1, ya = raw(e.x[0], e.z[0]), yb = raw(e.x[n], e.z[n]), o = {}; W.tun = { e, w: 10, ya, yb, y: s => lerp(ya, yb, clamp(s / e.len, 0, 1)) };
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * GS, z = z0 + j * GS; let bd = 1e9, bs = 0; for (let k = 1; k <= n; k++) { const L = e.s[k] - e.s[k - 1] || 1, t = clamp(((x - e.x[k - 1]) * (e.x[k] - e.x[k - 1]) + (z - e.z[k - 1]) * (e.z[k] - e.z[k - 1])) / L / L, 0, 1), d = Math.hypot(x - lerp(e.x[k - 1], e.x[k], t), z - lerp(e.z[k - 1], e.z[k], t)); if (d < bd) { bd = d; bs = e.s[k - 1] + t * L } } if (bd > 90) continue; const m = Math.min(bs, e.len - bs), tg = W.tun.y(bs) + 9.5 * sstep(22, 72, m), q = j * nx + i; H[q] = lerp(tg, m < 24 ? H[q] : Math.max(H[q], tg), sstep(28, 90, bd)) } } }
  { // ease steep gradients along streets
    const mk = new Uint8Array(nx * nz), o = {}; for (const e of W.edges) if (e.cls === 1 || e.cls === 2) for (let s = 0; s <= e.len; s += 11) { W.at(e, s, o); const i = Math.floor((o.x - x0) / GS), j = Math.floor((o.z - z0) / GS), k = j * nx + i; for (const q of [k, k + 1, k + nx, k + nx + 1]) { mk[q] = 1; if (H[q] < 2.4 && co(sd, x0 + (q % nx) * GS, z0 + (q / nx | 0) * GS) > -14) H[q] = 2.4 } }
    const lim = 2.6, ML = []; for (let k = 0; k < mk.length; k++) if (mk[k]) ML.push(k); for (let it = 0; it < 90; it++) { let ch = 0; const pair = (a, b) => { if (!mk[a] || !mk[b] || H[a] < 1.2 || H[b] < 1.2) return; const d = H[b] - H[a], q = Math.abs(d) - lim; if (q > .02) { const m = Math.sign(d) * q * .48; H[a] += m; H[b] -= m; ch++ } }; for (const k of ML) { pair(k, k + 1); pair(k, k + nx) } if (!ch) break }
    const C2 = H.slice(); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; if (mk[k] && C2[k] > 1.5) H[k] = (C2[k] * 4 + C2[k - 1] + C2[k + 1] + C2[k - nx] + C2[k + nx]) / 8 }
    if (W.tun) { const e = W.tun.e, n = e.x.length - 1; W.tun.ya = raw(e.x[0], e.z[0]); W.tun.yb = raw(e.x[n], e.z[n]); W.tun.y = s => lerp(W.tun.ya, W.tun.yb, clamp(s / e.len, 0, 1)) }
  }
  if (!/[?&]flat=1/.test(location.search)) { // experimental: rolling bumps, gentle on streets, none by water, landmarks, airport or tunnel
    const road = new Uint8Array(nx * nz), o = {}; for (const e of W.edges) if (e.cls === 1 || e.cls === 2) for (let s = 0; s <= e.len; s += 11) { W.at(e, s, o); const i = Math.floor((o.x - x0) / GS), j = Math.floor((o.z - z0) / GS), k = j * nx + i; road[k] = road[k + 1] = road[k + nx] = road[k + nx + 1] = 1 }
    const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = sstep(0, 1, x - i), g = sstep(0, 1, z - j); return lerp(lerp(hash(i * 12.9 + j * 78.2), hash((i + 1) * 12.9 + j * 78.2), f), lerp(hash(i * 12.9 + (j + 1) * 78.2), hash((i + 1) * 12.9 + (j + 1) * 78.2), f), g) };
    const air = m => m[0] === 'airport', flat = W.landmarks.map(m => [m[3], m[4], air(m) ? 900 : Math.hypot(m[5], m[6]) / 2 + 20]);
    if (W.tun) { const e = W.tun.e; for (let k = 0; k < e.x.length; k++) flat.push([e.x[k], e.z[k], 130]) }
    const M = new Float32Array(nx * nz).fill(1);
    for (const [fx, fz, r] of flat) for (let j = Math.max(0, Math.floor((fz - r - 90 - z0) / GS)); j <= Math.min(nz - 1, (fz + r + 90 - z0) / GS); j++) for (let i = Math.max(0, Math.floor((fx - r - 90 - x0) / GS)); i <= Math.min(nx - 1, (fx + r + 90 - x0) / GS); i++) M[j * nx + i] *= sstep(r, r + 90, Math.hypot(x0 + i * GS - fx, z0 + j * GS - fz));
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, x = x0 + i * GS, z = z0 + j * GS; if (H[k] < 1.5) continue; const w = M[k] * sstep(30, 160, co(sd, x, z)); H[k] += w * (road[k] ? .55 : 1) * (vn(x / 190, z / 190) * 6 + vn(x / 70, z / 70) * 2.2) }
  }
  W.parkL = Object.entries(W.parks);
  W.parkL.forEach(q => { const p = q[1]; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]) } q.push([a, b, c, d]) });
  const g = new T.Group(), CH = 40, green = lin(0x7d9a4e), dgreen = lin(0x55783c), pave = lin(0xb3a892), nb = lin(0x93a45f), sand = lin(0xcdb98a), field1 = lin(0xa9ab62), field2 = lin(0x87974f), field3 = lin(0xb7a263), tmp = new T.Color(), mat = W.mat.ground;
  const wx = i => x0 + i * GS + (i === 0 ? -5000 : i === nx - 1 ? 5000 : 0), wz = j => z0 + j * GS + (j === 0 ? -5000 : j === nz - 1 ? 5000 : 0);
  const build = (ci, cj) => {
    const w = Math.min(CH, nx - 1 - ci), d = Math.min(CH, nz - 1 - cj), pos = [], col = [], idx = []; let any = false;
    for (let j = 0; j <= d; j++) for (let i = 0; i <= w; i++) {
      const a = ci + i, b = cj + j, x = x0 + a * GS, z = z0 + b * GS, h = H[b * nx + a]; if (h > -1) any = true; pos.push(wx(a), h, wz(b));
      const s = co(sd, x, z), n = hash(a * 13.7 + b * 7.3);
      if (s < 8) tmp.copy(sand); else if (W.isPark(x, z)) tmp.copy(green).lerp(dgreen, n * .7); else { const zn = W.zone(x, z); if (zn === 'field') { const cl = hash(Math.floor((x + z * .3) / 210) * 3.1 + Math.floor((z - x * .3) / 260) * 7.7); tmp.copy([field1, field2, field3, nb][cl * 4 | 0]).lerp(green, n * .15) } else tmp.copy(zn === 'nbg' || zn === 'sub' || zn === 'kon' || zn === 'zemun' ? nb : zn === 'wild' ? dgreen : zn === 'villa' ? nb : pave).lerp(green, n * (zn === 'old' ? .16 : .28)) }
      col.push(tmp.r, tmp.g, tmp.b)
    }
    if (!any) return [];
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i; idx.push(a, a + w + 1, a + 1, a + 1, a + w + 1, a + w + 2) }
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); q.setAttribute('color', new T.Float32BufferAttribute(col, 3)); q.setIndex(idx); q.computeVertexNormals(); const m = new T.Mesh(q, mat); m.receiveShadow = true; return [m]
  };
  for (let cj = 0; cj < nz - 1; cj += CH) for (let ci = 0; ci < nx - 1; ci += CH) W.lazy(g, x0 + (ci + CH / 2) * GS, z0 + (cj + CH / 2) * GS, 720, MOBILE ? 2600 : 5200, () => build(ci, cj));
  { // the whole country in coarse squares, a little lower, for the far view
    const K = 10, FX = Math.ceil((nx - 1) / K), FZ = Math.ceil((nz - 1) / K), pos = [], col = [], idx = [], o2 = (i, n, w) => i === 0 ? -5000 : i === n ? 5000 : 0;
    for (let j = 0; j <= FZ; j++) for (let i = 0; i <= FX; i++) { const a = Math.min(nx - 1, i * K), b = Math.min(nz - 1, j * K), x = x0 + a * GS, z = z0 + b * GS; let h = 1e9; for (let v = -5; v <= 5; v += 5) for (let u = -5; u <= 5; u += 5) h = Math.min(h, H[clamp(b + v, 0, nz - 1) * nx + clamp(a + u, 0, nx - 1)]); pos.push(x + o2(i, FX), h > 1 ? Math.max(.4, h - 9) : h - 3, z + o2(j, FZ)); const s = co(sd, x, z), zn = s < 8 ? 0 : W.isPark(x, z) ? 1 : W.near(x, z, null, 60) ? 2 : 3; tmp.copy([sand, dgreen, nb, [field1, field2, field3, nb][hash(i * 3.1 + j * 7.7) * 4 | 0]][zn]); col.push(tmp.r, tmp.g, tmp.b) }
    for (let j = 0; j < FZ; j++) for (let i = 0; i < FX; i++) { const a = j * (FX + 1) + i; idx.push(a, a + FX + 1, a + 1, a + 1, a + FX + 1, a + FX + 2) }
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); q.setAttribute('color', new T.Float32BufferAttribute(col, 3)); q.setIndex(idx); q.computeVertexNormals(); g.add(new T.Mesh(q, mat)) }
  return g;
};
// ---------- parts of the city that are built when you come near and thrown away when you leave
const LZ = []; let lzx = 1e9, lzz = 1e9;
W.lazy = (G, x, z, r, near, make) => LZ.push({ G, x, z, r, near, make, on: null });
W.stream = (x, z, all) => { // builds at most one part per call, nearest first; "all" fills everything in reach
  let best = null, bd = 1e9; for (const q of LZ) { const d = Math.hypot(q.x - x, q.z - z) - q.r; if (q.on) { if (d > q.near + 500) { for (const m of q.on) { q.G.remove(m); m.geometry.dispose(); m.gone = 1 } if (q.on.length) W.chunks = W.chunks.filter(m => !m.gone); q.on = null } } else if (d < q.near + 160) { if (all) q.on = put(q); else { const p = d + q.near * .12; if (p < bd) { bd = p; best = q } } } }
  if (best) best.on = put(best); return best; function put(q) { const L = q.make(); for (const m of L) q.G.add(m); return L } };
W.lazyCount = () => [LZ.length, LZ.filter(q => q.on).length];

W.HWY = /Аутопут|Првовенчаног|магистрална тангента|Арсенија Чарнојевића|Обилазница|Милош Велики/;
W.vozd = (x, z) => { const lon = x / 78970 + LO, lat = -z / 111130 + LA; return lon > 20.466 && lon < 20.5005 && lat > 44.76 && lat < 44.7965 };
// promenades: k Knez Mihailova, x the streets crossing it, s Skadarlija, z Zetska
const SIDE = /^(Рајићева|Краља Петра|Николе Спасића|Ускочка|Хиљаду триста каплара|Вука Караџића|Ђуре Јакшића|Змај Јовина|Чика Љубина|Обилићев венац|Сремска)$/; W.prom = e => { if (e.cls !== 0) return ''; if (e.pr !== undefined) return e.pr; const x = e.x[0], z = e.z[0]; return e.pr = e.name === 'Кнеза Михаила' ? 'k' : x > 600 && x < 1250 && z > -520 && z < 200 && SIDE.test(e.name) ? 'x' : x < 1000 ? '' : e.name === 'Зетска' ? 'z' : e.name === 'Скадарска' || e.name === 'Скадарлија' ? 's' : '' };
W.isPark = (x, z) => { for (const [, p, q] of W.parkL) if (x > q[0] && x < q[2] && z > q[1] && z < q[3] && inPoly(p, x, z)) return true; if (W.land[6] && inPoly(W.land[6], x, z)) return true; return inPoly(W.land[2], x, z) || inPoly(W.land[3], x, z) || !!W.land[5] && inPoly(W.land[5], x, z) };
W.dorcol = (x, z) => { const lon = x / 78970 + LO, lat = -z / 111130 + LA; return lon > 20.4548 && lon < 20.4702 && lat > 44.8196 + Math.max(0, 20.4595 - lon) * .25 && lat < 44.8315 };
W.zone = (x, z) => { const q = zone0(x, z); return q === 'field' && W.near(x, z, null, 38) && !W.isPark(x, z) ? 'sub' : q }; const zone0 = (x, z) => { const lon = x / 78970 + LO, lat = -z / 111130 + LA; if (inPoly(W.land[4], x, z)) return lat > 44.8655 || lon > 20.472 && lat > 44.838 ? 'field' : 'wild'; if (lon > 20.4952 || lat < 44.7585) return lon < 20.5235 && lat > 44.7745 && (lat < 44.8065 || lon < 20.503) && !(lat > 44.8065 && inPoly(W.parks.zvezdara, x, z)) ? 'kon' : 'field'; if (lon < 20.3870 && !(lon > 20.3735 && lat > 44.847)) return 'field'; if (lon < 20.4475 && lat > 44.7965 && !(lon > 20.44 && lat < 44.802)) return lat > 44.8385 ? 'zemun' : 'nbg'; if (lat < 44.7975 && lon < 20.4585) return 'villa'; return 'old' };

// ---------- procedural textures (8 x 8 window modules each)
function tex(s, f, rep = true) { const c = document.createElement('canvas'); c.width = c.height = s; f(c.getContext('2d'), s); const t = new T.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t }
function facade(kind) {
  const N = 8, S = 512, M = S / N, lit = (i, j) => hash(i * 17.3 + j * 91.7 + kind * 5) > (kind === 2 || kind === 8 ? .5 : .6);
  const day = tex(S, g => {
    g.fillStyle = kind === 2 ? '#7fa3b5' : kind === 8 ? '#3a4a56' : '#fff'; g.fillRect(0, 0, S, S);
    for (let j = 0; j < N; j++)for (let i = 0; i < N; i++) {
      const x = i * M, y = j * M, r = hash(i * 3.1 + j * 7.7);
      const R = (c, u, v, w, h) => { g.fillStyle = c; g.fillRect(x + u, y + v, w, h) }, win = (u, v, w, h) => { R(r > .8 ? '#8d8a80' : '#4a5a66', u, v, w, h); R('#f4efe6', u + w / 2 - 1.5, v, 3, h); R('#f4efe6', u, v + h * .3, w, 3) };
      if (kind === 0) { R('#d9d2c6', 14, 8, 36, 46); win(18, 13, 28, 39); R('#b9b0a2', 12, 54, 40, 4); R('#e8e2d7', 0, 61, M, 3) }
      else if (kind === 1) { R('#e3dfd8', 0, 0, M, 14); if (i % 4 === 1 || i % 4 === 2) { R('#5b5f62', 0, 14, M, 30); R(r > .5 ? '#c9c2b4' : '#a7a196', 0, 40, M, 20) } else { R('#4c5c69', 9, 18, 46, 28); R(r > .6 ? '#cfc7b2' : '#6b7a86', 9, 18, 22, r * 28) } R('#b4aea4', 0, 61, M, 3); if (i % 4 === 0) R('#b4aea4', 0, 0, 2, M) }
      else if (kind === 3) { // turn-of-the-century: arched windows, keystones, pilasters
        R('#fffdf6', 10, 4, 44, 54); g.fillStyle = '#46525c'; g.beginPath(); g.moveTo(x + 17, y + 53); g.lineTo(x + 17, y + 24); g.arc(x + 32, y + 24, 15, Math.PI, 0); g.lineTo(x + 47, y + 53); g.fill(); R('#fffaf0', 30.5, 10, 3, 43); R('#fffaf0', 17, 25, 30, 3); R('#cfc4ae', 27, 3, 10, 9); R('#c4b8a2', 8, 54, 48, 5); if (i % 2 === 0) { R('#f6eedd', 0, 0, 6, M); R('#cbbfa8', 6, 0, 2, M) } R('#fff9ec', 0, 60, M, 4); R('#b7ab95', 0, 62, M, 2) }
      else if (kind === 4) { // plain interwar plaster with roller shutters and a string course
        const d = r > .7 ? 12 : r > .55 ? 24 : 4; R('#bdb4a3', 9, 14, 46, 36); R('#364450', 12, 17, 40, 31); R('#e4dccb', 31, 17, 3, 31); R(r > .62 ? '#6b5a40' : '#8f846d', 12, 17, 40, d); for (let q = 3; q < d; q += 4) R('#00000022', 12, 17 + q, 40, 1); R('#a89f8e', 9, 50, 46, 3); if (j % 2) R('#d8cfbf', 0, 60, M, 4) }
      else if (kind === 5) { // brick with white lintels
        R('#d9866a', 0, 0, M, M); for (let q = 0; q < 16; q++) { R('#b8674f', 0, q * 4 + 3, M, 1); for (let p = 0; p < 5; p++) R('#b8674f', p * 16 + (q % 2) * 8, q * 4, 1, 3) } R('#efe6d6', 12, 8, 40, 5); win(15, 13, 34, 37); R('#efe6d6', 11, 50, 42, 4) }
      else if (kind === 6) { // balcony slabs right across, washing and awnings
        R('#cfcac0', 0, 0, M, 10); R('#55606a', 4, 12, 56, 34); R(r > .5 ? '#d8d2c4' : '#8a9299', 30, 12, 4, 34); if (r > .62) R(['#c2543c', '#3f7a5c', '#d9a441', '#3b6a94'][r * 40 % 4 | 0], 4, 11, 56, 10); if (r < .22) for (let q = 0; q < 5; q++) R(['#ffffff', '#d9775f', '#7fa3c9', '#f1d27a', '#ffffff'][q], 8 + q * 10, 26, 8, 12); R(i % 2 ? '#e9e4d9' : '#b9b2a4', 0, 42, M, 17); for (let q = 4; q < M; q += 8) R('#0000001c', q, 42, 2, 17); R('#8f897d', 0, 59, M, 5) }
      else if (kind === 7) { // concrete panels with coloured infill
        R('#d5d0c6', 0, 0, M, M); R('#9b958a', 0, 0, M, 2); R('#9b958a', 0, 0, 2, M); R(['#c9793f', '#5d8a8a', '#c9b27a', '#a8a094'][(i + j * 3) % 4], 6, 40, 52, 18); R('#44525e', 8, 13, 48, 26); R('#e9e6df', 24, 13, 3, 26); R(r > .5 ? '#cfc7b2' : '#6b7a86', 8, 13, 15, 26 * r) }
      else if (kind === 8) { // dark curtain wall with vertical fins
        g.fillStyle = `hsl(${205 + r * 14} ${26 + r * 12}% ${24 + r * 18}%)`; g.fillRect(x + 1, y + 1, M - 2, M - 4); R('#c9a86a', 0, 0, 3, M); R('#c9a86a', 32, 0, 2, M); R('#26323b', 0, M - 5, M, 5) }
      else { g.fillStyle = `hsl(${198 + r * 12} ${30 + r * 14}% ${46 + r * 20}%)`; g.fillRect(x + 2, y + 2, M - 4, M - 12); g.fillStyle = '#dfe5e6'; g.fillRect(x, y + M - 9, M, 7) }
    }
  });
  const nt = tex(S, g => { g.fillStyle = '#000'; g.fillRect(0, 0, S, S); for (let j = 0; j < N; j++)for (let i = 0; i < N; i++)if (lit(i, j)) { g.fillStyle = ['#ffc978', '#ffe0a8', '#ffb65c', '#dfe9ff'][(hash(i * 5 + j * 3) * 4) | 0]; kind === 2 || kind === 8 ? g.fillRect(i * M + 3, j * M + 6, M - 6, M - 20) : g.fillRect(i * M + 18, j * M + 16, 28, 30) } });
  return new T.MeshLambertMaterial({ map: day, emissiveMap: nt, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true });
}
// ground with slots cut out above the tunnel's open approach ramps
W.cut = { value: Array.from({ length: 12 }, () => new T.Vector4(1e6, 1e6, 1e6, 1e6)) };
W.groundMat = () => { const m = new T.MeshLambertMaterial({ vertexColors: true }); m.onBeforeCompile = s => { s.uniforms.cut = W.cut; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;uniform vec4 cut[12];').replace('void main() {', 'void main() { if(abs(vW.x-1200.)<260.&&abs(vW.y-190.)<200.) for(int i=0;i<12;i++){vec2 a=cut[i].xy,b=cut[i].zw-a,p=vW-a;float t=dot(p,b)/dot(b,b);if(t>0.&&t<1.&&length(p-b*t)<5.7)discard;}').replace('#include <color_fragment>', '#include <color_fragment>\nif(vColor.r>vColor.g*1.06){vec2 q=vW/vec2(.9,.45),w=fwidth(q);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q);float fade=1.-smoothstep(.12,.5,max(w.x,w.y)),n=fract(sin(dot(floor(q),vec2(12.9,78.2)))*43758.5);float g=max(1.-smoothstep(.03,.03+w.x,min(f.x,1.-f.x)),1.-smoothstep(.05,.05+w.y,min(f.y,1.-f.y)));diffuseColor.rgb*=1.+fade*((n-.5)*.12-g*.16);}') }; return m };
// sixteen shopfronts, each with its own sign, awning, window and door
W.SHOPS = ['Пекара', 'Кафана', 'Књижара', 'Кафе', 'Апотека', 'Цвећара', 'Фризер', 'Мењачница', 'Маркет', 'Бутик', 'Златара', 'Пицерија', 'Роштиљ', 'Оптика', 'Сластичарна', 'Играчке', 'Код боема', 'Калдрма', 'Стари фијакер', 'Фењер', 'Чардак', 'Тамбура'];
W.TAVERN = 16; // from here on: kafanas and restaurants of Skadarlija
function shopTex() {
  const c = document.createElement('canvas'), Q = 160, H = 384; const SN = W.SHOPS.length; c.width = Q * SN; c.height = H; const g = c.getContext('2d'), F = (z, w = 900) => g.font = `${w} ${z}px "Sofia Sans Condensed","Arial Narrow",sans-serif`;
  // wall, frame, sign background, sign text, awning colours, glass
  const L = [['#efe0c4', '#7a4a2a', '#b3322c', '#fff4d8', ['#b3322c', '#f7efdc'], '#f3c987'], ['#e8d5b0', '#4a2c1a', '#4a2c1a', '#f2c65a', 0, '#6b4a34'], ['#dfe3e2', '#1f3f5e', '#1f3f5e', '#ffffff', 0, '#a9bcc6'], ['#d9cdbd', '#22221f', '#22221f', '#f4e9d2', ['#22221f', '#22221f'], '#8a7560'], ['#ffffff', '#2f8a5b', '#ffffff', '#1d7a49', 0, '#cfe6dc'], ['#e6ead6', '#5b7a3f', '#f2f0e0', '#c23b6b', ['#7fa65a', '#f5f3e4'], '#b9cdb4'], ['#ece6ea', '#8a2a5a', '#8a2a5a', '#ffffff', 0, '#b7c4cc'], ['#f3efe0', '#1d3f94', '#ffd23e', '#1d2f6a', 0, '#94a9b8'], ['#f0ede4', '#c8202a', '#c8202a', '#ffffff', ['#c8202a', '#ffffff'], '#bccfcf'], ['#1f1f22', '#d8c9a4', '#1f1f22', '#e6d5a8', 0, '#d8cfc4'], ['#2a2440', '#c9a24a', '#2a2440', '#f0cf7a', 0, '#e9e2d0'], ['#f6e9d2', '#2f7a4a', '#ffffff', '#c8202a', ['#2f7a4a', '#ffffff', '#c8202a'], '#d6a66a'], ['#e2d2b8', '#7a2a18', '#d9641e', '#fff6dc', ['#d9641e', '#f8e8c8'], '#a06a42'], ['#e9f0f2', '#2a7f95', '#2a7f95', '#ffffff', 0, '#c2dce4'], ['#fbe3e6', '#d0587a', '#fff5f6', '#c23b6b', ['#f08aa4', '#fff5f6'], '#f3d9c8'], ['#fdf0c4', '#e4572e', '#2b7fd0', '#ffe45c', ['#e4572e', '#ffd23e', '#2a9d8f', '#2b7fd0'], '#cfe0ea'], ['#f1e2c2', '#5a2f1a', '#7a1f1f', '#f6d98a', ['#7a1f1f', '#f1e2c2'], '#c98a4a'], ['#d8c6a4', '#3c4a2c', '#3c4a2c', '#f4e8c8', 0, '#b98a50'], ['#efd9b0', '#2b2118', '#d8b26a', '#3a2212', ['#2f5a3a', '#efe6cc'], '#8a5a34'], ['#e6d3b4', '#6a3a1c', '#2a1c14', '#ffcf6a', 0, '#d99a4a'], ['#f6ecd6', '#7a4a2a', '#8a5a30', '#fff4d8', ['#b3322c', '#fff4d8'], '#a8703c'], ['#ead8bc', '#4a1f2a', '#4a1f2a', '#f2d08a', ['#4a1f2a', '#ead8bc'], '#b07840']];
  for (let i = 0; i < SN; i++) {
    const [wall, fr, sb, st, aw, gl] = L[i], R = (co, x, y, w, h) => { g.fillStyle = co; g.fillRect(i * Q + x, y, w, h) }, el = (co, x, y, r, r2 = r) => { g.fillStyle = co; g.beginPath(); g.ellipse(i * Q + x, y, r, r2, 0, 0, 7); g.fill() }, left = i % 2;
    R(wall, 0, 0, Q, H); R('#00000018', 0, 0, 2, H); R(fr, 8, 116, 144, 262); const wx = left ? 60 : 16, ww = 84, dx = left ? 16 : 106, dw = 38; R(gl, wx, 126, ww, 176); R('#ffffff30', wx + 6, 126, 18, 176); R(fr, wx - 2, 298, ww + 4, 6); R(i === 9 || i === 10 ? '#3a3a3e' : '#ffffff2e', wx, 306, ww, 66); R('#26313a', dx, 126, dw, 252); R(gl, dx + 5, 132, dw - 10, 130); R('#d9c27a', dx + (left ? dw - 8 : 4), 268, 4, 20);
    // goods in the window
    const tavern = i >= W.TAVERN;
    const G2 = (n, f) => { for (let k = 0; k < n; k++) f(k, wx + (k + .5) * ww / n) };
    if (i === 0) for (const y of [190, 230, 270]) { R('#7a4a2a', wx, y + 14, ww, 4); G2(5, (k, x) => el(k % 2 ? '#c98436' : '#e0a552', x, y + 7, 8, 6)) } else if (i === 1) { for (let y = 236; y < 298; y += 12) for (let k = 0; k < 7; k++) R((k + y / 12) % 2 ? '#c8202a' : '#fff', wx + k * 12, y, 12, 12); el('#e9b84a', wx + 42, 196, 12); R('#e9b84a', wx + 40, 126, 4, 60) } else if (i === 2) for (const y of [140, 190, 240]) { G2(12, (k, x) => R(['#b3322c', '#1f5c50', '#c98a2b', '#23466b', '#7a2e4d', '#e8e0cc'][(k * 5 + y) % 6], x - 3, y + (k * 7 % 9), 6, 38 - (k * 7 % 9))); R('#1f3f5e', wx, y + 38, ww, 4) } else if (i === 3) { el('#fff', wx + 42, 230, 20, 15); R('#fff', wx + 60, 222, 10, 14); R('#5a3a22', wx + 26, 222, 32, 6); for (const k of [-8, 0, 8]) R('#ffffffa0', wx + 40 + k, 190, 3, 18) } else if (i === 4) { R('#1fa05a', wx + 32, 170, 20, 64); R('#1fa05a', wx + 10, 192, 64, 20) } else if (i === 5) { for (const y of [220, 262]) G2(5, (k, x) => { R('#3f7a3a', x - 1, y, 3, 30); el(['#e4457b', '#f2c12e', '#d4322c', '#b06ad0', '#ffffff'][(k + y) % 5], x, y, 8); el('#ffe9a0', x, y, 3) }); G2(4, (k, x) => R('#8a5a34', x - 8, 286, 16, 12)) } else if (i === 6) { for (let k = 0; k < 8; k++) { g.fillStyle = ['#d4222a', '#fff', '#2360c8', '#fff'][k % 4]; g.beginPath(); g.moveTo(i * Q + wx + 4, 150 + k * 16); g.lineTo(i * Q + wx + 18, 138 + k * 16); g.lineTo(i * Q + wx + 18, 154 + k * 16); g.lineTo(i * Q + wx + 4, 166 + k * 16); g.fill() } el('#5a4a44', wx + 52, 208, 20, 26) } else if (i === 7) { R('#10151c', wx + 6, 146, 72, 118); F(19, 700); g.fillStyle = '#ffcc33'; g.textAlign = 'left'; ['EUR 117', 'USD 100', 'CHF 125', 'GBP 135'].forEach((t, k) => g.fillText(t, i * Q + wx + 13, 172 + k * 26)) } else if (i === 8) for (const y of [150, 196, 242]) { G2(7, (k, x) => R(['#e8a020', '#d4322c', '#3f8a4a', '#f2e6c8', '#2b6fb0'][(k * 3 + y) % 5], x - 5, y + 8, 10, 30)); R('#8c9499', wx, y + 38, ww, 4) } else if (i === 9) G2(3, (k, x) => { const q = ['#c8202a', '#e9e2d0', '#2b5fa8'][k]; el('#d8b79a', x, 160, 6, 8); R(q, x - 9, 170, 18, 44); g.fillStyle = q; g.beginPath(); g.moveTo(i * Q + x - 9, 212); g.lineTo(i * Q + x + 9, 212); g.lineTo(i * Q + x + 14, 280); g.lineTo(i * Q + x - 14, 280); g.fill() }) ; else if (i === 10) for (const y of [186, 246]) { R('#4a3f6a', wx, y, ww, 30); G2(4, (k, x) => { el('#f0cf5a', x, y + 12, 7); el('#4a3f6a', x, y + 12, 4.5); el('#dff4ff', x, y + 4, 3) }) } else if (i === 11) { el('#d99a4a', wx + 42, 214, 34); el('#d4422c', wx + 42, 214, 28); for (let k = 0; k < 7; k++) el(k % 2 ? '#f4e2a0' : '#3f7a3a', wx + 42 + Math.cos(k * 2.4) * 16, 214 + Math.sin(k * 2.4) * 16, 5) } else if (i === 12) { R('#3a2a20', wx + 4, 240, 76, 44); for (let k = 0; k < 5; k++) R('#7a3a1c', wx + 10 + k * 14, 232, 10, 24); for (let k = 0; k < 4; k++) el('#ff8a2a', wx + 14 + k * 19, 276, 8, 5); R('#ffffff50', wx + 20, 150, 8, 70); R('#ffffff40', wx + 48, 140, 8, 80) } else if (i === 13) { for (const s2 of [-1, 1]) { el('#1c3a48', wx + 42 + s2 * 19, 210, 17); el('#e4f4fa', wx + 42 + s2 * 19, 210, 13) } R('#1c3a48', wx + 36, 206, 12, 4) } else if (tavern) { for (let q = 0; q < 3; q++) R('#4a2c1a', wx + 27 + q * 28 - 26, 126, 3, 176); R('#4a2c1a', wx, 206, ww, 4); R('#fff6e4', wx, 126, 16, 70); R('#fff6e4', wx + ww - 16, 126, 16, 70); for (let y = 262; y < 298; y += 12) for (let k = 0; k < 7; k++) R((k + y / 12) % 2 ? (i % 2 ? '#c8202a' : '#2f5a8a') : '#fff', wx + k * 12, y, 12, 12); el('#ffd98a', wx + 42, 160, 9, 12); if (i % 2) { R('#6a1a2a', wx + 30, 232, 8, 30); R('#6a1a2a', wx + 48, 238, 7, 24) } else { el('#e8a040', wx + 42, 254, 20, 6); el('#8a4a22', wx + 42, 250, 13, 6) } } else if (i === 14) { for (const [k, q] of [[0, '#f7a8bc'], [1, '#fff2d0'], [2, '#8a5a3a']]) { el(q, wx + 16 + k * 26, 200, 12); g.fillStyle = '#d99a52'; g.beginPath(); g.moveTo(i * Q + wx + 5 + k * 26, 208); g.lineTo(i * Q + wx + 27 + k * 26, 208); g.lineTo(i * Q + wx + 16 + k * 26, 244); g.fill() } G2(3, (k, x) => R(['#7a3f2a', '#fff', '#d0587a'][k], x - 11, 268, 22, 18)) } else { el('#e4572e', wx + 22, 262, 18); el('#ffd23e', wx + 60, 250, 14); R('#2a9d8f', wx + 8, 170, 28, 28); R('#2b7fd0', wx + 40, 184, 28, 28); el('#a8713f', wx + 58, 160, 13); el('#a8713f', wx + 49, 149, 5); el('#a8713f', wx + 67, 149, 5) }
    // sign: a lit box, painted board or lettering straight on the wall
    if (tavern) { F(15, 700); g.fillStyle = st; } const t = W.SHOPS[i], up = i % 3 === 0 ? t.toUpperCase() : t; if (i % 4 === 2) { R(sb, 0, 40, Q, 58) } else if (i % 4 === 1) { R(sb, 14, 38, 132, 60); R(st, 14, 38, 132, 3); R(st, 14, 95, 132, 3) } else R(sb, 6, 44, 148, 52); let z = 50; F(z); while (g.measureText(up).width > 132 && z > 18) F(--z); g.fillStyle = st; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(up, i * Q + 80, 71); g.textBaseline = 'alphabetic';
    if (aw) for (let k = 0; k < 12; k++) { g.fillStyle = aw[k % aw.length]; g.beginPath(); g.moveTo(i * Q + 8 + k * 12, 104); g.lineTo(i * Q + 20 + k * 12, 104); g.lineTo(i * Q + 20 + k * 12, 140); g.arc(i * Q + 14 + k * 12, 140, 6, 0, Math.PI); g.fill() } else R(fr, 4, 104, 152, 8)
  }
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; t.wrapS = T.ClampToEdgeWrapping; t.generateMipmaps = true; return t
}
W.makeMats = function () {
  const asph = tex(128, (g, s) => { g.fillStyle = '#77777a'; g.fillRect(0, 0, s, s); for (let i = 0; i < 900; i++) { const v = 110 + hash(i) * 18 | 0; g.fillStyle = `rgb(${v},${v},${v + 3})`; g.fillRect(hash(i + .3) * s, hash(i + .6) * s, 2, 2) } });
  const slab = tex(128, (g, s) => { g.fillStyle = '#c6bdad'; g.fillRect(0, 0, s, s); for (let j = 0; j < 4; j++)for (let i = 0; i < 4; i++) { const v = 190 + hash(i + j * 9) * 18 | 0; g.fillStyle = `rgb(${v},${v - 8},${v - 24})`; g.fillRect(i * 32 + 1, j * 32 + 1, 30, 30) } });
  const cobb = tex(256, (g, s) => { g.fillStyle = '#6f675b'; g.fillRect(0, 0, s, s); for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const v = 138 + hash(i * 3.7 + j * 11.3) * 46 | 0, q = (j % 2) * 8, e = hash(i + j * 5) * 2; g.fillStyle = `rgb(${v + 6},${v - 6},${v - 26})`; for (const u of [0, -s]) { g.beginPath(); g.ellipse((i * 16 + 8 + q) % s + (i === 15 ? u : 0), j * 16 + 8, 7.2, 6.6 + e * .3, 0, 0, 7); g.fill() } } });
  const gran = tex(256, (g, s) => { g.fillStyle = '#a7a093'; g.fillRect(0, 0, s, s); for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { const v = 196 + hash(i * 2.7 + j * 9.1) * 22 | 0; g.fillStyle = `rgb(${v},${v - 6},${v - 18})`; g.fillRect(i * 64 + (j % 2) * 32 - (i === 3 && j % 2 ? 0 : 0) + 1, j * 32 + 1, 62, 30); if (j % 2 && i === 3) g.fillRect(1, j * 32 + 1, 30, 30) } g.fillStyle = '#9b9387'; g.fillRect(0, 0, 4, s); g.fillRect(s - 4, 0, 4, s) });
  cobb.repeat.set(2.4, 2.4); gran.repeat.set(1.5, 1.5); const shop = shopTex();
  const pg = { polygonOffset: true, depthWrite: false };
  W.mat = {
    ground: W.groundMat(), wall: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(facade), cobble: new T.MeshLambertMaterial({ map: cobb, ...pg, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), granite: new T.MeshLambertMaterial({ map: gran, ...pg, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), solid: new T.MeshLambertMaterial({ vertexColors: true }),
    lm: new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), shop: new T.MeshLambertMaterial({ map: shop, emissiveMap: shop, emissive: 0xffffff, emissiveIntensity: 0 }),
    walk: new T.MeshLambertMaterial({ map: slab, ...pg, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), road: new T.MeshLambertMaterial({ map: asph, ...pg, polygonOffsetFactor: -4, polygonOffsetUnits: -16 }),
    paint: new T.MeshLambertMaterial({ color: 0xf2efe6, ...pg, polygonOffsetFactor: -6, polygonOffsetUnits: -24 }), deck: new T.MeshLambertMaterial({ map: asph }),
    curb: new T.MeshLambertMaterial({ color: 0xded8ca, ...pg, polygonOffsetFactor: -3, polygonOffsetUnits: -12 }), rail: new T.MeshLambertMaterial({ color: 0x25272b, ...pg, polygonOffsetFactor: -5, polygonOffsetUnits: -20 })
  };
  const wn = tex(256, (g, s) => { const d = g.createImageData(s, s), h = (x, y) => { let v = 0; for (let k = 1; k < 16; k++) { const a = k * 2.4, f = 1.5 + k * .8; v += Math.sin((x * Math.round(Math.cos(a) * f) + y * Math.round(Math.sin(a) * f)) * Math.PI * 2 / s + k * k * 1.7) / f } return v }; for (let y = 0; y < s; y++)for (let x = 0; x < s; x++) { const o = (y * s + x) * 4; d.data[o] = 128 + (h(x + 1, y) - h(x - 1, y)) * 190; d.data[o + 1] = 128 + (h(x, y + 1) - h(x, y - 1)) * 190; d.data[o + 2] = 255; d.data[o + 3] = 255 } g.putImageData(d, 0, 0) });
  wn.encoding = T.LinearEncoding; wn.repeat.set(300, 300);
  W.mat.water = new T.MeshPhongMaterial({ color: 0x4f7f8c, normalMap: wn, normalScale: new T.Vector2(.42, .42), shininess: 90, specular: 0xffffff }); W.waterTex = wn;
};

// ---------- roads
W.prepRoads = function () {
  const adj = Array.from({ length: W.nodes }, () => []), RC = 50, grid = new Map(), key = (i, j) => i * 4096 + j;
  W.edges = W.rawRoads.map((r, id) => {
    const p = r[6], n = p.length / 2, x = new Float32Array(n), z = new Float32Array(n), s = new Float32Array(n);
    for (let i = 0; i < n; i++) { x[i] = p[2 * i] / 10; z[i] = p[2 * i + 1] / 10; if (i) s[i] = s[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]) }
    const e = { id, name: W.names[r[0]], a: r[1], b: r[2], dual: r[3], cls: r[4], w: r[5] / 10, x, z, s, len: s[n - 1] };
    adj[e.a].push(e); adj[e.b].push(e);
    for (let i = 1; i < n && e.cls !== 4; i++) { const m = e.w / 2 + 6, i0 = Math.floor((Math.min(x[i], x[i - 1]) - m) / RC) + 100, i1 = Math.floor((Math.max(x[i], x[i - 1]) + m) / RC) + 100, j0 = Math.floor((Math.min(z[i], z[i - 1]) - m) / RC) + 100, j1 = Math.floor((Math.max(z[i], z[i - 1]) + m) / RC) + 100; for (let u = i0; u <= i1; u++)for (let v = j0; v <= j1; v++) { const k = key(u, v); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(e, i) } }
    return e
  });
  W.adj = adj; delete W.rawRoads;
  // nearest road within a few metres of its edge: {e,d}
  W.near = (x, z, skip, pad = 6) => { if (pad > 12) { let b = null; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const q = near0(x + i * RC, z + j * RC, skip, pad, x, z); if (q && (!b || q.d < b.d)) b = q } return b } return near0(x, z, skip, pad, x, z) }; const near0 = (cx, cz, skip, pad, x, z) => { const l = grid.get(key(Math.floor(cx / RC) + 100, Math.floor(cz / RC) + 100)); let best = null, bd = pad, bk = 1; if (l) for (let i = 0; i < l.length; i += 2) { const e = l[i], k = l[i + 1]; if (e === skip) continue; const d = segD(x, z, e.x[k - 1], e.z[k - 1], e.x[k], e.z[k]) - e.w / 2; if (d < bd) { bd = d; best = e; bk = k } } return best && { e: best, d: bd, k: bk } };
  W.around = (a, b, c, d) => { const S = new Set(); for (let i = Math.floor((a - 9) / RC) + 100; i <= Math.floor((c + 9) / RC) + 100; i++) for (let j = Math.floor((b - 9) / RC) + 100; j <= Math.floor((d + 9) / RC) + 100; j++) { const l = grid.get(key(i, j)); if (l) for (let k = 0; k < l.length; k += 2) S.add(l[k]) } return [...S].sort((p, q) => p.id - q.id) };
  // distance to the nearest carriageway edge; negative means on the asphalt
  W.asphalt = (x, z) => { const l = grid.get(key(Math.floor(x / RC) + 100, Math.floor(z / RC) + 100)); let bd = 6; if (l) for (let i = 0; i < l.length; i += 2) { const e = l[i], k = l[i + 1]; if (!e.cls) continue; const d = segD(x, z, e.x[k - 1], e.z[k - 1], e.x[k], e.z[k]) - e.w / 2; if (d < bd) bd = d } return bd };
  W.nodePos = i => { const e = adj[i][0]; if (!e) return null; const k = e.a === i ? 0 : e.x.length - 1; return [e.x[k], e.z[k]] };
};
W.at = (e, s, o = {}) => { const S = e.s; s = clamp(s, 0, e.len); let i = 1; while (i < S.length - 1 && S[i] < s) i++; const L = S[i] - S[i - 1] || 1, t = (s - S[i - 1]) / L; o.dx = (e.x[i] - e.x[i - 1]) / L; o.dz = (e.z[i] - e.z[i - 1]) / L; o.x = e.x[i - 1] + o.dx * L * t; o.z = e.z[i - 1] + o.dz * L * t; return o };

const CK = 640, ck = (x, z) => Math.floor((x + 12800) / CK) * 64 + Math.floor((z + 12800) / CK);
class Buf { constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.v = 0 }
  mesh(mat, useC, near) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(this.n), 3, true)); if (this.u.length) g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); if (useC) g.setAttribute('color', new T.BufferAttribute(new Uint8Array(this.c), 3, true)); g.setIndex(this.v > 65535 ? new T.Uint32BufferAttribute(this.i, 1) : new T.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); const m = new T.Mesh(g, mat); m.near = near; W.chunks.push(m); return m } }
W.chunks = [];
const TRAM = /^(Цара Душана|Карађорђева|Булевар [Вв]ојводе Бојовића|Џорџа Вашингтона|Булевар краља Александра|Рузвелтова|Немањина|27. марта|Старине Новака|Јурија Гагарина|Тадеуша Кошћушка|Савска$|Ресавска)/;
W.roads = function () {
  const G = new T.Group(); let B = new Map(); const get = (x, z, l) => { const k = ck(x, z) * 8 + l; let b = B.get(k); if (!b) { b = new Buf(); b.l = l; B.set(k, b) } return b }, LIFT = [.2, .26, .28, .23, .27, .21, .21], h = W.h;
  const vert = (b, x, z, l, u, v) => { b.p.push(x, h(x, z) + LIFT[l], z); b.n.push(0, 127, 0); b.u.push(u, v); return b.v++ };
  const disc = (x, z, r, l) => { const b = get(x, z, l), c = vert(b, x, z, l, x / 6, z / 6), n = 10; for (let i = 0; i < n; i++) { const a = i / n * 6.2832; vert(b, x + Math.cos(a) * r, z + Math.sin(a) * r, l, (x + Math.cos(a) * r) / 6, (z + Math.sin(a) * r) / 6) } for (let i = 0; i < n; i++)b.i.push(c, c + 1 + (i + 1) % n, c + 1 + i) };
  const quad = (x, z, dx, dz, L, w, l = 2) => { const b = get(x, z, l), v = b.v; for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) vert(b, x + dx * a * L / 2 - dz * c * w / 2, z + dz * a * L / 2 + dx * c * w / 2, l, 0, 0); b.i.push(v, v + 2, v + 1, v, v + 3, v + 2) };
  const o = {}, done = new Set(), street = e => {
    const n = Math.max(1, Math.ceil(e.len / 11));
    const S = []; for (let i = 0; i <= n; i++)S.push(e.len * i / n); for (let i = 1; i < e.s.length - 1; i++)S.push(e.s[i]); S.sort((a, b) => a - b);
    const mx = e.x[e.x.length >> 1], mz = e.z[e.x.length >> 1], ped = e.cls === 0, inp = ped && W.isPark(mx, mz);
    const pm = W.prom(e), lay = ped ? [[pm === 'k' || pm === 'x' ? 6 : pm ? 5 : 0, inp ? 3.4 : pm ? e.w + 5 : e.w]] : [[0, e.w + 5.2], [3, e.w + .55], [1, e.w]];
    for (const [l, w] of lay) {
      const b = get(mx, mz, l); let pv = -1;
      S.forEach((s, i) => { W.at(e, s - .05, o); const ax = o.dx, az = o.dz; W.at(e, s + .05, o); let dx = ax + o.dx, dz = az + o.dz; const q = Math.hypot(dx, dz) || 1; dx /= q; dz /= q; const v = b.v; for (const k of [-1, 0, 1]) { const x = o.x - dz * k * w / 2, z = o.z + dx * k * w / 2; vert(b, x, z, l, k * w / 12, s / 6) } if (i) b.i.push(pv, pv + 1, v, pv + 1, v + 1, v, pv + 1, pv + 2, v + 1, pv + 2, v + 2, v + 1); pv = v });
      for (const nd of [e.a, e.b]) { const k = nd * 8 + l; if (done.has(k)) continue; done.add(k); const [x, z] = W.nodePos(nd); let r = w; for (const q of W.adj[nd]) if (q.cls && q.cls < 3) r = Math.max(l >= 5 ? 0 : l === 1 ? q.w : l === 3 ? q.w + .55 : q.w + 5.2, r); disc(x, z, r / 2, l) }
    }
    if (e.cls) { // lane lines, edge lines, stop lines, zebras, tram tracks, manholes
      const st = 4.5, N = Math.floor(e.len / st), busy = []; for (let i = 0; i <= N; i++) { W.at(e, i * st, o); const nr = W.near(o.x, o.z, e, 4), q = nr && nr.e.cls && nr.e.name !== e.name; busy.push(q ? (nr.d < 2.2 ? 2 : 1) : 0) } const ends = [W.adj[e.a].some(q => q.cls && q.name !== e.name), W.adj[e.b].some(q => q.cls && q.name !== e.name)]; if (ends[0]) busy[0] = busy[1] = 2; if (ends[1]) busy[N] = busy[N - 1] = 2;
      const off = (s, k, L, w, l = 2) => { W.at(e, s, o); quad(o.x - o.dz * k, o.z + o.dx * k, o.dx, o.dz, L, w, l) }, big = e.cls === 2, solid = big && !e.dual && e.w >= 11, lanes = !big ? [] : e.dual ? [0] : e.w >= 11 ? [-e.w / 4, e.w / 4] : [0], edge = e.w / 2 - .32;
      const tram = [];
      for (let i = 0; i <= N; i++) { const s = i * st, z = busy[i]; for (const t of tram) for (const g of [-.52, .52]) off(Math.min(e.len - .1, s), t + g, st + .5, .09, 4); if (z) continue; if (i % 2) for (const k of lanes) off(s, k, 2.8, .14); if (solid) { off(s, -.16, st + .1, .12); off(s, .16, st + .1, .12) } if (big) for (const k of [-1, 1]) off(s, k * edge, st + .1, .12); else if (e.w >= 6.5 && i % 3 === 0) off(s, 0, 1.7, .11); if (big && i % 11 === 5) off(s, e.w * .28, .75, .75, 4) }
      if (e.w > 6) for (const [i, d] of [...busy.keys()].flatMap(i => [[i, 1], [i, -1]])) { if (busy[i] !== 0 || !(busy[i + d] > 0) || (e.cls === 1 && hash(e.id + d) > .55)) continue; const s = i * st; if (s < 6 || s > e.len - 6) continue; for (let k = -e.w / 2 + .6; k < e.w / 2 - .2; k += 1.05) off(s, k, 3, .52); if (d === 1 || !e.dual) { W.at(e, s - d * 2.6, o); const h2 = e.dual ? 0 : e.w / 4 * d, wd = e.dual ? e.w * .92 : e.w * .46; quad(o.x - o.dz * h2, o.z + o.dx * h2, o.dx, o.dz, .4, wd) } }
    }
  };
  const bulb = n => { const p = W.nodePos(n); if (!p) return; disc(p[0], p[1], 9.4, 0); disc(p[0], p[1], 7.3, 3); disc(p[0], p[1], 7, 1) };
  const M = [W.mat.walk, W.mat.road, W.mat.paint, W.mat.curb, W.mat.rail, W.mat.cobble, W.mat.granite], RO = [1, 3, 5, 2, 4, 1.5, 1.5]; const C = new Map(), of = (x, z) => { const k = ck(x, z); let c = C.get(k); if (!c) C.set(k, c = [Math.floor((x + 12800) / CK) * CK - 12800 + CK / 2, Math.floor((z + 12800) / CK) * CK - 12800 + CK / 2, [], []]); return c };
  for (const e of W.edges) if (e.cls < 3) of(e.x[e.x.length >> 1], e.z[e.x.length >> 1])[2].push(e); for (const n of W.bulbs || []) { const p = W.nodePos(n); if (p) of(...p)[3].push(n) }
  for (const c of C.values()) W.lazy(G, c[0], c[1], 520, 1700, () => { B = new Map(); done.clear(); c[2].forEach(street); c[3].forEach(bulb); const L = []; for (const b of B.values()) { if (!b.v) continue; const m = b.mesh(M[b.l], false, b.l === 2 || b.l === 4 ? 420 : 1700); m.renderOrder = RO[b.l]; m.receiveShadow = true; L.push(m) } B = new Map(); return L });
  return G
};

// ---------- colliders
const BC = 40, bgrid = new Map(), bkey = (i, j) => (i + 300) * 1024 + j + 300;
W.addBox = (x, z, a, w, d, y0, y1) => { const c = Math.cos(a), s = Math.sin(a), o = { x, z, c, s, hw: w / 2, hd: d / 2, y0, y1 }, ex = Math.abs(c) * w / 2 + Math.abs(s) * d / 2 + 3, ez = Math.abs(s) * w / 2 + Math.abs(c) * d / 2 + 3; for (let i = Math.floor((x - ex) / BC); i <= Math.floor((x + ex) / BC); i++)for (let j = Math.floor((z - ez) / BC); j <= Math.floor((z + ez) / BC); j++) { const k = bkey(i, j); let l = bgrid.get(k); if (!l) bgrid.set(k, l = []); l.push(o) } };
// benches, stops, stalls and people near the player: rebuilt as the player moves
let dyn = new Map(); W.setSolids = L => { dyn = new Map(); for (const b of L) { const o = b.r ? b : b.o = { x: b.x, z: b.z, c: Math.cos(b.a), s: Math.sin(b.a), hw: b.w / 2, hd: b.d / 2, y0: b.y0, y1: b.y1 }, e = (b.r || Math.hypot(o.hw, o.hd)) + 3; for (let i = Math.floor((b.x - e) / BC); i <= Math.floor((b.x + e) / BC); i++) for (let j = Math.floor((b.z - e) / BC); j <= Math.floor((b.z + e) / BC); j++) { const k = bkey(i, j); let l = dyn.get(k); if (!l) dyn.set(k, l = []); l.push(o) } } };
W.boxesAt = (x, z) => { const k = bkey(Math.floor(x / BC), Math.floor(z / BC)); return [bgrid.get(k), dyn.get(k)] };
W.blocked = (x, z, y, r = 0) => { const l = dyn.get(bkey(Math.floor(x / BC), Math.floor(z / BC))); if (l) for (const b of l) { if (y > b.y1) continue; const dx = x - b.x, dz = z - b.z; if (b.r ? Math.hypot(dx, dz) < b.r + r : Math.abs(dx * b.c + dz * b.s) < b.hw + r && Math.abs(-dx * b.s + dz * b.c) < b.hd + r) return b } return null };
// push a circle out of boxes; returns the hit normal or null
W.collide = (p, r, y, foot) => { const bk = bkey(Math.floor(p.x / BC), Math.floor(p.z / BC)); let hit = null; for (const l of [bgrid.get(bk), dyn.get(bk)]) if (l) for (const b of l) { if (b.r) { if (!foot || y > b.y1 || y + 1.4 < b.y0) continue; const u = p.x - b.x, v = p.z - b.z, d = Math.hypot(u, v), m = b.r + r - d; if (m > 0 && d > 1e-3) { p.x += u / d * m; p.z += v / d * m; hit = { x: u / d, z: v / d } } continue } if (y > b.y1 || y + 1.4 < b.y0) continue; const dx = p.x - b.x, dz = p.z - b.z, u = dx * b.c + dz * b.s, v = -dx * b.s + dz * b.c, px = b.hw + r - Math.abs(u), pz = b.hd + r - Math.abs(v); if (px <= 0 || pz <= 0) continue; let nx = 0, nz = 0; if (px < pz) nx = Math.sign(u) || 1; else nz = Math.sign(v) || 1; const m = Math.min(px, pz), wx = nx * b.c - nz * b.s, wz = nx * b.s + nz * b.c; p.x += wx * m; p.z += wz * m; hit = { x: wx, z: wz } } return hit };
W.inside = (x, z, y, r = 0) => { const l = bgrid.get(bkey(Math.floor(x / BC), Math.floor(z / BC))); if (l) for (const b of l) { if (y > b.y1) continue; const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.c + dz * b.s) < b.hw + r && Math.abs(-dx * b.s + dz * b.c) < b.hd + r) return true } return false };

const DT = [0xf4ecda, 0xd9cdb6, 0x8a4a36, 0x3f5a4c, 0x4a3426, 0x2b3035, 0xc2443a].map(lin), CAFE = /^(Страхињића Бана|Краља Петра|Добрачина|Господар Јевремова|Господар Јованова|Капетан Мишина|Цара Уроша|Скадарска|Скадарлија|Студентски трг|Велики трг|Господска)/;
// ---------- ordinary buildings
W.fronts = new Map(); // shopfronts: middle of the wall, direction along it, width, number of shops, first shop
W.front = (x, z, max = 2.4) => { let best = null, bd = max; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of W.fronts.get((Math.floor(x / 60) + i) * 9999 + Math.floor(z / 60) + j) || []) { const dx = x - q.x, dz = z - q.z, u = dx * q.c + dz * q.s, v = -dx * q.s + dz * q.c; if (v < -.3 || v > bd || Math.abs(u) > q.w / 2) continue; const n = Math.min(q.N - 1, Math.floor((u + q.w / 2) / q.w * q.N)); bd = v; best = { type: 'front', kind: q.T[n], x, z, id: q.x + n } } return best };
W.buildings = function () {
  const G = new T.Group(); let B = new Map(), built = false; const get = (x, z, l) => { const k = ck(x, z) * 16 + l; let b = B.get(k); if (!b) { b = new Buf(); b.l = l; B.set(k, b) } return b };
  const pl = [0xe9d8b4, 0xdcc9a4, 0xd8b98a, 0xe6cfc0, 0xcfc8ba, 0xeee6d6, 0xc9b79a, 0xd9c3b0, 0xbcb8ac, 0xe3c58f].map(lin), pc = [0xd6d1c6, 0xc3c0b8, 0xdad3c2, 0xb7b6b0, 0xcbbfae].map(lin), gc = [0xffffff, 0xe6f0f2, 0xd9e6ea].map(lin), rc = [0xa3502f, 0x8f4a30, 0xb1613c, 0x7a4632, 0x6d6460].map(lin), fr = [0x8d8981, 0x9d978b, 0x7f7c77].map(lin);
  const CLR = { genex: 80, usce: 85, kula: 62, beogradjanka: 34 }, clr = W.lm.filter(l => CLR[l.id]); // sight lines to the tall landmarks
  const one = (r, id) => {
    if (clr.some(l => Math.hypot(r[0] / 10 - l.x, r[1] / 10 - l.z) < CLR[l.id])) return;
    const x = r[0] / 10, z = r[1] / 10, a = r[2] / 1000, w = r[3] / 10, d = r[4] / 10, H = r[5] / 10, t = r[6], c = Math.cos(a), s = Math.sin(a), q = hash(id * .137), q2 = hash(id * .71 + 3);
    const X = (u, v) => x + c * u - s * v, Z = (u, v) => z + s * u + c * v, cs = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]]; let lo = 1e9, hi = -1e9; for (const [u, v] of cs) { const y = W.h(X(u, v), Z(u, v)); lo = Math.min(lo, y); hi = Math.max(hi, y) }
    const base = (lo + hi) / 2, top = base + H, y0 = lo - .6; 
    const col = t === 0 ? pl[q * 10 | 0] : t === 1 ? pc[q * 5 | 0] : gc[q * 3 | 0], mw = t === 0 ? 2.9 : t === 1 ? 3.4 : 3.2, fh = t === 0 ? 3.6 : 3.1, kv = MOBILE ? t === 0 ? [0, 3, 5][q2 * 97 % 3 | 0] : t === 1 ? [1, 7][q2 * 61 % 2 | 0] : 2 : t === 0 ? [0, 3, 4, 5, 0, 3, 4][q2 * 97 % 7 | 0] : t === 1 ? [1, 6, 7][q2 * 61 % 3 | 0] : [2, 8][q2 * 31 % 2 | 0], b = get(x, z, kv), ou = (q2 * 8 | 0) / 8, ov = (q * 80 | 0) % 8 / 8, C = [col.r * 255, col.g * 255, col.b * 255];
    for (let i = 0; i < 4; i++) { const A = cs[i], D = cs[(i + 1) % 4], L = i % 2 ? d : w, nx = [0, 1, 0, -1][i], nz = [1, 0, -1, 0][i], NX = (c * nx - s * nz) * 127, NZ = (s * nx + c * nz) * 127, uu = Math.max(1, Math.round(L / mw)) / 8, v = b.v, v0 = (y0 - top) / fh / 8; b.p.push(X(...A), y0, Z(...A), X(...D), y0, Z(...D), X(...D), top, Z(...D), X(...A), top, Z(...A)); for (let k = 0; k < 4; k++) { b.n.push(NX, 0, NZ); b.c.push(...C) } b.u.push(ou, ov + v0, ou + uu, ov + v0, ou + uu, ov, ou, ov); b.i.push(v, v + 1, v + 2, v, v + 2, v + 3); b.v += 4 }
    const R = get(x, z, 10), tri = (pts, cl) => { const [A, D, E] = pts, ux = D[0] - A[0], uy = D[1] - A[1], uz = D[2] - A[2], vx = E[0] - A[0], vy = E[1] - A[1], vz = E[2] - A[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const m = Math.hypot(nx, ny, nz) || 1, v = R.v; for (const p of pts) { R.p.push(...p); R.n.push(nx / m * 127, ny / m * 127, nz / m * 127); R.c.push(cl.r * 255, cl.g * 255, cl.b * 255) } for (let k = 1; k < pts.length - 1; k++)R.i.push(v, v + k, v + k + 1); R.v += pts.length };
    const at = (u, y, v) => [X(u, v), y, Z(u, v)];
    if (t === 0 && q2 < .9) { // hipped tile roof with eaves
      const o = .5, W2 = w / 2 + o, D2 = d / 2 + o, long = w >= d, m = Math.min(W2, D2), rh = m * .55, rx = long ? Math.max(0.01, W2 - m) : .01, rz = long ? .01 : Math.max(.01, D2 - m), cl = rc[q * 47 % 5 | 0], y = top - .1, yr = top + rh;
      tri([at(-W2, y, D2), at(W2, y, D2), at(rx, yr, rz), at(-rx, yr, rz)], cl); tri([at(W2, y, D2), at(W2, y, -D2), at(rx, yr, -rz), at(rx, yr, rz)], cl); tri([at(W2, y, -D2), at(-W2, y, -D2), at(-rx, yr, -rz), at(rx, yr, -rz)], cl); tri([at(-W2, y, -D2), at(-W2, y, D2), at(-rx, yr, rz), at(-rx, yr, -rz)], cl)
    } else { const cl = fr[q * 3 | 0]; tri([at(-w / 2, top, d / 2), at(w / 2, top, d / 2), at(w / 2, top, -d / 2), at(-w / 2, top, -d / 2)], cl); if (H > 12) { const bw = Math.min(w * .3, 7), bd = d * .45, bh = 3, ox = w * (q2 - .5) * .5, k = [[-bw / 2, bd / 2], [bw / 2, bd / 2], [bw / 2, -bd / 2], [-bw / 2, -bd / 2]]; for (let i = 0; i < 4; i++) { const A = k[i], D = k[(i + 1) % 4]; tri([at(A[0] + ox, top, A[1]), at(D[0] + ox, top, D[1]), at(D[0] + ox, top + bh, D[1]), at(A[0] + ox, top + bh, A[1])], cl) } tri(k.map(p => at(p[0] + ox, top + bh, p[1])), cl) } }
    if (t < 2 && W.dorcol(x, z)) {
      const g = get(x, z, 12), bx = (u, y, v, bw, bh, bd, c2) => { const e = [bw / 2, bh, bd / 2], P8 = (a, b2, c3) => [X(u + a * e[0], v + c3 * e[2]), y + b2 * bh, Z(u + a * e[0], v + c3 * e[2])]; for (const [q3, n] of [[[[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]], [0, 0, 1]], [[[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]], [1, 0, 0]], [[[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]], [-1, 0, 0]], [[[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [0, 1, 0]], [[[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]], [0, -1, 0]]]) { const v0 = g.v; for (const k of q3) { g.p.push(...P8(...k)); g.n.push((c * n[0] - s * n[2]) * 127, n[1] * 127, (s * n[0] + c * n[2]) * 127); g.c.push(c2.r * 255, c2.g * 255, c2.b * 255) } g.i.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3); g.v += 4 } };
      const F = d / 2, tr = q2 < .5 ? DT[0] : DT[1], n = Math.max(1, Math.round(w / mw)), cw = w / n, fl = Math.round(H / fh); bx(0, top - .55, F + .12, w + .3, .5, .5, tr); if (fl > 2) bx(0, top - (fl - 1) * fh - .35, F + .06, w, .28, .3, tr); for (const u of [-w / 2 + .3, w / 2 - .3]) bx(u, y0, F + .05, .5, top - y0 - .6, .22, tr);
      const du = (Math.floor(q * 31) % n + .5) * cw - w / 2, gy = W.h(X(du, F + .3), Z(du, F + .3)) + .15; if (H < 13.5 || t) { bx(du, gy, F + .06, 1.7, 2.9, .3, tr); bx(du, gy, F + .12, 1.2, 2.5, .3, DT[2 + (q * 90 | 0) % 3]) }
      if (fl > 2) for (let j = 1; j < fl; j++) for (let i = 0; i < n; i++) { if (hash(id + i * 3.3 + (q2 < .6 ? 0 : j)) > .27) continue; const u = (i + .5) * cw - w / 2, y = top - (fl - j) * fh + .28; if (y < gy + 3.4) continue; bx(u, y, F + .55, 2.1, .16, 1.1, tr); bx(u, y + .16, F + 1.06, 2.1, .85, .06, DT[5]); for (const a2 of [-1, 1]) bx(u + a2 * 1.02, y + .16, F + .55, .06, .85, 1.05, DT[5]); if (hash(i + j * 7 + id) > .5) bx(u - .5, y + .95, F + 1.02, .7, .28, .28, DT[6]) }
      if (t === 0) for (const a2 of [-.28, .3]) if (hash(id * 3 + a2) > .35) bx(w * a2, top + .8, -d * .12, .8, Math.min(w, d) * .2 + 1.2, .6, DT[2])
    }
    if (t < 2 && !W.dorcol(x, z)) { // experimental 3D sills, hoods, cornices and balconies on street-facing walls
      const g = get(x, z, 13), lit = lin(0xf1eadb), dk = lin(0x34383d), fl = Math.floor(H / fh);
      for (let i = 0; i < 4; i++) {
        const A = cs[i], D = cs[(i + 1) % 4], L = i % 2 ? d : w, nu = [0, 1, 0, -1][i], nv = [1, 0, -1, 0][i], tu = (D[0] - A[0]) / L, tv = (D[1] - A[1]) / L;
        if (!W.near(X((A[0] + D[0]) / 2 + nu * 7, (A[1] + D[1]) / 2 + nv * 7), Z((A[0] + D[0]) / 2 + nu * 7, (A[1] + D[1]) / 2 + nv * 7), null, 12)) continue;
        const box = (m, y, out, bw, bh, bd, cl) => { // m: metres along the wall, out: distance of the box centre from it
          const P = (a, b2, e) => { const al = m + a * bw / 2, o2 = out + e * bd / 2, u = A[0] + tu * al + nu * o2, v = A[1] + tv * al + nv * o2; return [X(u, v), y + b2 * bh, Z(u, v)] };
          const wn = [c * nu - s * nv, 0, s * nu + c * nv], wt = [c * tu - s * tv, 0, s * tu + c * tv];
          for (const [q3, n] of [[[[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]], wn], [[[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [0, 1, 0]], [[[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]], [0, -1, 0]], [[[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]], wt], [[[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]], [-wt[0], 0, -wt[2]]]]) {
            const v0 = g.v, p4 = q3.map(k => P(...k)), e1 = [0, 1, 2].map(k => p4[1][k] - p4[0][k]), e2 = [0, 1, 2].map(k => p4[2][k] - p4[0][k]), flip = (e1[1] * e2[2] - e1[2] * e2[1]) * n[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * n[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * n[2] < 0;
            for (const p of p4) { g.p.push(...p); g.n.push(n[0] * 127, n[1] * 127, n[2] * 127); g.c.push(cl.r * 255, cl.g * 255, cl.b * 255) }
            flip ? g.i.push(v0, v0 + 2, v0 + 1, v0, v0 + 3, v0 + 2) : g.i.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3); g.v += 4 }
        };
        box(L / 2, top - .5, .2, L + .4, .45, .4, lit); box(L / 2, top - .72, .1, L + .2, .22, .2, lit);
        const n = Math.max(1, Math.round(L / mw)), cw = L / n;
        if (t === 0 && fl > 1) box(L / 2, top - (fl - 1) * fh - .15, .1, L, .24, .2, lit);
        for (let j = 0; j < fl; j++) { const floorY = top - (j + 1) * fh; if (floorY < base + 3) break;
          for (let k = 0; k < n; k++) { const m = (k + .5) * cw, bal = i % 2 === 0 && hash(id * 1.3 + k * 7.1 + (t ? 0 : j * 3.7)) < (t ? .3 : .16);
            if (bal) { const bw = cw * .9; box(m, floorY, .55, bw, .16, 1.1, lit);
              if (t) box(m, floorY + .16, 1.06, bw, .85, .09, lit);
              else { box(m, floorY + 1.05, 1.06, bw, .07, .07, dk); for (let p = 0; p < 4; p++) box(m + (p / 3 - .5) * (bw - .08), floorY + .16, 1.06, .06, .9, .06, dk) } }
            else if (kv === 0 || kv === 3 || kv === 4 || kv === 5) { box(m, floorY + fh * .12, .11, cw * .66, .13, .22, lit); if (kv !== 4) box(m, floorY + fh * .9, .08, cw * .62, .14, .16, lit) }
          } }
      }
    }
    const nb = W.near(X(0, d / 2 + 5), Z(0, d / 2 + 5), null, 6), pst = nb ? W.prom(nb.e) : '', zn = W.zone(x, z), bare = pst === 'z' && hash(id * 1.9) > .22; if (!bare && t < 2 && (zn === 'old' && H > 13 || zn === 'kon' && w < 34 && H > 12 || zn === 'sub' && w < 30 && H > 9.5 && q2 < .55 && nb && nb.e.cls || zn === 'zemun' && w < 34 && q2 < .4 && x > -3700)) {
      const SH = W.SHOPS.length, g = get(x, z, 11), f = d / 2 + .12, N = Math.max(1, Math.round(w / 5)), yb = Math.min(W.h(X(-w / 2, f), Z(-w / 2, f)), W.h(X(w / 2, f), Z(w / 2, f))), kinds = [], key = Math.floor(x / 60) * 9999 + Math.floor(z / 60); let L = W.fronts.get(key); if (!L) W.fronts.set(key, L = []); const had = L.some(q => q.id === id);
      for (let i = 0; i < N; i++) { let k = hash(id * 3.17 + i * 7.31) * 16 | 0; if (pst === 's') { const T8 = [1, 16, 17, 18, 19, 20, 21, 12]; k = T8[hash(id * 5.3 + i * 2.9) * 8 | 0]; if (i && kinds[i - 1] === k) k = T8[(T8.indexOf(k) + 3) % 8] } else if (i && kinds[i - 1] === k) k = (k + 5) % 16; kinds.push(k); const u0 = -w / 2 + w * i / N, u1 = -w / 2 + w * (i + 1) / N, v = g.v, e = .002; g.p.push(X(u0, f), yb, Z(u0, f), X(u1, f), yb, Z(u1, f), X(u1, f), yb + 4.6, Z(u1, f), X(u0, f), yb + 4.6, Z(u0, f)); for (let j = 0; j < 4; j++) g.n.push(-s * 127, 0, c * 127); g.u.push(k / SH + e, 0, (k + 1) / SH - e, 0, (k + 1) / SH - e, 1, k / SH + e, 1); g.i.push(v, v + 1, v + 2, v, v + 2, v + 3); g.v += 4 }
      if (!had) L.push({ id, x: X(0, f), z: Z(0, f), c, s, w, N, T: kinds })
    }
  };
  const C = new Map(); W.blds.forEach((r, id) => {
    const x = r[0] / 10, z = r[1] / 10; if (clr.some(l => Math.hypot(x - l.x, z - l.z) < CLR[l.id])) return; const a = r[2] / 1000, w = r[3] / 20, d = r[4] / 20, c = Math.cos(a), s = Math.sin(a); let lo = 1e9, hi = -1e9; for (const u of [-w, w]) for (const v of [-d, d]) { const y = W.h(x + c * u - s * v, z + s * u + c * v); lo = Math.min(lo, y); hi = Math.max(hi, y) } W.addBox(x, z, a, w * 2, d * 2, lo - .6, (lo + hi) / 2 + r[5] / 10);
    const k = ck(x, z); let q = C.get(k); if (!q) C.set(k, q = [Math.floor((x + 12800) / CK) * CK - 12800 + CK / 2, Math.floor((z + 12800) / CK) * CK - 12800 + CK / 2, []]); q[2].push(r, id) });
  for (const c of C.values()) W.lazy(G, c[0], c[1], 460, MOBILE ? 1500 : 4200, () => { B = new Map(); for (let i = 0; i < c[2].length; i += 2) one(c[2][i], c[2][i + 1]); const L = []; for (const b of B.values()) { const m = b.mesh(b.l === 11 ? W.mat.shop : b.l === 13 ? W.mat.trim || W.mat.solid : b.l === 10 ? W.mat.roof || W.mat.solid : b.l > 9 ? W.mat.solid : W.mat.wall[b.l], b.l !== 11, b.l === 13 ? MOBILE ? 150 : 300 : b.l === 12 ? MOBILE ? 360 : 520 : b.l === 11 ? MOBILE ? 340 : 450 : MOBILE ? b.l === 10 ? 1300 : 1600 : 4600); m.castShadow = b.l < 11 || b.l === 13; m.receiveShadow = true; L.push(m) } B = new Map(); return L }); delete W.blds; return G
};

// ---------- bridges
W.buildBridges = function () {
  const G = new T.Group();
  W.br = W.bridges.map(([id, name, p, w, H]) => {
    const n = p.length / 2, x = [], z = [], s = [0]; for (let i = 0; i < n; i++) { x.push(p[2 * i]); z.push(p[2 * i + 1]); if (i) s.push(s[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1])) }
    const e = { x, z, s, len: s[n - 1] }, L = e.len, h0 = W.h(x[0], z[0]) + .3, h1 = W.h(x[n - 1], z[n - 1]) + .3, N = Math.ceil(L / 8), Y = []; const o = {};
    for (let i = 0; i <= N; i++) { const t = i / N * L; W.at(e, t, o); const a = h0 + t * .055, b = h1 + (L - t) * .055, k = 6, m = -Math.log(Math.exp(-a / k) + Math.exp(-b / k) + Math.exp(-H / k)) * k; Y.push(Math.max(W.h(o.x, o.z) + .3, m)) }
    Y[0] = h0; Y[N] = h1; for (let q = 0; q < 6; q++)for (let i = 1; i < N; i++) { W.at(e, i / N * L, o); Y[i] = Math.max(W.h(o.x, o.z) + .3, (Y[i - 1] + Y[i] * 2 + Y[i + 1]) / 4) }
    { // every street that passes under needs headroom; ramps then rise at no more than 7.5 %
      const req = [], q = {}, seg = []; for (let t = 0; t <= L; t += 4) { W.at(e, t, q); seg.push([q.x, q.z, t]) } for (const r of W.edges) { if (r.cls < 1 || r.cls > 2) continue; if (Math.abs(r.x[0] - x[n >> 1]) > L + r.len || Math.abs(r.z[0] - z[n >> 1]) > L + r.len) continue; for (let t = 0; t < r.len; t += 5) { W.at(r, t, q); for (const g of seg) if (g[2] > 60 && g[2] < L - 60 && Math.hypot(g[0] - q.x, g[1] - q.z) < w / 2 + 3) req.push([g[2], W.h(q.x, q.z) + 7.6]) } }
      for (let i = 1; i < N; i++) { const t = i / N * L; let v = Y[i]; for (const c of req) v = Math.max(v, c[1] - Math.max(0, Math.abs(t - c[0]) - 8) * .075); Y[i] = Math.min(v, Math.max(Y[i], Math.min(h0 + t * .085, h1 + (L - t) * .085))) } for (let i = 1; i < N; i++) if (i % 1 === 0) Y[i] = Math.max(Y[i], (Y[i - 1] + Y[i + 1]) / 2 - .35)
    }
    const y = t => { const u = clamp(t / L * N, 0, N - .001), i = u | 0; return lerp(Y[i], Y[i + 1], u - i) }, b = { id, name, e, w, y, L };
    const top = new Buf(), side = new Buf(), col = lin(id === 'ada' ? 0xe8e8e4 : id === 'gazela' ? 0x9fa6a4 : id === 'pupin' ? 0xd9d7cf : 0x7e9484), C = [col.r * 255, col.g * 255, col.b * 255]; const st = [];
    for (let i = 0; i <= N; i++) { const t = i / N * L; W.at(e, clamp(t, .1, L - .1), o); st.push([o.x, Y[i], o.z, -o.dz, o.dx, t]) }
    const face = (B, a, b2, c, d, uv) => { const ux = b2[0] - a[0], uy = b2[1] - a[1], uz = b2[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, m = Math.hypot(nx, ny, nz) || 1, v = B.v; for (const q of [a, b2, c, d]) { B.p.push(...q); B.n.push(nx / m * 127, ny / m * 127, nz / m * 127); B.c.push(...C) } if (uv) B.u.push(...uv); B.i.push(v, v + 1, v + 2, v, v + 2, v + 3); B.v += 4 };
    for (let i = 0; i < N; i++) {
      const A = st[i], D = st[i + 1], pt = (S, k, dy) => [S[0] + S[3] * k, S[1] + dy, S[2] + S[4] * k], h = w / 2;
      face(top, pt(A, -h, 0), pt(A, h, 0), pt(D, h, 0), pt(D, -h, 0), [0, A[5] / 6, w / 6, A[5] / 6, w / 6, D[5] / 6, 0, D[5] / 6]);
      const mx = (A[0] + D[0]) / 2, mz = (A[2] + D[2]) / 2, my = (A[1] + D[1]) / 2, clr = my - W.h(mx, mz), low = clr < 4.6, open = low && Math.min(i, N - 1 - i) * L / N < 22, par = clr > .5 && !open ? 1 : .02; let dk = id === 'gazela' ? 2.4 + Math.abs(i / N - .5) * 4 : 2.6; if (low) dk = 0; for (const sg of [1, -1]) for (const S of low ? [A, D] : []) dk = Math.max(dk, S[1] - W.h(S[0] + S[3] * sg * h, S[2] + S[4] * sg * h) + 1.2); if (low && clr > .5 && !open) for (const sg of [1, -1]) W.addBox(mx + A[3] * sg * h, mz + A[4] * sg * h, Math.atan2(D[2] - A[2], D[0] - A[0]), Math.hypot(D[0] - A[0], D[2] - A[2]) + .3, .5, my - clr - 3, my + .95); for (const sg of [1, -1]) { const q = sg * h; const f = (a, b, c, d) => sg > 0 ? face(side, a, b, c, d) : face(side, b, a, d, c); f(pt(D, q, -dk), pt(A, q, -dk), pt(A, q, par), pt(D, q, par)); f(pt(A, q - sg * .3, 0), pt(D, q - sg * .3, 0), pt(D, q - sg * .3, par), pt(A, q - sg * .3, par)); f(pt(A, q - sg * .3, par), pt(D, q - sg * .3, par), pt(D, q, par), pt(A, q, par)) }
      face(side, pt(A, h, -dk), pt(A, -h, -dk), pt(D, -h, -dk), pt(D, h, -dk));
      if (i % 2) for (const k of [-w / 4, 0, w / 4]) { const q = k ? .08 : .2; const m = [pt(A, k - q, .05), pt(A, k + q, .05), pt(D, k + q, .05), pt(D, k - q, .05)]; const c0 = C.slice(); C.splice(0, 3, 235, 232, 222); face(side, ...m); C.splice(0, 3, ...c0) }
    }
    const mt = new T.Mesh(top.mesh(W.mat.deck, false, 9e3).geometry, W.mat.deck), ms = new T.Mesh(side.mesh(W.mat.solid, true, 9e3).geometry, W.mat.lm); W.chunks.length -= 2; mt.receiveShadow = ms.castShadow = true; G.add(mt, ms);
    const m = new Model(); for (let t = 40; t < L - 30; t += id === 'gazela' ? 62 : 48) { W.at(e, t, o); const yy = y(t) - 2.4, g = W.h(o.x, o.z); if (yy - g < 3 || (id === 'gazela' && g < 0 && Math.abs(t - L / 2) < 130)) continue; if (id === 'ada' && g < 0 && t < L * .75 && t > L * .3) continue; for (const k of [-1, 1]) m.cyl(o.x - o.dz * k * w * .3, g - 4, o.z + o.dx * k * w * .3, 1.3, 1.5, yy - g + 4, 0xb8b4aa, 8) }
    if (id === 'ada') { // cable-stayed pylon, about 200 m tall
      const tp = L * .56; W.at(e, tp, o); const y0 = y(tp), g = W.h(o.x, o.z), ax = Math.atan2(o.dx, o.dz); b.py = [o.x, o.z];
      const leg = (sg) => { m.beam(o.x - o.dz * sg * 17, g - 5, o.z + o.dx * sg * 17, o.x, 100, o.z, 5.2, 0xf1f1ee, 8) }; leg(1); leg(-1); m.cyl(o.x, 98, o.z, .9, 3.4, 100, 0xf1f1ee, 12);
      for (const dir of [1, -1]) for (let k = 1; k <= 13; k++) { const t = tp + dir * (24 + k * (dir > 0 ? 17 : 24)); if (t < 20 || t > L - 20) continue; const c = W.at(e, t, {}); for (const sg of [-1, 1]) m.beam(c.x - c.dz * sg * w * .3, y(t), c.z + c.dx * sg * w * .3, o.x, 104 + k * 6.4, o.z, .22, 0xffffff, 3) }
      for (const sg of [1, -1]) W.addBox(o.x - o.dz * sg * 15.5, o.z + o.dx * sg * 15.5, 0, 5, 5, -5, 40)
    }
    if (id === 'gazela') for (const f of [.36, .64]) { const c = W.at(e, L * f, {}); for (const k of [-8, 8]) m.beam(c.x - c.dz * k, -5, c.z + c.dx * k, c.x - c.dz * k + c.dx * (f < .5 ? 34 : -34), y(L * f) - 3, c.z + c.dx * k + c.dz * (f < .5 ? 34 : -34), 1.7, 0x9fa6a4, 4) }
    G.add(m.mesh(W.mat.lmS || W.mat.lm)); return b
  });
  const o = {}; W.onBridge = (x, z) => { for (const b of W.br) { const e = b.e; for (let i = 1; i < e.x.length; i++) { const L = e.s[i] - e.s[i - 1], dx = (e.x[i] - e.x[i - 1]) / L, dz = (e.z[i] - e.z[i - 1]) / L, t = (x - e.x[i - 1]) * dx + (z - e.z[i - 1]) * dz, k = -(x - e.x[i - 1]) * dz + (z - e.z[i - 1]) * dx; if (t < -.5 || t > L + .5 || Math.abs(k) > b.w / 2) continue; o.b = b; o.y = b.y(e.s[i - 1] + t); o.k = k; o.nx = -dz; o.nz = dx; return o } } return null };
  // height a wheel or foot rests on; a deck only counts once you are already level with it
  const STEP = .75, tt = {};
  W.tunAt = (x, z) => { const q = W.tun; if (!q || Math.abs(x - 1200) > 260 || Math.abs(z - 190) > 200) return null; const e = q.e; for (let i = 1; i < e.x.length; i++) { const L = e.s[i] - e.s[i - 1] || 1, dx = (e.x[i] - e.x[i - 1]) / L, dz = (e.z[i] - e.z[i - 1]) / L, t = (x - e.x[i - 1]) * dx + (z - e.z[i - 1]) * dz, k = -(x - e.x[i - 1]) * dz + (z - e.z[i - 1]) * dx; if (t < 0 || t > L || Math.abs(k) > q.w / 2 + .6) continue; tt.s = e.s[i - 1] + t; tt.y = q.y(tt.s) + .32; tt.k = k; tt.cov = tt.s > q.a && tt.s < e.len - q.b; return tt } return null };
  W.ground = (x, z, y) => { const t = W.tunAt(x, z); if (t && (!t.cov || y < t.y + 4)) return t.y; const g = W.h(x, z), b = W.onBridge(x, z); return b && b.y < y + STEP && b.y > g ? b.y : g };
  return G
};

// ---------- Terazije tunnel
W.buildTunnel = function () {
  const G = new T.Group(), q = W.tun; if (!q) return G; const e = q.e, w = q.w / 2 + .5, o = {}, over = s => { W.at(e, s, o); return W.h(o.x, o.z) - q.y(s) }; q.a = 20; while (over(q.a) < 6 && q.a < e.len / 2) q.a += 2; q.b = 20; while (over(e.len - q.b) < 6 && q.b < e.len / 2) q.b += 2;
  let c = 0; for (const [s0, s1] of [[1, q.a + 1], [e.len - q.b - 1, e.len - 1]]) { const n = 6; for (let i = 0; i < n; i++) { const a = W.at(e, lerp(s0, s1, i / n), {}), b = W.at(e, lerp(s0, s1, (i + 1) / n) + .4, {}); W.cut.value[c++].set(a.x, a.z, b.x, b.z) } }
  const N = Math.ceil(e.len / 6), pos = [], uv = [], idx = [], m = new Model(), li = new Model(), P3 = (s, k, y) => { W.at(e, clamp(s, .05, e.len - .05), o); return [o.x - o.dz * k, y, o.z + o.dx * k] };
  const strip = (f0, f1, s, s2, col) => { const A = f0(s), B = f1(s), C = f1(s2), D = f0(s2), g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...A, ...B, ...C, ...A, ...C, ...D], 3)); g.computeVertexNormals(); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(12), 2)); m.add(g, col) };
  for (let i = 0; i < N; i++) { const s = i / N * e.len, s2 = (i + 1) / N * e.len, mid = (s + s2) / 2, cov = mid > q.a && mid < e.len - q.b, v = pos.length / 3; for (const [a, k] of [[s, -w], [s, w], [s2, w], [s2, -w]]) { pos.push(...P3(a, k, q.y(a) + .32)); uv.push(k / 6, a / 6) } idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    const top = (a, k) => { if (a > q.a - .1 && a < e.len - q.b + .1 && cov) return q.y(a) + 5.4; const p = P3(a, k, 0); return Math.max(q.y(a) + .1, W.h(p[0], p[2]) + .9) }; for (const k of [-w, w]) { strip(a => P3(a, k, q.y(a) - 1), a => P3(a, k, top(a, k)), s, s2, cov ? 0xcfcabb : 0xb9b2a2); if (cov) strip(a => P3(a, k * .995, q.y(a) + 1.2), a => P3(a, k * .995, q.y(a) + 1.7), s, s2, 0xd4322c); const c0 = P3(mid, k, 0), a0 = P3(s, k, 0), b0 = P3(s2, k, 0), y1 = top(mid, k); if (y1 - q.y(mid) > .9) W.addBox(c0[0], c0[2], Math.atan2(b0[2] - a0[2], b0[0] - a0[0]), Math.hypot(b0[0] - a0[0], b0[2] - a0[2]) + .3, .6, q.y(mid) - 2, cov ? q.y(mid) + 5 : y1) }
    if (cov) { strip(a => P3(a, -w, q.y(a) + 5.4), a => P3(a, w, q.y(a) + 5.4), s, s2, 0xa9a598); if (i % 2) for (const k of [-2.6, 2.6]) { const c1 = P3(mid, k, 0); W.at(e, mid, o); li.box(c1[0], q.y(mid) + 5.2, c1[2], .35, .1, 3, 0xffe9b8, Math.atan2(o.dx, o.dz)) } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const dm = W.mat.deck.clone(); dm.side = T.DoubleSide; G.add(new T.Mesh(g, dm));
  for (const [s, f] of [[q.a, 1], [e.len - q.b, -1]]) { W.at(e, s, o); const y = q.y(s), top = W.h(o.x, o.z) + 1.3, ry = Math.atan2(-o.dx * f, -o.dz * f); m.box(o.x, y + 5.3, o.z, w * 2 + 5, Math.max(1.2, top - y - 5.3), 1.1, 0xd9d2c0, ry); for (const k of [-1, 1]) m.box(o.x - o.dz * k * (w + 1.2), y - 1, o.z + o.dx * k * (w + 1.2), 2.3, Math.max(6.5, top - y + 1), 1.2, 0xd9d2c0, ry); sign(G, 'ТЕРАЗИЈСКИ ТУНЕЛ', o.x - o.dx * f * .62, y + 6, o.z - o.dz * f * .62, 8.5, 1, ry, '#ffffff', '#12324b') }
  G.add(m.mesh(W.mat.lmS || W.mat.lm), li.mesh(new T.MeshBasicMaterial({ vertexColors: true }))); return G
};

// ---------- street props, generated per 160 m cell when the player comes near
const cells = new Map(), PC = 160;
W.props = function (ci, cj) {
  const k = ci * 9999 + cj; let c = cells.get(k); if (c) return c; c = { trees: [], lamps: [], cars: [], bins: [], benches: [], stops: [], cafes: [] }; cells.set(k, c); const x0 = ci * PC, z0 = cj * PC, o = {}, own = (x, z) => Math.floor(x / PC) === ci && Math.floor(z / PC) === cj, seen = new Set();
  for (const e of W.around(x0, z0, x0 + PC, z0 + PC)) { if (e.cls >= 3 || e.len < 14 || W.prom(e)) continue; if (e.bb === undefined) { let a = 1e9, b = 1e9, c2 = -1e9, d = -1e9; for (let i = 0; i < e.x.length; i++) { a = Math.min(a, e.x[i]); b = Math.min(b, e.z[i]); c2 = Math.max(c2, e.x[i]); d = Math.max(d, e.z[i]) } e.bb = [a, b, c2, d] } const q = e.bb; if (q[0] > x0 + PC + 9 || q[2] < x0 - 9 || q[1] > z0 + PC + 9 || q[3] < z0 - 9) continue; seen.add(e) }
  for (const e of seen) {
    const st = e.cls === 2 ? 13 : e.cls ? 7.5 : 16; let n = 0; for (let s = 9; s < e.len - 8; s += st, n++) for (const sg of [1, -1]) {
      const r = hash(e.id * 1.7 + s * .31 + sg); W.at(e, s, o); const dor = e.cls < 2 && e.name && W.dorcol(o.x, o.z); if (CAFE.test(e.name) && hash(e.id + s * 1.3 + sg * 5) < .55) { const k = (e.cls ? e.w / 2 + 2.05 : Math.max(1.6, e.w / 2 - .6)) * sg, x = o.x - o.dz * k, z = o.z + o.dx * k; if (own(x, z) && !W.inside(x, z, W.h(x, z), .7) && W.asphalt(x, z) > .9) c.cafes.push({ x, z, a: r * 6, r }) }
      if (dor && e.cls === 1 && r > .42) { const k = (e.w / 2 + 1.9) * sg, x = o.x - o.dz * k, z = o.z + o.dx * k; if (own(x, z) && W.asphalt(x, z) > .4 && !W.inside(x, z, W.h(x, z), .5)) { if (n % 4 === (sg > 0 ? 0 : 2)) c.lamps.push({ x, z, a: Math.atan2(o.dz * sg, -o.dx * sg) + Math.PI / 2 }); else if (r > .88) c.trees.push({ x, z, s: .5 + r * .3, r }) } }
      if (e.cls === 1) {
        if (r > .12 || !e.name) continue; const k = (e.w / 2 + 1.1) * sg, x = o.x - o.dz * k, z = o.z + o.dx * k; if (!own(x, z)) continue; const nr = W.near(x, z, e, 3); if (nr) continue; if (W.inside(x, z, W.h(x, z), 1)) continue; if (W.lm.some(l => l.id === 'sremca9' && Math.hypot(l.x - x, l.z - z) < 15)) continue; c.cars.push({ x, z, a: Math.atan2(-o.dx * -sg, -o.dz * -sg), c: hash(r * 99) })
      } else { const k = (e.w / 2 + (e.cls ? 1.7 : .6)) * sg, x = o.x - o.dz * k, z = o.z + o.dx * k; if (!own(x, z)) continue; if (e.cls === 0 && W.isPark(x, z) && r > .5) continue; const nr = W.near(x, z, e, 1.2); if (nr || W.shore(x, z) < 6 || W.inside(x, z, W.h(x, z), 1.2)) continue; const br = W.onBridge(x, z); if (br) continue; const fa = Math.atan2(o.dz * sg, -o.dx * sg) + Math.PI / 2; if ((n + (sg > 0)) % 3 === 0) { c.lamps.push({ x, z, a: fa }); if (W.HWY.test(e.name)) continue; if (r < .55) c.bins.push({ x: x + o.dx * 1.1, z: z + o.dz * 1.1, a: fa }); if (r > .3 && r < .8) c.benches.push({ x: x + o.dx * 4, z: z + o.dz * 4, a: fa }) } else if (W.HWY.test(e.name)) continue; else if (e.cls === 2 && e.w > 8.4 && sg > 0 && r > .9 && e.len > 60) c.stops.push({ x: x - o.dz * .7, z: z + o.dx * .7, a: fa }); else if (e.cls && r < .24) c.trees.push({ x, z, s: .75 + r * .5, r }) }
    }
  }
  for (const q of W.lots) if (own(q.x, q.z)) c.cars.push({ ...q });
  for (let i = 0; i < 90; i++) { const r = hash(k * .013 + i * 1.37), x = x0 + hash(i + k * .7) * PC, z = z0 + r * PC; if (W.shore(x, z) < 14) continue; const pk = W.isPark(x, z), zn = W.zone(x, z); if (!pk && !(zn === 'nbg' && i < 18) && !(zn === 'villa' && i < 34) && !(zn === 'zemun' && i < 12) && !(zn === 'kon' && i < 24) && !(zn === 'sub' && i < 26) && !(zn === 'field' && i < 7) && !(zn === 'wild' && i < 40) && !(zn === 'old' && i < 11)) continue; if (W.near(x, z, null, 4.6) || W.onBridge(x, z) || W.inside(x, z, W.h(x, z), 3)) continue; if (W.keepClear.some(q => Math.hypot(x - q[0], z - q[1]) < q[2])) continue; c.trees.push({ x, z, s: .8 + hash(r * 77) * .8, r: hash(r * 31) }) }
  return c
};
W.PC = PC;
