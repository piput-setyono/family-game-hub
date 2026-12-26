// Geometri arena yang deterministik. Klien memakainya untuk menggambar dan
// fisika; logika skor memakainya untuk memeriksa klaim koin dan checkpoint.
import { ITEM } from "./config.js";

export const WORLD = { W: 2600, H: 1900, CX: 1300, CY: 950, RX: 1250, RY: 900 };
export const TRACK_HALF = 105;
export const LAKE = { x: 1390, y: 790, rx: 330, ry: 165 };

const CONTROL = [
  [1250, 330], [1650, 400], [2010, 300], [2300, 560], [2130, 960], [2290, 1360],
  [1890, 1610], [1500, 1290], [1130, 1180], [900, 1530], [470, 1500], [310, 1080],
  [560, 760], [420, 440], [800, 300],
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function catmull(p0, p1, p2, p3, t) {
  const f = (a, b, c, d) =>
    0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
}

// Garis tengah lintasan, dibagi rata menurut panjang busur.
const BUILT = (() => {
  const n = CONTROL.length, raw = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 40; j++) {
      raw.push(catmull(CONTROL[(i + n - 1) % n], CONTROL[i], CONTROL[(i + 1) % n], CONTROL[(i + 2) % n], j / 40));
    }
  }
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1], b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[raw.length], N = 320, out = [];
  let k = 0;
  for (let i = 0; i < N; i++) {
    const s = (total * i) / N;
    while (cum[k + 1] < s) k++;
    const f = (s - cum[k]) / (cum[k + 1] - cum[k]);
    const a = raw[k], b = raw[(k + 1) % raw.length];
    out.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, a: 0 });
  }
  out.forEach((p, i) => {
    const q = out[(i + 1) % N], r = out[(i + N - 1) % N];
    p.a = Math.atan2(q.y - r.y, q.x - r.x);
  });
  return { points: out, total };
})();
export const PATH = BUILT.points;
export const TRACK_LENGTH = BUILT.total;

export function pointAt(u, lateral = 0) {
  const N = PATH.length;
  const p = PATH[((Math.round(u * N) % N) + N) % N];
  return { x: p.x - Math.sin(p.a) * lateral, y: p.y + Math.cos(p.a) * lateral, a: p.a };
}

export function distToTrack(x, y) {
  let best = Infinity, index = 0;
  for (let i = 0; i < PATH.length; i++) {
    const dx = PATH[i].x - x, dy = PATH[i].y - y, d = dx * dx + dy * dy;
    if (d < best) { best = d; index = i; }
  }
  return { d: Math.sqrt(best), index };
}

// Gerbang 0 = garis start/finish. Harus dilewati berurutan agar putaran sah.
export const CHECKPOINTS = Array.from({ length: 8 }, (_, i) => ({ id: i, ...pointAt(i / 8) }));
export const CHECKPOINT_RADIUS = TRACK_HALF + 70;

export const BOOST_PADS = [0.09, 0.3, 0.47, 0.66, 0.9].map((u, i) => ({ id: i, ...pointAt(u, i % 2 ? 42 : -42), r: 46 }));
export const MUD = [0.2, 0.55, 0.79].map((u, i) => ({ ...pointAt(u, i % 2 ? -48 : 48), r: 44 }));
export const BUMPERS = [0.155, 0.255, 0.4, 0.6, 0.72, 0.84].map((u, i) => ({ ...pointAt(u, i % 2 ? 52 : -52), r: 26, kind: "mushroom" }));

export const insideIsland = (x, y, margin = 0) => {
  const nx = (x - WORLD.CX) / (WORLD.RX - margin), ny = (y - WORLD.CY) / (WORLD.RY - margin);
  return nx ** 4 + ny ** 4 <= 1;
};
export const inLake = (x, y, margin = 0) =>
  ((x - LAKE.x) / (LAKE.rx + margin)) ** 2 + ((y - LAKE.y) / (LAKE.ry + margin)) ** 2 <= 1;

// Dekorasi padat (pohon, batu, kristal). Seed tetap supaya semua HP sama.
export const DECOR = (() => {
  const rnd = mulberry32(20261226), out = [];
  for (let tries = 0; tries < 4000 && out.length < 105; tries++) {
    const x = rnd() * WORLD.W, y = rnd() * WORLD.H, k = rnd(), size = 0.8 + rnd() * 0.55, v = Math.floor(rnd() * 3);
    if (!insideIsland(x, y, 70) || inLake(x, y, 60) || distToTrack(x, y).d < TRACK_HALF + 55) continue;
    if (out.some((o) => Math.hypot(o.x - x, o.y - y) < 82)) continue;
    // Pohon tinggi tepat di selatan lintasan akan menutupi kart, jadi diganti objek pendek.
    const covers = distToTrack(x, y - 85).d < TRACK_HALF + 10;
    const kind = covers ? (k < 0.5 ? "rock" : "mushroom") : k < 0.42 ? "tree" : k < 0.62 ? "pine" : k < 0.76 ? "crystal" : k < 0.88 ? "rock" : "mushroom";
    out.push({ x, y, kind, size, v, r: { tree: 20, pine: 19, crystal: 22, rock: 26, mushroom: 22 }[kind] * size });
  }
  return out;
})();
export const SOLIDS = [...DECOR, ...BUMPERS];

export function spawnPoint(slot) {
  const row = Math.floor(slot / 2);
  return pointAt(-0.012 - row * 0.012, slot % 2 ? 42 : -42);
}

// Koin & kristal untuk satu balapan; ditentukan oleh seed di room.
export function generateItems(seed) {
  const rnd = mulberry32(seed), out = {}, placed = [];
  const total = ITEM.COINS + ITEM.GEMS;
  let n = 0;
  for (let tries = 0; n < total && tries < 6000; tries++) {
    const gem = n >= ITEM.COINS;
    const u = gem ? rnd() : (n + 0.15 + rnd() * 0.7) / ITEM.COINS;
    const p = pointAt(u, (rnd() * 2 - 1) * (gem ? 82 : 66));
    if ([...BUMPERS, ...MUD, ...BOOST_PADS].some((b) => Math.hypot(b.x - p.x, b.y - p.y) < b.r + 30)) continue;
    if (tries < 5000 && placed.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 60)) continue;
    const id = (gem ? "g" : "c") + (gem ? n - ITEM.COINS : n);
    out[id] = { id, x: Math.round(p.x), y: Math.round(p.y), kind: gem ? "gem" : "coin" };
    placed.push(p);
    n++;
  }
  return out;
}
