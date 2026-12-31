// Jalan Raya 3D: jalan lurus empat jalur, dua arah, lajur kiri (murni). Semua kendaraan adalah fungsi waktu,
// jadi setiap HP melihat lalu lintas yang sama tanpa mengirim posisinya.
import { mulberry32 } from "./track.js";
import { arcadeResults } from "./sky.js";
import { rideOf } from "./rides.js";
import { isBot } from "./bots.js";

export const ROAD = { LANE: 3.4, HALF: 6.8, EDGE: 8.4, WIDTH: 1.6, LENGTH: 3.2, SAFE: 3.4, STALL: 1.5, HP: 3, COINS: 10, MAX_TURBO: 3, TURBO_S: 2.4, LATE_MS: 45000, MAX_MS: 420000 };
/** Tengah tiap jalur. Menghadap +z, kiri layar = +x: dua jalur pertama searah, dua berikutnya berlawanan. */
export const LANES = [5.1, 1.7, -1.7, -5.1];
export const LEVELS = {
  mudah:  { cruise: 15, own: 8,   opp: 8,  gap: 46, gapOpp: 58, fill: 0.72 },
  sedang: { cruise: 18, own: 9,   opp: 10, gap: 40, gapOpp: 47, fill: 0.82 },
  sulit:  { cruise: 21, own: 9.5, opp: 13, gap: 35, gapOpp: 40, fill: 0.9 },
  ahli:   { cruise: 25, own: 10.5, opp: 15, gap: 34, gapOpp: 38, fill: 0.94 },
};
export const KINDS = [
  { model: "sedan", color: "#e8413c", len: 3.9, w: 1.72 }, { model: "taksi", color: "#ffd23f", len: 3.9, w: 1.72 }, { model: "sedan", color: "#22b8c7", len: 3.9, w: 1.72 },
  { model: "van", color: "#8f6be8", len: 4.1, w: 1.8 }, { model: "pikap", color: "#3ecf7a", len: 4.2, w: 1.78 }, { model: "truk", color: "#2f7df6", len: 6, w: 2 }, { model: "bus", color: "#ff9f43", len: 7, w: 2.05 },
];
const PICK = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 6], levelOf = (id) => LEVELS[id] ?? LEVELS.mudah, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Kendaraan ke-k di satu jalur, atau null bila tempat itu kosong. Dua jalur searah berselang-seling, jadi selalu ada celah. */
function slot(seed, L, lane, k) {
  if (k < 0) return null; const own = lane < 2, gap = own ? L.gap : L.gapOpp, r = mulberry32(seed + lane * 7001 + k * 131 + 17), base = 58 + (k + (lane % 2) * 0.5) * gap + (r() - 0.5) * gap * 0.16;
  if (r() > Math.min(0.96, L.fill + base / 9000)) return null; return { id: `${lane}:${k}`, lane, x: LANES[lane], base, own, kind: PICK[Math.floor(r() * PICK.length)] };
}
/** Semua kendaraan di antara z0 dan z1 pada detik t. */
export function carsAt(seed, level, z0, z1, t) {
  const L = levelOf(level), out = []; for (let lane = 0; lane < 4; lane++) { const own = lane < 2, gap = own ? L.gap : L.gapOpp, go = own ? L.own * Math.max(0, t) : -L.opp * t, from = Math.floor((z0 - go - 58) / gap) - 2, to = Math.ceil((z1 - go - 58) / gap) + 1; for (let k = Math.max(0, from); k <= to; k++) { const c = slot(seed, L, lane, k); if (!c) continue; const z = c.base + go; if (z >= z0 && z <= z1) out.push({ ...c, z }); } } return out;
}
/** Koin, bintang turbo, dan hati (mode Kejar jarak). Tiap pemain mengambil miliknya sendiri. */
export function itemsAt(seed, z0, z1, hearts) {
  const out = []; for (let j = Math.max(1, Math.floor(z0 / 26) - 1); j <= z1 / 26; j++) { const r = mulberry32(seed + j * 389 + 5), kind = r(), lane = Math.floor(r() * 4), z = j * 26 + r() * 6; if (kind < 0.62) for (let i = 0; i < 4; i++) out.push({ id: `${j}.${i}`, type: "koin", x: LANES[lane], z: z + i * 3 }); else if (kind < 0.74) out.push({ id: `${j}`, type: "turbo", x: LANES[lane], z }); else if (hearts && kind < 0.8) out.push({ id: `${j}`, type: "hati", x: LANES[lane], z }); } return out.filter((i) => i.z >= z0 && i.z <= z1);
}
export const carSpec = (ride, level, dist = 0, chase = false) => { const r = rideOf("traffic", ride), L = levelOf(level), c = L.cruise * r.top * (chase ? 1 + Math.min(0.4, dist / 6000) : 1); return { cruise: c, turbo: c + 9, slow: 5, accel: r.accel, turn: r.turn }; };
export const newCar = (x, z) => ({ x, y: 0, z, a: 0, v: 0, sx: 0 });
/** Satu langkah mengemudi. inp: { steer: -1 kiri..1 kanan, brake, turbo, go }. Gas otomatis; tanpa belok, mobil kembali ke tengah jalur. */
export function drive(b, inp, S, dt) {
  const off = Math.abs(b.x) > ROAD.HALF + 0.2, stuck = (b.stall = Math.max(0, (b.stall ?? 0) - dt)) > 0, goal = !inp.go || stuck ? 0 : (inp.brake ? S.slow : inp.turbo ? S.turbo : S.cruise) * (off ? 0.6 : 1); b.v += clamp(goal - b.v, -(inp.brake || !inp.go || stuck ? 24 : 14) * dt, (inp.turbo ? 16 : 8) * S.accel * dt);
  const lane = LANES.reduce((m, x) => (Math.abs(x - b.x) < Math.abs(m - b.x) ? x : m)), grip = Math.min(1, b.v / 7), want = inp.steer ? -inp.steer * 8.2 * S.turn * grip : clamp((lane - b.x) * 2.4, -2.4, 2.4) * grip; b.sx += (want - b.sx) * Math.min(1, dt * 9);
  b.x += b.sx * dt; b.z += b.v * dt; if (Math.abs(b.x) > ROAD.EDGE) { b.x = Math.sign(b.x) * ROAD.EDGE; b.sx = 0; } b.a = Math.atan2(b.sx * 0.85, b.v + 5); return b;
}
export const touching = (b, c) => { const K = KINDS[c.kind]; return Math.abs(b.x - c.x) < (ROAD.WIDTH + K.w) / 2 - 0.16 && Math.abs(b.z - c.z) < (ROAD.LENGTH + K.len) / 2 - 0.2; };
/** Tabrakan kartun: mobil terpental ke samping dan berhenti sejenak, jadi menghindar selalu lebih cepat daripada menerobos. */
export function bump(b, c) { b.v = Math.min(b.v, 4); b.stall = ROAD.STALL; b.sx = (Math.sign(b.x - c.x) || 1) * 5; }

// Aturan database membatasi posisi ±400 m, jadi jalan yang panjang dilipat bolak-balik; y menyimpan jarak kasar untuk membukanya lagi.
/** Waktu tunggu sesudah pemain pertama finis: lebih lama di jarak jauh. */
export const lateMs = (length) => Math.max(ROAD.LATE_MS, length * 12);
const FOLD = 720, KY = 0.018;
export function pack(b) { const m = (((b.z + 360) % (2 * FOLD)) + 2 * FOLD) % (2 * FOLD); return { ...b, y: b.z * KY, z: m < FOLD ? m - 360 : 3 * 360 - m }; }
export function unpack(p) { const about = p.y / KY, n0 = Math.floor((about + 360) / FOLD); let best = null; for (let n = n0 - 1; n <= n0 + 1; n++) { const z = n * FOLD + (n % 2 ? 360 - p.z : p.z + 360) - 360; if (best === null || Math.abs(z - about) < Math.abs(best - about)) best = z; } return { ...p, y: 0, z: best }; }
export const roadStart = (slotNo) => ({ x: LANES[slotNo % 2 ? 0 : 1], y: 0, z: 2 - Math.floor(slotNo / 2) * 5, a: 0 });

export const trafficRules = {
  setup: (active, options) => { const scores = {}, p3 = {}, race = options.mode === "lomba"; active.forEach(([id], i) => { scores[id] = { score: 0, slot: i, far: 0, coins: 0, ...(race ? {} : { hp: ROAD.HP }) }; p3[id] = pack(roadStart(i)); }); return { scores, p3, lasts: race ? Math.max(ROAD.MAX_MS, options.length * 125) : options.minutes * 60000 }; },
  over: ({ live, race, options }, now, active) => {
    const list = Object.entries(live.scores); if (options.mode === "lomba") { const fins = list.filter(([id]) => !isBot(id)).map(([, s]) => s.fin).filter(Boolean); if (list.every(([id, s]) => s.fin || !active(id))) return fins.length ? now >= Math.max(...fins) + 4000 : now > race.startAt + 15000; return now >= Math.min(race.endAt, fins.length ? Math.min(...fins) + lateMs(options.length) : Infinity); }
    if (now >= race.endAt + 1200) return true; const last = Math.max(0, ...list.map(([, s]) => s.out ?? 0)); return now > race.startAt + 3000 && list.every(([id, s]) => s.out || !active(id)) && now > last + 2600;
  },
  results: (room) => {
    const { players, live, race, options } = room; if (options.mode !== "lomba") return arcadeResults(room, { pick: (s) => ({ far: s.far ?? 0, coins: s.coins ?? 0 }) });
    const rows = Object.entries(live.scores).filter(([id]) => players[id]).map(([uid, s]) => ({ uid, name: players[uid].name, char: players[uid].char, ...(players[uid].look ? { look: players[uid].look } : {}), coins: s.coins ?? 0, fin: s.fin ?? Infinity, far: s.far ?? 0 })).sort((a, b) => a.fin - b.fin || b.far - a.far || (a.uid < b.uid ? -1 : 1));
    return rows.map(({ fin, far, ...r }, i) => { const pct = clamp(Math.round((100 * far) / options.length), 0, 99), done = Number.isFinite(fin); return { ...r, rank: i + 1, ...(done ? { ms: fin - race.startAt, gates: 100 } : { gates: pct }), total: 100, score: done ? [100, 85, 70, 60, 50, 45][i] ?? 40 : Math.round(pct * 0.3) }; });
  },
  record: ({ options }, rows) => (options.mode === "lomba" && rows[0]?.ms ? { key: `${options.level}-${options.length}`, ms: rows[0].ms, names: rows[0].name } : null),
};
