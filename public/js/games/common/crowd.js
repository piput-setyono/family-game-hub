// Penonton tribun: tiga warna baju, melompat-lompat kecil. Dipakai Motocross dan Juara Atletik.
import { paletteMaterial } from "../../core/palette.js";
import { instances, setInstance } from "../../core/scenery.js";
import { mulberry32 } from "../../shared/track.js";

/** stands: [{ x, z, a }] letak tribun (lebar 10 m, lima baris). Mengembalikan fungsi gerak per bingkai. */
export function crowd(scene, geometry, stands) {
  const r = mulberry32(99), groups = [["#ff6f5e", "#5b3a29", "#ffd3ad"], ["#2fb9e6", "#1c2450", "#c98a5e"], ["#ffd23f", "#3a2a20", "#f3c39a"]].map(([shirt, hair, skin]) => { const mat = paletteMaterial({ shirt, hair, skin }); scene.own({ destroy: () => { mat.map.dispose(); mat.dispose(); } }); return { mat, list: [] }; });
  for (const o of stands) for (let row = 0; row < 5; row++) for (let i = 0; i < 9; i++) { if (r() < 0.48) continue; const u = -4.4 + i * 1.1 + r() * 0.3, d = -(row * 1.15 + 0.15), c = Math.cos(o.a), s = Math.sin(o.a); groups[Math.floor(r() * 3)].list.push({ x: o.x + u * c + d * s, y: (o.y ?? 0) + 0.85 + row * 0.7, z: o.z - u * s + d * c, a: o.a, ph: r() * 6, s: 1 }); }
  for (const g of groups) { g.mesh = scene.add(instances(geometry, g.mat, g.list, { dynamic: true })); } let turn = 0;
  return (t, joy = 0.4) => { const g = groups[turn = (turn + 1) % 3]; g.list.forEach((p, i) => setInstance(g.mesh, i, { ...p, y: p.y + Math.max(0, Math.sin(t * 6 + p.ph)) * 0.16 * joy })); g.mesh.instanceMatrix.needsUpdate = true; };
}
