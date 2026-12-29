// Topi hadiah Tanding Persahabatan: bentuk sederhana, satu draw call per topi.
import { BufferAttribute, Color, CylinderGeometry, DoubleSide, Mesh, MeshLambertMaterial, SphereGeometry } from "../../../vendor/three.js";

const paint = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3), k = new Color(); for (let i = 0; i < p.count; i++) k.set(f(p.getX(i), p.getY(i), p.getZ(i))).toArray(c, i * 3); g.setAttribute("color", new BufferAttribute(c, 3)); g.computeVertexNormals(); return g; };
const MAKE = {
  /** Pita: bola yang dijepit di tengah. */
  pita() { const g = new SphereGeometry(0.2, 14, 9), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 0.2, k = 0.22 + Math.abs(x) * 0.95; p.setXYZ(i, x * 0.23, p.getY(i) * k + 0.06, p.getZ(i) * k * 0.55); } return paint(g, (x) => (Math.abs(x) < 0.05 ? "#c81e3a" : "#ff4d5e")); },
  /** Topi pesta: kerucut bergaris. */
  topi() { return paint(new CylinderGeometry(0.004, 0.15, 0.36, 16, 6).translate(0, 0.17, 0), (x, y) => (y > 0.31 ? "#ffffff" : Math.round(y / 0.06) % 2 ? "#ffd23f" : "#7a5cff")); },
  /** Mahkota: tabung yang tepi atasnya bergerigi. */
  mahkota() { const g = new CylinderGeometry(0.17, 0.14, 0.17, 20, 2, true).translate(0, 0.075, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.12) { const t = Math.round((Math.atan2(p.getX(i), p.getZ(i)) / 6.2832) * 20); p.setY(i, Math.abs(t) % 4 === 0 ? 0.24 : Math.abs(t) % 2 ? 0.17 : 0.11); } return paint(g, (x, y) => (y < 0.01 ? "#e09a12" : y > 0.2 ? "#ff5a6e" : "#ffcf33")); },
};
export function makeHat(id) { const g = MAKE[id]?.(); if (!g) return null; const m = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), mesh = new Mesh(g, m); mesh.castShadow = true; mesh.name = "topi_hadiah"; return { id, mesh, destroy() { g.dispose(); m.dispose(); mesh.removeFromParent(); } }; }
