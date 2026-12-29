// Pembuat tempat jelajah (murni data): bentuk tanah, jalan setapak, tanaman, dan benda yang tidak bisa ditembus.
import { mulberry32 } from "../../../js/shared/track.js";

const smooth = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const segment = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
/** Ukuran batang tiap tanaman: [jari-jari, tinggi]. */
const TRUNK = { pohon: [0.32, 3.2], cemara: [0.3, 3.2], batu: [0.5, 0.5], jamur: [0.26, 0.6], batang: [0.75, 0.75], kristal: [0.7, 1.4], stalagmit: [0.62, 2.4], batulava: [0.7, 0.8], kering: [0.28, 2.6], pilar: [0.55, 3] };
export const TALL = ["pohon", "cemara", "stalagmit", "kering", "pilar"];

/**
 * Melengkapi satu rancangan tempat dengan fungsi tanahnya.
 * d: { id, name, icon, seed, edge, pond: { x, z, r, level, solid }, mark: { x, z, r, top, model }, start, exit, habitats, trails, spots, loot, hills: [{ x, z, h, r0, r1 }], rim, solid: [scatter…], placed: [[kind, x, z, a, s]], soft: [scatter…], extra(rnd, plants, height), posts, theme }
 */
export function makeLand(d) {
  const { edge: EDGE, pond: POND, mark: GIANT, start: START, exit: EXIT, habitats: HABITATS, trails: TRAILS, spots: SPOTS, loot: LOOT_SPOTS, rim = 3.6, hills = [] } = d;
  function height(x, z) {
    const r = Math.hypot(x, z), p = Math.hypot(x - POND.x, z - POND.z);
    let h = 0.35 * Math.sin(x * 0.17 + 1) * Math.cos(z * 0.15); h *= smooth(p, POND.r, POND.r + 5) * smooth(Math.hypot(x - GIANT.x, z - GIANT.z), 4, 9); h -= 0.82 * (1 - smooth(p, POND.r * 0.45, POND.r + 0.7));
    for (const q of hills) h += q.h * (1 - smooth(Math.hypot(x - q.x, z - q.z), q.r0, q.r1)); return h + (z > 26 && Math.abs(x) < 9 ? 0 : rim * smooth(r, 34, 46));
  }
  function trailDistance(x, z) { let best = Infinity; for (const p of TRAILS) for (let i = 1; i < p.length; i++) best = Math.min(best, segment(x, z, p[i - 1], p[i])); return best; }
  const habitatAt = (x, z) => HABITATS.find((h) => Math.hypot(h.x - x, h.z - z) < h.r) ?? null;
  function build() {
    const rnd = mulberry32(d.seed), plants = [], fixed = [...SPOTS.map(([, x, z]) => [x, z]), ...LOOT_SPOTS], put = ([kind, x, z, a, s], y = 0) => plants.push({ kind, x, z, y: height(x, z) + y, a, s });
    const free = (x, z, gap, open) => trailDistance(x, z) > (open ? 1.2 : 2.2) && Math.hypot(x - POND.x, z - POND.z) > POND.r + 1 && Math.hypot(x - GIANT.x, z - GIANT.z) > (GIANT.gap ?? 4.2) && Math.hypot(x - START.x, z - START.z) > 3.5 && !(Math.abs(x) < 3.5 && z > 28) && (open || !habitatAt(x, z)) && fixed.every(([a, b]) => Math.hypot(a - x, b - z) > 1.3) && plants.every((p) => Math.hypot(p.x - x, p.z - z) > gap);
    const scatter = (kind, n, r0, r1, gap, s0, s1, open = false, at = [0, 0]) => { for (let i = 0, tries = 0; i < n && tries < n * 60; tries++) { const a = rnd() * 6.283, r = Math.sqrt(r0 * r0 + rnd() * (r1 * r1 - r0 * r0)), x = at[0] + Math.sin(a) * r, z = at[1] + Math.cos(a) * r; if (!free(x, z, gap, open)) continue; plants.push({ kind, x, z, y: height(x, z), a: rnd() * 6.283, s: s0 + rnd() * (s1 - s0) }); i++; } };
    for (const q of d.solid) scatter(...q); for (const q of d.placed ?? []) put(q, q[0] === "kristal" ? -0.05 : 0);
    const posts = plants.filter((p) => TRUNK[p.kind] && Math.hypot(p.x, p.z) < EDGE + 1).map((p) => ({ x: p.x, z: p.z, y: p.y, r: TRUNK[p.kind][0] * p.s, top: TRUNK[p.kind][1] }));
    posts.push({ x: GIANT.x, z: GIANT.z, y: 0, r: GIANT.r, top: GIANT.top }, { x: -1.95, z: 26.4, y: 0, r: 0.35, top: 3 }, { x: 1.95, z: 26.4, y: 0, r: 0.35, top: 3 }, { x: EXIT.x, z: EXIT.z + 1.8, y: 0, r: 1.3, top: 2 }, ...(POND.solid ? [{ x: POND.x, z: POND.z, y: -1, r: POND.r - 0.3, top: 6 }] : []));
    for (const q of d.soft ?? []) scatter(...q);
    for (let i = 0; i < (d.lilies ?? 0); i++) { const a = rnd() * 6.283, r = 1.6 + rnd() * (POND.r - 2.9); plants.push({ kind: "teratai", x: POND.x + Math.sin(a) * r, z: POND.z + Math.cos(a) * r, y: POND.level + 0.02, a: rnd() * 6.283, s: 0.8 + rnd() * 0.6 }); }
    return { plants, posts };
  }
  /** Boleh ditempati barang atau bintang: tidak di dalam pohon, batu, atau air. */
  const open = (posts, x, z) => Math.hypot(x - POND.x, z - POND.z) > POND.r + 1.5 && posts.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + 1.1);
  return { ...d, EDGE, POND, GIANT, START, EXIT, HABITATS, TRAILS, SPOTS, LOOT_SPOTS, height, trailDistance, habitatAt, build, open };
}
