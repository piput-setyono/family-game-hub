// Jago Bidik 3D: sasaran ronde demi ronde dan galeri tembak rebutan (murni). Semua gerak sasaran adalah fungsi waktu.
import { mulberry32 } from "./track.js";
import { arcadeOver, arcadeResults } from "./sky.js";
import { rideOf } from "./rides.js";

export const AIM = { ROUND: 17, READY: 2.5, SHOTS: 3, DIST: [14, 20, 27, 35, 44], R: 1.25, EYE: 1.65, TARGETS: 10, RESPAWN: 1600, YAW: 0.9, UP: 0.75, DOWN: -0.35 };
export const standX = (slot) => (3.5 - slot) * 3;
export const roundAt = (t) => { const i = Math.floor(Math.max(0, t) / AIM.ROUND); return i < AIM.DIST.length ? { i, t: Math.max(0, t) - i * AIM.ROUND, dist: AIM.DIST[i] } : null; };
/** Angin tiap ronde (m/dtk²), ke kiri layar bila positif. Tingkat mudah tanpa angin. */
export const windAt = (seed, i, level) => (level === "mudah" || i < 1 ? 0 : Math.round((mulberry32(seed + i * 71)() - 0.5) * ({ sulit: 9, ahli: 14 }[level] ?? 5) * 10) / 10);
export const boardAt = (slot, round, t, level) => ({ x: standX(slot) + (level === "ahli" ? Math.sin(t * 1.25 + slot) * 1.3 : level === "sulit" && round.i > 1 ? Math.sin(t * 0.9 + slot) * 1.1 : 0), y: AIM.EYE + 0.15, z: round.dist });
export const ringScore = (d) => (d > AIM.R ? 0 : Math.max(1, 10 - Math.floor((d / AIM.R) * 10)));
/** Galeri: papan di rel, balon naik, dan bintang kecil bernilai besar. */
export function gameTarget(seed, i, n, t, level) {
  const r = mulberry32(seed + i * 977 + n * 6007), sp = { mudah: 0.65, sedang: 1, sulit: 1.4, ahli: 1.9 }[level] ?? 1, k = r(), ph = r() * 6.28, row = i % 3; if (i >= 8) return { type: "bintang", value: 40, r: 0.5, x: Math.sin(t * 0.7 * sp + ph) * 11, y: 6 + Math.sin(t * 1.3 * sp + ph) * 1.4, z: 24 + k * 6 };
  if (i >= 5) { const u = ((t * 0.16 * sp + k) % 1 + 1) % 1; return { type: "balon", value: 20, r: 0.62, x: (r() - 0.5) * 20 + Math.sin(t + ph) * 0.8, y: -0.5 + u * 10, z: 15 + r() * 8 }; } const w = 9 + row * 2; return { type: "papan", value: 10, r: 0.75, x: Math.sin(t * (0.42 + k * 0.25) * sp + ph) * w, y: 1.1 + row * 1.25, z: 13 + row * 4 };
}
export const targetReady = (s, now) => !s || now - s.t > AIM.RESPAWN;
export const weaponOf = (ride) => rideOf("panah", ride);
export const launch = (x, yaw, pitch, w) => ({ x, y: AIM.EYE - 0.12, z: 0.3, vx: Math.sin(yaw) * Math.cos(pitch) * w.speed, vy: Math.sin(pitch) * w.speed, vz: Math.cos(yaw) * Math.cos(pitch) * w.speed, t: 0 });
export function fly(p, dt, w, wind = 0) { p.t += dt; p.px = p.x; p.py = p.y; p.pz = p.z; p.vy -= w.drop * dt; p.vx += wind * w.sway * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; return p; }
/** Jarak lintasan terhadap titik c saat menembus bidang z = c.z, atau null. */
export function crossing(p, c) { if (p.pz > c.z || p.z < c.z) return null; const k = (c.z - p.pz) / (p.z - p.pz || 1), x = p.px + (p.x - p.px) * k, y = p.py + (p.y - p.py) * k; return { x, y, d: Math.hypot(x - c.x, y - c.y) }; }
/** Sudut angkat supaya proyektil tepat mengenai jarak dist; titik bidik di layar sudah memperhitungkannya. */
export const lift = (w, dist) => 0.5 * Math.asin(Math.min(1, (w.drop * dist) / w.speed ** 2));
/** Putaran perangkat (deg/dtk, kerangka perangkat) menjadi perubahan arah bidik; angle = sudut layar. */
export function gyroAim(rate, angle, dt) { const q = (angle * Math.PI) / 180, k = (Math.PI / 180) * dt, wx = rate.alpha ?? 0, wy = rate.beta ?? 0; return { yaw: (wx * Math.sin(q) + wy * Math.cos(q)) * k, pitch: (wx * Math.cos(q) - wy * Math.sin(q)) * k }; }
export const aimRules = {
  setup: (active, options) => { const scores = {}, p3 = {}; active.forEach(([id], slot) => { scores[id] = { score: 0, slot, ...(options.team === "tim" ? { team: slot % 2 } : {}) }; p3[id] = { x: standX(slot), y: 0, z: 0, a: 0 }; }); return { scores, p3, lasts: options.mode === "sasaran" ? AIM.DIST.length * AIM.ROUND * 1000 : 75000 }; },
  over: (room, now, active) => arcadeOver(room, now, active, false), results: (room) => arcadeResults(room, { pick: (s) => ({ hits: s.hits ?? 0, shots: s.shots ?? 0, bull: s.bull ?? 0 }) }),
};
