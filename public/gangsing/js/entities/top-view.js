// Model gangsing dari komponennya: Bilah (bentuk keluarga), Inti, dan Kaki. Berputar, oleng saat putaran habis, dan bisa terlepas.
import { CircleGeometry, Group, Mesh, MeshBasicMaterial, MeshPhongMaterial } from "../../../vendor/three.js";
import { BLADES, CORES, FAMILIES, FEET } from "../data/parts.js";
import { emblemTexture } from "./emblem.js";
import { Solid, mix } from "./solid.js";

const TAU = 2 * Math.PI, wave = (t, n) => ((t / TAU) * n) % 1, STEEL = "#b4c0d4", DARK = "#49556f";
/** Garis luar tiap keluarga dalam jari-jari (1 = pinggir terluar). [bawah, logam di atas, banyak sisi] */
const OUTLINE = {
  naga: { n: 72, low: (t) => { const u = wave(t, 3); return 0.74 + 0.26 * (u < 0.62 ? (u / 0.62) ** 2.2 : 1 - ((u - 0.62) / 0.38) ** 0.6); }, high: (t) => { const u = wave(t + 0.35, 6); return 0.56 + 0.2 * (u < 0.7 ? u / 0.7 : (1 - u) / 0.3); } },
  serigala: { n: 64, low: (t) => { const u = wave(t, 4); return u < 0.18 ? 0.72 + 1.55 * u : u < 0.5 ? 1 - (u - 0.18) * 0.18 : 0.94 - 0.22 * ((u - 0.5) / 0.5); }, high: (t) => 0.62 + 0.16 * Math.abs(Math.sin(t * 4)) ** 3 },
  elang: { n: 72, low: (t) => { const u = wave(t, 2); return u < 0.72 ? 0.7 + 0.3 * u ** 0.55 * (1 - 0.1 * (Math.floor(u * 9) % 2)) / 0.84 ** 0.55 * 0.92 : 0.98 - 0.28 * ((u - 0.72) / 0.28); }, high: (t) => { const u = wave(t + 0.5, 4); return 0.54 + 0.22 * u; } },
  kura: { n: 48, low: (t) => 0.94 - 0.1 * Math.max(0, Math.cos(t * 6)) ** 6, high: (t) => 0.72 - 0.07 * Math.abs(Math.cos(t * 3)) },
  kumbang: { n: 72, low: (t) => { const u = wave(t, 3); return u < 0.5 ? 1 - 0.34 * Math.sin(u * 2 * Math.PI) ** 2 : 0.98 - 0.12 * Math.sin((u - 0.5) * 2 * Math.PI); }, high: (t) => { const u = wave(t + 0.6, 3); return 0.52 + 0.28 * Math.abs(Math.sin(u * Math.PI)) ** 4; } },
  feniks: { n: 80, low: (t) => { const u = wave(t, 5); return 0.72 + 0.28 * Math.sin(Math.PI * u ** 1.7) ** 0.8; }, high: (t) => { const u = wave(t + 0.3, 5); return 0.56 + 0.2 * Math.sin(Math.PI * u ** 1.5); } },
};
const R = 0.56, tone = (f, k) => (t) => R * k * f(t);
function bladeSolid(id) {
  const F = FAMILIES[BLADES[id].fam], O = OUTLINE[BLADES[id].fam], s = new Solid(), deep = mix(F.color, "#1b1440", 0.35), lite = mix(F.color, "#ffffff", 0.28);
  s.loft([{ y: 0.2, r: tone(O.low, 0.84), c: deep }, { y: 0.235, r: tone(O.low, 1), c: F.color }, { y: 0.3, r: tone(O.low, 0.985), c: lite }, { y: 0.335, r: tone(O.low, 0.88), c: F.color }, { y: 0.345, r: R * 0.52, c: F.color }], { n: O.n, base: deep });
  s.loft([{ y: 0.325, r: tone(O.high, 1.02), c: DARK }, { y: 0.375, r: tone(O.high, 1), c: STEEL }, { y: 0.4, r: tone(O.high, 0.86), c: STEEL }, { y: 0.405, r: R * 0.4, c: STEEL }], { n: O.n });
  const gem = [0, 1, 2].map((i) => (i / 3) * TAU + 0.5); for (const a of gem) { s.move(Math.sin(a) * R * 0.62, 0.39, Math.cos(a) * R * 0.62, a); s.loft([{ y: 0, r: 0.045, c: F.glow }, { y: 0.032, r: 0.028, c: F.glow }], { n: 6, cap: "#ffffff" }); } return s.move();
}
function coreSolid(id, fam) {
  const C = CORES[id], s = new Solid(), n = { berat: 8, imbang: 6, stabil: 24, balas: 5 }[C.kind], d = mix(C.color, "#1b1440", 0.4), star = C.kind === "balas" ? (t) => R * (0.4 + 0.07 * Math.cos(t * 5)) : R * 0.42;
  s.loft([{ y: 0.1, r: R * 0.36, c: d }, { y: 0.21, r: R * 0.5, c: d }], { n, base: d }); s.loft([{ y: 0.395, r: star, c: d }, { y: 0.455, r: star, c: C.color }, { y: 0.48, r: R * 0.33, c: C.color }], { n: n === 5 ? 40 : n * (n < 9 ? 1 : 1) }); s.loft([{ y: 0.47, r: R * 0.34, c: FAMILIES[fam].color }, { y: 0.49, r: R * 0.31, c: "#fffaf0" }], { n: 28, cap: "#fffaf0" }); return s;
}
function footSolid(id) {
  const f = FEET[id], s = new Solid(), d = mix(f.color, "#1b1440", 0.4), shape = { serang: [[0, 0.07], [0.03, 0.09], [0.1, 0.12]], tahan: [[0, 0.03], [0.05, 0.16], [0.1, 0.13]], awet: [[0, 0.012], [0.07, 0.05], [0.1, 0.1]], luwes: [[0, 0.045], [0.05, 0.08], [0.1, 0.11]] }[f.kind];
  s.loft([...shape.map(([y, r]) => ({ y, r, c: f.color })), { y: 0.12, r: R * 0.4, c: d }, { y: 0.16, r: R * 0.42, c: d }], { n: 14, base: "#ffffff" }); if (f.kind === "serang") for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; s.move(Math.sin(a) * 0.17, 0.06, Math.cos(a) * 0.17, a); s.box(0.05, 0.07, 0.13, f.color); } return s.move();
}
export class TopView {
  constructor(kit, { scale = 1 } = {}) {
    this.root = new Group(); this.lean = new Group(); this.spin = new Group(); this.root.add(this.lean); this.lean.add(this.spin); this.root.scale.setScalar(scale); this.angle = 0; this.tilt = 0; this.wob = Math.random() * 6; this.mat = new MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x8f9bb5 }); this.parts = {}; this.set(kit);
  }
  set(kit) {
    this.clear(); this.kit = kit; const fam = BLADES[kit.blade].fam; this.fam = fam;
    for (const [k, solid] of [["foot", footSolid(kit.foot)], ["core", coreSolid(kit.core, fam)], ["blade", bladeSolid(kit.blade)]]) { const g = new Group(), m = new Mesh(solid.geometry(), this.mat); m.castShadow = true; g.add(m); this.parts[k] = g; this.spin.add(g); }
    this.tex = emblemTexture(fam); const disc = new Mesh(new CircleGeometry(R * 0.31, 28), new MeshBasicMaterial({ map: this.tex })); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.494; this.parts.core.add(disc); this.disc = disc;
    // Cakram samar yang tampak saat berputar kencang.
    const F = FAMILIES[fam]; this.blur = new Mesh(new CircleGeometry(R * 1.02, 32), new MeshBasicMaterial({ color: F.glow, transparent: true, opacity: 0, depthWrite: false })); this.blur.rotation.x = -Math.PI / 2; this.blur.position.y = 0.31; this.lean.add(this.blur); this.fly = null;
  }
  /** p: { x, y, z, nx, nz } letak dan kemiringan lantai; spin 0..1 kecepatan putar; dir arah putar. */
  place(p, spin, dt, dir = 1, calm = false) {
    this.root.position.set(p.x, p.y, p.z); const k = Math.max(0, Math.min(1, spin)); this.angle += dir * dt * (3 + k * 34); this.spin.rotation.y = this.angle; this.wob += dt * (5 + k * 4); const lean = calm ? 0 : 0.03 + (1 - k) ** 3 * 0.34 + this.tilt;
    this.lean.rotation.set((p.nz ?? 0) + Math.cos(this.wob) * lean, 0, -(p.nx ?? 0) + Math.sin(this.wob) * lean); this.blur.material.opacity = 0.3 * k * k;
  }
  /** Terlepas: ketiga bagian terpental. */
  burst() { this.blur.visible = false; this.fly = Object.values(this.parts).map((g, i) => { const a = Math.random() * TAU; return { g, vx: Math.cos(a) * (1.6 + i), vy: 4.4 + i * 1.3, vz: Math.sin(a) * (1.6 + i), w: 5 + i * 3 }; }); }
  flyStep(dt, floor = -0.1) { if (!this.fly) return; for (const f of this.fly) { f.vy -= 13 * dt; f.g.position.x += f.vx * dt; f.g.position.y += f.vy * dt; f.g.position.z += f.vz * dt; if (f.g.position.y < floor && f.vy < 0) { f.g.position.y = floor; f.vy *= -0.35; f.vx *= 0.6; f.vz *= 0.6; f.w *= 0.5; } f.g.rotation.x += f.w * dt; f.g.rotation.z += f.w * 0.6 * dt; } }
  ghost(on) { if (this.faded === on) return; this.faded = on; this.mat.transparent = on; this.mat.opacity = on ? 0.35 : 1; this.mat.needsUpdate = true; }
  clear() { for (const k of Object.keys(this.parts)) { this.parts[k].traverse((o) => o.geometry?.dispose()); this.parts[k].removeFromParent(); } this.parts = {}; this.tex?.dispose(); this.disc?.material.dispose(); if (this.blur) { this.blur.geometry.dispose(); this.blur.material.dispose(); this.blur.removeFromParent(); } }
  destroy() { this.clear(); this.mat.dispose(); this.root.removeFromParent(); }
}
