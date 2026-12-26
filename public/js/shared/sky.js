// Sky Fighter 3D: dunia melayang, cincin, bintang, drone, dan awan badai (murni). Semua gerakan adalah fungsi waktu,
// jadi setiap HP melihat benda di tempat yang sama tanpa mengirim posisinya.
import { mulberry32 } from "./track.js";
import { rideOf } from "./rides.js";

export const SKY = { RADIUS: 78, DRONES: 9, STORMS: 16, HP: 3, SAFE: 2.5, POINTS: { star: 10, ring: 15, drone: 25 }, RESPAWN: 7000, SHOT_SPEED: 46, SHOT_LIFE: 1.1, FIRE: 0.34 };
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function buildSky(seed) {
  const r = mulberry32(seed), islands = [], far = (x, z, gap, list) => list.every((o) => Math.hypot(o.x - x, o.z - z) > gap);
  for (let tries = 0; islands.length < 7 && tries < 400; tries++) { const a = r() * TAU, d = 24 + r() * 46, x = Math.cos(a) * d, z = Math.sin(a) * d; if (far(x, z, 26, islands)) islands.push({ x, z, y: 7 + r() * 15, s: 1 + r() * 0.8, a: r() * TAU }); }
  const balloons = []; for (let tries = 0; balloons.length < 5 && tries < 400; tries++) { const a = r() * TAU, d = 18 + r() * 52, x = Math.cos(a) * d, z = Math.sin(a) * d; if (far(x, z, 13, islands) && far(x, z, 18, balloons)) balloons.push({ x, z, y: 10 + r() * 12, ph: r() * TAU, a: r() * TAU }); }
  const free = (x, y, z, m) => islands.every((o) => Math.hypot(o.x - x, (o.y - 1.2 - y) * 0.8, o.z - z) > 5.4 * o.s + m) && balloons.every((o) => Math.hypot(o.x - x, o.z - z) > 4 + m);
  const rings = []; for (let i = 0, tries = 0; i < 10 && tries < 600; tries++) { const a = (i / 10) * TAU + (r() - 0.5) * 0.4, d = i % 2 ? 30 + r() * 12 : 48 + r() * 16, x = Math.cos(a) * d, z = Math.sin(a) * d, y = 8 + r() * 15; if (free(x, y, z, 3)) { rings.push({ x, y, z, a: -a + (r() - 0.5) * 0.9 }); i++; } }
  const stars = []; for (const g of rings) for (let k = 1; k <= 3; k++) { const x = g.x + Math.sin(g.a) * (6 + k * 3.4), z = g.z + Math.cos(g.a) * (6 + k * 3.4), y = g.y + Math.sin(k) * 1.2; if (free(x, y, z, 1) && Math.hypot(x, z) < SKY.RADIUS) stars.push({ x, y, z }); }
  for (let tries = 0; stars.length < 44 && tries < 900; tries++) { const a = r() * TAU, d = Math.sqrt(r()) * 70, x = Math.cos(a) * d, z = Math.sin(a) * d, y = 5 + r() * 22; if (free(x, y, z, 1.5) && stars.every((o) => Math.hypot(o.x - x, o.y - y, o.z - z) > 6)) stars.push({ x, y, z }); }
  return { islands, balloons, rings, stars };
}
export const balloonAt = (o, t) => ({ x: o.x, y: o.y + Math.sin(t * 0.5 + o.ph) * 2.2, z: o.z, a: o.a });
/** Drone ke-i pada kemunculan ke-n: terbang melingkar di tempat yang berbeda setiap kali muncul. */
export function droneAt(seed, i, n, t) { const r = mulberry32(seed + i * 977 + n * 7919), a = r() * TAU, d = 14 + r() * 50, cy = 8 + r() * 16, R = 5 + r() * 6, w = (0.35 + r() * 0.35) * (r() < 0.5 ? 1 : -1), q = t * w + r() * TAU; return { x: Math.cos(a) * d + Math.cos(q) * R, y: cy + Math.sin(t * 1.1 + i) * 1.6, z: Math.sin(a) * d + Math.sin(q) * R, a: -q + (w > 0 ? 0 : Math.PI) }; }
export const droneAlive = (d, now) => !d || now - d.t > SKY.RESPAWN;
/** Awan badai mode Bertahan: makin lama makin banyak dan makin cepat. Awan baru turun pelan supaya sempat dihindari. */
export function stormAt(seed, i, t) { const from = i < 4 ? 2 : 2 + (i - 3) * 9; if (t < from) return null; const r = mulberry32(seed + 31 + i * 131), d = 8 + (i / SKY.STORMS) * 58 + r() * 8, w = (0.1 + r() * 0.08) * (1 + Math.min(1, t / 120)) * (i % 2 ? 1 : -1), q = r() * TAU + t * w, drop = Math.max(0, 1 - (t - from) / 4); return { x: Math.cos(q) * d, y: 7 + r() * 16 + drop * 30, z: Math.sin(q) * d, a: -q, r: 2.6 }; }
/** Benda padat yang ditabrak pesawat; mengembalikan arah pantulan atau null. */
export function hitWorld(w, b, t) {
  for (const o of w.islands) { const dx = b.x - o.x, dy = (b.y - (o.y - 1.3 * o.s)) * 1.15, dz = b.z - o.z, R = 5.1 * o.s + 0.9, d = Math.hypot(dx, dy, dz); if (d < R) return { nx: dx / (d || 1), ny: dy / (d || 1), nz: dz / (d || 1), over: R - d }; }
  for (const q of w.balloons) { const o = balloonAt(q, t), dx = b.x - o.x, dy = b.y - (o.y + 3), dz = b.z - o.z, d = Math.hypot(dx, dy, dz), R = 3.2; if (d < R) return { nx: dx / (d || 1), ny: dy / (d || 1), nz: dz / (d || 1), over: R - d }; } return null;
}
/** Sasaran bantuan bidik: drone terdekat di depan pesawat. */
export function aimAt(b, list, range = 48) { const fx = Math.sin(b.a), fz = Math.cos(b.a); let best = null, bs = Infinity; for (const o of list) { const dx = o.x - b.x, dy = o.y - b.y, dz = o.z - b.z, d = Math.hypot(dx, dy, dz); if (d > range || d < 1) continue; const c = (dx * fx + dz * fz) / d; if (c < 0.86) continue; const s = d * (2 - c); if (s < bs) { bs = s; best = o; } } return best; }
export const skySpec = (ride) => { const r = rideOf("sky", ride); return { cruise: 13 * r.top, slow: 9, boost: 21 * r.top, turn: 1.6 * r.turn, climb: 7.5 * r.climb, ceiling: 33, floor: 1.8 }; };
export const skySpawn = (slot, n) => { const a = (slot / Math.max(2, n)) * TAU; return { x: Math.cos(a) * 12, y: 14 + (slot % 3) * 2, z: Math.sin(a) * 12, a: Math.PI / 2 - a }; };

export const skyRules = {
  setup: (active, options) => { const scores = {}, p3 = {}; active.forEach(([id], slot) => { scores[id] = { score: 0, slot, hp: SKY.HP, ...(options.mode === "tim" ? { team: slot % 2 } : {}) }; p3[id] = skySpawn(slot, active.length); }); return { scores, p3, lasts: options.minutes * 60000 }; },
  over: (room, now, active) => arcadeOver(room, now, active, room.options.mode === "bertahan"),
  results: (room) => arcadeResults(room, { survive: room.options.mode === "bertahan", pick: (s) => ({ stars: s.stars ?? 0, rings: s.rings ?? 0, drones: s.drones ?? 0 }) }),
};

// ---- Dipakai bersama Sky Fighter, Crazy Runner (eliminasi), dan Hero Arena -------
export function arcadeOver({ live, race }, now, active, survive) {
  if (now >= race.endAt + 800) return true; if (!survive || now < race.startAt + 3000) return false; const list = Object.entries(live.scores), alive = list.filter(([id, s]) => !s.out && active(id)), last = Math.max(0, ...list.map(([, s]) => s.out ?? 0)); return alive.length <= (list.length > 1 ? 1 : 0) && now > last + 2600;
}
export function arcadeResults({ players, live, race }, { survive = false, pick = () => ({}) } = {}) {
  const rows = Object.entries(live.scores).filter(([id]) => players[id]).map(([uid, s]) => ({ uid, name: players[uid].name, char: players[uid].char, ...(players[uid].look ? { look: players[uid].look } : {}), score: s.score ?? 0, ...(s.team !== undefined ? { team: s.team } : {}), ...(survive ? { ...(s.out ? { lasted: clamp(s.out - race.startAt, 0, race.endAt - race.startAt) } : { alive: true }) } : {}), ...pick(s) }));
  const team = rows.some((r) => r.team !== undefined), T = [0, 1].map((t) => rows.filter((r) => r.team === t).reduce((a, r) => a + r.score, 0)), end = race.endAt - race.startAt, life = (r) => (r.alive ? end + 1 : r.lasted ?? 0);
  rows.sort((a, b) => (team ? T[b.team] - T[a.team] || a.team - b.team : 0) || (survive ? life(b) - life(a) : 0) || b.score - a.score || (a.uid < b.uid ? -1 : 1));
  return rows.map((r, i) => ({ ...r, rank: team ? (T[r.team] === Math.max(...T) ? 1 : 2) : i + 1, ...(team ? { teamScore: T[r.team] } : {}) }));
}
