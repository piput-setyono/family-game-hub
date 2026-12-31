// Dunia besar dipotong menjadi petak. Petak yang jauh dari pemain tidak digambar, jadi sirkuit 10 km seringan sirkuit pendek.
import { BufferGeometry, Float32BufferAttribute, Mesh } from "../../vendor/three.js";

const key = (x, z, size) => `${Math.floor(x / size)}:${Math.floor(z / size)}`, middle = (k, size) => k.split(":").map((v) => (Number(v) + 0.5) * size);
export class Tiles {
  /** size 0 = tidak dipotong (sirkuit pendek). */
  constructor(size) { this.size = size; this.list = []; }
  /** Mengelompokkan benda { x, z } per petak. */
  split(items) { if (!this.size) return items.length ? [items] : []; const by = new Map(); for (const it of items) { const k = key(it.x, it.z, this.size); (by.get(k) ?? by.set(k, []).get(k)).push(it); } return [...by.values()]; }
  /** Mendaftarkan mesh yang berisi benda-benda di sekitar (x, z). */
  watch(mesh, x, z) { if (!this.size) return mesh; const [cx, cz] = middle(key(x, z, this.size), this.size); this.list.push({ mesh, cx, cz }); return mesh; }
  /** Segitiga lepas (pos, nor, col) menjadi satu mesh per petak. */
  build(pos, nor, col, material, tag) {
    this.drop(tag); const make = (P, N, C) => { const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(P, 3)); if (N) g.setAttribute("normal", new Float32BufferAttribute(N, 3)); else g.computeVertexNormals(); g.setAttribute("color", new Float32BufferAttribute(C, 3)); const m = new Mesh(g, material); m.receiveShadow = true; m.userData.tag = tag; return m; };
    if (!this.size) { const m = make(pos, nor, col); this.list.push({ mesh: m }); return [m]; }
    const by = new Map(), out = []; for (let i = 0; i < pos.length; i += 9) { const k = key(pos[i], pos[i + 2], this.size); (by.get(k) ?? by.set(k, []).get(k)).push(i); }
    for (const [k, at] of by) { const pick = (a) => { const o = new Float32Array(at.length * 9); at.forEach((i, j) => { for (let q = 0; q < 9; q++) o[j * 9 + q] = a[i + q]; }); return o; }, m = make(pick(pos), nor && pick(nor), pick(col)), [cx, cz] = middle(k, this.size); this.list.push({ mesh: m, cx, cz }); out.push(m); } return out;
  }
  /** Menghapus hasil build() dengan tanda yang sama. */
  drop(tag) { this.list = this.list.filter(({ mesh }) => { if (tag !== undefined && mesh.userData.tag !== tag) return true; if (mesh.userData.tag) { mesh.removeFromParent(); mesh.geometry.dispose(); } return false; }); }
  cull(x, z, far) { if (!this.size) return; const r = far + this.size * 0.71; for (const { mesh, cx, cz } of this.list) mesh.visible = cx === undefined || Math.hypot(cx - x, cz - z) < r; }
}
