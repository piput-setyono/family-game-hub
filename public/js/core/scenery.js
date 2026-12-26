// Pembantu dunia 3D: instancing, bayangan palsu, dan percikan. Semuanya hemat draw call.
import { BufferAttribute, BufferGeometry, CircleGeometry, Color, DynamicDrawUsage, InstancedMesh, MeshBasicMaterial, Mesh, Object3D } from "../../vendor/three.js";

const tmp = new Object3D(); tmp.rotation.order = "YXZ";
export function setInstance(mesh, i, { x, y, z, s = 1, a = 0, sy = s, tilt = 0 }) { tmp.position.set(x, y, z); tmp.rotation.set(tilt, a, 0); tmp.scale.set(s, sy, s); tmp.updateMatrix(); mesh.setMatrixAt(i, tmp.matrix); }
export function instances(geometry, material, items, { dynamic = false, cast = false } = {}) {
  const m = new InstancedMesh(geometry, material, Math.max(1, items.length)); if (dynamic) m.instanceMatrix.setUsage(DynamicDrawUsage);
  items.forEach((it, i) => setInstance(m, i, it)); m.count = items.length; m.castShadow = cast; m.computeBoundingSphere(); return m;
}
/** Bayangan bulat di tanah: pengganti bayangan realtime di HP. Satu draw call untuk semuanya. */
export class BlobShadows {
  constructor(max) { const g = new CircleGeometry(1, 18); g.rotateX(-Math.PI / 2); this.mesh = new InstancedMesh(g, new MeshBasicMaterial({ color: 0x14204a, transparent: true, opacity: 0.24, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), max); this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 1; }
  begin(from = 0) { this.n = from; }
  add(x, y, z, r) { if (this.n < this.mesh.instanceMatrix.count) setInstance(this.mesh, this.n++, { x, y: y + 0.03, z, s: r, sy: 1 }); }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
  destroy() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}
/** Percikan warna-warni dari segitiga kecil; kolam tetap, tanpa membuat objek saat bermain. */
export class Sparks {
  constructor(max = 72) {
    this.max = max; this.p = Array.from({ length: max }, () => ({ t: 0 })); this.i = 0; this.geo = new BufferGeometry(); this.geo.setAttribute("position", new BufferAttribute(new Float32Array(max * 9), 3).setUsage(DynamicDrawUsage)); this.geo.setAttribute("color", new BufferAttribute(new Float32Array(max * 9), 3));
    this.mesh = new Mesh(this.geo, new MeshBasicMaterial({ vertexColors: true, side: 2 })); this.mesh.frustumCulled = false; this.color = new Color();
  }
  burst(x, y, z, n = 12, colors = ["#ffd23f", "#ff6f5e", "#2fd3e6", "#ffffff"], power = 3.4) {
    for (let k = 0; k < n; k++) { const i = this.i++ % this.max, a = Math.random() * 6.283, q = this.p[i]; Object.assign(q, { x, y, z, vx: Math.cos(a) * power * (0.4 + Math.random()), vy: power * (0.7 + Math.random()), vz: Math.sin(a) * power * (0.4 + Math.random()), t: 0.7, s: 0.09 + Math.random() * 0.08, r: a }); this.color.set(colors[k % colors.length]); for (let v = 0; v < 3; v++) this.color.toArray(this.geo.attributes.color.array, i * 9 + v * 3); }
    this.geo.attributes.color.needsUpdate = true; this.live = true;
  }
  update(dt) {
    if (!this.live) return; const a = this.geo.attributes.position.array; this.live = false;
    this.p.forEach((q, i) => { const o = i * 9; if (q.t <= 0) return a.fill(0, o, o + 9); this.live = true; q.t -= dt; q.vy -= 9 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.r += dt * 7; const s = q.s * Math.min(1, Math.max(0, q.t) * 4); for (let v = 0; v < 3; v++) { const w = q.r + v * 2.094; a[o + v * 3] = q.x + Math.cos(w) * s; a[o + v * 3 + 1] = q.y + Math.sin(w) * s; a[o + v * 3 + 2] = q.z + Math.sin(w * 0.7) * s; } });
    this.geo.attributes.position.needsUpdate = true;
  }
  destroy() { this.geo.dispose(); this.mesh.material.dispose(); }
}
