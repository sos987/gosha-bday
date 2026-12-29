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
  };
  function toggle() { U.value = 1 - U.value; for (const [m, d] of mats) m.normalScale.set(d * U.value, d * U.value); W.mat.trim.visible = !!U.value; label(); }
  const b = document.createElement('button');
  const label = () => b.textContent = 'Relief: ' + (U.value ? 'on' : 'off');
  b.style.cssText = 'position:fixed;left:50%;bottom:calc(6px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:5;min-height:0;height:auto;padding:4px 10px;border:0;border-radius:12px;background:#0009;color:#fff;font:12px sans-serif;opacity:.8';
  b.onclick = () => { toggle(); b.blur(); }; label(); document.body.appendChild(b);
  addEventListener('keydown', e => { if (e.code === 'KeyV' && !e.repeat && !/INPUT|TEXTAREA/.test(e.target.tagName)) toggle(); });
})();
