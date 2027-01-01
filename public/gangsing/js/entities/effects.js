// Animasi jurus tiap Roh (makin ramai tiap evolusi) dan efek menang dari toko hiasan.
import { BoxGeometry, Color, CylinderGeometry, DoubleSide, InstancedMesh, MeshBasicMaterial, Object3D } from "../../../vendor/three.js";
import { FAMILIES } from "../data/parts.js";
import { HIAS } from "../data/hias.js";

const TAU = 6.2832, out = (u) => 1 - (1 - Math.min(1, u)) ** 3, D = new Object3D(), C = new Color(); D.rotation.order = "YXZ";
/** (k, a, u) -> [sudut, jarak, tinggi, miring, lebar, panjang]; u = 0..1 umur animasi. */
const MOVE = {
  naga: (k, a, u) => [a + u * 5.5, 0.45 + u * 1, 0.2 + Math.sin(u * 3.14) * 0.75, 0.9, 1.25 * (1 - u), 1.3 * (1 - u * 0.7)],
  serigala: (k, a, u) => [a + (k % 2) * 0.25, 0.72 + (k % 3) * 0.2, 0.2 + out(u * 4) * 0.2, 0.35, 1 - u * 0.5, out(u * 5) * (u > 0.6 ? 1 - (u - 0.6) * 2.5 : 1) * (1 + (k % 3) * 0.35)],
  elang: (k, a, u) => [a * 2.4, 0.35 + (k % 3) * 0.33, 0.55 + 2.6 * (1 - out(u * 2.2)), 3.14, 0.55 * (1 - u), 2.4 * (1 - u * 0.6)],
  kura: (k, a, u) => [a + u * 0.5, 1, 0.1 + out(u * 3) * 0.28, 0.12, u > 0.7 ? (1 - u) * 3.33 : 1, (u > 0.7 ? (1 - u) * 3.33 : out(u * 4)) * (0.9 + (k % 2) * 0.35)],
  kumbang: (k, a, u) => [a - u * 7.5, 0.62 + Math.sin(u * 3.14) * 0.4, 0.4 + (k % 3) * 0.14, 1.57, 0.95 * (1 - u), 1.7 * (1 - u * 0.5)],
  feniks: (k, a, u) => [a + u * 1.4, 0.3 + u * 0.65, 0.25 + out(u) * 1.25, 0.6, Math.sin(u * 3.14) * 1.1, Math.sin(u * 3.14) * 1.6],
};
export class SoulFx {
  constructor(root) { this.root = root; this.list = []; this.cone = new CylinderGeometry(0, 0.12, 0.62, 4); this.box = new BoxGeometry(0.34, 0.62, 0.16); }
  /** at() mengembalikan { x, y, z } gangsingnya, atau null bila sudah tidak ada. */
  play(at, fam, rank = 0, ultra = false, scale = 1) {
    const F = FAMILIES[fam], n = (ultra ? 9 : 4) + rank * 3, m = new InstancedMesh(fam === "kura" ? this.box : this.cone, new MeshBasicMaterial({ transparent: true, opacity: 0.95, side: DoubleSide, depthWrite: false }), n), set = rank >= 2 ? [F.color, F.glow, F.deep] : [F.color, F.glow]; for (let k = 0; k < n; k++) m.setColorAt(k, C.set(set[k % set.length])); m.frustumCulled = false; m.renderOrder = 7; this.root.add(m); this.list.push({ m, n, at, fam, t: 0, long: ultra ? 1.7 : 0.95 + rank * 0.1, size: scale * (ultra ? 1.6 : 1.3) * (1 + rank * 0.12) }); this.step(this.list.at(-1), 0);
  }
  step(q, dt) { q.t += dt; const u = q.t / q.long, p = q.at(); if (u >= 1 || !p) return false; for (let k = 0; k < q.n; k++) { const [a, r, y, tilt, w, h] = MOVE[q.fam](k, (k / q.n) * TAU, u); D.position.set(p.x + Math.sin(a) * r * q.size, p.y + y * q.size, p.z + Math.cos(a) * r * q.size); D.rotation.set(tilt, a, 0); D.scale.set(Math.max(0.001, w * q.size), Math.max(0.001, h * q.size), Math.max(0.001, w * q.size)); D.updateMatrix(); q.m.setMatrixAt(k, D.matrix); } q.m.instanceMatrix.needsUpdate = true; q.m.material.opacity = Math.min(0.95, (1 - u) * 3); return true; }
  update(dt) { this.list = this.list.filter((q) => this.step(q, dt) || (this.drop(q), false)); }
  drop(q) { q.m.removeFromParent(); q.m.material.dispose(); q.m.dispose(); }
  destroy() { for (const q of this.list) this.drop(q); this.list = []; this.cone.dispose(); this.box.dispose(); }
}
/** Efek menang di sekitar p selama beberapa detik; t = umur, dipanggil tiap frame; k = ukuran. */
export function party(sparks, id, at, t, dt, k = 1) {
  const p = { x: 0, y: 0, z: 0 }, real = sparks; sparks = { burst: (x, y, z, n, c, w) => real.burst(at.x + x * k, at.y + y * k, at.z + z * k, n, c, w * Math.sqrt(k)) };
  const E = HIAS.menang.list[id]; if (!E) return; const every = (s) => Math.floor(t / s) !== Math.floor((t - dt) / s), r = () => Math.random() - 0.5;
  if (id === "kembang" && every(0.28)) sparks.burst(p.x + r() * 2.6, p.y + 1.4 + Math.random() * 1.2, p.z + r() * 2, 20, [E.colors[Math.floor(Math.random() * 3)], "#ffffff"], 2.6);
  if (id === "bintang" && every(0.05)) sparks.burst(p.x + r() * 3.4, p.y + 2.8, p.z + r() * 2.6, 2, E.colors, 0.3);
  if (id === "sakura" && every(0.05)) { const a = t * 4; sparks.burst(p.x + Math.sin(a) * 1.1, p.y + 0.5 + (t % 1) * 1.2, p.z + Math.cos(a) * 1.1, 2, E.colors, 0.9); }
  if (id === "pusaran" && every(0.035)) for (const s of [0, 3.14]) { const a = t * 9 + s, h = (t * 1.3) % 1.9; sparks.burst(p.x + Math.sin(a) * (1 - h * 0.35), p.y + h, p.z + Math.cos(a) * (1 - h * 0.35), 1, E.colors, 0.25); }
}
