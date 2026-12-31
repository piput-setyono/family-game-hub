// Motocross 3D: lintasan tanah empat jalur, gundukan, lumpur, pendingin, dan suhu mesin (murni).
import { mulberry32 } from "./track.js";
import { Track3D, loop } from "./track3d.js";
import { SHAPES, fit, rolling, winding } from "./long-track.js";
import { rideOf } from "./rides.js";

export const TRAIL = { LANE: 2.2, HALF: 4.4, TOP: 15, TURBO: 21, GRAVITY: 13, FALL_S: 1.7, HOT_S: 2.8, HEAT: 0.17, COOL: 0.13 };
export const LANE_D = [3.3, 1.1, -1.1, -3.3];
export const TRAIL_TRACKS = {
  stadion: { name: "Stadion Oval", theme: "tanah_hijau", seed: 4, pts: loop(52, 0, 0, 14, 1.45) },
  gurun:   { name: "Gurun Berliku", theme: "tanah_gurun", seed: 21, pts: loop(88, 3, 0.16, 18) },
  pantai:  { name: "Pantai Ombak", theme: "tanah_pantai", seed: 35, pts: loop(122, 2, 0.2, 20, 1.15) },
  salju:   { name: "Puncak Salju", theme: "tanah_salju", seed: 52, pts: loop(158, 5, 0.09, 30) },
  maraton: { name: "Maraton Rimba", theme: "tanah_hijau", seed: 77, pts: loop(208, 4, 0.14, 32, 1.12) },
  gp2:     { name: "Reli Bukit", km: 2, theme: "tanah_hijau", seed: 91, pts: fit(SHAPES.grandprix, 1957, true).map(rolling(0)) },
  tur5:    { name: "Reli Gurun", km: 5, theme: "tanah_gurun", seed: 118, pts: winding({ cols: 4, rows: 5, seed: 15, metres: 4982, flip: true }).map(rolling(0)) },
  tur10:   { name: "Reli Lintas Salju", km: 10, theme: "tanah_salju", seed: 143, pts: winding({ cols: 7, rows: 8, seed: 16, metres: 9977, flip: true }).map(rolling(0)) },
};
const LEVEL = { mudah: { gap: 1.5, h: 0.9, auto: 1, wet: 0.16 }, sedang: { gap: 1.15, h: 1, auto: 0.5, wet: 0.24 }, sulit: { gap: 0.85, h: 1.15, auto: 0.12, wet: 0.3 }, ahli: { gap: 0.72, h: 1.25, auto: 0, wet: 0.34 } };
const SHAPE = {
  kecil: [[0, 0], [4, 1.1], [5, 1.1], [9, 0]], meja: [[0, 0], [5, 1.7], [12, 1.7], [17, 0]], besar: [[0, 0], [7, 2.7], [8, 2.7], [15, 0]],
  ganda: [[0, 0], [4, 1.4], [5, 1.4], [9, 0], [13, 0], [17, 1.4], [18, 1.4], [22, 0]], ombak: [[0, 0], [2.5, 0.6], [5, 0], [7.5, 0.6], [10, 0], [12.5, 0.6], [15, 0]],
};
const cache = {}, courses = {}, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const idOf = (id) => (Object.hasOwn(TRAIL_TRACKS, id) ? id : "stadion");
export const trailTrack = (id) => (cache[idOf(id)] ??= Object.assign(new Track3D({ ...TRAIL_TRACKS[idOf(id)], half: TRAIL.HALF, edge: 2, ramps: 0, boosts: 0, hills: 0.35 }), { clear: 34 }));
/** Rintangan satu putaran: [{ type, s, len, from, to, pts? }]; from..to = nomor jalur yang terkena. */
export function trailCourse(id, level) {
  const key = `${idOf(id)}:${level}`; if (courses[key]) return courses[key]; const L = LEVEL[level] ?? LEVEL.mudah, track = trailTrack(id), r = mulberry32(TRAIL_TRACKS[idOf(id)].seed * 101 + 7), list = [], jumps = ["kecil", "meja", "besar", "ganda", "ombak", "kecil", "meja"]; let s = 34, n = 0;
  while (s < track.length - 46) {
    if (n % 5 === 4) { const from = Math.floor(r() * 4); list.push({ type: "dingin", s, len: 5, from, to: from }); s += 5; }
    else if (r() < L.wet) { const from = Math.floor(r() * 3); list.push({ type: "lumpur", s, len: 7, from, to: from + 1 }); s += 7; }
    else { const type = jumps[Math.floor(r() * jumps.length)], part = type === "kecil" && r() < 0.5, from = part && r() < 0.5 ? 2 : 0, pts = SHAPE[type].map(([a, h]) => [a, h * L.h]), len = pts.at(-1)[0]; list.push({ type, s, len, from, to: part ? from + 1 : 3, pts }); s += len; }
    s += (13 + r() * 11) * L.gap; n++;
  } return (courses[key] = { track, list, level: L, id: idOf(id) });
}
const mod = (s, l) => ((s % l) + l) % l;
/** Benda pada jarak s dan jalur tertentu. */
export function featureAt(C, s, lane) { const q = mod(s, C.track.length); for (const f of C.list) { if (f.s > q) return null; if (q <= f.s + f.len && lane >= f.from && lane <= f.to) return f; } return null; }
export function groundAt(C, s, lane) { const f = featureAt(C, s, lane); if (!f?.pts) return 0; const q = mod(s, C.track.length) - f.s; for (let i = 1; i < f.pts.length; i++) if (q <= f.pts[i][0]) { const [a, h] = f.pts[i - 1], [b, k] = f.pts[i]; return h + ((k - h) * (q - a)) / (b - a); } return 0; }
const slopeAt = (C, s, lane) => (groundAt(C, s, lane) - groundAt(C, s - 0.25, lane)) / 0.25;
export const trailStart = (track, slot) => ({ s: track.length - 5 - Math.floor(slot / 4) * 5, lane: slot % 4 });
export const newRider = (s, lane) => ({ s, lane, d: LANE_D[lane], v: 0, y: 0, vy: 0, slope: 0, pitch: 0, air: 0, onGround: true, temp: 0.15, hot: 0, fall: 0, ev: [] });
export const trailSpec = (ride) => rideOf("trail", ride);
/** Satu langkah. inp: { gas, turbo, up, down (sekali tekan: pindah jalur), nose (-1..1, saat melayang) }. Kejadian ada di b.ev. */
export function stepTrail(b, inp, C, dt, spec = trailSpec("0"), pull = 1) {
  b.ev.length = 0; const L = C.level; b.fall = Math.max(0, b.fall - dt); b.hot = Math.max(0, b.hot - dt); const stuck = b.fall > 0 || b.hot > 0, f = featureAt(C, b.s, b.lane), turbo = inp.turbo && !stuck, gas = (inp.gas || turbo) && !stuck;
  if (b.onGround && !stuck) { if (inp.up && b.lane > 0) { b.lane--; b.ev.push("lane"); } if (inp.down && b.lane < 3) { b.lane++; b.ev.push("lane"); } } const goal = LANE_D[b.lane]; b.d += clamp(goal - b.d, -8 * dt, 8 * dt);
  // Suhu mesin: turbo memanaskan; terlalu panas = motor mogok sebentar.
  b.temp = clamp(b.temp + (turbo ? TRAIL.HEAT / spec.cool : b.temp > 0.32 || !gas ? -TRAIL.COOL * spec.cool : 0.03) * dt, 0.05, 1.01); if (b.temp >= 1) { b.hot = TRAIL.HOT_S; b.temp = 0.45; b.ev.push("hot"); }
  let top = (turbo ? TRAIL.TURBO : gas ? TRAIL.TOP : 0) * spec.top * pull; if (b.onGround && f?.type === "lumpur") { if (top > 6) top = 6; if (!b.wet) b.ev.push("mud"); b.wet = true; } else b.wet = false; if (b.onGround && f?.type === "dingin" && b.temp > 0.2) { if (b.temp > 0.4) b.ev.push("cool"); b.temp = 0.12; }
  if (b.onGround) {
    b.v += clamp(top - b.v, -(stuck ? 16 : top < b.v && b.wet ? 26 : 7) * dt, (turbo ? 11 : 8) * spec.accel * dt) - b.slope * 3.4 * dt; b.v = Math.max(0, b.v); const s1 = b.s + b.v * dt, g = groundAt(C, s1, b.lane), fly = b.y + b.slope * b.v * dt;
    if (b.v > 6 && fly > g + 0.012 + 0.0015 * b.v && b.fall <= 0) { b.onGround = false; b.vy = b.slope * b.v * 0.96; b.y = fly; b.air = 0; if (b.vy > 1.5) b.ev.push("jump"); } else { b.y += clamp(g - b.y, -9 * dt, Math.max(9, b.v) * dt); b.slope = slopeAt(C, s1, b.lane); const want = Math.atan(b.slope); b.pitch += (want - b.pitch) * Math.min(1, dt * 16); } b.s = s1; return b;
  }
  b.air += dt; b.vy -= TRAIL.GRAVITY * dt; b.y += b.vy * dt; b.s += b.v * dt; b.pitch = clamp(b.pitch + ((Math.atan2(b.vy, b.v + 1) - b.pitch) * 5 * L.auto + (inp.nose ?? 0) * 2.6 - 0.55 * (1 - L.auto)) * dt, -1.5, 1.5);
  const g = groundAt(C, b.s, b.lane); if (b.y <= g) {
    b.y = g; b.onGround = true; b.slope = slopeAt(C, b.s, b.lane); const off = Math.abs(b.pitch - Math.atan(b.slope)); if (off > 0.78 && b.air > 0.35) { b.fall = TRAIL.FALL_S; b.v *= 0.35; b.ev.push("fall"); } else if (b.air > 0.45 && off < 0.3) { b.v = Math.min(TRAIL.TURBO, b.v + 1.6); b.ev.push("perfect"); } else if (b.air > 0.2) { b.v *= 1 - off * 0.25; b.ev.push("land"); } b.air = 0;
  } return b;
}
