// Sirkuit panjang: jalur berliku yang mengisi pulau tanpa pernah bertabrakan dengan dirinya sendiri (murni).
// Caranya: pohon acak di kisi kasar, lalu jalan mengitari pohon itu. Benih sama = jalur sama di semua HP.
import { mulberry32 } from "./track.js";

const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
/** Tinggi tanah halus menurut tempat, supaya dua ruas yang bersebelahan tidak berbeda tinggi. */
export const rolling = (hill, ph = 0) => ([x, z]) => [x, z, hill * (0.5 + 0.5 * Math.sin(x * 0.016 + ph) * Math.cos(z * 0.0145 - ph * 0.7))];
/** Sirkuit rancangan tangan, sekitar 1,8 km sebelum disamakan panjangnya. */
export const SHAPES = {
  grandprix: [[0, 0], [80, 0], [160, -6], [220, 20], [226, 70], [180, 96], [120, 88], [96, 130], [140, 170], [210, 168], [262, 200], [250, 260], [180, 280], [110, 250], [60, 210], [10, 230], [-10, 290], [-70, 310], [-130, 270], [-126, 200], [-80, 150], [-110, 100], [-180, 110], [-230, 70], [-210, 10], [-140, -6], [-70, 0]],
  pesisir: [[0, 0], [70, -4], [130, -40], [200, -50], [250, -10], [230, 50], [170, 70], [150, 120], [200, 160], [190, 220], [120, 236], [70, 200], [40, 140], [-10, 130], [-40, 180], [-20, 240], [-60, 290], [-130, 280], [-160, 220], [-130, 160], [-160, 110], [-230, 110], [-270, 60], [-240, 0], [-170, -20], [-80, -4]],
};
const lengthOf = (P) => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0);
/** Titik berjarak sama pada garis tertutup. */
function even(P, n) { const L = lengthOf(P), out = []; let k = 0, acc = 0, seg = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]); for (let i = 0; i < n; i++) { const at = (i / n) * L; while (acc + seg < at) { acc += seg; k++; const a = P[k % P.length], b = P[(k + 1) % P.length]; seg = Math.hypot(b[0] - a[0], b[1] - a[1]); } const a = P[k % P.length], b = P[(k + 1) % P.length], t = seg ? (at - acc) / seg : 0; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } return out; }
/** cols x rows simpul (genap di tiap arah sesudah digandakan); cell = jarak antar-ruas; straight = kecenderungan lurus. */
function maze(cols, rows, seed, straight) {
  const r = mulberry32(seed), seen = new Set(), link = new Set(), key = (x, y) => y * cols + x, stack = [[Math.floor(r() * cols), Math.floor(r() * rows), 0]]; seen.add(key(stack[0][0], stack[0][1]));
  while (stack.length) { const [x, y, d0] = stack.at(-1), free = DIR.map(([dx, dy], d) => [x + dx, y + dy, d]).filter(([a, b]) => a >= 0 && b >= 0 && a < cols && b < rows && !seen.has(key(a, b))); if (!free.length) { stack.pop(); continue; } const same = free.find((f) => f[2] === d0), f = same && r() < straight ? same : free[Math.floor(r() * free.length)]; seen.add(key(f[0], f[1])); link.add(`${key(x, y)}:${key(f[0], f[1])}`); link.add(`${key(f[0], f[1])}:${key(x, y)}`); stack.push(f); }
  // Jalan mengitari pohon: tiap simpul adalah cincin 2x2 petak; dua cincin yang bersambung dibuka di sisi temunya.
  const W = cols * 2, near = new Map(), id = (x, y) => y * W + x, join = (a, b) => { for (const [p, q] of [[a, b], [b, a]]) near.set(p, [...(near.get(p) ?? []), q]); };
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const X = x * 2, Y = y * 2, to = ([dx, dy]) => link.has(`${key(x, y)}:${key(x + dx, y + dy)}`) && x + dx >= 0 && x + dx < cols, [R, D, L, U] = DIR.map(to);
    if (R) { join(id(X + 1, Y), id(X + 2, Y)); join(id(X + 1, Y + 1), id(X + 2, Y + 1)); } else join(id(X + 1, Y), id(X + 1, Y + 1)); if (D) { join(id(X, Y + 1), id(X, Y + 2)); join(id(X + 1, Y + 1), id(X + 1, Y + 2)); } else join(id(X, Y + 1), id(X + 1, Y + 1)); if (!L) join(id(X, Y), id(X, Y + 1)); if (!U) join(id(X, Y), id(X + 1, Y));
  }
  const out = []; let at = 0, from = -1; do { out.push([at % W, Math.floor(at / W)]); const [a, b] = near.get(at), next = a === from ? b : a; from = at; at = next; } while (at !== 0); return out;
}
/** Sirkuit berliku sepanjang `metres`. Garis mulai diletakkan di ruas terlurus. */
export function winding({ cols, rows, seed, metres, straight = 0.55, soft = 56, bow = 15, flip = false }) {
  const cell = 50, raw = even(maze(cols, rows, seed, straight).map(([x, y]) => [x * cell, y * cell]), cols * rows * 4 * 10), w = Math.round(soft / 5 / 2), N = raw.length;
  // Geser halus: ruas lurus menjadi lengkungan panjang tanpa mendekatkan ruas di sebelahnya. Sesudah itu sudutnya dibulatkan.
  let P = raw.map(([x, z]) => [x + bow * Math.sin(z * 0.021 + seed), z]).map(([x, z]) => [x, z + bow * Math.sin(x * 0.019 + seed * 1.7)]);
  for (let pass = 0; pass < 2; pass++) P = P.map((_, i) => { let a = 0, b = 0; for (let o = -w; o <= w; o++) { const q = P[(i + o + N) % N]; a += q[0]; b += q[1]; } return [a / (2 * w + 1), b / (2 * w + 1)]; });
  return fit(even(P, Math.round(lengthOf(P) / 17)), metres, flip);
}
/** Menyamakan panjang, meletakkan di tengah pulau, dan memulai dari ruas terlurus. */
export function fit(P, metres, flip = false) {
  const k = metres / lengthOf(P), X = P.map((p) => p[0]), Z = P.map((p) => p[1]), cx = (Math.min(...X) + Math.max(...X)) / 2, cz = (Math.min(...Z) + Math.max(...Z)) / 2; let Q = P.map(([x, z]) => [(x - cx) * k * (flip ? -1 : 1), (z - cz) * k]);
  const n = Q.length, bend = (i) => { let s = 0; for (let o = -3; o <= 3; o++) { const a = Q[(i + o - 1 + n) % n], b = Q[(i + o + n) % n], c = Q[(i + o + 1 + n) % n], u = Math.atan2(b[0] - a[0], b[1] - a[1]), v = Math.atan2(c[0] - b[0], c[1] - b[1]); s += Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u))); } return s; };
  let best = 0, low = Infinity; for (let i = 0; i < n; i++) { const b = bend(i); if (b < low - 1e-9) { low = b; best = i; } } Q = [...Q.slice(best), ...Q.slice(0, best)]; return Q;
}
