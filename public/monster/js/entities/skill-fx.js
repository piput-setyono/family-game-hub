// Menggambar jurus dari data/skill-fx.js. Tiap bentuk memakai satu InstancedMesh yang hanya digambar selama ada isinya.
import { BufferGeometry, Color, CylinderGeometry, DynamicDrawUsage, Float32BufferAttribute, InstancedMesh, MeshBasicMaterial, Object3D, OctahedronGeometry, RingGeometry, SphereGeometry, TorusGeometry } from "../../../vendor/three.js";
import { SKILL_FX } from "../data/skill-fx.js";

const MAX = 34, tmp = new Object3D(), color = new Color(); tmp.rotation.order = "YXZ";
/** Bidang datar dari daftar poligon; tiap poligon dibagi menjadi segitiga dari titik tengahnya. */
function flat(...polys) {
  const pos = [], idx = []; for (const p of polys) { const o = pos.length / 3, n = p.length, cx = p.reduce((s, q) => s + q[0], 0) / n, cy = p.reduce((s, q) => s + q[1], 0) / n; pos.push(cx, cy, 0); for (const [x, y] of p) pos.push(x, y, 0); for (let i = 0; i < n; i++) idx.push(o, o + 1 + i, o + 1 + ((i + 1) % n)); }
  const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
const round = (n, f) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, r = f(a, i); return [Math.sin(a) * r, Math.cos(a) * r]; }), box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], disc = (x, y, r) => round(10, () => r).map(([a, b]) => [a + x, b + y]);
/** Sabit: tebal di tengah, runcing di kedua ujung. */
function crescent() { const pos = [], idx = [], n = 12; for (let i = 0; i <= n; i++) { const t = -1.15 + (2.3 * i) / n, w = 0.17 * (1 - (t / 1.15) ** 2); for (const r of [0.8 - w, 0.8 + w]) pos.push(Math.cos(t) * r - 0.62, Math.sin(t) * r, 0); if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); } const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g; }
/** Lidah ombak yang melengkung ke depan. */
function surf() { const pos = [], idx = [], n = 8, m = 6; for (let i = 0; i <= n; i++) { const u = i / n, t = u * 2.5; for (let j = 0; j <= m; j++) { const s = (j / m) * 2 - 1, k = 1 - 0.32 * s * s; pos.push(s * 0.75, Math.sin(Math.min(t, 1.75)) * 0.92 * k - Math.max(0, t - 1.75) * 0.3, (0.55 - Math.cos(t) * 0.6) * k); } } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j; idx.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); } const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g; }
const laid = (g) => (g.rotateX(-Math.PI / 2), g);
const SHAPES = {
  slash: crescent, wave: surf, ring: () => laid(new RingGeometry(0.86, 1, 36)), torus: () => new TorusGeometry(1, 0.075, 5, 26), bubble: () => new SphereGeometry(1, 10, 7), rock: () => new OctahedronGeometry(1, 0), gem: () => new OctahedronGeometry(1, 0), cone: () => new CylinderGeometry(0, 1, 1, 6), streak: () => new OctahedronGeometry(1, 0),
  drop: () => flat(round(14, (a) => 0.62 + 0.48 * Math.max(0, Math.cos(a)) ** 5)), star: () => flat(round(10, (_, i) => (i % 2 ? 0.42 : 1))), flake: () => flat(...[0, 1, 2].map((k) => box(-0.12, -1, 0.12, 1).map(([x, y]) => { const a = (k * Math.PI) / 3; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; }))),
  leaf: () => flat([[0, 1], [0.42, 0.35], [0.4, -0.3], [0.08, -0.75], [0.06, -1.1], [-0.06, -1.1], [-0.08, -0.75], [-0.4, -0.3], [-0.42, 0.35]]), petal: () => flat([[0, 0.8], [0.45, 0.5], [0.5, 0], [0.12, -0.8], [-0.12, -0.8], [-0.5, 0], [-0.45, 0.5]]), plus: () => flat(box(-0.32, -1, 0.32, 1), box(-1, -0.32, -0.32, 0.32), box(0.32, -0.32, 1, 0.32)),
  heart: () => flat(Array.from({ length: 22 }, (_, i) => { const t = (i / 22) * Math.PI * 2; return [Math.sin(t) ** 3, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16]; })), note: () => flat(disc(-0.32, -0.65, 0.36), box(-0.08, -0.65, 0.08, 0.95), [[0.08, 0.95], [0.62, 0.5], [0.55, 0.1], [0.08, 0.5]]), clover: () => flat(...[0, 1, 2, 3].map((k) => disc(Math.sin((k * Math.PI) / 2 + 0.785) * 0.45, Math.cos((k * Math.PI) / 2 + 0.785) * 0.45, 0.42)), box(-0.07, -1.1, 0.07, -0.2)),
  flower: () => flat(round(40, (a) => 0.62 + 0.38 * Math.abs(Math.cos(a * 2.5)))), hex: () => flat(round(6, () => 1)), shield: () => flat([[0, 1], [0.75, 0.75], [0.72, 0], [0.4, -0.65], [0, -1], [-0.4, -0.65], [-0.72, 0], [-0.75, 0.75]]), zig: () => flat([[0.1, 0.5], [0.34, 0.5], [0.1, 0.14], [-0.06, 0.12]], [[-0.06, 0.12], [0.1, 0.14], [0.3, 0.12], [0.02, -0.12], [-0.2, -0.06]], [[-0.2, -0.06], [0.02, -0.12], [-0.12, -0.5]]),
};
const CLEAR = { bubble: 0.5, wave: 0.78, hex: 0.62, ring: 0.85, shield: 0.8 };
/** Ukuran dan kejelasan sepanjang umur sebuah gambar; k berjalan 0 ke 1. Hasil [skala, skala tinggi, kejelasan]. */
const out = (k, from) => (k < from ? 1 : 1 - (k - from) / (1 - from)), quick = (k, t) => Math.min(1, k / t);
const CURVES = { pop: (k) => { const s = quick(k, 0.18) * (1 + 0.2 * Math.max(0, 1 - Math.abs(k - 0.2) * 8)); return [s, s, out(k, 0.65)]; }, solid: (k) => [1, 1, out(k, 0.82)], wide: (k) => { const s = 1 - (1 - k) ** 3; return [s, s, out(k, 0.35)]; }, swipe: (k) => [1, 0.25 + 0.75 * quick(k, 0.35), out(k, 0.4)], flash: (k) => [1 + k * 0.15, 1, k > 0.35 && k < 0.5 ? 0.25 : out(k, 0.6)], flame: (k) => [1 - k * 0.35, quick(k, 0.3) * (1 + Math.sin(k * 26) * 0.12), out(k, 0.6)], swell: (k) => { const s = Math.sin(quick(k, 0.45) * 1.57); return [0.6 + s * 0.4, s * (k > 0.75 ? 1 - (k - 0.75) * 2.4 : 1), out(k, 0.7)]; }, spike: (k) => { const s = quick(k, 0.16) * (k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1); return [1, Math.max(0.01, s), 1]; }, beat: (k) => { const s = quick(k, 0.15) * (1 + 0.14 * Math.sin(k * 20)); return [s, s, out(k, 0.75)]; } };

export class SkillFx {
  constructor(root) { this.root = root; this.pools = {}; this.yaw = 0; this.live = 0; }
  pool(shape) {
    if (this.pools[shape]) return this.pools[shape]; const g = SHAPES[shape](), mat = new MeshBasicMaterial({ transparent: true, opacity: CLEAR[shape] ?? 0.96, side: 2, depthWrite: false, fog: false }); mat.onBeforeCompile = (s) => { s.vertexShader = `attribute float fade; varying float vFade;\n${s.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\nvFade = fade;"); s.fragmentShader = `varying float vFade;\n${s.fragmentShader}`.replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.a *= vFade;"); };
    const mesh = new InstancedMesh(g, mat, MAX); mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.setColorAt(0, color.set("#ffffff")); const fade = new mesh.instanceMatrix.constructor(new Float32Array(MAX), 1); fade.setUsage(DynamicDrawUsage); g.setAttribute("fade", fade); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.visible = false; this.root.add(mesh); return (this.pools[shape] = { mesh, fade, list: [] });
  }
  add(shape, o) { const p = this.pool(shape); if (p.list.length >= MAX) p.list.shift(); p.list.push({ t: -(o.wait ?? 0), life: 0.6, color: "#ffffff", ...o }); }
  play(id, part, A, B, at = 0.3) { const r = SKILL_FX[id]?.[part]; if (!r) return; r(this, { A, B, dir: Math.atan2(B.x - A.x, B.z - A.z), at }); }
  /** Saat jurus dilepas, dan saat mengenai sasaran. A dan B adalah benda dengan x, z (dan y). */
  start(s, A, B) { this.play(s.id, "start", A, B, s.at); }
  land(s, A, B) { this.play(s.id, "land", A, B, s.at); }
  update(dt, camera) {
    if (camera) { const e = camera.matrixWorld.elements; this.yaw = Math.atan2(e[8], e[10]); } this.live = 0;
    for (const p of Object.values(this.pools)) {
      if (!p.list.length) { p.mesh.visible = false; continue; } p.list = p.list.filter((q) => (q.t += dt) < q.life); let n = 0;
      for (const q of p.list) {
        if (q.t < 0) continue; const k = q.t / q.life, [s, h, a] = (CURVES[q.curve] ?? CURVES.pop)(k), z = Array.isArray(q.size) ? q.size : [q.size, q.size, q.size]; let x, y, w;
        if (q.orbit) { const o = q.orbit, r = o.r0 + (o.r1 - o.r0) * k, t = o.a + o.turn * q.t; x = q.on.x + Math.sin(t) * r; y = (q.on.y ?? 0) + o.y + o.rise * k; w = q.on.z + Math.cos(t) * r; } else if (q.from) { x = q.from[0] + (q.to[0] - q.from[0]) * k; y = q.from[1] + (q.to[1] - q.from[1]) * k + Math.sin(k * Math.PI) * (q.arc ?? 0); w = q.from[2] + (q.to[2] - q.from[2]) * k; } else { const v = q.v ?? [0, 0, 0]; x = q.at[0] + v[0] * q.t; y = q.at[1] + v[1] * q.t - ((q.g ?? 0) * q.t * q.t) / 2; w = q.at[2] + v[2] * q.t; }
        const r = q.rot ?? [0, 0, 0], sp = q.spin ?? [0, 0, 0]; tmp.position.set(x, y, w); tmp.rotation.set(r[0] + sp[0] * q.t, (q.face ? this.yaw : q.yaw ?? 0) + r[1] + sp[1] * q.t, r[2] + sp[2] * q.t); tmp.scale.set(z[0] * s, z[1] * h, z[2] * s); tmp.updateMatrix(); p.mesh.setMatrixAt(n, tmp.matrix); p.mesh.setColorAt(n, color.set(q.color)); p.fade.array[n] = a; n++;
      }
      p.mesh.count = n; p.mesh.visible = n > 0; if (n) { this.live++; p.mesh.instanceMatrix.needsUpdate = p.mesh.instanceColor.needsUpdate = p.fade.needsUpdate = true; }
    }
  }
  destroy() { for (const p of Object.values(this.pools)) { p.mesh.removeFromParent(); p.mesh.geometry.dispose(); p.mesh.material.dispose(); p.mesh.dispose(); } this.pools = {}; }
}
