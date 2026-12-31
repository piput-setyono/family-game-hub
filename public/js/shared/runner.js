// Crazy Runner 3D: lintasan rintangan (Balapan) dan panggung ubin runtuh (Eliminasi). Murni; semua gerak = fungsi waktu.
import { mulberry32 } from "./track.js";
import { arcadeOver, arcadeResults } from "./sky.js";
import { isBot } from "./bots.js";

export const RUN = { FALL: -7, STUN: 0.55, LATE_MS: 45000, MAX_MS: 240000, OUT_MS: 100000, TILE: 2.3 };
const LEVELS = {
  mudah:  { seed: 11, w: 1.9, speed: 0.75, list: ["lompat", "geser", "gapura", "jembatan", "pegas", "lompat"] },
  sedang: { seed: 23, w: 1.35, speed: 1, list: ["lompat", "palu", "geser", "gapura", "batang", "pegas", "jembatan", "palu"] },
  sulit:  { seed: 37, w: 1, speed: 1.3, list: ["geser", "batang", "jembatan", "palu", "gapura", "pegas", "lompat", "palu", "batang", "geser"] },
  ahli:   { seed: 53, w: 0.85, speed: 1.5, list: ["palu", "geser", "batang", "jembatan", "gapura", "geser", "pegas", "palu", "lompat", "batang", "jembatan", "geser", "palu"] },
};
/** boxes: untuk ArcadeWorld; hazards: palu/batang; gates: palang rendah; cps: titik simpan; path: urutan pijakan. */
export function buildCourse(level) {
  const L = LEVELS[level] ?? LEVELS.sedang, r = mulberry32(L.seed), boxes = [], hazards = [], cps = [], path = []; let z = 0, y = 0, x = 0, hue = 0;
  const pad = (cx, top, cz, hx, hz, extra = {}) => { const b = { x: cx, y: top - 0.4, z: cz, hx, hy: 0.4, hz, kind: `c${hue++ % 5}`, ...extra }; boxes.push(b); if (!extra.wall) path.push(b); return b; };
  const save = (hz = 2.6) => { z += hz; pad(x, y, z, 3, hz, { kind: "save" }); cps.push({ x, y, z: z - 0.4 }); z += hz; };
  const make = {
    lompat() { for (let i = 0; i < 4; i++) { z += 1.7 + r() * 0.6; const nx = Math.max(-3, Math.min(3, x + (r() - 0.5) * 3.2)); y += i % 2 ? 0.5 : -0.2; z += 1.25; pad(nx, y, z, 1.25, 1.25); x = nx; z += 1.25; } z += 1.7; x *= 0.4; },
    geser() { for (let i = 0; i < 3; i++) { z += 1.5; z += 1.4; const ph = r() * 6, w = (0.75 + r() * 0.3) * L.speed, amp = 2.1; pad(x, y, z, 1.45, 1.4, { move: (t) => ({ x: amp * Math.sin(t * w + ph) }), kind: "mover" }); z += 1.4; } z += 1.5; },
    jembatan() { const w = 0.55 * L.w; z += 0.2; for (let i = 0; i < 3; i++) { const nx = x + (i === 1 ? 1.6 : i === 2 ? -1.6 : 0); z += 2.3; pad(nx, y, z, w, 2.35); z += 2.3; if (i < 2) { const to = nx + (i === 0 ? 1.6 : -1.6); pad((nx + to) / 2, y, z, 0.8 + w, w); } x = nx; } z += 0.2; },
    gapura() { z += 5.5; pad(x, y, z, 2.6, 5.5); for (const dz of [-1.8, 2.6]) { boxes.push({ x, y: y + 1.35, z: z + dz, hx: 2.6, hy: 0.36, hz: 0.2, kind: "gate", wall: true, gate: true }); } z += 5.5; },
    palu() { z += 8; pad(x, y, z, 1.9, 8); for (let i = 0; i < 3; i++) hazards.push({ type: "palu", x, y: y + 5, z: z - 4.6 + i * 4.6, w: 1.5 * L.speed, ph: i * 1.7, amp: 0.95, len: 4.1, r: 0.72 }); z += 8; },
    batang() { z += 5.2; pad(x, y, z, 5.2, 5.2); hazards.push({ type: "batang", x, y: y + 0.42, z, w: 1.15 * L.speed, ph: r() * 6, half: 5 }); if (L.speed > 1.2) hazards.push({ type: "batang", x, y: y + 1.2, z, w: -0.8 * L.speed, ph: 1, half: 5, high: true }); z += 5.2; },
    pegas() { z += 1; z += 1.8; pad(x, y - 0.1, z, 1.7, 1.8, { bounce: 14, kind: "spring" }); z += 1.8; y += 2.2; z += 1.9; },
  };
  z = -3; save(4); for (const k of L.list) { make[k](); save(); } const end = z - 2.6; cps.pop(); return { boxes, hazards, cps, path, finish: end, length: end, goal: { x, y, z: end } };
}
/** Titik bola palu / ujung batang pada waktu t. */
export const hammerAt = (h, t) => { const q = h.amp * Math.sin(t * h.w + h.ph); return { x: h.x + Math.sin(q) * h.len, y: h.y - Math.cos(q) * h.len, z: h.z, q }; };
export const barAngle = (h, t) => h.ph + t * h.w + (h.up ? h.up * t * t * 0.5 : 0);
/** Dorongan bila pemain terkena rintangan; tall = tinggi badan (lebih pendek saat meluncur). */
export function hazardHit(list, b, t, tall, wide = 0.34) {
  for (const h of list) {
    if (h.type === "palu") { const p = hammerAt(h, t), cy = Math.max(b.y, Math.min(b.y + tall, p.y)); if (Math.hypot(b.x - p.x, cy - p.y, (b.z - p.z) * 0.9) < h.r + wide) { const v = Math.cos(t * h.w + h.ph) * Math.sign(h.w); return { vx: Math.sign(v || b.x - p.x) * 8, vy: 5, vz: b.z < p.z ? -3 : 2 }; } continue; }
    if (h.soft && t < 4) continue; const a = barAngle(h, t), w = h.w + (h.up ?? 0) * t, dx = b.x - h.x, dz = b.z - h.z, along = dx * Math.cos(a) - dz * Math.sin(a), off = dx * Math.sin(a) + dz * Math.cos(a); if (Math.abs(along) > h.half || Math.abs(off) > 0.24 + wide) continue; if (b.y > h.y + 0.2 || b.y + tall < h.y - 0.2) continue;
    const push = -Math.sign(along * w) || 1, k = h.soft ? 3.4 + Math.min(2.4, t * 0.04) : 5 + Math.min(5, Math.abs(along * w)); return { vx: Math.sin(a) * push * k, vy: 5.2, vz: Math.cos(a) * push * k };
  } return null;
}
/** Panggung eliminasi: ubin segi enam yang runtuh berurutan; ubin tengah bertahan paling lama. */
export function buildStage(seed) {
  const r = mulberry32(seed), T = RUN.TILE, tiles = []; for (let q = -4; q <= 4; q++) for (let s = Math.max(-4, -q - 4); s <= Math.min(4, -q + 4); s++) tiles.push({ tone: (((q - s) % 3) + 3) % 3, x: T * (q + s / 2), z: T * s * 0.866, far: Math.max(Math.abs(q), Math.abs(s), Math.abs(q + s)) });
  const order = tiles.map((o, i) => ({ i, k: o.far * 0.9 - r() * 3.4 })).sort((a, b) => b.k - a.k), keep = 7; order.forEach(({ i }, n) => { tiles[i].falls = n < tiles.length - keep ? 9 + n * 1.35 : Infinity; });
  const boxes = tiles.map((o) => ({ x: o.x, y: -0.4, z: o.z, hx: T / 2 + 0.02, hy: 0.4, hz: T * 0.433 + 0.02, kind: `t${o.tone}`, falls: o.falls, move: (t) => { const d = t - o.falls; return d < 0 ? { y: d > -1.6 ? Math.sin(t * 42) * 0.045 : 0 } : { y: -14 * d * d }; } }));
  return { boxes, hazards: [{ type: "batang", x: 0, y: 0.42, z: 0, w: 0.5, up: 0.014, ph: 0, half: 10.4, soft: true }, { type: "batang", x: 0, y: 1.22, z: 0, w: -0.36, up: -0.01, ph: 1.3, half: 10.4, high: true, soft: true }] };
}
const spot = (slot, n) => { const a = (slot / Math.max(3, n)) * Math.PI * 2 + 0.5; return { x: Math.cos(a) * 6, y: 0, z: Math.sin(a) * 6, a: Math.atan2(-Math.cos(a), -Math.sin(a)) }; };
export const runStart = (mode, slot, n) => (mode === "eliminasi" ? spot(slot, n) : { x: ((slot % 4) - 1.5) * 1.4, y: 0, z: -1.2 - Math.floor(slot / 4) * 1.5, a: 0 });
/** Aturan lomba lintasan dan eliminasi; build(level) memberi lintasannya. Dipakai juga oleh Ninja Warrior dan Bola Hamster. */
export const courseRules = (build) => ({
  setup: (active, options) => { const scores = {}, p3 = {}, out = options.mode === "eliminasi"; active.forEach(([id], slot) => { scores[id] = { score: 0, slot, ...(out ? {} : { cp: 0, far: 0 }) }; p3[id] = runStart(options.mode, slot, active.length); }); return { scores, p3, lasts: out ? RUN.OUT_MS : RUN.MAX_MS }; },
  over: (room, now, active) => {
    if (room.options.mode === "eliminasi") return arcadeOver(room, now, active, true);
    const list = Object.entries(room.live.scores), fins = list.filter(([id]) => !isBot(id)).map(([, s]) => s.fin).filter(Boolean); if (list.every(([id, s]) => s.fin || !active(id))) return fins.length ? now >= Math.max(...fins) + 4000 : now > room.race.startAt + 15000; return now >= Math.min(room.race.endAt, fins.length ? Math.min(...fins) + RUN.LATE_MS : Infinity);
  },
  results: (room) => {
    const { players, live, race, options, p3 } = room; if (options.mode === "eliminasi") return arcadeResults(room, { survive: true });
    const c = build(options.level), rows = Object.entries(live.scores).filter(([id]) => players[id]).map(([uid, s]) => ({ uid, name: players[uid].name, char: players[uid].char, ...(players[uid].look ? { look: players[uid].look } : {}), fin: s.fin ?? Infinity, far: Math.max(s.far ?? 0, p3?.[uid]?.z ?? 0) })).sort((a, b) => a.fin - b.fin || b.far - a.far || (a.uid < b.uid ? -1 : 1));
    return rows.map(({ fin, far, ...r }, i) => { const pct = Math.max(0, Math.min(99, Math.round((100 * far) / c.finish))); return { ...r, rank: i + 1, ...(Number.isFinite(fin) ? { ms: fin - race.startAt, gates: 100 } : { gates: pct }), total: 100, score: Number.isFinite(fin) ? [100, 85, 70, 60, 50, 45, 40, 35][i] : Math.round(pct * 0.3) }; });
  },
  record: ({ options }, rows) => (options.mode !== "eliminasi" && rows[0]?.ms ? { key: options.level, ms: rows[0].ms, names: rows[0].name } : null),
});
export const runnerRules = courseRules(buildCourse);
