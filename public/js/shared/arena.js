// Hero Arena 3D: rebutan bintang, zona bonus yang berpindah, dan kemampuan khusus (murni).
import { mulberry32 } from "./track.js";
import { arcadeOver, arcadeResults } from "./sky.js";
import { rideOf } from "./rides.js";

export const ARENA = { R: 18, STARS: 14, RESPAWN: 2600, ZONE_S: 14, ZONE_R: 3.3, POINT: 10, GOLD: 30, ZONE_POINT: 2, DROP: 10, WAVE_R: 4.8, DASH_R: 2.1, STUN: 0.5 };
const TAU = Math.PI * 2;
export const PILLARS = Array.from({ length: 6 }, (_, i) => ({ x: Math.cos((i / 6) * TAU + 0.4) * 11.5, z: Math.sin((i / 6) * TAU + 0.4) * 11.5, y: 0, r: 0.8, top: 3.4 }));
export const BOXES = [
  { x: 0, y: 0.5, z: 0, hx: 2.6, hy: 0.5, hz: 2.6, kind: "c1" }, { x: 0, y: 1.35, z: 0, hx: 1.3, hy: 0.35, hz: 1.3, kind: "c3" },
  ...[0, 1, 2].map((i) => { const a = (i / 3) * TAU + 0.2; return { x: Math.cos(a) * 7, y: 0.12, z: Math.sin(a) * 7, hx: 0.95, hy: 0.12, hz: 0.95, bounce: 13, kind: "spring" }; }),
  ...[0, 1].map((i) => ({ x: 0, y: 0.45, z: i ? 14.4 : -14.4, hx: 1.7, hy: 0.45, hz: 1.1, kind: "mover", move: (t) => ({ x: 6 * Math.sin(t * 0.6 + i * 2) }) })),
];
const free = (x, z) => PILLARS.every((p) => Math.hypot(p.x - x, p.z - z) > 1.7);
/** Bintang ke-i pada kemunculan ke-n. Tiap kemunculan kelima adalah bintang besar. */
export function starAt(seed, i, n) {
  const r = mulberry32(seed + i * 613 + n * 7907); for (let k = 0; k < 30; k++) { const a = r() * TAU, d = 2.8 + Math.sqrt(r()) * 13.6, x = Math.cos(a) * d, z = Math.sin(a) * d; if (!free(x, z)) continue; const mid = Math.abs(x) < 2.7 && Math.abs(z) < 2.7, high = r() < 0.18; return { x, y: (mid ? 1 : 0) + (high ? 2.1 : 0.75), z, gold: (i + n) % 5 === 4 }; } return { x: 5, y: 0.75, z: 0, gold: false };
}
export const starReady = (s, now) => !s || now - s.t > ARENA.RESPAWN;
export function zoneAt(seed, t) { const k = Math.floor(Math.max(0, t) / ARENA.ZONE_S), r = mulberry32(seed + 5 + k * 401); for (let q = 0; q < 20; q++) { const a = r() * TAU, d = 5 + r() * 8.5, x = Math.cos(a) * d, z = Math.sin(a) * d; if (PILLARS.every((p) => Math.hypot(p.x - x, p.z - z) > ARENA.ZONE_R + 0.4)) return { x, z, k, left: ARENA.ZONE_S - (Math.max(0, t) - k * ARENA.ZONE_S) }; } return { x: 6, z: 0, k, left: 1 }; }
export const powerOf = (ride) => rideOf("arena", ride);
export const arenaStart = (slot, n) => { const a = (slot / Math.max(3, n)) * TAU; return { x: Math.cos(a) * 9, y: 0, z: Math.sin(a) * 9, a: Math.atan2(-Math.cos(a), -Math.sin(a)) }; };
/** Apakah dorongan mengenai pemain di b? Mengembalikan arah terpental. */
export function shoved(fx, b) { const dx = b.x - fx.x, dz = b.z - fx.z, d = Math.hypot(dx, dz); if (d > fx.r) return null; const k = 11 - (d / fx.r) * 3; return { vx: (dx / (d || 1)) * k, vy: 5, vz: (dz / (d || 1)) * k }; }
export const arenaRules = {
  setup: (active, options) => { const scores = {}, p3 = {}; active.forEach(([id], slot) => { scores[id] = { score: 0, slot, ...(options.mode === "tim" ? { team: slot % 2 } : {}) }; p3[id] = arenaStart(slot, active.length); }); return { scores, p3, lasts: options.minutes * 60000 }; },
  over: (room, now, active) => arcadeOver(room, now, active, false), results: (room) => arcadeResults(room, { pick: (s) => ({ stars: s.stars ?? 0, zone: s.zone ?? 0, hits: s.hits ?? 0 }) }),
};
