// Experimental: atmospheric scattering (aerial perspective on everything that uses fog; the sky part is in game.js).
// H key or the button switches it on/off; ?atmo=0 starts with it off. Must load right after three.js.
(() => {
  const T = THREE, A = new Float32Array(9); // sun direction, sun colour, (on, night, 0)
  A[6] = /[?&]atmo=0/.test(location.search) ? 0 : 1; window.ATM = A;
  for (const k in T.ShaderLib) T.ShaderLib[k].uniforms.atm = { value: A };
  const C = T.ShaderChunk;
  C.fog_pars_vertex = '#ifdef USE_FOG\nvarying float vFogDepth; varying vec3 vFogRay;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\nvFogDepth=-mvPosition.z; vFogRay=mvPosition.xyz*mat3(viewMatrix);\n#endif';
  C.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor; uniform vec3 atm[3]; varying float vFogDepth; varying vec3 vFogRay;
#ifdef FOG_EXP2
uniform float fogDensity;
#else
uniform float fogNear; uniform float fogFar;
#endif
#endif`;
  C.fog_fragment = `#ifdef USE_FOG
#ifdef FOG_EXP2
float fogFactor=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
#else
float fogFactor=smoothstep(fogNear,fogFar,vFogDepth);
#endif
vec3 plain=mix(gl_FragColor.rgb,fogColor,fogFactor);
#ifdef FOG_EXP2
{ float dist=length(vFogRay);
  // haze is thickest low down, by the rivers: average density along the ray with a 180 m scale height
  float a=max(cameraPosition.y,0.)/180., b=max(cameraPosition.y+vFogRay.y,0.)/180.;
  float thick=abs(b-a)<.001?exp(-a):(exp(-a)-exp(-b))/(b-a);
  float od=pow(dist*fogDensity*1.25,1.35)*(.35+.75*thick);
  vec3 f=1.-exp(-od*vec3(.72,1.,1.42)); // blue scatters most
  float mu=max(dot(vFogRay/max(dist,.001),atm[0]),0.);
  vec3 air=mix(fogColor*vec3(.86,.97,1.12),fogColor,smoothstep(.2,2.,od))+atm[1]*(pow(mu,6.)*.32+pow(mu,48.)*.25)*(1.-atm[2].y*.85);
  gl_FragColor.rgb=mix(plain,mix(gl_FragColor.rgb,air,f),atm[2].x); }
#else
gl_FragColor.rgb=plain;
#endif
#endif`;
  addEventListener('DOMContentLoaded', () => {
    const b = document.createElement('button'), label = () => b.textContent = 'Air: ' + (A[6] ? 'on' : 'off'), flip = () => { A[6] = 1 - A[6]; label(); };
    b.style.cssText = 'position:fixed;left:calc(50% + 62px);bottom:calc(6px + env(safe-area-inset-bottom,0px));z-index:5;min-height:0;height:auto;padding:4px 10px;border:0;border-radius:12px;background:#0009;color:#fff;font:12px sans-serif;opacity:.8';
    b.onclick = () => { flip(); b.blur(); }; label(); document.body.appendChild(b);
    addEventListener('keydown', e => { if (e.code === 'KeyH' && !e.repeat && !/INPUT|TEXTAREA/.test(e.target.tagName)) flip(); });
  });
})();
