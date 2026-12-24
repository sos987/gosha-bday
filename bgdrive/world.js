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
  const files = [['world.json', 46e3], ['roads.json', 432e3], ['buildings.json', 930e3]], total = files.reduce((a, f) => a + f[1], 0); let got = 0;
  const res = await Promise.all(files.map(async ([f]) => {
    const r = await fetch(f + VER); if (!r.ok) throw Error(f + ' ' + r.status);
    if (!r.body) return r.json();
    const rd = r.body.getReader(), parts = [];
    for (; ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProgress(Math.min(1, got / total)) }
    return JSON.parse(await new Blob(parts).text());
  }));
  Object.assign(W, Object.fromEntries(res[0])); W.rawRoads = res[1]; W.blds = res[2];
};

// ---------- terrain: heights above the river, from approximate spot heights
const SPOTS = [[20.4560, 44.7750, 74], [20.4500, 44.7770, 60], [20.4400, 44.7720, 26], [20.4300, 44.7650, 52], [20.4520, 44.7660, 72], [20.4640, 44.7760, 66], [20.4680, 44.7650, 84], [20.4600, 44.7620, 84], [20.4735, 44.7700, 54], [20.4720, 44.7770, 48], [20.4775, 44.7730, 66], [20.4700, 44.7880, 36], [20.4800, 44.7790, 66], [20.4840, 44.7730, 74], [20.4900, 44.7750, 74], [20.4950, 44.7850, 82], [20.4940, 44.7640, 96], [20.4830, 44.7640, 80], [20.4760, 44.7630, 66], [20.4508, 44.8150, 7], [20.4506, 44.8165, 7], [20.4512, 44.8140, 8], [20.4588, 44.8141, 34], [20.4612, 44.8128, 46], [20.4600, 44.8130, 46], [20.4663, 44.8025, 44], [20.4688, 44.7981, 62], [20.4570, 44.8180, 46], [20.4520, 44.8225, 46], [20.4490, 44.8232, 45], [20.4525, 44.8175, 32], [20.4550, 44.8150, 26], [20.4575, 44.8140, 32], [20.4640, 44.8115, 45], [20.4700, 44.8095, 50], [20.4790, 44.8050, 58], [20.4880, 44.8010, 75], [20.4880, 44.8110, 48], [20.4800, 44.8130, 38], [20.4650, 44.8175, 30], [20.4700, 44.8200, 16], [20.4800, 44.8200, 9], [20.4600, 44.8225, 24], [20.4580, 44.8265, 10], [20.4640, 44.8245, 12], [20.4630, 44.8280, 7], [20.4700, 44.8250, 7], [20.4560, 44.8085, 9], [20.4540, 44.8120, 9], [20.4500, 44.8060, 6], [20.4500, 44.8020, 7], [20.4480, 44.7985, 10], [20.4540, 44.8030, 14], [20.4580, 44.8060, 26], [20.4600, 44.8090, 36], [20.4640, 44.8060, 42], [20.4580, 44.7990, 36], [20.4630, 44.7960, 44], [20.4680, 44.7910, 34], [20.4600, 44.7920, 40], [20.4520, 44.7950, 22], [20.4460, 44.7940, 46], [20.4400, 44.7920, 50], [20.4350, 44.7900, 42], [20.4300, 44.7900, 14], [20.4330, 44.7850, 16], [20.4430, 44.7965, 9], [20.4370, 44.7965, 7], [20.4300, 44.7945, 7], [20.4240, 44.7910, 7], [20.4180, 44.7870, 9], [20.4130, 44.7840, 10], [20.4230, 44.7860, 22], [20.4200, 44.7810, 40], [20.4000, 44.7830, 8], [20.4500, 44.7870, 62], [20.4560, 44.7830, 66], [20.4590, 44.7890, 52], [20.4660, 44.7870, 48], [20.4650, 44.7830, 46], [20.4760, 44.7930, 60], [20.4850, 44.7920, 78], [20.4800, 44.7850, 62], [20.4900, 44.7820, 80], [20.4200, 44.8200, 6], [20.4000, 44.8200, 6], [20.4000, 44.8060, 5], [20.4200, 44.8060, 5], [20.4350, 44.8100, 6], [20.4400, 44.8160, 6], [20.4428, 44.8194, 5], [20.4448, 44.8175, 5], [20.4445, 44.8210, 5], [20.4448, 44.8140, 5], [20.4350, 44.8060, 5], [20.3880, 44.8150, 7], [20.3880, 44.8280, 8], [20.4000, 44.8330, 9], [20.4150, 44.8350, 6], [20.4180, 44.8290, 6], [20.4120, 44.8420, 9], [20.4150, 44.8450, 6], [20.4098, 44.8487, 30], [20.4060, 44.8480, 26], [20.4030, 44.8440, 18], [20.3950, 44.8430, 24], [20.3900, 44.8500, 28], [20.4130, 44.8490, 7], [20.4350, 44.8340, 3], [20.4000, 44.7900, 5], [20.4150, 44.7930, 5], [20.4700, 44.8500, 4]].map(([a, b, h]) => [...P(a, b), h]);
const LOW = [[20.4440, 44.8300], [20.4550, 44.8300], [20.4553, 44.8266], [20.4530, 44.8260], [20.4490, 44.8252], [20.4470, 44.8238], [20.4467, 44.8222], [20.4484, 44.8203], [20.4497, 44.8186], [20.4503, 44.8165], [20.4506, 44.8140], [20.4480, 44.8130]].flatMap(a => P(...a));
const GS = 25;
W.terrain = function () {
  const [bx0, bz0, bx1, bz1] = W.bounds, M = 600, x0 = bx0 - M, z0 = bz0 - M, nx = Math.ceil((bx1 - bx0 + 2 * M) / GS) + 1, nz = Math.ceil((bz1 - bz0 + 2 * M) / GS) + 1;
  // coarse fields (50 m): shore distance and base height
  const C = 50, cx = Math.ceil(nx * GS / C) + 2, cz = Math.ceil(nz * GS / C) + 2, sd = new Float32Array(cx * cz), bh = new Float32Array(cx * cz);
  for (let j = 0; j < cz; j++) for (let i = 0; i < cx; i++) {
    const x = x0 + i * C, z = z0 + j * C; let s = -1e9; for (const l of W.land) s = Math.max(s, sdPoly(l, x, z)); sd[j * cx + i] = s;
    let a = 0, b = 0; for (const q of SPOTS) { const d2 = (x - q[0]) ** 2 + (z - q[1]) ** 2, w = 1 / (d2 + 9000) ** 1.6; a += w * q[2]; b += w } bh[j * cx + i] = a / b;
  }
  const co = (f, x, z) => { const u = clamp((x - x0) / C, 0, cx - 1.01), v = clamp((z - z0) / C, 0, cz - 1.01), i = u | 0, j = v | 0, p = u - i, q = v - j, k = j * cx + i; return lerp(lerp(f[k], f[k + 1], p), lerp(f[k + cx], f[k + cx + 1], p), q) };
  W.shore = (x, z) => co(sd, x, z);
  const H = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * GS, z = z0 + j * GS, s = co(sd, x, z); let h;
    if (s < 0) h = Math.max(-6, s * .25); else {
      h = co(bh, x, z);
      if (x > 0 && x < 900 && z > -1700 && z < 350) { const d = -sdPoly(LOW, x, z); h = d < 0 ? Math.min(h, 6) : lerp(Math.min(h, 6), h, sstep(6, 58, d)) }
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
  { // tunnel hill: portals at street level, Terazije about 9 m above
    const e = W.edges.find(q => q.cls === 4); if (e) { const n = e.x.length - 1, ya = raw(e.x[0], e.z[0]), yb = raw(e.x[n], e.z[n]), o = {}; W.tun = { e, w: 10, ya, yb, y: s => lerp(ya, yb, clamp(s / e.len, 0, 1)) };
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * GS, z = z0 + j * GS; let bd = 1e9, bs = 0; for (let k = 1; k <= n; k++) { const L = e.s[k] - e.s[k - 1] || 1, t = clamp(((x - e.x[k - 1]) * (e.x[k] - e.x[k - 1]) + (z - e.z[k - 1]) * (e.z[k] - e.z[k - 1])) / L / L, 0, 1), d = Math.hypot(x - lerp(e.x[k - 1], e.x[k], t), z - lerp(e.z[k - 1], e.z[k], t)); if (d < bd) { bd = d; bs = e.s[k - 1] + t * L } } if (bd > 90) continue; const m = Math.min(bs, e.len - bs), tg = W.tun.y(bs) + 9.5 * sstep(22, 72, m), q = j * nx + i; H[q] = lerp(tg, m < 24 ? H[q] : Math.max(H[q], tg), sstep(28, 90, bd)) } } }
  { // ease steep gradients along streets
    const mk = new Uint8Array(nx * nz), o = {}; for (const e of W.edges) if (e.cls === 1 || e.cls === 2) for (let s = 0; s <= e.len; s += 11) { W.at(e, s, o); const i = Math.floor((o.x - x0) / GS), j = Math.floor((o.z - z0) / GS), k = j * nx + i; for (const q of [k, k + 1, k + nx, k + nx + 1]) { mk[q] = 1; if (H[q] < 2.4 && co(sd, x0 + (q % nx) * GS, z0 + (q / nx | 0) * GS) > -14) H[q] = 2.4 } }
    const lim = 2.6; for (let it = 0; it < 90; it++) { let ch = 0; const pair = (a, b) => { if (!mk[a] || !mk[b] || H[a] < 1.2 || H[b] < 1.2) return; const d = H[b] - H[a], q = Math.abs(d) - lim; if (q > .02) { const m = Math.sign(d) * q * .48; H[a] += m; H[b] -= m; ch++ } }; for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; if (!mk[k]) continue; pair(k, k + 1); pair(k, k + nx) } if (!ch) break }
    const C2 = H.slice(); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; if (mk[k] && C2[k] > 1.5) H[k] = (C2[k] * 4 + C2[k - 1] + C2[k + 1] + C2[k - nx] + C2[k + nx]) / 8 }
    if (W.tun) { const e = W.tun.e, n = e.x.length - 1; W.tun.ya = raw(e.x[0], e.z[0]); W.tun.yb = raw(e.x[n], e.z[n]); W.tun.y = s => lerp(W.tun.ya, W.tun.yb, clamp(s / e.len, 0, 1)) }
  }
  W.parkL = Object.entries(W.parks);
  const g = new T.Group(), CH = 46, green = lin(0x7d9a4e), dgreen = lin(0x55783c), pave = lin(0xb3a892), nb = lin(0x93a45f), sand = lin(0xcdb98a), tmp = new T.Color(), mat = W.mat.ground;
  const wx = i => x0 + i * GS + (i === 0 ? -5000 : i === nx - 1 ? 5000 : 0), wz = j => z0 + j * GS + (j === 0 ? -5000 : j === nz - 1 ? 5000 : 0);
  for (let cj = 0; cj < nz - 1; cj += CH) for (let ci = 0; ci < nx - 1; ci += CH) {
    const w = Math.min(CH, nx - 1 - ci), d = Math.min(CH, nz - 1 - cj), pos = [], col = [], idx = []; let any = false;
    for (let j = 0; j <= d; j++) for (let i = 0; i <= w; i++) {
      const a = ci + i, b = cj + j, x = x0 + a * GS, z = z0 + b * GS, h = H[b * nx + a]; if (h > -1) any = true; pos.push(wx(a), h, wz(b));
      const s = co(sd, x, z), n = hash(a * 13.7 + b * 7.3);
      if (s < 8) tmp.copy(sand); else if (W.isPark(x, z)) tmp.copy(green).lerp(dgreen, n * .7); else { const zn = W.zone(x, z); tmp.copy(zn === 'nbg' || zn === 'zemun' ? nb : zn === 'wild' ? dgreen : zn === 'villa' ? nb : pave).lerp(green, n * (zn === 'old' ? .16 : .28)) }
      col.push(tmp.r, tmp.g, tmp.b)
    }
    if (!any) continue;
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i; idx.push(a, a + w + 1, a + 1, a + 1, a + w + 1, a + w + 2) }
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); q.setAttribute('color', new T.Float32BufferAttribute(col, 3)); q.setIndex(idx); q.computeVertexNormals(); const m = new T.Mesh(q, mat); m.receiveShadow = true; g.add(m)
  }
  return g;
};
W.isPark = (x, z) => { for (const [, p] of W.parkL) if (inPoly(p, x, z)) return true; return inPoly(W.land[2], x, z) || inPoly(W.land[3], x, z) };
W.dorcol = (x, z) => { const lon = x / 78970 + LO, lat = -z / 111130 + LA; return lon > 20.4548 && lon < 20.4702 && lat > 44.8196 + Math.max(0, 20.4595 - lon) * .25 && lat < 44.8315 };
W.zone = (x, z) => { const lon = x / 78970 + LO, lat = -z / 111130 + LA; if (inPoly(W.land[4], x, z)) return 'wild'; if (lon < 20.4475 && lat > 44.7965 && !(lon > 20.44 && lat < 44.802)) return lat > 44.8385 ? 'zemun' : 'nbg'; if (lat < 44.7975 && lon < 20.4585) return 'villa'; return 'old' };

// ---------- procedural textures (8 x 8 window modules each)
function tex(s, f, rep = true) { const c = document.createElement('canvas'); c.width = c.height = s; f(c.getContext('2d'), s); const t = new T.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t }
function facade(kind) {
  const N = 8, S = 512, M = S / N, lit = (i, j) => hash(i * 17.3 + j * 91.7 + kind * 5) > (kind === 2 ? .5 : .6);
  const day = tex(S, g => {
    g.fillStyle = kind === 2 ? '#7fa3b5' : '#fff'; g.fillRect(0, 0, S, S);
    for (let j = 0; j < N; j++)for (let i = 0; i < N; i++) {
      const x = i * M, y = j * M, r = hash(i * 3.1 + j * 7.7);
      if (kind === 0) { g.fillStyle = '#d9d2c6'; g.fillRect(x + 14, y + 8, 36, 46); g.fillStyle = r > .8 ? '#8d8a80' : '#4a5a66'; g.fillRect(x + 18, y + 13, 28, 39); g.fillStyle = '#f4efe6'; g.fillRect(x + 31, y + 13, 3, 39); g.fillRect(x + 18, y + 25, 28, 3); g.fillStyle = '#b9b0a2'; g.fillRect(x + 12, y + 54, 40, 4); g.fillStyle = '#e8e2d7'; g.fillRect(x, y + 61, M, 3) }
      else if (kind === 1) { g.fillStyle = '#e3dfd8'; g.fillRect(x, y, M, 14); if (i % 4 === 1 || i % 4 === 2) { g.fillStyle = '#5b5f62'; g.fillRect(x, y + 14, M, 30); g.fillStyle = r > .5 ? '#c9c2b4' : '#a7a196'; g.fillRect(x, y + 40, M, 20) } else { g.fillStyle = '#4c5c69'; g.fillRect(x + 9, y + 18, 46, 28); g.fillStyle = r > .6 ? '#cfc7b2' : '#6b7a86'; g.fillRect(x + 9, y + 18, 22, r * 28) } g.fillStyle = '#b4aea4'; g.fillRect(x, y + 61, M, 3); if (i % 4 === 0) g.fillRect(x, y, 2, M) }
      else { g.fillStyle = `hsl(${198 + r * 12} ${30 + r * 14}% ${46 + r * 20}%)`; g.fillRect(x + 2, y + 2, M - 4, M - 12); g.fillStyle = '#dfe5e6'; g.fillRect(x, y + M - 9, M, 7) }
    }
  });
  const nt = tex(S, g => { g.fillStyle = '#000'; g.fillRect(0, 0, S, S); for (let j = 0; j < N; j++)for (let i = 0; i < N; i++)if (lit(i, j)) { g.fillStyle = ['#ffc978', '#ffe0a8', '#ffb65c', '#dfe9ff'][(hash(i * 5 + j * 3) * 4) | 0]; kind === 2 ? g.fillRect(i * M + 3, j * M + 6, M - 6, M - 20) : g.fillRect(i * M + 18, j * M + 16, 28, 30) } });
  return new T.MeshLambertMaterial({ map: day, emissiveMap: nt, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true });
}
// ground with slots cut out above the tunnel's open approach ramps
W.cut = { value: Array.from({ length: 12 }, () => new T.Vector4(1e6, 1e6, 1e6, 1e6)) };
W.groundMat = () => { const m = new T.MeshLambertMaterial({ vertexColors: true }); m.onBeforeCompile = s => { s.uniforms.cut = W.cut; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;uniform vec4 cut[12];').replace('void main() {', 'void main() { if(abs(vW.x-1200.)<260.&&abs(vW.y-190.)<200.) for(int i=0;i<12;i++){vec2 a=cut[i].xy,b=cut[i].zw-a,p=vW-a;float t=dot(p,b)/dot(b,b);if(t>0.&&t<1.&&length(p-b*t)<5.7)discard;}').replace('#include <color_fragment>', '#include <color_fragment>\nif(vColor.r>vColor.g*1.06){vec2 q=vW/vec2(.9,.45),w=fwidth(q);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q);float fade=1.-smoothstep(.12,.5,max(w.x,w.y)),n=fract(sin(dot(floor(q),vec2(12.9,78.2)))*43758.5);float g=max(1.-smoothstep(.03,.03+w.x,min(f.x,1.-f.x)),1.-smoothstep(.05,.05+w.y,min(f.y,1.-f.y)));diffuseColor.rgb*=1.+fade*((n-.5)*.12-g*.16);}') }; return m };
W.makeMats = function () {
  const asph = tex(128, (g, s) => { g.fillStyle = '#77777a'; g.fillRect(0, 0, s, s); for (let i = 0; i < 900; i++) { const v = 110 + hash(i) * 18 | 0; g.fillStyle = `rgb(${v},${v},${v + 3})`; g.fillRect(hash(i + .3) * s, hash(i + .6) * s, 2, 2) } });
  const slab = tex(128, (g, s) => { g.fillStyle = '#c6bdad'; g.fillRect(0, 0, s, s); for (let j = 0; j < 4; j++)for (let i = 0; i < 4; i++) { const v = 190 + hash(i + j * 9) * 18 | 0; g.fillStyle = `rgb(${v},${v - 8},${v - 24})`; g.fillRect(i * 32 + 1, j * 32 + 1, 30, 30) } });
  const shop = tex(512, (g, s) => { // four generic shopfronts
    g.fillStyle = '#e9e2d5'; g.fillRect(0, 0, s, s); const cs = ['#b3322c', '#1f5c50', '#23466b', '#c98a2b'];
    for (let i = 0; i < 4; i++) { const x = i * 128; g.fillStyle = '#39434b'; g.fillRect(x + 8, 180, 112, 310); g.fillStyle = '#8fa9b5'; g.fillRect(x + 14, 190, 62, 230); g.fillStyle = '#a9bfc8'; g.fillRect(x + 82, 190, 32, 294); g.fillStyle = cs[i]; g.fillRect(x + 4, 90, 120, 74); g.fillStyle = '#fff'; g.font = '900 40px "Sofia Sans Condensed",Arial Narrow,sans-serif'; g.textAlign = 'center'; g.fillText(['Пекара', 'Кафана', 'Књиге', 'Кафа'][i], x + 64, 142) }
  });
  const pg = { polygonOffset: true, depthWrite: false };
  W.mat = {
    ground: W.groundMat(), wall: [facade(0), facade(1), facade(2)], solid: new T.MeshLambertMaterial({ vertexColors: true }),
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
  W.near = (x, z, skip, pad = 6) => { const l = grid.get(key(Math.floor(x / RC) + 100, Math.floor(z / RC) + 100)); let best = null, bd = pad, bk = 1; if (l) for (let i = 0; i < l.length; i += 2) { const e = l[i], k = l[i + 1]; if (e === skip) continue; const d = segD(x, z, e.x[k - 1], e.z[k - 1], e.x[k], e.z[k]) - e.w / 2; if (d < bd) { bd = d; best = e; bk = k } } return best && { e: best, d: bd, k: bk } };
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
  const G = new T.Group(), B = new Map(), get = (x, z, l) => { const k = ck(x, z) * 8 + l; let b = B.get(k); if (!b) { b = new Buf(); b.l = l; B.set(k, b) } return b }, LIFT = [.2, .26, .28, .23, .27], h = W.h;
  const vert = (b, x, z, l, u, v) => { b.p.push(x, h(x, z) + LIFT[l], z); b.n.push(0, 127, 0); b.u.push(u, v); return b.v++ };
  const disc = (x, z, r, l) => { const b = get(x, z, l), c = vert(b, x, z, l, x / 6, z / 6), n = 10; for (let i = 0; i < n; i++) { const a = i / n * 6.2832; vert(b, x + Math.cos(a) * r, z + Math.sin(a) * r, l, (x + Math.cos(a) * r) / 6, (z + Math.sin(a) * r) / 6) } for (let i = 0; i < n; i++)b.i.push(c, c + 1 + (i + 1) % n, c + 1 + i) };
  const quad = (x, z, dx, dz, L, w, l = 2) => { const b = get(x, z, l), v = b.v; for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) vert(b, x + dx * a * L / 2 - dz * c * w / 2, z + dz * a * L / 2 + dx * c * w / 2, l, 0, 0); b.i.push(v, v + 2, v + 1, v, v + 3, v + 2) };
  const o = {}, done = new Set();
  for (const e of W.edges) {
    if (e.cls >= 3) continue; const n = Math.max(1, Math.ceil(e.len / 11));
    const S = []; for (let i = 0; i <= n; i++)S.push(e.len * i / n); for (let i = 1; i < e.s.length - 1; i++)S.push(e.s[i]); S.sort((a, b) => a - b);
    const mx = e.x[e.x.length >> 1], mz = e.z[e.x.length >> 1], ped = e.cls === 0, inp = ped && W.isPark(mx, mz);
    const lay = ped ? [[0, inp ? 3.4 : e.w]] : [[0, e.w + 5.2], [3, e.w + .55], [1, e.w]];
    for (const [l, w] of lay) {
      const b = get(mx, mz, l); let pv = -1;
      S.forEach((s, i) => { W.at(e, s - .05, o); const ax = o.dx, az = o.dz; W.at(e, s + .05, o); let dx = ax + o.dx, dz = az + o.dz; const q = Math.hypot(dx, dz) || 1; dx /= q; dz /= q; const v = b.v; for (const k of [-1, 0, 1]) { const x = o.x - dz * k * w / 2, z = o.z + dx * k * w / 2; vert(b, x, z, l, k * w / 12, s / 6) } if (i) b.i.push(pv, pv + 1, v, pv + 1, v + 1, v, pv + 1, pv + 2, v + 1, pv + 2, v + 2, v + 1); pv = v });
      for (const nd of [e.a, e.b]) { const k = nd * 8 + l; if (done.has(k)) continue; done.add(k); const [x, z] = W.nodePos(nd); let r = w; for (const q of W.adj[nd]) if (q.cls && q.cls < 3) r = Math.max(l === 1 ? q.w : l === 3 ? q.w + .55 : q.w + 5.2, r); disc(x, z, r / 2, l) }
    }
    if (e.cls) { // lane lines, edge lines, stop lines, zebras, tram tracks, manholes
      const st = 4.5, N = Math.floor(e.len / st), busy = []; for (let i = 0; i <= N; i++) { W.at(e, i * st, o); const nr = W.near(o.x, o.z, e, 4), q = nr && nr.e.cls && nr.e.name !== e.name; busy.push(q ? (nr.d < 2.2 ? 2 : 1) : 0) } const ends = [W.adj[e.a].some(q => q.cls && q.name !== e.name), W.adj[e.b].some(q => q.cls && q.name !== e.name)]; if (ends[0]) busy[0] = busy[1] = 2; if (ends[1]) busy[N] = busy[N - 1] = 2;
      const off = (s, k, L, w, l = 2) => { W.at(e, s, o); quad(o.x - o.dz * k, o.z + o.dx * k, o.dx, o.dz, L, w, l) }, big = e.cls === 2, solid = big && !e.dual && e.w >= 11, lanes = !big ? [] : e.dual ? [0] : e.w >= 11 ? [-e.w / 4, e.w / 4] : [0], edge = e.w / 2 - .32;
      const tram = [];
      for (let i = 0; i <= N; i++) { const s = i * st, z = busy[i]; for (const t of tram) for (const g of [-.52, .52]) off(Math.min(e.len - .1, s), t + g, st + .5, .09, 4); if (z) continue; if (i % 2) for (const k of lanes) off(s, k, 2.8, .14); if (solid) { off(s, -.16, st + .1, .12); off(s, .16, st + .1, .12) } if (big) for (const k of [-1, 1]) off(s, k * edge, st + .1, .12); else if (e.w >= 6.5 && i % 3 === 0) off(s, 0, 1.7, .11); if (big && i % 11 === 5) off(s, e.w * .28, .75, .75, 4) }
      if (e.w > 6) for (const [i, d] of [...busy.keys()].flatMap(i => [[i, 1], [i, -1]])) { if (busy[i] !== 0 || !(busy[i + d] > 0) || (e.cls === 1 && hash(e.id + d) > .55)) continue; const s = i * st; if (s < 6 || s > e.len - 6) continue; for (let k = -e.w / 2 + .6; k < e.w / 2 - .2; k += 1.05) off(s, k, 3, .52); if (d === 1 || !e.dual) { W.at(e, s - d * 2.6, o); const h2 = e.dual ? 0 : e.w / 4 * d, wd = e.dual ? e.w * .92 : e.w * .46; quad(o.x - o.dz * h2, o.z + o.dx * h2, o.dx, o.dz, .4, wd) } }
    }
  }
  for (const n of W.bulbs || []) { const p = W.nodePos(n); if (!p) continue; disc(p[0], p[1], 9.4, 0); disc(p[0], p[1], 7.3, 3); disc(p[0], p[1], 7, 1) }
  const M = [W.mat.walk, W.mat.road, W.mat.paint, W.mat.curb, W.mat.rail], RO = [1, 3, 5, 2, 4]; for (const b of B.values()) { if (!b.v) continue; const m = b.mesh(M[b.l], false, b.l === 2 || b.l === 4 ? 420 : 1700); m.renderOrder = RO[b.l]; m.receiveShadow = true; G.add(m) } return G
};

// ---------- colliders
const BC = 40, bgrid = new Map(), bkey = (i, j) => (i + 300) * 1024 + j + 300;
W.addBox = (x, z, a, w, d, y0, y1) => { const c = Math.cos(a), s = Math.sin(a), o = { x, z, c, s, hw: w / 2, hd: d / 2, y0, y1 }, ex = Math.abs(c) * w / 2 + Math.abs(s) * d / 2 + 3, ez = Math.abs(s) * w / 2 + Math.abs(c) * d / 2 + 3; for (let i = Math.floor((x - ex) / BC); i <= Math.floor((x + ex) / BC); i++)for (let j = Math.floor((z - ez) / BC); j <= Math.floor((z + ez) / BC); j++) { const k = bkey(i, j); let l = bgrid.get(k); if (!l) bgrid.set(k, l = []); l.push(o) } };
// push a circle out of boxes; returns the hit normal or null
W.collide = (p, r, y) => { const l = bgrid.get(bkey(Math.floor(p.x / BC), Math.floor(p.z / BC))); let hit = null; if (l) for (const b of l) { if (y > b.y1 || y + 1.4 < b.y0) continue; const dx = p.x - b.x, dz = p.z - b.z, u = dx * b.c + dz * b.s, v = -dx * b.s + dz * b.c, px = b.hw + r - Math.abs(u), pz = b.hd + r - Math.abs(v); if (px <= 0 || pz <= 0) continue; let nx = 0, nz = 0; if (px < pz) nx = Math.sign(u) || 1; else nz = Math.sign(v) || 1; const m = Math.min(px, pz), wx = nx * b.c - nz * b.s, wz = nx * b.s + nz * b.c; p.x += wx * m; p.z += wz * m; hit = { x: wx, z: wz } } return hit };
W.inside = (x, z, y, r = 0) => { const l = bgrid.get(bkey(Math.floor(x / BC), Math.floor(z / BC))); if (l) for (const b of l) { if (y > b.y1) continue; const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.c + dz * b.s) < b.hw + r && Math.abs(-dx * b.s + dz * b.c) < b.hd + r) return true } return false };

const DT = [0xf4ecda, 0xd9cdb6, 0x8a4a36, 0x3f5a4c, 0x4a3426, 0x2b3035, 0xc2443a].map(lin), CAFE = /^(Страхињића Бана|Краља Петра|Добрачина|Господар Јевремова|Господар Јованова|Капетан Мишина|Цара Уроша|Скадарска|Скадарлија|Студентски трг|Велики трг|Господска)/;
// ---------- ordinary buildings
W.fronts = new Map(); // shopfronts: middle of the wall, direction along it, width, number of shops, first shop
W.front = (x, z, max = 2.4) => { let best = null, bd = max; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of W.fronts.get((Math.floor(x / 60) + i) * 9999 + Math.floor(z / 60) + j) || []) { const dx = x - q.x, dz = z - q.z, u = dx * q.c + dz * q.s, v = -dx * q.s + dz * q.c; if (v < -.3 || v > bd || Math.abs(u) > q.w / 2) continue; const n = Math.min(q.N - 1, Math.floor((u + q.w / 2) / q.w * q.N)); bd = v; best = { type: 'front', kind: (n + q.k) % 4, x, z, id: q.x + n } } return best };
W.buildings = function () {
  const G = new T.Group(), B = new Map(), get = (x, z, l) => { const k = ck(x, z) * 8 + l; let b = B.get(k); if (!b) { b = new Buf(); b.l = l; B.set(k, b) } return b };
  const pl = [0xe9d8b4, 0xdcc9a4, 0xd8b98a, 0xe6cfc0, 0xcfc8ba, 0xeee6d6, 0xc9b79a, 0xd9c3b0, 0xbcb8ac, 0xe3c58f].map(lin), pc = [0xd6d1c6, 0xc3c0b8, 0xdad3c2, 0xb7b6b0, 0xcbbfae].map(lin), gc = [0xffffff, 0xe6f0f2, 0xd9e6ea].map(lin), rc = [0xa3502f, 0x8f4a30, 0xb1613c, 0x7a4632, 0x6d6460].map(lin), fr = [0x8d8981, 0x9d978b, 0x7f7c77].map(lin);
  const CLR = { genex: 80, usce: 85, kula: 62, beogradjanka: 34 }, clr = W.lm.filter(l => CLR[l.id]); // sight lines to the tall landmarks
  W.blds.forEach((r, id) => {
    if (clr.some(l => Math.hypot(r[0] / 10 - l.x, r[1] / 10 - l.z) < CLR[l.id])) return;
    const x = r[0] / 10, z = r[1] / 10, a = r[2] / 1000, w = r[3] / 10, d = r[4] / 10, H = r[5] / 10, t = r[6], c = Math.cos(a), s = Math.sin(a), q = hash(id * .137), q2 = hash(id * .71 + 3);
    const X = (u, v) => x + c * u - s * v, Z = (u, v) => z + s * u + c * v, cs = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]]; let lo = 1e9, hi = -1e9; for (const [u, v] of cs) { const y = W.h(X(u, v), Z(u, v)); lo = Math.min(lo, y); hi = Math.max(hi, y) }
    const base = (lo + hi) / 2, top = base + H, y0 = lo - .6; W.addBox(x, z, a, w, d, y0, top);
    const col = t === 0 ? pl[q * 10 | 0] : t === 1 ? pc[q * 5 | 0] : gc[q * 3 | 0], mw = t === 0 ? 2.9 : t === 1 ? 3.4 : 3.2, fh = t === 0 ? 3.6 : 3.1, b = get(x, z, t), ou = (q2 * 8 | 0) / 8, ov = (q * 80 | 0) % 8 / 8, C = [col.r * 255, col.g * 255, col.b * 255];
    for (let i = 0; i < 4; i++) { const A = cs[i], D = cs[(i + 1) % 4], L = i % 2 ? d : w, nx = [0, 1, 0, -1][i], nz = [1, 0, -1, 0][i], NX = (c * nx - s * nz) * 127, NZ = (s * nx + c * nz) * 127, uu = Math.max(1, Math.round(L / mw)) / 8, v = b.v, v0 = (y0 - top) / fh / 8; b.p.push(X(...A), y0, Z(...A), X(...D), y0, Z(...D), X(...D), top, Z(...D), X(...A), top, Z(...A)); for (let k = 0; k < 4; k++) { b.n.push(NX, 0, NZ); b.c.push(...C) } b.u.push(ou, ov + v0, ou + uu, ov + v0, ou + uu, ov, ou, ov); b.i.push(v, v + 1, v + 2, v, v + 2, v + 3); b.v += 4 }
    const R = get(x, z, 3), tri = (pts, cl) => { const [A, D, E] = pts, ux = D[0] - A[0], uy = D[1] - A[1], uz = D[2] - A[2], vx = E[0] - A[0], vy = E[1] - A[1], vz = E[2] - A[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const m = Math.hypot(nx, ny, nz) || 1, v = R.v; for (const p of pts) { R.p.push(...p); R.n.push(nx / m * 127, ny / m * 127, nz / m * 127); R.c.push(cl.r * 255, cl.g * 255, cl.b * 255) } for (let k = 1; k < pts.length - 1; k++)R.i.push(v, v + k, v + k + 1); R.v += pts.length };
    const at = (u, y, v) => [X(u, v), y, Z(u, v)];
    if (t === 0 && q2 < .9) { // hipped tile roof with eaves
      const o = .5, W2 = w / 2 + o, D2 = d / 2 + o, long = w >= d, m = Math.min(W2, D2), rh = m * .55, rx = long ? Math.max(0.01, W2 - m) : .01, rz = long ? .01 : Math.max(.01, D2 - m), cl = rc[q * 47 % 5 | 0], y = top - .1, yr = top + rh;
      tri([at(-W2, y, D2), at(W2, y, D2), at(rx, yr, rz), at(-rx, yr, rz)], cl); tri([at(W2, y, D2), at(W2, y, -D2), at(rx, yr, -rz), at(rx, yr, rz)], cl); tri([at(W2, y, -D2), at(-W2, y, -D2), at(-rx, yr, -rz), at(rx, yr, -rz)], cl); tri([at(-W2, y, -D2), at(-W2, y, D2), at(-rx, yr, rz), at(-rx, yr, -rz)], cl)
    } else { const cl = fr[q * 3 | 0]; tri([at(-w / 2, top, d / 2), at(w / 2, top, d / 2), at(w / 2, top, -d / 2), at(-w / 2, top, -d / 2)], cl); if (H > 12) { const bw = Math.min(w * .3, 7), bd = d * .45, bh = 3, ox = w * (q2 - .5) * .5, k = [[-bw / 2, bd / 2], [bw / 2, bd / 2], [bw / 2, -bd / 2], [-bw / 2, -bd / 2]]; for (let i = 0; i < 4; i++) { const A = k[i], D = k[(i + 1) % 4]; tri([at(A[0] + ox, top, A[1]), at(D[0] + ox, top, D[1]), at(D[0] + ox, top + bh, D[1]), at(A[0] + ox, top + bh, A[1])], cl) } tri(k.map(p => at(p[0] + ox, top + bh, p[1])), cl) } }
    if (t < 2 && W.dorcol(x, z)) {
      const g = get(x, z, 5), bx = (u, y, v, bw, bh, bd, c2) => { const e = [bw / 2, bh, bd / 2], P8 = (a, b2, c3) => [X(u + a * e[0], v + c3 * e[2]), y + b2 * bh, Z(u + a * e[0], v + c3 * e[2])]; for (const [q3, n] of [[[[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]], [0, 0, 1]], [[[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]], [1, 0, 0]], [[[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]], [-1, 0, 0]], [[[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [0, 1, 0]], [[[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]], [0, -1, 0]]]) { const v0 = g.v; for (const k of q3) { g.p.push(...P8(...k)); g.n.push((c * n[0] - s * n[2]) * 127, n[1] * 127, (s * n[0] + c * n[2]) * 127); g.c.push(c2.r * 255, c2.g * 255, c2.b * 255) } g.i.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3); g.v += 4 } };
      const F = d / 2, tr = q2 < .5 ? DT[0] : DT[1], n = Math.max(1, Math.round(w / mw)), cw = w / n, fl = Math.round(H / fh); bx(0, top - .55, F + .12, w + .3, .5, .5, tr); if (fl > 2) bx(0, top - (fl - 1) * fh - .35, F + .06, w, .28, .3, tr); for (const u of [-w / 2 + .3, w / 2 - .3]) bx(u, y0, F + .05, .5, top - y0 - .6, .22, tr);
      const du = (Math.floor(q * 31) % n + .5) * cw - w / 2, gy = W.h(X(du, F + .3), Z(du, F + .3)) + .15; if (H < 13.5 || t) { bx(du, gy, F + .06, 1.7, 2.9, .3, tr); bx(du, gy, F + .12, 1.2, 2.5, .3, DT[2 + (q * 90 | 0) % 3]) }
      if (fl > 2) for (let j = 1; j < fl; j++) for (let i = 0; i < n; i++) { if (hash(id + i * 3.3 + (q2 < .6 ? 0 : j)) > .27) continue; const u = (i + .5) * cw - w / 2, y = top - (fl - j) * fh + .28; if (y < gy + 3.4) continue; bx(u, y, F + .55, 2.1, .16, 1.1, tr); bx(u, y + .16, F + 1.06, 2.1, .85, .06, DT[5]); for (const a2 of [-1, 1]) bx(u + a2 * 1.02, y + .16, F + .55, .06, .85, 1.05, DT[5]); if (hash(i + j * 7 + id) > .5) bx(u - .5, y + .95, F + 1.02, .7, .28, .28, DT[6]) }
      if (t === 0) for (const a2 of [-.28, .3]) if (hash(id * 3 + a2) > .35) bx(w * a2, top + .8, -d * .12, .8, Math.min(w, d) * .2 + 1.2, .6, DT[2])
    }
    if (t < 2 && H > 13 && (W.zone(x, z) === 'old')) { const g = get(x, z, 4), f = d / 2 + .12, n = Math.max(1, Math.round(w / 5)) / 4, v = g.v, yb = Math.min(W.h(X(-w / 2, f), Z(-w / 2, f)), W.h(X(w / 2, f), Z(w / 2, f))), k = (q * 40 | 0) % 4 / 4; { const N = Math.round(n * 4), key = Math.floor(x / 60) * 9999 + Math.floor(z / 60); let L = W.fronts.get(key); if (!L) W.fronts.set(key, L = []); L.push({ x: X(0, f), z: Z(0, f), c, s, w, N, k: Math.round(k * 4) }) } g.p.push(X(-w / 2, f), yb, Z(-w / 2, f), X(w / 2, f), yb, Z(w / 2, f), X(w / 2, f), yb + 4.6, Z(w / 2, f), X(-w / 2, f), yb + 4.6, Z(-w / 2, f)); for (let i = 0; i < 4; i++)g.n.push(-s * 127, 0, c * 127); g.u.push(k, 0, k + n, 0, k + n, 1, k, 1); g.i.push(v, v + 1, v + 2, v, v + 2, v + 3); g.v += 4 }
  });
  const M = [...W.mat.wall, W.mat.solid, W.mat.shop]; for (const b of B.values()) { const m = b.mesh(b.l === 5 ? W.mat.solid : M[b.l], b.l !== 4, b.l === 5 ? 520 : b.l === 4 ? 450 : MOBILE ? 2200 : 6000); m.castShadow = b.l < 4; m.receiveShadow = true; G.add(m) } delete W.blds; return G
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
    const top = new Buf(), side = new Buf(), col = lin(id === 'ada' ? 0xe8e8e4 : id === 'gazela' ? 0x9fa6a4 : 0x7e9484), C = [col.r * 255, col.g * 255, col.b * 255]; const st = [];
    for (let i = 0; i <= N; i++) { const t = i / N * L; W.at(e, clamp(t, .1, L - .1), o); st.push([o.x, Y[i], o.z, -o.dz, o.dx, t]) }
    const face = (B, a, b2, c, d, uv) => { const ux = b2[0] - a[0], uy = b2[1] - a[1], uz = b2[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, m = Math.hypot(nx, ny, nz) || 1, v = B.v; for (const q of [a, b2, c, d]) { B.p.push(...q); B.n.push(nx / m * 127, ny / m * 127, nz / m * 127); B.c.push(...C) } if (uv) B.u.push(...uv); B.i.push(v, v + 1, v + 2, v, v + 2, v + 3); B.v += 4 };
    for (let i = 0; i < N; i++) {
      const A = st[i], D = st[i + 1], pt = (S, k, dy) => [S[0] + S[3] * k, S[1] + dy, S[2] + S[4] * k], h = w / 2;
      face(top, pt(A, -h, 0), pt(A, h, 0), pt(D, h, 0), pt(D, -h, 0), [0, A[5] / 6, w / 6, A[5] / 6, w / 6, D[5] / 6, 0, D[5] / 6]);
      const mx = (A[0] + D[0]) / 2, mz = (A[2] + D[2]) / 2, my = (A[1] + D[1]) / 2, clr = my - W.h(mx, mz), low = clr < 4.6, par = clr > .5 ? 1 : .02; let dk = id === 'gazela' ? 2.4 + Math.abs(i / N - .5) * 4 : 2.6; if (low) dk = 0; for (const sg of [1, -1]) for (const S of low ? [A, D] : []) dk = Math.max(dk, S[1] - W.h(S[0] + S[3] * sg * h, S[2] + S[4] * sg * h) + 1.2); if (low && clr > .5) for (const sg of [1, -1]) W.addBox(mx + A[3] * sg * h, mz + A[4] * sg * h, Math.atan2(D[2] - A[2], D[0] - A[0]), Math.hypot(D[0] - A[0], D[2] - A[2]) + .3, .5, my - clr - 3, my + .95); for (const sg of [1, -1]) { const q = sg * h; const f = (a, b, c, d) => sg > 0 ? face(side, a, b, c, d) : face(side, b, a, d, c); f(pt(D, q, -dk), pt(A, q, -dk), pt(A, q, par), pt(D, q, par)); f(pt(A, q - sg * .3, 0), pt(D, q - sg * .3, 0), pt(D, q - sg * .3, par), pt(A, q - sg * .3, par)); f(pt(A, q - sg * .3, par), pt(D, q - sg * .3, par), pt(D, q, par), pt(A, q, par)) }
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
    G.add(m.mesh()); return b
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
  G.add(m.mesh(), li.mesh(new T.MeshBasicMaterial({ vertexColors: true }))); return G
};

// ---------- street props, generated per 160 m cell when the player comes near
const cells = new Map(), PC = 160;
W.props = function (ci, cj) {
  const k = ci * 9999 + cj; let c = cells.get(k); if (c) return c; c = { trees: [], lamps: [], cars: [], bins: [], benches: [], stops: [], cafes: [] }; cells.set(k, c); const x0 = ci * PC, z0 = cj * PC, o = {}, own = (x, z) => Math.floor(x / PC) === ci && Math.floor(z / PC) === cj, seen = new Set();
  for (const e of W.edges) { if (e.cls >= 3 || e.len < 14) continue; if (e.bb === undefined) { let a = 1e9, b = 1e9, c2 = -1e9, d = -1e9; for (let i = 0; i < e.x.length; i++) { a = Math.min(a, e.x[i]); b = Math.min(b, e.z[i]); c2 = Math.max(c2, e.x[i]); d = Math.max(d, e.z[i]) } e.bb = [a, b, c2, d] } const q = e.bb; if (q[0] > x0 + PC + 9 || q[2] < x0 - 9 || q[1] > z0 + PC + 9 || q[3] < z0 - 9) continue; seen.add(e) }
  for (const e of seen) {
    const st = e.cls === 2 ? 13 : e.cls ? 7.5 : 16; let n = 0; for (let s = 9; s < e.len - 8; s += st, n++) for (const sg of [1, -1]) {
      const r = hash(e.id * 1.7 + s * .31 + sg); W.at(e, s, o); const dor = e.cls < 2 && e.name && W.dorcol(o.x, o.z); if (CAFE.test(e.name) && hash(e.id + s * 1.3 + sg * 5) < .55) { const k = (e.cls ? e.w / 2 + 2.05 : Math.max(1.6, e.w / 2 - .6)) * sg, x = o.x - o.dz * k, z = o.z + o.dx * k; if (own(x, z) && !W.inside(x, z, W.h(x, z), .7) && W.asphalt(x, z) > .9) c.cafes.push({ x, z, a: r * 6, r }) }
      if (dor && e.cls === 1 && r > .42) { const k = (e.w / 2 + 1.9) * sg, x = o.x - o.dz * k, z = o.z + o.dx * k; if (own(x, z) && W.asphalt(x, z) > .4 && !W.inside(x, z, W.h(x, z), .5)) { if (n % 4 === (sg > 0 ? 0 : 2)) c.lamps.push({ x, z, a: Math.atan2(o.dz * sg, -o.dx * sg) + Math.PI / 2 }); else if (r > .88) c.trees.push({ x, z, s: .5 + r * .3, r }) } }
      if (e.cls === 1) {
        if (r > .12 || !e.name) continue; const k = (e.w / 2 + 1.1) * sg, x = o.x - o.dz * k, z = o.z + o.dx * k; if (!own(x, z)) continue; const nr = W.near(x, z, e, 3); if (nr) continue; if (W.inside(x, z, W.h(x, z), 1)) continue; if (W.lm.some(l => l.id === 'sremca9' && Math.hypot(l.x - x, l.z - z) < 15)) continue; c.cars.push({ x, z, a: Math.atan2(-o.dx * -sg, -o.dz * -sg), c: hash(r * 99) })
      } else { const k = (e.w / 2 + (e.cls ? 1.7 : .6)) * sg, x = o.x - o.dz * k, z = o.z + o.dx * k; if (!own(x, z)) continue; if (e.cls === 0 && W.isPark(x, z) && r > .5) continue; const nr = W.near(x, z, e, 1.2); if (nr || W.shore(x, z) < 6 || W.inside(x, z, W.h(x, z), 1.2)) continue; const br = W.onBridge(x, z); if (br) continue; const fa = Math.atan2(o.dz * sg, -o.dx * sg) + Math.PI / 2; if ((n + (sg > 0)) % 3 === 0) { c.lamps.push({ x, z, a: fa }); if (r < .55) c.bins.push({ x: x + o.dx * 1.1, z: z + o.dz * 1.1, a: fa }); if (r > .3 && r < .8) c.benches.push({ x: x + o.dx * 4, z: z + o.dz * 4, a: fa }) } else if (e.cls === 2 && e.w > 8.4 && sg > 0 && r > .9 && e.len > 60) c.stops.push({ x: x - o.dz * .7, z: z + o.dx * .7, a: fa }); else if (e.cls && r < .24) c.trees.push({ x, z, s: .75 + r * .5, r }) }
    }
  }
  for (let i = 0; i < 90; i++) { const r = hash(k * .013 + i * 1.37), x = x0 + hash(i + k * .7) * PC, z = z0 + r * PC; if (W.shore(x, z) < 14) continue; const pk = W.isPark(x, z), zn = W.zone(x, z); if (!pk && !(zn === 'nbg' && i < 18) && !(zn === 'villa' && i < 34) && !(zn === 'zemun' && i < 12) && !(zn === 'old' && i < 11)) continue; if (W.near(x, z, null, 4.6) || W.onBridge(x, z) || W.inside(x, z, W.h(x, z), 3)) continue; if (W.keepClear.some(q => Math.hypot(x - q[0], z - q[1]) < q[2])) continue; c.trees.push({ x, z, s: .8 + hash(r * 77) * .8, r: hash(r * 31) }) }
  return c
};
W.PC = PC;
