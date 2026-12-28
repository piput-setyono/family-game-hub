// Hutan Hijau (murni data): bentuk tanah, tiga tempat hidup, jalan setapak, tanaman, dan titik kemunculan.
import { mulberry32 } from "../../../js/shared/track.js";

export const EDGE = 37, POND = { x: -18, z: 2, r: 6.8, level: -0.32 }, GIANT = { x: 0, z: -3 }, START = { x: 0, z: 30.5, a: Math.PI };
/** note = petunjuk untuk pemain saat pertama kali tiba. */
export const HABITATS = [
  { id: "kolam", sp: "aqua_turtle", name: "Kolam Teratai", icon: "🪷", note: "Aqua Turtle suka berendam di sini.", x: -18, z: 2, r: 9 },
  { id: "padang", sp: "leaf_bunny", name: "Padang Bunga", icon: "🌼", note: "Leaf Bunny suka makan di sini.", x: 18, z: 5, r: 8.5 },
  { id: "kristal", sp: "volt_chick", name: "Bukit Kristal", icon: "💎", note: "Volt Chick pemalu. Dekati pelan-pelan.", x: 3, z: -24, r: 8 },
];
export const EXIT = { id: "perahu", name: "Perahu", icon: "⛵", note: "Pulang ke pulaumu kapan saja.", x: 0, z: 34 };
/** Jalan setapak: garis patah dari perahu ke pohon raksasa, lalu ke tiap tempat hidup. */
export const TRAILS = [[[0, 34], [0, 26], [-1, 18], [0.5, 10], [0, 3.5]], [[-0.5, 12], [-6, 9], [-11, 5]], [[0.5, 13], [7, 11], [13, 7]], [[3.2, 1], [6, -6], [5, -13], [3.5, -18]]];
/** Tiap titik: nomor tempat hidup, x, z. Titik ketiga di tiap tempat bisa diisi spesies lain. */
export const SPOTS = [[0, -13.5, 0], [0, -20, 5.5], [0, -20.5, -4], [1, 15, 2], [1, 21, 7], [1, 16, 10.5], [2, -0.5, -21.5], [2, 7, -25.5], [2, 1, -28.5]];
export const WILD_EVERY = 600000, LOOT_EVERY = 900000, MAX_WILD_LEVEL = 20;
/** Barang di tanah. Dua tempat pertama selalu gelembung, supaya pemain tidak pernah kehabisan cara menangkap. */
export const LOOT_SPOTS = [[3.4, 21], [-3.2, 7.5], [-10, 10.5], [-25, 0.5], [10, 13], [24.5, 2], [8.5, -11], [-4.5, -26]];
export const BUBBLE = { id: "gelembung", name: "Gelembung Sahabat", icon: "🫧", color: "#8fe3ff", max: 30, start: 5 };
/** Berapa kali lari dulu bila didekati sambil berlari. */
export const SHY = { volt_chick: 2, leaf_bunny: 1, aqua_turtle: 0 };
/** Peluang tangkap = dasar × (1,3 − sisa HP) + makanan kesukaan + kegagalan sebelumnya, dibatasi 10-95%. */
export const CATCH = { base: { common: 0.7, uncommon: 0.55, rare: 0.4 }, food: 0.15, foodMax: 3, fail: 0.1, min: 0.1, max: 0.95 };
export const TIRED = 0.3, WILD_HARD = { hp: 0.75, attack: 0.65, shards: 1 }, FREED_MAX = 3;

const smooth = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function height(x, z) {
  const r = Math.hypot(x, z), d = Math.hypot(x - POND.x, z - POND.z), k = Math.hypot(x - HABITATS[2].x, z - HABITATS[2].z);
  let h = 0.35 * Math.sin(x * 0.17 + 1) * Math.cos(z * 0.15); h *= smooth(d, POND.r, POND.r + 5) * smooth(Math.hypot(x - GIANT.x, z - GIANT.z), 4, 9);
  return h - 0.82 * (1 - smooth(d, POND.r * 0.45, POND.r + 0.7)) + 1.5 * (1 - smooth(k, 6.5, 13)) + (z > 26 && Math.abs(x) < 9 ? 0 : 3.6 * smooth(r, 34, 46));
}
const segment = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
export function trailDistance(x, z) { let best = Infinity; for (const p of TRAILS) for (let i = 1; i < p.length; i++) best = Math.min(best, segment(x, z, p[i - 1], p[i])); return best; }
export const habitatAt = (x, z) => HABITATS.find((h) => Math.hypot(h.x - x, h.z - z) < h.r) ?? null;

export function buildForest() {
  const rnd = mulberry32(51228), plants = [], fixed = [...SPOTS.map(([, x, z]) => [x, z]), ...LOOT_SPOTS];
  const free = (x, z, gap, open) => trailDistance(x, z) > (open ? 1.2 : 2.2) && Math.hypot(x - POND.x, z - POND.z) > POND.r + 1 && Math.hypot(x - GIANT.x, z - GIANT.z) > 4.2 && Math.hypot(x - START.x, z - START.z) > 3.5 && !(Math.abs(x) < 3.5 && z > 28) && (open || !habitatAt(x, z)) && fixed.every(([a, b]) => Math.hypot(a - x, b - z) > 1.3) && plants.every((p) => Math.hypot(p.x - x, p.z - z) > gap);
  const scatter = (kind, n, r0, r1, gap, s0, s1, open = false, at = [0, 0]) => { for (let i = 0, tries = 0; i < n && tries < n * 60; tries++) { const a = rnd() * 6.283, r = Math.sqrt(r0 * r0 + rnd() * (r1 * r1 - r0 * r0)), x = at[0] + Math.sin(a) * r, z = at[1] + Math.cos(a) * r; if (!free(x, z, gap, open)) continue; plants.push({ kind, x, z, y: height(x, z), a: rnd() * 6.283, s: s0 + rnd() * (s1 - s0) }); i++; } };
  scatter("pohon", 30, 6, 36, 3.4, 1.1, 1.6); scatter("cemara", 24, 12, 36, 2.8, 1.1, 1.7); scatter("cemara", 40, 37.5, 45, 2.4, 1.5, 2.3, true); scatter("batu", 12, 6, 35, 2, 0.7, 1.3); scatter("jamur", 16, 5, 34, 1.6, 0.9, 1.9);
  for (const [x, z, a, s] of [[-8, -9, 0.7, 1.1], [11.5, -5, 2.3, 1], [-9, 20, 1.9, 1.15]]) plants.push({ kind: "batang", x, z, y: height(x, z), a, s });
  for (const [x, z, a, s] of [[3.5, -25.5, 0.2, 1.25], [-2.6, -25, 1.6, 0.8], [8.6, -21.6, 2.6, 0.9], [4.5, -30.2, 4, 0.95]]) plants.push({ kind: "kristal", x, z, y: height(x, z) - 0.05, a, s });
  const trunk = { pohon: [0.32, 3.2], cemara: [0.3, 3.2], batu: [0.5, 0.5], jamur: [0.26, 0.6], batang: [0.75, 0.75], kristal: [0.7, 1.4] }, posts = plants.filter((p) => Math.hypot(p.x, p.z) < EDGE + 1).map((p) => ({ x: p.x, z: p.z, y: p.y, r: trunk[p.kind][0] * p.s, top: trunk[p.kind][1] }));
  posts.push({ ...GIANT, y: 0, r: 1.35, top: 6 }, { x: -1.95, z: 26.4, y: 0, r: 0.35, top: 3 }, { x: 1.95, z: 26.4, y: 0, r: 0.35, top: 3 }, { x: EXIT.x, z: EXIT.z + 1.8, y: 0, r: 1.3, top: 2 });
  scatter("semak", 46, 5, 38, 1.2, 0.9, 1.6); scatter("bunga", 60, 5, 34, 0.6, 0.9, 1.6); scatter("bunga", 70, 0, 8, 0.5, 1.1, 1.9, true, [HABITATS[1].x, HABITATS[1].z]);
  for (let i = 0; i < 9; i++) { const a = rnd() * 6.283, r = 1.6 + rnd() * 3.9; plants.push({ kind: "teratai", x: POND.x + Math.sin(a) * r, z: POND.z + Math.cos(a) * r, y: POND.level + 0.02, a: rnd() * 6.283, s: 0.8 + rnd() * 0.6 }); }
  return { plants, posts };
}
