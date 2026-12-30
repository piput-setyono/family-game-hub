// Pulau pribadi (murni data, tanpa Three.js): bentuk tanah, tujuh area, dan tanaman.
import { mulberry32 } from "../../../js/shared/track.js";

export const EDGE = 33, SEA = -0.75, PLAZA = 5.5, RING = 17, PAD = 4.2;
/** Urutan mengelilingi pulau. `at` = nomor sudut dari 8; sudut ke-0 (selatan) dipakai dermaga. */
export const AREAS = [
  { id: "hias", name: "Taman Hias", icon: "🌷", note: "Gosok badannya di kolam sampai bersih.", at: 1, color: "#ffd9ea", solid: [] },
  { id: "latihan", name: "Area Latihan", icon: "🎯", note: "Tempat hewan utamamu berlatih.", at: 2, color: "#ffe2b8", solid: [[0, 0, 0.45], [2.1, 0, 0.6]] },
  { id: "makan", name: "Area Makan", icon: "🍎", note: "Pilih makanannya. Buah tumbuh di sekitar pulau.", at: 3, color: "#ffeaa6", solid: [[-0.9, 0, 0.55], [0, 0, 0.55], [0.9, 0, 0.55], [0.75, 1.25, 0.55], [-0.75, 1.25, 0.55]] },
  { id: "rumah", name: "Rumah Monster", icon: "🏠", note: "Tidur memulihkan darah sampai penuh.", at: 4, color: "#ffd2c4", solid: [[0, 0, 1.85]] },
  { id: "bermain", name: "Area Bermain", icon: "⚽", note: "Lempar bola, nanti dibawa kembali.", at: 5, color: "#cdeffc", solid: [[1.5, 0, 0.3], [-1.5, 0, 0.3], [0, 0, 0.45], [2.5, 1.3, 0.45]] },
  { id: "sarang", name: "Sarang Telur", icon: "🥚", note: "Tempat telur menunggu menetas.", at: 6, color: "#dff3c4", solid: [[0, 0, 1.75]] },
  { id: "panggung", name: "Panggung Koleksi", icon: "⭐", note: "Tempat memajang monster temuanmu.", at: 7, color: "#e6dcff", solid: [[0, -0.5, 0.65], [1.35, -0.1, 0.65], [-1.35, -0.1, 0.65], [2.5, 0.7, 0.65], [-2.5, 0.7, 0.65]] },
].map((s) => { const t = (s.at / 8) * 2 * Math.PI, x = Math.sin(t) * RING, z = Math.cos(t) * RING; return { ...s, x, z, a: Math.atan2(-x, -z) }; });
export const DOCK = { x: 0, z: 27.2, length: 7.2, half: 1.1 }, START = { x: 0, z: 25.5, a: Math.PI };

const smooth = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Bukit kecil hanya di sela-sela area, jadi semua area tetap datar.
const HILLS = [1.5, 2.5, 3.5, 4.5, 5.5, 6.5].map((k, i) => { const t = (k / 8) * 2 * Math.PI; return [Math.sin(t) * 24, Math.cos(t) * 24, 1.3 + (i % 3) * 0.45, 2.7]; });
export function height(x, z) {
  const r = Math.hypot(x, z); let h = 0; for (const [hx, hz, k, w] of HILLS) h += k * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / (2 * w * w));
  let near = Infinity; for (const s of AREAS) near = Math.min(near, Math.hypot(s.x - x, s.z - z));
  return h * smooth(r, 14, 21) * smooth(near, PAD + 0.8, PAD + 4) - smooth(r, 28, 39) * (h + 3.2);
}
/** Jarak ke jalan setapak terdekat; jalan menghubungkan alun-alun dengan tiap area dan dermaga. */
export function pathDistance(x, z) { let best = Infinity; for (let k = 0; k < 8; k++) { const t = (k / 8) * 2 * Math.PI, sx = Math.sin(t), cz = Math.cos(t), along = x * sx + z * cz; if (along > 0 && along < (k ? RING : 29)) best = Math.min(best, Math.abs(x * cz - z * sx)); } return best; }
/** Jalan setapak sebagai pita: titik tengah dan arah samping, mengikuti tanah. */
export const PATHS = Array.from({ length: 8 }, (_, k) => { const t = (k / 8) * 2 * Math.PI; return { x: Math.sin(t), z: Math.cos(t), from: PLAZA - 0.3, to: k ? RING - PAD + 0.4 : 27.6, half: 0.9 }; });
/** Boneka latihan berada di tengah area; hewan utama berdiri di depannya, pemain menonton dari jalan. */
export const DUMMY = AREAS.find((s) => s.id === "latihan"), RINGSIDE = { x: DUMMY.x + Math.sin(DUMMY.a) * 1.55, z: DUMMY.z + Math.cos(DUMMY.a) * 1.55, a: DUMMY.a + Math.PI };
export const DOCK_AREA = { id: "dermaga", name: "Dermaga", icon: "⛵", note: "Berlayar ke Padang Liar dan bertarung." };
export const TOILET = { id: "toilet", name: "Toilet", icon: "🚽", note: "Antar hewanmu ke sini saat perutnya mulas.", x: -4.6, z: -11.1, a: Math.atan2(4.6, 11.1) };
/** Area di dekat pemain, atau null. */
export const areaAt = (x, z) => (Math.abs(x) < 1.7 && z > 26.6 ? DOCK_AREA : null) ?? (Math.hypot(TOILET.x - x, TOILET.z - z) < 2.9 ? TOILET : null) ?? AREAS.find((s) => Math.hypot(s.x - x, s.z - z) < PAD + 0.6) ?? null;

/** Tempat teman hutan boleh berhenti: di luar area yang punya tombol sendiri, supaya selalu bisa dielus dan diberi makan. */
export const openSpot = (x, z) => [[0, 2], [1.9, 0], [-1.9, 0], [0, -2], [0, 0]].every(([u, w]) => { const a = areaAt(x + u, z + w); return !a || a.id === "panggung"; });
export function buildIsland() {
  const rnd = mulberry32(20261228), plants = [], free = (x, z, gap) => Math.hypot(x, z) > PLAZA + 1.2 && pathDistance(x, z) > 1.7 && AREAS.every((s) => Math.hypot(s.x - x, s.z - z) > PAD + 0.9) && !(z > 20 && Math.abs(x) < 6) && Math.hypot(TOILET.x - x, TOILET.z - z) > 3.2 && plants.every((p) => Math.hypot(p.x - x, p.z - z) > gap);
  const scatter = (kind, n, r0, r1, gap, s0, s1) => { for (let i = 0, tries = 0; i < n && tries < n * 80; tries++) { const a = rnd() * 6.283, r = Math.sqrt(r0 * r0 + rnd() * (r1 * r1 - r0 * r0)), x = Math.sin(a) * r, z = Math.cos(a) * r; if (!free(x, z, gap)) continue; plants.push({ kind, x, z, y: height(x, z), a: rnd() * 6.283, s: s0 + rnd() * (s1 - s0) }); i++; } };
  scatter("palem", 14, 27, 30.5, 3, 0.85, 1.25); scatter("pohon", 16, 8, 26, 3.2, 0.8, 1.15); scatter("batu", 12, 8, 31, 1.8, 0.6, 1.2); scatter("jamur", 12, 7, 26, 1.4, 0.8, 1.5);
  const trunk = { palem: [0.26, 3.2], pohon: [0.3, 3.2], batu: [0.5, 0.5], jamur: [0.26, 0.6] }, posts = plants.map((p) => ({ x: p.x, z: p.z, y: p.y, r: trunk[p.kind][0] * p.s, top: trunk[p.kind][1] }));
  for (const s of AREAS) for (const [u, w, r] of s.solid) { const c = Math.cos(s.a), n = Math.sin(s.a); posts.push({ x: s.x + u * c + w * n, z: s.z - u * n + w * c, y: 0, r, top: 2.2 }); }
  scatter("semak", 34, 7, 28, 1.1, 0.8, 1.4); scatter("bunga", 100, 6.5, 28, 0.5, 0.9, 1.7);
  const boxes = [{ x: DOCK.x, y: -0.1, z: DOCK.z + DOCK.length / 2, hx: DOCK.half, hy: 0.16, hz: DOCK.length / 2, kind: "dermaga" }];
  return { plants, posts, boxes };
}
