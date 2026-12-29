// Kulit hewan: satu material dengan gradasi, bayangan lekukan, tekstur halus, kilau tepi, dan (bentuk dewasa) corak elemen serta sifat yang sesekali menyala.
// Data per titik dari Blender: color = (gelap di lekukan, dekat ujung helai, lambaian), _mix = campuran warna kulit (skin, hair, accent, 1-white).
import { BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial, AdditiveBlending } from "../../../vendor/three.js";
import { paletteMaterial } from "../../../js/core/palette.js";

/** Tekstur kulit: 0 bulu, 1 sisik, 2 batu, 3 bulu burung yang halus. tip = warna ujung lidah api, tanduk, dan jumbai. */
const COAT = { fire: { grain: 0, tip: "#ffe25a" }, water: { grain: 1, tip: "#d9fbff" }, nature: { grain: 0, tip: "#d8f27a" }, electric: { grain: 0, tip: "#fff9c4" }, earth: { grain: 2, tip: "#ffe0a0" }, wind: { grain: 3, tip: "#ffffff" } };
export const ELEMENT_FX = { fire: { id: 0, color: "#ff9a2e" }, water: { id: 1, color: "#6fe8ff" }, nature: { id: 2, color: "#b6ff5c" }, electric: { id: 3, color: "#fff27a" }, earth: { id: 4, color: "#ffc04a" }, wind: { id: 5, color: "#d6fbff" } };
/** Lambang sifat di kulit: nyala, bintang, bulan, perisai, berlian, hati. */
export const TRAIT_FX = { pemberani: 0, ceria: 1, tenang: 2, tangguh: 3, anggun: 4, penyayang: 5 };
/** Corak bergantian: elemen, jeda, sifat, jeda. Hasil: [elemen, sifat], masing-masing 0-1. */
export const FX_CYCLE = 12;
export function fxAt(t) { const q = ((t % FX_CYCLE) + FX_CYCLE) % FX_CYCLE, wave = (from, long) => { const k = (q - from) / long; return k <= 0 || k >= 1 ? 0 : Math.min(1, Math.sin(k * Math.PI) * 1.7); }; return [wave(1, 4), wave(7, 4)]; }

const NOISE = `
float hash3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const HEAD = `
uniform float uTime, uGrain, uTall, uTipOn; uniform vec3 uTip; varying vec3 vPet, vPetN, vTone; varying vec4 vMix;
#ifdef PET_FX
uniform float uFx, uSign, uElement, uTrait; uniform vec3 uFxColor, uSignColor;
#endif
${NOISE}
vec3 swatch(float i){ return texture2D(map, vec2((i + .5) / 16., .5)).rgb; }
float scaleRow(vec2 p){ p *= vec2(17., 21.); float r = floor(p.y); vec2 f = vec2(fract(p.x + mod(r, 2.) * .5) - .5, fract(p.y)); return smoothstep(.62, .35, length(vec2(f.x * 1.05, f.y - .55))); }
#ifdef PET_FX
float ridge(vec3 p, float k){ return pow(1. - abs(2. * noise3(p) - 1.), k); }
float element(vec3 p){
  if (uElement < .5) return ridge(p * vec3(5., 4., 5.) - vec3(0., uTime * .9, 0.), 7.) * .95;
  if (uElement < 1.5) return ridge(p * 5. + vec3(sin(uTime * .9), uTime * .5, cos(uTime * .7)), 9.) * .75 + ridge(p * 8. - vec3(uTime * .6, 0., 0.), 13.) * .4;
  if (uElement < 2.5) return ridge(p * vec3(6., 3.4, 6.), 11.) * smoothstep(0., .35, fract(uTime * .22) * uTall * 1.7 - p.y) * 1.3;
  if (uElement < 3.5) return ridge(p * vec3(6., 4.5, 6.) + floor(uTime * 9.) * 3.7, 22.) * 1.7 * step(.25, fract(uTime * 2.3 + noise3(p * 2.)));
  if (uElement < 4.5) return ridge(p * 3.6, 15.) * (.75 + .5 * sin(uTime * 2.4 - p.y * 4.));
  return pow(.5 + .5 * sin(p.y * 17. + noise3(p * 3.) * 9. + p.z * 5. - uTime * 4.), 9.) * smoothstep(.3, .7, noise3(p * 2.4 + uTime * .3));
}
float sign2(vec2 p){
  float r = length(p);
  if (uTrait < .5) { p.y += .06; float w = .2 * smoothstep(.36, -.22, p.y) * smoothstep(-.3, -.12, p.y) + .02; return smoothstep(.03, 0., abs(p.x + .06 * sin(p.y * 9.)) - w) * step(p.y, .36) * step(-.3, p.y); }
  if (uTrait < 1.5) { float a = abs(mod(atan(p.x, p.y) + .6283, 1.2566) - .6283) / .6283; return smoothstep(.02, 0., r - mix(.37, .16, a)); }
  if (uTrait < 2.5) return smoothstep(.28, .25, r) * smoothstep(.2, .23, length(p - vec2(.13, .06)));
  if (uTrait < 3.5) { vec2 q = abs(p); float d = max(q.x * .866 + q.y * .5, q.y); return smoothstep(.3, .27, d) * (1. - .75 * smoothstep(.21, .18, d) * smoothstep(.1, .13, d)); }
  if (uTrait < 4.5) { float d = abs(p.x) * 1.35 + abs(p.y); return smoothstep(.33, .3, d) * (.65 + .35 * step(0., p.x * p.y)); }
  p.y -= .04; p.x = abs(p.x); return smoothstep(.02, 0., length(vec2(p.x, p.y - sqrt(p.x) * .32)) - .21);
}
float signs(vec3 p, vec3 n){ vec2 q = (abs(n.x) > .45 ? p.zy : p.xy) * 3.9, c = floor(q); float h = hash3(vec3(c, 3.)), k = .5 + .5 * sin(uTime * 2. + h * 6.28); return step(.42, h) * sign2((fract(q) - .5) / (.72 + .35 * k)) * (.55 + .45 * k); }
#endif
`;
const COLOR = `
float slot = floor(vMapUv.x * 16.), eye = step(6.5, slot) * step(slot, 9.5), meat = min(1., vMix.x + vMix.y + vMix.z + 1. - vMix.w); vec3 coat = diffuseColor.rgb;
if (meat > .002) coat = coat * (1. - meat) + swatch(0.) * vMix.x + swatch(1.) * vMix.y + swatch(5.) * vMix.z + swatch(6.) * (1. - vMix.w);
if (eye < .5) {
  float hair = noise3(vPet * vec3(58., 17., 40.)), soft = noise3(vPet * 6.);
  if (uGrain < .5) coat *= .9 + .2 * hair + .08 * soft; else if (uGrain < 1.5) { float s = mix(scaleRow(vPet.xy), scaleRow(vPet.zy), smoothstep(.35, .75, abs(vPetN.x))); coat *= .86 + .13 * s + .1 * soft; }
  else if (uGrain < 2.5) coat *= .8 + .26 * noise3(vPet * 13.) + .14 * soft - .2 * pow(1. - abs(2. * noise3(vPet * 5.5) - 1.), 14.); else coat *= .95 + .07 * hair + .05 * soft;
  float hot = (slot == 5. || slot == 15. || slot == 10.) ? step(.25, vTone.z) : (slot == 12. || slot == 13.) ? .8 * step(.45, uTipOn) * step(uTipOn, .7) : 0.; coat = mix(coat, uTip, hot * smoothstep(uTipOn > .7 ? .3 : .55, 1., vTone.y) * uTipOn); coat *= mix(1., .82 + .34 * vTone.y, step(.001, vTone.z));
  coat *= .88 + .16 * smoothstep(0., uTall * .75, vPet.y); coat *= mix(vec3(1.), vec3(.5, .4, .52), vTone.x * .85);
}
diffuseColor.rgb = coat;`;
const GLOW = `
float facing = saturate(dot(normal, normalize(vViewPosition))), rim = pow(1. - facing, 3.) * (1. - eye);
totalEmissiveRadiance += rim * (coat * .55 + .16) * (.55 + .45 * normal.y) * (1. - vTone.x * .7);
if (slot == 15. || (uGrain > 1.5 && slot == 10.)) totalEmissiveRadiance += coat * (.16 + .5 * pow(facing, 6.) * .4);
#ifdef PET_FX
if (eye < .5) { float e = uFx * clamp(element(vPet), 0., 1.5), s = uSign * signs(vPet, vPetN); diffuseColor.rgb = mix(diffuseColor.rgb, uFxColor, min(.75, e * .7)); diffuseColor.rgb = mix(diffuseColor.rgb, uSignColor, s * .85); totalEmissiveRadiance += uFxColor * (e * .5 + rim * (.3 + .8 * uFx)) + uSignColor * (s * .6 + rim * uSign * .9); }
#endif
`;
/** pet = null untuk monster hutan: tekstur dan kilau yang sama tanpa corak. */
export function petMaterial(colors, { element = "nature", tall = 1.4, ultimate = false, trait = null, traitColor = null, tint = false, grain = null } = {}) {
  const m = paletteMaterial(colors), c = COAT[element], u = (m.pet = { uTime: { value: 0 }, uGrain: { value: grain ?? c.grain }, uTall: { value: tall }, uTip: { value: new Color((tint && traitColor) || c.tip) }, uTipOn: { value: tint && traitColor ? 0.62 : 0.72 }, uFx: { value: 0 }, uSign: { value: 0 }, uElement: { value: ELEMENT_FX[element].id }, uTrait: { value: TRAIT_FX[trait] ?? 0 }, uFxColor: { value: new Color(ELEMENT_FX[element].color) }, uSignColor: { value: new Color(traitColor ?? "#ffffff") } });
  m.defines = { ...m.defines, ...(ultimate ? { PET_FX: 1 } : {}) }; m.customProgramCacheKey = () => `pet${ultimate ? 1 : 0}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nattribute vec4 color; attribute vec4 _mix; uniform float uTime; varying vec3 vPet, vPetN, vTone; varying vec4 vMix;`).replace("#include <begin_vertex>", `#include <begin_vertex>\nvPet = position; vPetN = normal; vTone = color.xyz; vMix = _mix; transformed += vec3(sin(uTime * 3.1 + position.y * 5. + position.x * 4.), sin(uTime * 4.3 + position.z * 6.) * .5, cos(uTime * 2.7 + position.y * 4.)) * color.y * color.y * color.z * .035;`);
    s.fragmentShader = s.fragmentShader.replace("#include <map_pars_fragment>", `#include <map_pars_fragment>\n${HEAD}`).replace("#include <map_fragment>", `#include <map_fragment>\n${COLOR}`).replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${GLOW}`);
  };
  return m;
}

/** Perisai kristal air: palet yang sama, tetapi tembus pandang dan mengilap. */
export function glassMaterial(colors) { const m = paletteMaterial(colors, { glossy: true }); m.transparent = true; m.opacity = 0.62; m.depthWrite = false; m.shininess = 90; m.emissive = new Color(colors.glass ?? "#8fe4ff").multiplyScalar(0.22); return m; }
/** Butiran elemen di sekitar hewan dewasa: bara, tetes air, daun, percik listrik, kerikil, dan pusaran angin. Satu draw call. */
export function petAura(element, tall) {
  const n = 18, g = new BufferGeometry(), seed = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) seed[i] = Math.random(); g.setAttribute("position", new BufferAttribute(seed, 3)); const { id, color } = ELEMENT_FX[element];
  const p = new Points(g, new ShaderMaterial({ transparent: true, depthWrite: false, ...(id === 2 || id === 4 ? {} : { blending: AdditiveBlending }), uniforms: { uTime: { value: 0 }, uTall: { value: tall }, uKind: { value: id }, uColor: { value: new Color(color) }, uGain: { value: 0.4 }, uView: { value: 400 } },
    vertexShader: `uniform float uTime, uTall, uKind, uView; varying float vLife, vSeed; void main(){ float r = position.y, life = fract(uTime * (.22 + .2 * r) * (uKind == 3. ? 2.2 : 1.) + position.x), a = position.z * 6.283 + (uKind == 5. ? uTime * 2.2 : uKind == 1. ? uTime * .7 : sin(uTime + r * 9.) * .3), d = (.42 + .3 * r) * (uKind == 4. ? .9 : 1.) * uTall * .5 + .12; vec3 q = vec3(sin(a) * d, uTall * (.12 + .85 * (uKind == 2. ? 1. - life : life)) , cos(a) * d * 1.25); if (uKind == 4.) q.y = uTall * (.1 + .5 * r + .06 * sin(uTime * 2. + r * 9.)); if (uKind == 3.) q += (vec3(r, position.z, position.x) - .5) * .3; vLife = sin(life * 3.1416); vSeed = r * 6.283 + uTime * (uKind == 2. ? 2. : 0.); vec4 mv = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = min(64., (.075 + .05 * position.x) * projectionMatrix[1][1] * uView / max(.3, -mv.z)); }`,
    fragmentShader: `uniform float uKind, uGain, uTime; uniform vec3 uColor; varying float vLife, vSeed; void main(){ vec2 p = gl_PointCoord * 2. - 1.; p.y = -p.y; float c = cos(vSeed), s = sin(vSeed), a; if (uKind == 2. || uKind == 4.) p = mat2(c, -s, s, c) * p;
      if (uKind == 0.) a = smoothstep(1., .0, length(vec2(p.x * (1.5 + p.y), p.y))); else if (uKind == 1.) { float r = length(p); a = smoothstep(.95, .8, r) * (.35 + .65 * smoothstep(.45, .85, r)) + smoothstep(.25, .1, length(p - vec2(-.3, .35))); } else if (uKind == 2.) a = smoothstep(.06, 0., abs(p.x) - .5 * (1. - p.y * p.y)) * step(abs(p.y), 1.); else if (uKind == 3.) a = smoothstep(.24, .0, abs(p.x + (abs(fract(p.y * 1.1 + .25) - .5) - .25) * 1.5)) * step(abs(p.y), .95); else if (uKind == 4.) a = smoothstep(.04, 0., max(abs(p.x) * .9 + abs(p.y) * .5, abs(p.y)) - .6); else { float r = length(p), t = atan(p.y, p.x) / 6.283 + .5; a = smoothstep(.16, .0, abs(r - .25 - .6 * t)) * smoothstep(0., .25, t); }
      a *= vLife * uGain; if (a < .02) discard; gl_FragColor = vec4(uColor * (uKind == 4. ? .6 + .4 * p.y : 1.), a); #include <colorspace_fragment>
    }`.replace("#include", "\n#include") }));
  p.frustumCulled = false; p.renderOrder = 2; return p;
}
