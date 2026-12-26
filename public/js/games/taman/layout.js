// Tata letak Taman 3D (murni, bisa diuji): tanah, rintangan, bintang, dan cincin.
import { mulberry32 } from "../../shared/track.js";

export const ISLAND = 47, ROAD = 30, ROAD_HALF = 4, PLAZA = 12;
const smooth = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const HILLS = [[17, 12, 3.2, 5], [14, -17, 2.4, 4.5], [-2, 21, 2, 4], [41, 14, 2.6, 4], [-39, -17, 3, 4.5], [-8, 41, 2.6, 4], [16, -40, 2.8, 4]];
export function height(x, z) {
  const r = Math.hypot(x, z); if (r < PLAZA) return 0;
  let h = (1.3 + 1.3 * Math.sin(2 * Math.atan2(z, x))) * smooth(r, PLAZA, ROAD - ROAD_HALF); // jalan naik-turun landai
  const off = smooth(Math.abs(r - ROAD), ROAD_HALF, ROAD_HALF + 5) * smooth(r, PLAZA, PLAZA + 4);
  for (const [hx, hz, k, w] of HILLS) h += off * k * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / (2 * w * w));
  return h - smooth(r, 43, 56) * (h + 3.4);
}
/** Titik di jalan pada sudut t; arah hadapnya mengikuti jalan. */
export const onRoad = (t, side = 0) => { const r = ROAD + side, x = Math.cos(t) * r, z = Math.sin(t) * r; return { x, z, y: height(x, z), a: -t }; };

const cube = (x, top, z, hx, hz, kind, extra = {}) => ({ x, y: top - 0.9, z, hx, hy: 0.9, hz, kind, ...extra });
const slab = (x, top, z, hx, hz, kind, extra = {}) => ({ x, y: top - 0.15, z, hx, hy: 0.15, hz, kind, ...extra });
export function buildPark() {
  const C = -17, ramp = (t) => { const p = onRoad(t); return { x: p.x, y: p.y - 0.45, z: p.z, hx: 2.1, hy: 0.5, hz: 2.6, a: p.a, rise: 1.35, kind: "ramp" }; };
  const boxes = [
    cube(C, 1, -11, 1.4, 1.2, "block"), cube(C, 1.9, -8, 1.4, 1.2, "block2"), cube(C, 2.8, -5, 1.4, 1.2, "block"), slab(C, 2.8, -0.8, 0.42, 3.05, "plank"), cube(C, 2.8, 3.4, 1.4, 1.2, "block2"),
    slab(C, 2.8, 7.2, 1.1, 1, "mover", { move: (t) => ({ z: 1.3 * Math.sin(t * 1.1) }) }), cube(C, 2.8, 11.4, 1.5, 1.4, "block"),
    slab(8.5, 0.3, -3.5, 0.95, 0.95, "spring", { bounce: 14.5 }), { x: 0, y: 1.3, z: -8.6, hx: 2.3, hy: 0.32, hz: 0.22, kind: "gate" }, { x: -2.45, y: 0.8, z: -8.6, hx: 0.17, hy: 0.85, hz: 0.24, kind: "gate2" }, { x: 2.45, y: 0.8, z: -8.6, hx: 0.17, hy: 0.85, hz: 0.24, kind: "gate2" },
    slab(-7, 1.1, 5, 1.2, 1.2, "mover", { move: (t) => ({ y: 0.9 + 0.9 * Math.sin(t * 0.9) }) }), ramp(0.55), ramp(3.6),
  ];
  const rnd = mulberry32(20261226), free = (x, z, gap) => { const r = Math.hypot(x, z); return r > PLAZA + 1.5 && r < 44 && Math.abs(r - ROAD) > ROAD_HALF + 1.2 && !(Math.abs(x - C) < 3.6 && Math.abs(z) < 15) && plants.every((p) => Math.hypot(p.x - x, p.z - z) > gap); };
  const plants = [], scatter = (kind, n, gap, s0, s1) => { for (let i = 0, tries = 0; i < n && tries < n * 60; tries++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 45, x = Math.cos(a) * r, z = Math.sin(a) * r; if (!free(x, z, gap)) continue; plants.push({ kind, x, z, y: height(x, z), a: rnd() * 6.283, s: s0 + rnd() * (s1 - s0) }); i++; } };
  scatter("pohon", 26, 3.4, 0.9, 1.35); scatter("cemara", 20, 2.8, 0.9, 1.4); scatter("batu", 14, 1.8, 0.7, 1.3); scatter("jamur", 14, 1.4, 0.8, 1.6);
  const posts = plants.map((p) => ({ x: p.x, z: p.z, y: p.y, ...{ pohon: { r: 0.3 * p.s, top: 3.2 }, cemara: { r: 0.28 * p.s, top: 3.2 }, batu: { r: 0.5 * p.s, top: 0.5 }, jamur: { r: 0.26 * p.s, top: 0.6 } }[p.kind] }));
  scatter("semak", 40, 1.1, 0.8, 1.5); scatter("bunga", 110, 0.5, 0.9, 1.7);
  const stars = [];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.4; stars.push({ x: Math.cos(a) * 7, y: 0.75, z: Math.sin(a) * 7 }); }
  for (const [z, y] of [[-8, 1.9], [-0.8, 2.8], [3.4, 2.8], [11.4, 2.8]]) stars.push({ x: C, y: y + 0.75, z });
  stars.push({ x: 8.5, y: 4.2, z: -3.5 }, { x: 0, y: 0.55, z: -8.6 });
  for (let i = 0; i < 10; i++) { const p = onRoad((i / 10) * 6.283, i % 2 ? 1.6 : -1.6); stars.push({ x: p.x, y: p.y + 0.8, z: p.z }); }
  const rings = Array.from({ length: 8 }, (_, i) => { const t = (i / 8) * 6.283; return { x: Math.cos(t) * 27, y: 12 + 4 * Math.sin(t * 2 + 0.6), z: Math.sin(t) * 27, a: -t }; });
  const friends = [[-4, 9.6], [-1.4, 10.4], [1.4, 10.4], [4, 9.6], [10.4, 2.4]].map(([x, z], i) => ({ x, z, y: 0, a: Math.atan2(-x, -z), avatar: String([1301642, 3042251, 2210433, 4024105, 501360][i]).padStart(8, "0") }));
  return { boxes, posts, plants, stars, rings, friends };
}
export const STARTS = {
  jalan: { x: 0, z: 0, a: Math.PI }, arena: { x: 0, z: 0, a: 0 }, gaya: { x: 0, z: 0, a: 0 },
  motor: onRoad(0), pesawat: { x: 27, y: 12, z: -9, a: 0 },
};
