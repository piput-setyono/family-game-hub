// Moto Rush 3D: trek, checkpoint, bantuan mengemudi, dan peringkat (murni; dipakai klien dan uji).
import { Track3D, loop, wrapA } from "./track3d.js";
import { SHAPES, fit, rolling, winding } from "./long-track.js";
import { rideOf } from "./rides.js";
import { isBot } from "./bots.js";

export const MOTO = { COUNTDOWN_MS: 7000, MAX_MS: 270000, LATE_MS: 45000, END_MS: 4500, GATES: 8, BOOST_S: 1.3 };
export const VEHICLE_MOTO = { top: 20, accel: 11, brake: 26, reverse: 5, drag: 0.45, turn: 2.6, grip: 7.5, radius: 0.62 };
export const TRACKS = {
  hijau:  { name: "Pulau Hijau", hills: 1, ramps: 2, boosts: 3, pts: [[0, 0, 0], [45, -4, 0], [85, 8, 2], [104, 42, 5], [86, 76, 7], [48, 80, 6], [28, 58, 3], [-4, 50, 3], [-34, 72, 5], [-70, 66, 4], [-82, 30, 1], [-58, 2, 0]] },
  gurun:  { name: "Gurun Jingga", hills: 1.5, ramps: 3, boosts: 4, pts: [[0, 0, 1], [50, 0, 1], [90, -14, 3], [118, 14, 6], [100, 46, 8], [62, 40, 5], [48, 66, 3], [70, 98, 5], [44, 124, 8], [4, 110, 7], [6, 72, 3], [-22, 52, 1], [-58, 66, 2], [-84, 40, 4], [-60, 8, 3]] },
  permen: { name: "Bukit Permen", hills: 1.8, ramps: 3, boosts: 4, pts: [[0, 0, 0], [40, 6, 1], [70, -18, 3], [108, -10, 6], [112, 30, 9], [80, 48, 7], [84, 84, 9], [50, 104, 6], [18, 82, 3], [34, 50, 2], [2, 38, 1], [-30, 54, 3], [-34, 90, 6], [-72, 98, 8], [-92, 62, 6], [-70, 24, 3], [-36, -2, 1]] },
  kilat:  { name: "Oval Kilat", theme: "pantai", hills: 0.8, ramps: 1, boosts: 2, pts: loop(44, 0, 0, 12, 1.4, 5.5) },
  salju:  { name: "Lereng Salju", theme: "salju", hills: 1.6, ramps: 3, boosts: 4, pts: loop(128, 3, 0.2, 18, 1.1, 10) },
  jamur:  { name: "Keliling Hutan Jamur", theme: "jamur", hills: 1.5, ramps: 4, boosts: 5, pts: loop(176, 5, 0.13, 30, 1.1, 12) },
  gp2:    { name: "Grand Prix Pulau", km: 2, theme: "hijau", hills: 1.4, ramps: 5, boosts: 6, pts: fit(SHAPES.grandprix, 1957).map(rolling(12)) },
  tur5:   { name: "Tur Gurun", km: 5, theme: "gurun", hills: 1.6, ramps: 10, boosts: 14, pts: winding({ cols: 4, rows: 5, seed: 19, metres: 4982 }).map(rolling(14, 1)) },
  tur10:  { name: "Keliling Nusa", km: 10, theme: "pantai", hills: 1.4, ramps: 18, boosts: 26, pts: winding({ cols: 7, rows: 8, seed: 15, metres: 9977 }).map(rolling(12, 2)) },
};
const cache = {};
export const motoTrack = (id) => (cache[id] ??= new Track3D(TRACKS[id] ?? TRACKS.hijau));
/** Tempat mulai: dua lajur di belakang garis. */
export const gridSpot = (track, slot) => { const s = track.length - 5 - Math.floor(slot / 2) * 4, p = track.at(s, slot % 2 ? -2 : 2); return { ...p, s }; };

/** Kemajuan pemain. n = jumlah gerbang yang dilewati berurutan; gerbang ke-GATES = satu putaran. */
export const newProgress = (s) => ({ n: 0, s, turns: 0 });
export function advance(track, pr, s, now) {
  let ds = s - pr.s; if (ds > track.length / 2) ds -= track.length; if (ds < -track.length / 2) ds += track.length;
  const from = pr.s, gap = track.length / MOTO.GATES; pr.s = s; if (ds <= 0 || ds > gap / 2) return null; // mundur atau dipindahkan: tidak dihitung
  const goal = (((pr.n + 1) % MOTO.GATES) * gap), ahead = (goal - from + track.length) % track.length;
  if (ahead > ds) return null; pr.n++; return { n: pr.n, lap: pr.n % MOTO.GATES === 0, at: now };
}
/** Jarak total untuk peringkat: gerbang yang sah + jarak sejak gerbang terakhir. */
export function distance(track, n, s) { const gap = track.length / MOTO.GATES; let r = (s - (n % MOTO.GATES) * gap + track.length) % track.length; if (r > track.length * 0.6) r -= track.length; return n * gap + Math.max(-30, Math.min(gap, r)); }
/** Urutan: yang finis lebih dulu, lalu yang paling jauh. rows: [{ id, fin?, dist }] */
export const standings = (rows) => [...rows].sort((a, b) => (a.fin ?? Infinity) - (b.fin ?? Infinity) || b.dist - a.dist || (a.id < b.id ? -1 : 1));

/** Bantuan mengemudi untuk anak: "tanpa", "ringan" (belok dibantu), "penuh" (gas dan belok sendiri). */
export const ASSIST = { ringan: "Bantuan ringan", penuh: "Bantuan penuh", tanpa: "Tanpa bantuan" };
export function assistInput(track, b, inp, level, lane = 0) {
  if (level === "tanpa") return inp; const q = track.near(b.x, b.z), look = 5 + Math.max(0, b.v) * 0.5, t = track.ahead(q, look, lane), want = Math.max(-1, Math.min(1, -wrapA(Math.atan2(t.x - b.x, t.z - b.z) - b.a) * 2.4)), own = Math.min(1, Math.abs(inp.steer));
  if (level === "ringan") return { ...inp, steer: Math.max(-1, Math.min(1, inp.steer + want * 0.5 * (1 - own * 0.75) * (b.v > 2 ? 1 : 0))) };
  let bend = 0; for (let o = 4; o < 22; o += 6) bend = Math.max(bend, Math.abs(track.at(q.s + o).k)); const safe = bend > 0.02 ? Math.sqrt(16 / bend) : 99;
  return { ...inp, steer: Math.max(-1, Math.min(1, inp.steer * 0.8 + want * (1 - own * 0.8))), gas: !inp.brake && (inp.gas || b.v < safe), brake: inp.brake || b.v > safe + 4 };
}
/** Gas otomatis: melaju sendiri, mengendur sedikit di tikungan tajam, dan berhenti selama rem ditekan. */
export function autoGas(track, b, inp) { if (inp.brake) return false; const s = track.near(b.x, b.z).s; let bend = 0; for (let o = 4; o < 22; o += 6) bend = Math.max(bend, Math.abs(track.at(s + o).k)); return bend < 0.02 || b.v < Math.sqrt(16 / bend) * 1.2; }
const turnTo = (a, t, k) => { const d = wrapA(t - a); return wrapA(a + Math.max(-k, Math.min(k, d))); };
/** Gas ditekan tetapi motor diam (menempel pagar atau papan miring): putar ke arah jalan. true = sudah terlalu lama, kembalikan ke jalan. */
export function unstick(track, b, gas, q, dt) {
  b.still = gas && Math.hypot(b.vx, b.vz) < 1 ? (b.still ?? 0) + dt : 0; if (b.still > 0.3) b.a = turnTo(b.a, q.a, 3.2 * dt); return b.still > 2.2;
}
/** Pagar lembut: pemain tidak bisa keluar jauh dari jalan. */
export function fence(track, b) {
  const q = track.near(b.x, b.z), over = Math.abs(q.d) - q.limit + 0.7; if (over <= 0) return { q, hit: false };
  b.a = turnTo(b.a, q.a, 0.05); // moncong diarahkan menyusuri pagar, jadi motor meluncur dan tidak tersangkut
  const g = Math.sign(q.d), nx = -Math.cos(q.a) * g, nz = Math.sin(q.a) * g; b.x += nx * over; b.z += nz * over; const out = b.vx * nx + b.vz * nz; if (out < 0) { b.vx -= nx * out * 1.2; b.vz -= nz * out * 1.2; } return { q: track.near(b.x, b.z), hit: out < -3 };
}
export const onRoadFactor = (track, q, rough = 1) => (q.cut ? 0.84 : Math.abs(q.d) > track.half + 0.8 ? 0.55 * rough : 1);
/** Angka fisika untuk tipe motor yang dipilih. */
/** Kelas kecepatan: laju, tarikan, dan sedikit kelincahan. */
export const SPEED = { santai: 0.84, biasa: 1, kilat: 1.24 };
export const speedUp = (spec, kelas) => { const k = SPEED[kelas] ?? 1; return { ...spec, top: spec.top * k, accel: spec.accel * k, turn: spec.turn * k ** 0.35 }; };
export const motoSpec = (ride, kelas) => { const r = rideOf("moto", ride); return speedUp({ ...VEHICLE_MOTO, top: VEHICLE_MOTO.top * r.top, accel: VEHICLE_MOTO.accel * r.accel, turn: VEHICLE_MOTO.turn * r.turn, rough: r.rough }, kelas); };

/** Hasil akhir. scores: { id: { n, s, fin, lap } } */
export function raceResults(players, scores, track, laps, startAt) {
  const rows = standings(Object.entries(scores).filter(([id]) => players[id]).map(([id, v]) => ({ id, ...v, dist: distance(track, v.n ?? 0, v.s ?? 0) })));
  const total = laps * MOTO.GATES; return rows.map((r, i) => { const p = players[r.id]; return { uid: r.id, name: p.name, char: p.char, ...(p.look ? { look: p.look } : {}), rank: i + 1, ms: r.fin ? r.fin - startAt : null, lap: r.lap ?? null, gates: Math.min(total, r.n ?? 0), total, score: r.fin ? [100, 85, 70, 60, 50, 40][i] ?? 40 : Math.round((30 * (r.n ?? 0)) / total) }; }).map((r) => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null)));
}
/** Waktu tunggu sesudah pemain pertama finis: 45 detik, atau sepersepuluh waktu terlama di sirkuit panjang. */
export const lateMs = (race) => Math.max(MOTO.LATE_MS, Math.round((race.endAt - race.startAt) / 10));
/** Selesai bila semua yang online sudah finis, atau 45 detik setelah pemain pertama finis. */
export function raceOver(live, race, now, active) {
  const list = Object.entries(live.scores), fins = list.filter(([id]) => !isBot(id)).map(([, s]) => s.fin).filter(Boolean); if (list.every(([id, s]) => s.fin || !active(id))) return fins.length ? now >= Math.max(...fins) + MOTO.END_MS : now > race.startAt + 15000;
  return now >= Math.min(race.endAt, fins.length ? Math.min(...fins) + lateMs(race) : Infinity);
}

const r2 = (n) => Math.round(n * 100) / 100;
/** Aturan balapan untuk registri game 3D (g3.js). trackOf(id) memberi treknya. */
export const raceRules = (trackOf, keyOf = (o) => `${o.track}-${o.laps}${o.kelas && o.kelas !== "biasa" ? `-${o.kelas}` : ""}`) => ({
  setup: (active, options) => { const track = trackOf(options.track), scores = {}, p3 = {}; active.forEach(([id], slot) => { const g = gridSpot(track, slot); scores[id] = { score: 0, n: 0, s: r2(g.s), slot }; p3[id] = { x: g.x, y: g.y, z: g.z, a: g.a }; }); return { scores, p3, lasts: Math.max(MOTO.MAX_MS, Math.round((track.length * options.laps) / 8) * 1000) }; },
  over: (room, now, active) => raceOver(room.live, room.race, now, active),
  results: ({ players, live, race, options, p3 }) => { const track = trackOf(options.track), scores = Object.fromEntries(Object.entries(live.scores).map(([id, s]) => [id, !s.fin && p3?.[id] ? { ...s, s: track.near(p3[id].x, p3[id].z).s } : s])); return raceResults(players, scores, track, options.laps, race.startAt); },
  record: ({ options }, rows) => (rows[0]?.ms ? { key: keyOf(options), ms: rows[0].ms, names: rows[0].name } : null),
});
