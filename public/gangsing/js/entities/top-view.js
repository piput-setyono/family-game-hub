// Model gangsing dari komponennya: Bilah dengan hiasannya, lambang Roh, Inti, dan Kaki. Berputar, oleng saat putaran habis, dan bisa terlepas.
import { CircleGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshPhongMaterial, RingGeometry } from "../../../vendor/three.js";
import { CORES, FAMILIES, FEET } from "../data/parts.js";
import { bladeLook, coreLook, footLook } from "./looks.js";
import { emblemTexture, gaya, trailTexture } from "./emblem.js";
import { Solid, mix } from "./solid.js";

const TAU = 2 * Math.PI, DARK = "#49556f", GOLD = "#ffc53d", GOLD2 = "#d9932b";
const R = 0.56, tone = (f, k) => (t) => R * k * f(t);
/** Hiasan di ujung tiap lekuk, supaya bentuk Bilah terlihat jelas saat pelan dan berkilat saat berputar. */
const deepen = (c) => mix(c, "#1b1440", 0.2), SLIM = { taji: 0.8, sayap: 0.72, gergaji: 0.88, kelopak: 0.78 };
function ornament(s, O, lite) {
  const P = (a, r, y) => [Math.sin(a) * R * r, y, Math.cos(a) * R * r], both = (a, b, c, color) => { s.tri(a, b, c, color); s.tri(a, c, b, color); }, dark = mix(O.metal, "#1b1440", 0.35); s.move();
  /** Taring: alas di r0 selebar w, ujung di r1 yang tergeser sweep. */
  const fang = (a, r0, r1, w, y, h, sweep, c1, c2) => { const l = P(a - w, r0, y), r = P(a + w, r0, y), m = P(a, r0 + (r1 - r0) * 0.35, y + h), t = P(a + sweep, r1, y + h * 0.25); both(l, m, t, c1); both(m, r, t, c2); both(l, r, m, c1); };
  for (const a of O.tips) {
    if (O.kind === "taji") { fang(a - 0.34, 0.5, 1.03, 0.27, 0.34, 0.13, 0.34, "#ffffff", O.metal); fang(a - 0.8, 0.5, 0.86, 0.2, 0.34, 0.1, 0.28, lite, O.color); }
    if (O.kind === "gergaji") for (const d of [0, 0.5]) fang(a - 0.04 + (d * TAU) / O.n, 0.72, 1.04, 0.13, 0.32, 0.07, 0.12, O.metal, dark);
    if (O.kind === "sayap") for (const [d, r, y, c] of [[-0.72, 0.82, 0.35, deepen(O.color)], [-0.38, 0.92, 0.37, lite], [-0.04, 1.03, 0.39, "#ffffff"]]) fang(a + d, 0.42, r, 0.3, y, 0.07, 0.12, c, mix(c, "#1b1440", 0.18));
    if (O.kind === "perisai") { const w = Math.min(0.42, 2.2 / O.n), y = 0.4; const q = [P(a - w, 0.93, 0.34), P(a + w, 0.93, 0.34), P(a + w * 0.72, 0.7, y), P(a, 0.56, y + 0.01), P(a - w * 0.72, 0.7, y)]; s.tri(q[0], q[1], q[2], O.metal); s.tri(q[0], q[2], q[4], O.metal); s.tri(q[4], q[2], q[3], lite); both(q[0], P(a, 0.98, 0.27), q[1], dark); }
    if (O.kind === "sabit") for (let i = 0; i < 8; i++) { const t = (k) => a - 0.8 + k * 0.105, din = (k) => 0.99 - 0.22 * Math.sin((k / 8) * Math.PI) ** 0.8, up = (k) => 0.34 + 0.08 * Math.sin((k / 8) * Math.PI); both(P(t(i), 1.02, 0.31), P(t(i + 1), 1.02, 0.31), P(t(i + 1), din(i + 1), up(i + 1)), O.metal); both(P(t(i), 1.02, 0.31), P(t(i + 1), din(i + 1), up(i + 1)), P(t(i), din(i), up(i)), i % 2 ? O.metal : "#ffffff"); }
  }
  if (O.kind === "kelopak") { const up = (k) => (t) => R * k * O.low(t + Math.PI / O.n); s.loft([{ y: 0.33, r: up(0.74), c: lite }, { y: 0.385, r: up(0.86), c: mix(lite, "#ffffff", 0.35) }, { y: 0.392, r: up(0.6), c: lite }], { n: O.sides }); }
}
function bladeSolid(id, evo, fam) {
  const F = FAMILIES[fam], O = bladeLook(id), s = new Solid(), main = O.color, deep = mix(main, "#1b1440", 0.35), lite = mix(main, "#ffffff", 0.28), rim = evo ? GOLD : lite, n = O.sides, STEEL = O.metal, slim = SLIM[O.kind] ?? 1;
  s.loft([{ y: 0.2, r: tone(O.low, 0.84), c: deep }, { y: 0.235, r: tone(O.low, 1), c: main }, { y: 0.3, r: tone(O.low, 0.985), c: rim }, { y: 0.335, r: tone(O.low, 0.88), c: main }, { y: 0.345, r: R * 0.52, c: main }], { n, base: deep });
  s.loft([{ y: 0.325, r: tone(O.high, 1.02 * slim), c: DARK }, { y: 0.375, r: tone(O.high, 1 * slim), c: STEEL }, { y: 0.4, r: tone(O.high, 0.86 * slim), c: evo > 1 ? GOLD : STEEL }, { y: 0.405, r: R * 0.3, c: STEEL }], { n });
  ornament(s, O, lite);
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
  /** look: angka tampilan Bilah, atau rupa lengkap (lihat gaya()). */
  set(kit, look = 0) {
    this.clear(); this.kit = kit; this.evo = gaya(look); const { form: evo, rank } = this.evo, fam = kit.soul; this.fam = fam;
    for (const [k, solid] of [["foot", footSolid(kit.foot)], ["core", coreSolid(kit.core, fam)], ["blade", bladeSolid(kit.blade, evo, fam)]]) { const g = new Group(), m = new Mesh(solid.geometry(), this.mat); m.castShadow = true; g.add(m); this.parts[k] = g; this.spin.add(g); }
    this.tex = emblemTexture(fam, { rank }); const disc = new Mesh(new CircleGeometry(R * 0.31, 28), new MeshBasicMaterial({ map: this.tex })); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.494; this.parts.core.add(disc); this.disc = disc;
    // Jejak cahaya yang muncul saat berputar kencang; polanya mengikuti bentuk Bilah.
    const F = FAMILIES[fam]; this.swirl = trailTexture(kit.blade, fam, this.evo); this.blur = new Mesh(new CircleGeometry(R * 1.3, 40), new MeshBasicMaterial({ map: this.swirl, side: DoubleSide, transparent: true, opacity: 0, depthWrite: false })); this.blur.rotation.x = -Math.PI / 2; this.blur.position.y = 0.43; this.lean.add(this.blur); this.fly = null;
    if (rank >= 2) { this.halo = new Mesh(new RingGeometry(R * 1.12, R * (rank > 2 ? 1.3 : 1.22), rank > 2 ? 8 : 40), new MeshBasicMaterial({ color: F.deep, transparent: true, opacity: 0.7, depthWrite: false })); this.halo.rotation.x = -Math.PI / 2; this.halo.position.y = 0.27; this.lean.add(this.halo); }
  }
  /** p: { x, y, z, nx, nz } letak dan kemiringan lantai; spin 0..1 kecepatan putar; dir arah putar. */
  place(p, spin, dt, dir = 1, calm = false) {
    this.root.position.set(p.x, p.y, p.z); const k = Math.max(0, Math.min(1, spin)); this.angle += dir * dt * (3 + k * 34); this.spin.rotation.y = this.angle; this.wob += dt * (5 + k * 4); const lean = calm ? 0 : 0.03 + (1 - k) ** 3 * 0.34 + this.tilt;
    this.lean.rotation.set((p.nz ?? 0) + Math.cos(this.wob) * lean, 0, -(p.nx ?? 0) + Math.sin(this.wob) * lean); this.blur.material.opacity = Math.max(0, Math.min(1, (k - 0.18) * 1.7)); this.blur.visible = !this.fly && k > 0.18; this.blur.scale.x = -dir; this.blur.rotation.z += dir * dt * (2.2 + k * 7); if (this.halo) this.halo.rotation.z += dt * 1.6; if (this.halo) this.halo.material.opacity = 0.45 + 0.25 * Math.sin(this.wob * 0.6);
  }
  /** Terlepas: ketiga bagian terpental. */
  burst() { this.blur.visible = false; if (this.halo) this.halo.visible = false; this.fly = Object.values(this.parts).map((g, i) => { const a = Math.random() * TAU; return { g, vx: Math.cos(a) * (1.6 + i), vy: 4.4 + i * 1.3, vz: Math.sin(a) * (1.6 + i), w: 5 + i * 3 }; }); }
  flyStep(dt, floor = -0.1) { if (!this.fly) return; for (const f of this.fly) { f.vy -= 13 * dt; f.g.position.x += f.vx * dt; f.g.position.y += f.vy * dt; f.g.position.z += f.vz * dt; if (f.g.position.y < floor && f.vy < 0) { f.g.position.y = floor; f.vy *= -0.35; f.vx *= 0.6; f.vz *= 0.6; f.w *= 0.5; } f.g.rotation.x += f.w * dt; f.g.rotation.z += f.w * 0.6 * dt; } }
  ghost(on) { if (this.faded === on) return; this.faded = on; this.mat.transparent = on; this.mat.opacity = on ? 0.35 : 1; this.mat.needsUpdate = true; }
  clear() { for (const k of Object.keys(this.parts)) { this.parts[k].traverse((o) => o.geometry?.dispose()); this.parts[k].removeFromParent(); } this.parts = {}; this.tex?.dispose(); this.swirl?.dispose(); this.disc?.material.dispose(); for (const m of [this.blur, this.halo]) if (m) { m.geometry.dispose(); m.material.dispose(); m.removeFromParent(); } this.halo = null; }
  destroy() { this.clear(); this.mat.dispose(); this.root.removeFromParent(); }
}
