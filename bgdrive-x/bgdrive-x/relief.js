// Experimental: procedural surface relief (normal maps made from the game's own canvas textures + noise on the ground).
// V key or the corner button switches it on/off; ?relief=0 starts with it off.
(() => {
  const T = THREE, U = { value: /[?&]relief=0/.test(location.search) ? 0 : 1 }, mats = [];
  function normalFrom(map, strength, blur) {
    const c = map.image, w = c.width, h = c.height, s = document.createElement('canvas'); s.width = w; s.height = h;
    const g = s.getContext('2d'); g.filter = `blur(${blur}px)`; g.drawImage(c, 0, 0);
    const d = g.getImageData(0, 0, w, h).data, out = g.createImageData(w, h), o = out.data, L = new Float32Array(w * h);
    for (let i = 0; i < L.length; i++) L[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const nx = -(L[y * w + (x + 1) % w] - L[y * w + (x + w - 1) % w]) * strength,
        ny = (L[(y + 1) % h * w + x] - L[(y + h - 1) % h * w + x]) * strength, l = Math.hypot(nx, ny, 1), k = (y * w + x) * 4;
      o[k] = 128 + 127 * nx / l; o[k + 1] = 128 + 127 * ny / l; o[k + 2] = 128 + 127 / l; o[k + 3] = 255;
    }
    g.filter = 'none'; g.putImageData(out, 0, 0);
    const t = new T.CanvasTexture(s); t.wrapS = map.wrapS; t.wrapT = map.wrapT; t.anisotropy = 4; return t;
  }
  // MeshLambertMaterial in three r149 has no normal maps, so use a matte Phong with the same settings.
  function phong(m) {
    const p = new T.MeshPhongMaterial({ specular: 0x000000 });
    for (const k of ['map', 'emissiveMap', 'emissiveIntensity', 'vertexColors', 'side', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'depthWrite']) p[k] = m[k];
    p.color.copy(m.color); p.emissive.copy(m.emissive); return p;
  }
  function relief(m, strength, depth, blur = 1) {
    const p = phong(m); p.normalMap = normalFrom(m.map, strength, blur); p.normalScale.set(depth * U.value, depth * U.value);
    mats.push([p, depth]); return p;
  }
  function ground(m) {
    const p = phong(m), base = m.onBeforeCompile;
    p.onBeforeCompile = s => {
      base(s); s.uniforms.uRelief = U;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float uRelief;
float rH(vec2 p){p=mod(p,289.);return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float rN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rH(i),rH(i+vec2(1,0)),f.x),mix(rH(i+vec2(0,1)),rH(i+vec2(1,1)),f.x),f.y);}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float px=max(fwidth(vW.x),fwidth(vW.y));
  float h=uRelief*((rN(vW*.35)-.5)*.55*(1.-smoothstep(.7,2.5,px))+(rN(vW*1.7)-.5)*.14*(1.-smoothstep(.15,.5,px)));
  vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);
  float det=dot(sx,r1); normal=normalize(abs(det)*normal-sign(det)*(dFdx(h)*r1+dFdy(h)*r2)); }`);
    };
    p.customProgramCacheKey = () => 'relief-ground'; return p;
  }
  // Triplanar detail: one generated texture, R = grass, G = stone/plaster grain, B = roof tiles, projected along x, y and z.
  let detail;
  function detailTex() {
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), d = g.createImageData(S, S);
    const h = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v) };
    const vn = (x, y, n) => { const u = x / S * n, v = y / S * n, i = u | 0, j = v | 0, f = u - i, q = v - j, a = (p, r) => h(p % n, r % n); return (a(i, j) * (1 - f) + a(i + 1, j) * f) * (1 - q) + (a(i, j + 1) * (1 - f) + a(i + 1, j + 1) * f) * q };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const k = (y * S + x) * 4, row = y >> 5, tx = (x + (row & 1) * 16) % S;
      d.data[k] = 255 * (.5 * vn(x, y, 12) + .3 * vn(x, y, 48) + .2 * h(x, y));
      d.data[k + 1] = 255 * (.45 * vn(x, y, 6) + .35 * vn(x, y, 24) + .2 * vn(x, y, 96));
      d.data[k + 2] = y % 32 < 5 ? 50 : tx % 32 < 3 ? 80 : 255 * (.35 + .25 * h(tx >> 5, row) + .3 * (y % 32) / 32);
      d.data[k + 3] = 255;
    }
    g.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
  }
  function triplanar(m, kind) {
    const base = m.onBeforeCompile;
    const pick = {
      ground: `float grass=smoothstep(1.,1.1,vColor.g/max(vColor.r,.001)), steep=smoothstep(.02,.09,1.-n.y);
        float gr=tri(.16,n).r, st=tri(.11,n).g; float v=mix(mix(st,gr,grass),st*.8,steep); diffuseColor.rgb*=mix(1.,.35+1.3*v,uRelief);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.25,1.02,.75),uRelief*grass*smoothstep(.5,.72,tri(.013,n).g));`,
      roof: `float tile=step(1.25,vColor.r/max(vColor.g,.001)); vec3 side=vec3(n.x,0.,n.z);
        float v=tile>.5?tri(.55,side).b:tri(.3,n).g; diffuseColor.rgb*=mix(1.,.3+1.4*v,uRelief);`,
      stone: `diffuseColor.rgb*=mix(1.,.55+.9*tri(.22,n).g,uRelief);`
    }[kind];
    m.onBeforeCompile = (s, r) => {
      base.call(m, s, r); s.uniforms.uRelief = U; s.uniforms.uDetail = { value: detail };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTp,vTn;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvTp=(modelMatrix*vec4(transformed,1.)).xyz; vTn=mat3(modelMatrix)*objectNormal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vTp,vTn; uniform sampler2D uDetail;${kind === 'ground' ? '' : 'uniform float uRelief;'}
vec4 tri(float k,vec3 n){vec3 w=pow(abs(n),vec3(4.));w/=max(w.x+w.y+w.z,1e-4);return texture2D(uDetail,vTp.zy*k)*w.x+texture2D(uDetail,vTp.xz*k)*w.y+texture2D(uDetail,vTp.xy*k)*w.z;}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 n=normalize(vTn); ${pick} }`);
    };
    m.customProgramCacheKey = () => 'tri-' + kind; return m;
  }
  const make = W.makeMats;
  W.makeMats = function () {
    make.apply(this, arguments); const M = W.mat;
    M.wall = M.wall.map(m => relief(m, 7, 1.4, 2.5));
    M.shop = relief(M.shop, 5, 1.1, 2);
    M.cobble = relief(M.cobble, 6, 1.4, 1.5);
    M.granite = relief(M.granite, 5, 1.2);
    M.walk = relief(M.walk, 5, 1.2);
    M.road = relief(M.road, 1.6, .6, 0);
    M.deck = relief(M.deck, 1.6, .6, 0);
    M.ground = ground(M.ground);
    M.trim = new T.MeshPhongMaterial({ vertexColors: true, specular: 0x000000 }); M.trim.visible = !!U.value;
    detail = detailTex(); triplanar(M.ground, 'ground'); triplanar(M.trim, 'stone');
    const matte = side => new T.MeshPhongMaterial({ vertexColors: true, specular: 0x000000, side });
    M.roof = triplanar(matte(T.FrontSide), 'roof'); M.lmS = triplanar(matte(T.DoubleSide), 'stone'); M.lmS.emissive = M.lm.emissive;
  };
  function toggle() { U.value = 1 - U.value; for (const [m, d] of mats) m.normalScale.set(d * U.value, d * U.value); W.mat.trim.visible = !!U.value; label(); }
  const b = document.createElement('button');
  const label = () => b.textContent = 'Relief: ' + (U.value ? 'on' : 'off');
  b.style.cssText = 'position:fixed;left:50%;bottom:calc(6px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:5;min-height:0;height:auto;padding:4px 10px;border:0;border-radius:12px;background:#0009;color:#fff;font:12px sans-serif;opacity:.8';
  b.onclick = () => { toggle(); b.blur(); }; label(); document.body.appendChild(b);
  addEventListener('keydown', e => { if (e.code === 'KeyV' && !e.repeat && !/INPUT|TEXTAREA/.test(e.target.tagName)) toggle(); });
})();
