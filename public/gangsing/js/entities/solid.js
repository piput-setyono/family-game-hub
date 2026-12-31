// Pembuat bentuk 3D dari cincin bersusun: gangsing, mangkuk arena, dan bangunan kampung. Satu Solid = satu mesh = satu draw call.
import { BufferGeometry, Color, Float32BufferAttribute } from "../../../vendor/three.js";

const c1 = new Color();
export class Solid {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.at = { x: 0, y: 0, z: 0, a: 0, s: 1 }; }
  /** Letak untuk bentuk-bentuk berikutnya. */
  move(x = 0, y = 0, z = 0, a = 0, s = 1) { this.at = { x, y, z, a, s }; return this; }
  tri(a, b, c, color) {
    const { x, y, z, s } = this.at, co = Math.cos(this.at.a), si = Math.sin(this.at.a), P = [a, b, c].map(([u, v, w]) => [x + (u * co + w * si) * s, y + v * s, z + (-u * si + w * co) * s]), [p, q, r] = P;
    const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); if (l < 1e-9) return;
    c1.set(color); for (const k of P) { this.pos.push(...k); this.nor.push(nx / l, ny / l, nz / l); this.col.push(c1.r, c1.g, c1.b); }
  }
  quad(a, b, c, d, color) { this.tri(a, b, c, color); this.tri(a, c, d, color); }
  /** Cincin bersusun dari bawah ke atas. rings: [{ y, r: angka | (sudut) => angka, c: warna sisi di atasnya, turn }]; cap: warna tutup atas; base: tutup bawah. */
  loft(rings, { n = 24, cap, base, inside = false } = {}) {
    const at = (q, i) => { const t = (i / n) * 2 * Math.PI, r = typeof q.r === "function" ? q.r(t, i % n) : q.r, w = t + (q.turn ?? 0); return [Math.sin(w) * r, q.y, Math.cos(w) * r]; };
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const a = at(rings[k], i), b = at(rings[k], i + 1), c = at(rings[k + 1], i + 1), d = at(rings[k + 1], i), color = typeof rings[k].c === "function" ? rings[k].c(i) : rings[k].c; if (inside) this.quad(d, c, b, a, color); else this.quad(a, b, c, d, color); }
    const lid = (q, color, up) => { for (let i = 0; i < n; i++) { const a = at(q, i), b = at(q, i + 1), o = [0, q.y, 0]; if (up) this.tri(o, a, b, color); else this.tri(o, b, a, color); } }; if (cap) lid(rings.at(-1), cap, true); if (base) lid(rings[0], base, false); return this;
  }
  box(w, h, d, color, top = color) { const x = w / 2, z = d / 2, P = [[-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z]], U = P.map(([a, , b]) => [a, h, b]); for (let i = 0; i < 4; i++) this.quad(P[i], P[(i + 1) % 4], U[(i + 1) % 4], U[i], color); this.quad(U[0], U[1], U[2], U[3], top); return this; }
  geometry() { const g = new BufferGeometry(); for (const [k, v] of [["position", this.pos], ["normal", this.nor], ["color", this.col]]) g.setAttribute(k, new Float32BufferAttribute(v, 3)); return g; }
}
/** Mencampur warna; k = 0 warna pertama, 1 warna kedua. */
export const mix = (a, b, k) => `#${new Color(a).lerp(new Color(b), k).getHexString()}`;
