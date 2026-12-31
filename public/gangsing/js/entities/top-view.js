// Model gangsing dari komponennya: Bilah (bentuk keluarga), Inti, dan Kaki. Berputar, oleng saat putaran habis, dan bisa terlepas.
import { CircleGeometry, Color, Group, Mesh, MeshBasicMaterial, MeshPhongMaterial, RingGeometry } from "../../../vendor/three.js";
import { BLADES, CORES, FAMILIES, FEET } from "../data/parts.js";
import { bladeLook, coreLook, footLook } from "./looks.js";
import { emblemTexture } from "./emblem.js";
import { Solid, mix } from "./solid.js";

const TAU = 2 * Math.PI, DARK = "#49556f", GOLD = "#ffc53d", GOLD2 = "#d9932b", c2 = new Color();
const R = 0.56, tone = (f, k) => (t) => R * k * f(t);
/** Warna satu model: warna keluarga dengan rona dan terang yang digeser. */
export const shade = (id) => { const L = bladeLook(id); return `#${c2.set(FAMILIES[BLADES[id].fam].color).offsetHSL(L.hue, 0, L.light).getHexString()}`; };
function bladeSolid(id, evo) {
  const F = FAMILIES[BLADES[id].fam], O = bladeLook(id), s = new Solid(), main = shade(id), deep = mix(main, "#1b1440", 0.35), lite = mix(main, "#ffffff", 0.28), rim = evo ? GOLD : lite, n = O.sides, STEEL = O.metal;
  s.loft([{ y: 0.2, r: tone(O.low, 0.84), c: deep }, { y: 0.235, r: tone(O.low, 1), c: main }, { y: 0.3, r: tone(O.low, 0.985), c: rim }, { y: 0.335, r: tone(O.low, 0.88), c: main }, { y: 0.345, r: R * 0.52, c: main }], { n, base: deep });
  s.loft([{ y: 0.325, r: tone(O.high, 1.02), c: DARK }, { y: 0.375, r: tone(O.high, 1), c: STEEL }, { y: 0.4, r: tone(O.high, 0.86), c: evo > 1 ? GOLD : STEEL }, { y: 0.405, r: R * 0.3, c: STEEL }], { n });
  const at = (k, m, r, y, turn = 0.5) => { const a = (k / m) * TAU + turn; s.move(Math.sin(a) * R * r, y, Math.cos(a) * R * r, a); return a; }, g = 0.045 + evo * 0.008;
  for (let k = 0; k < O.gems; k++) { at(k, O.gems, 0.62, 0.39); s.loft([{ y: 0, r: g, c: F.glow }, { y: 0.032 + evo * 0.006, r: g * 0.62, c: F.glow }], { n: 6, cap: "#ffffff" }); }
  // Tangguh: sirip emas. Hebat: lempeng zirah. Legenda: mahkota sayap yang menjulang.
  if (evo >= 1) for (let k = 0; k < 6; k++) { at(k, 6, 0.8, 0.335, 0.1); s.tri([-0.05, 0, 0.04], [0.05, 0, 0.04], [0, 0.085, 0.09], GOLD); s.tri([0.05, 0, 0.04], [0, 0, -0.07], [0, 0.085, 0.09], GOLD2); s.tri([0, 0, -0.07], [-0.05, 0, 0.04], [0, 0.085, 0.09], GOLD); }
  if (evo >= 2) for (let k = 0; k < 6; k++) { at(k, 6, 0.72, 0.36, 0.62); s.box(0.17, 0.045, 0.13, DARK, STEEL); at(k, 6, 0.72, 0.405, 0.62); s.box(0.11, 0.02, 0.08, GOLD2, F.glow); }
  if (evo >= 3) for (let k = 0; k < 3; k++) { at(k, 3, 0.66, 0.4, 0.1); const w = [[0, 0, 0.13], [0, 0, -0.13], [0.06, 0.17, -0.06], [0.03, 0.36, 0.15], [-0.02, 0.18, 0.17]]; for (const side of [1, -1]) { const q = w.map(([x, y, z]) => [x + side * 0.03, y, z]), f = side > 0 ? [[0, 1, 2], [0, 2, 3], [0, 3, 4]] : [[0, 2, 1], [0, 3, 2], [0, 4, 3]]; f.forEach((v, m) => s.tri(q[v[0]], q[v[1]], q[v[2]], m === 1 ? F.glow : GOLD)); } }
  return s.move();
}
function coreSolid(id, fam) {
  const C = CORES[id], L = coreLook(id), s = new Solid(), n = L.n, d = mix(C.color, "#1b1440", 0.4), r = (t) => R * L.r(t);
  s.loft([{ y: 0.1, r: R * 0.36, c: d }, { y: 0.21, r: R * 0.5, c: d }], { n: Math.min(n, 24), base: d }); s.loft([{ y: 0.395, r, c: d }, { y: 0.455, r, c: C.color }, { y: 0.48, r: R * 0.33, c: C.color }], { n }); if (L.ring) s.loft([{ y: 0.44, r: R * 0.47, c: "#ffffff" }, { y: 0.462, r: R * 0.44, c: "#ffffff" }], { n: 28 });
  s.loft([{ y: 0.47, r: R * 0.34, c: FAMILIES[fam].color }, { y: 0.49, r: R * 0.31, c: "#fffaf0" }], { n: 28, cap: "#fffaf0" }); return s;
}
function footSolid(id) {
  const f = FEET[id], L = footLook(id), s = new Solid(), d = mix(f.color, "#1b1440", 0.4);
  s.loft([...L.rings.map(([y, r]) => ({ y, r, c: f.color })), { y: 0.12, r: R * 0.4, c: d }, { y: 0.16, r: R * 0.42, c: d }], { n: L.n, base: "#ffffff" }); for (let i = 0; i < L.studs; i++) { const a = (i / L.studs) * TAU; s.move(Math.sin(a) * 0.17, 0.06, Math.cos(a) * 0.17, a); s.box(0.05, 0.07, f.kind === "serang" ? 0.13 : 0.07, f.color); } return s.move();
}
export class TopView {
  constructor(kit, { scale = 1, evo = 0 } = {}) {
    this.root = new Group(); this.lean = new Group(); this.spin = new Group(); this.root.add(this.lean); this.lean.add(this.spin); this.root.scale.setScalar(scale); this.angle = 0; this.tilt = 0; this.wob = Math.random() * 6; this.mat = new MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x8f9bb5 }); this.parts = {}; this.set(kit, evo);
  }
  set(kit, evo = 0) {
    this.clear(); this.kit = kit; this.evo = evo; const fam = BLADES[kit.blade].fam; this.fam = fam;
    for (const [k, solid] of [["foot", footSolid(kit.foot)], ["core", coreSolid(kit.core, fam)], ["blade", bladeSolid(kit.blade, evo)]]) { const g = new Group(), m = new Mesh(solid.geometry(), this.mat); m.castShadow = true; g.add(m); this.parts[k] = g; this.spin.add(g); }
    this.tex = emblemTexture(fam); const disc = new Mesh(new CircleGeometry(R * 0.31, 28), new MeshBasicMaterial({ map: this.tex })); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.494; this.parts.core.add(disc); this.disc = disc;
    // Cakram samar yang tampak saat berputar kencang.
    const F = FAMILIES[fam]; this.blur = new Mesh(new CircleGeometry(R * 1.02, 32), new MeshBasicMaterial({ color: F.glow, transparent: true, opacity: 0, depthWrite: false })); this.blur.rotation.x = -Math.PI / 2; this.blur.position.y = 0.31; this.lean.add(this.blur); this.fly = null;
    if (evo >= 3) { this.halo = new Mesh(new RingGeometry(R * 1.12, R * 1.24, 40), new MeshBasicMaterial({ color: F.glow, transparent: true, opacity: 0.7, depthWrite: false })); this.halo.rotation.x = -Math.PI / 2; this.halo.position.y = 0.27; this.lean.add(this.halo); }
  }
  /** p: { x, y, z, nx, nz } letak dan kemiringan lantai; spin 0..1 kecepatan putar; dir arah putar. */
  place(p, spin, dt, dir = 1, calm = false) {
    this.root.position.set(p.x, p.y, p.z); const k = Math.max(0, Math.min(1, spin)); this.angle += dir * dt * (3 + k * 34); this.spin.rotation.y = this.angle; this.wob += dt * (5 + k * 4); const lean = calm ? 0 : 0.03 + (1 - k) ** 3 * 0.34 + this.tilt;
    this.lean.rotation.set((p.nz ?? 0) + Math.cos(this.wob) * lean, 0, -(p.nx ?? 0) + Math.sin(this.wob) * lean); this.blur.material.opacity = 0.3 * k * k; if (this.halo) this.halo.material.opacity = 0.45 + 0.25 * Math.sin(this.wob * 0.6);
  }
  /** Terlepas: ketiga bagian terpental. */
  burst() { this.blur.visible = false; if (this.halo) this.halo.visible = false; this.fly = Object.values(this.parts).map((g, i) => { const a = Math.random() * TAU; return { g, vx: Math.cos(a) * (1.6 + i), vy: 4.4 + i * 1.3, vz: Math.sin(a) * (1.6 + i), w: 5 + i * 3 }; }); }
  flyStep(dt, floor = -0.1) { if (!this.fly) return; for (const f of this.fly) { f.vy -= 13 * dt; f.g.position.x += f.vx * dt; f.g.position.y += f.vy * dt; f.g.position.z += f.vz * dt; if (f.g.position.y < floor && f.vy < 0) { f.g.position.y = floor; f.vy *= -0.35; f.vx *= 0.6; f.vz *= 0.6; f.w *= 0.5; } f.g.rotation.x += f.w * dt; f.g.rotation.z += f.w * 0.6 * dt; } }
  ghost(on) { if (this.faded === on) return; this.faded = on; this.mat.transparent = on; this.mat.opacity = on ? 0.35 : 1; this.mat.needsUpdate = true; }
  clear() { for (const k of Object.keys(this.parts)) { this.parts[k].traverse((o) => o.geometry?.dispose()); this.parts[k].removeFromParent(); } this.parts = {}; this.tex?.dispose(); this.disc?.material.dispose(); for (const m of [this.blur, this.halo]) if (m) { m.geometry.dispose(); m.material.dispose(); m.removeFromParent(); } this.halo = null; }
  destroy() { this.clear(); this.mat.dispose(); this.root.removeFromParent(); }
}
