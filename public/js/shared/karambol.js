// Karambol: papan persegi, buah, dan gerak setrika (murni). Penembak menghitung hasil lalu mengirim letak akhirnya,
// sehingga semua HP selalu sepakat walau pembulatan angkanya sedikit berbeda.
import { arcadeResults } from "./sky.js";

export const CR = { H: 5, R: 0.21, SR: 0.29, POCKET: 0.42, BASE: 3.75, SPAN: 2.6, MAX: 17, FRICTION: 4.2, TURN_MS: 30000, ALL: 19 };
export const VALUE = { h: 10, p: 20, r: 50 };
const P = CR.H - 0.3, POCKETS = [[P, P], [P, -P], [-P, P], [-P, -P]];
/** Susunan awal: ratu di tengah, enam di lingkar dalam, dua belas di lingkar luar, warna berselang. */
export function rack() { const out = [{ c: "r", x: 0, y: 0 }], d = CR.R * 2.04; for (let i = 0; i < 6; i++) out.push({ c: i % 2 ? "h" : "p", x: Math.cos((i * Math.PI) / 3) * d, y: Math.sin((i * Math.PI) / 3) * d }); for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6 + Math.PI / 12, k = d * 1.95; out.push({ c: i % 2 ? "p" : "h", x: Math.cos(a) * k, y: Math.sin(a) * k }); } return out; }
export const packCoins = (list) => list.map((q) => `${q.c}${Math.round(q.x * 1000)},${Math.round(q.y * 1000)}`).join(";");
export const readCoins = (s) => (s ? s.split(";").map((q) => { const [x, y] = q.slice(1).split(","); return { c: q[0], x: Number(x) / 1000, y: Number(y) / 1000 }; }) : []);
/** Sisi duduk 0..3: garis setrika ada di bawah layar pemain itu. pos -1..1 sepanjang garis. */
export const strikerAt = (side, pos) => { const u = pos * CR.SPAN, a = (side * Math.PI) / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)); return { x: u * c + CR.BASE * s, y: u * s - CR.BASE * c }; };
export const sideOf = (slot, n) => (n === 2 ? [0, 2][slot] : slot % 4);
/** Setrika tidak boleh diletakkan menimpa buah. */
export const placeFree = (coins, s) => coins.every((q) => Math.hypot(q.x - s.x, q.y - s.y) > CR.R + CR.SR + 0.01);
export function newShot(coins, s, angle, power) { const v = Math.max(0.12, Math.min(1, power)) * CR.MAX; return { b: [{ c: "s", x: s.x, y: s.y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, r: CR.SR, m: 2.2 }, ...coins.map((q) => ({ ...q, vx: 0, vy: 0, r: CR.R, m: 1 }))], in: [], t: 0, ev: [] }; }
/** Satu langkah tetap; mengembalikan true selama masih ada yang bergerak. */
export function stepShot(S, dt = 1 / 240) {
  S.ev.length = 0; S.t += dt; let moving = false; const B = S.b; for (const q of B) { if (q.gone) continue; const v = Math.hypot(q.vx, q.vy); if (v < 0.03) { q.vx = q.vy = 0; continue; } moving = true; const k = Math.max(0, v - CR.FRICTION * dt) / v; q.vx *= k; q.vy *= k; q.x += q.vx * dt; q.y += q.vy * dt; const lim = CR.H - q.r; if (Math.abs(q.x) > lim) { q.x = Math.sign(q.x) * lim; q.vx *= -0.78; S.ev.push("rail"); } if (Math.abs(q.y) > lim) { q.y = Math.sign(q.y) * lim; q.vy *= -0.78; S.ev.push("rail"); } }
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j]; if (a.gone || b.gone) continue; const dx = b.x - a.x, dy = b.y - a.y, R = a.r + b.r; if (Math.abs(dx) > R || Math.abs(dy) > R) continue; const d = Math.hypot(dx, dy); if (d >= R || d < 1e-9) continue; const nx = dx / d, ny = dy / d, M = a.m + b.m, over = R - d; a.x -= (nx * over * b.m) / M; a.y -= (ny * over * b.m) / M; b.x += (nx * over * a.m) / M; b.y += (ny * over * a.m) / M; const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (rel <= 0) continue; const J = (1.92 * rel) / (1 / a.m + 1 / b.m); a.vx -= (J * nx) / a.m; a.vy -= (J * ny) / a.m; b.vx += (J * nx) / b.m; b.vy += (J * ny) / b.m; S.ev.push(rel > 1 ? "clack" : "tick"); }
  for (const q of B) if (!q.gone && POCKETS.some(([x, y]) => Math.hypot(q.x - x, q.y - y) < CR.POCKET)) { q.gone = true; q.vx = q.vy = 0; S.in.push(q.c); S.ev.push("pocket"); } return moving && S.t < 9;
}
export const finishShot = (S) => { while (stepShot(S)); return S; };
/** Hasil tembakan: nilai, giliran lagi, dan sisa buah. Setrika masuk: -10 dan satu buah kembali ke tengah. */
export function judge(S) {
  const foul = S.in.includes("s"), got = S.in.filter((c) => c !== "s"), coins = S.b.slice(1).filter((q) => !q.gone).map(({ c, x, y }) => ({ c, x, y })); let points = got.reduce((n, c) => n + VALUE[c], 0); if (foul) { points = -10; for (const c of got) coins.push(home(coins, c)); } return { points, foul, again: !foul && got.length > 0, got: foul ? [] : got, coins };
}
function home(coins, c) { for (let k = 0; k < 60; k++) { const a = k * 2.4, d = 0.13 * Math.sqrt(k) * 2.2, x = Math.cos(a) * d, y = Math.sin(a) * d; if (coins.every((q) => Math.hypot(q.x - x, q.y - y) > CR.R * 2)) return { c, x, y }; } return { c, x: 0, y: 0 }; }
/** Lawan komputer: mencoba beberapa arah dan memilih yang terbaik, dengan sedikit meleset. */
export function robotShot(coins, side, rnd, sharp = 0.02) {
  let best = null; for (let k = 0; k < 26; k++) { let s, pos; for (let q = 0; q < 12; q++) { pos = rnd() * 2 - 1; s = strikerAt(side, pos); if (placeFree(coins, s)) break; } const t = coins[Math.floor(rnd() * coins.length)], pk = POCKETS[Math.floor(rnd() * 4)], d = Math.hypot(pk[0] - t.x, pk[1] - t.y), gx = t.x - ((pk[0] - t.x) / d) * (CR.R + CR.SR), gy = t.y - ((pk[1] - t.y) / d) * (CR.R + CR.SR), angle = Math.atan2(gy - s.y, gx - s.x), power = 0.45 + rnd() * 0.45, S = newShot(coins, s, angle, power); let on = true; while (on) on = stepShot(S, 1 / 160); const v = judge(S).points; if (!best || v > best.v) best = { v, pos, angle, power }; } return { pos: best.pos, angle: best.angle + (rnd() - 0.5) * sharp, power: best.power };
}
/** Keadaan permainan dari catatan tembakan terakhir. shots: { s0, s1, ... } */
export function board(room) {
  const list = Object.values(room.live?.shots ?? {}).filter((q) => q && !q.live && Number.isInteger(q.n)).sort((a, b) => a.n - b.n), last = list.at(-1), order = Object.entries(room.live?.scores ?? {}).sort((a, b) => a[1].slot - b[1].slot).map(([id]) => id), bot = room.options?.lawan === "komputer" && order.length === 1; const seats = bot ? [...order, "bot"] : order;
  return { n: list.length ? last.n + 1 : 0, last, coins: last ? readCoins(last.end) : rack(), turn: last ? last.next : seats[0], since: last ? last.t + 1500 + (last.ms ?? 0) : room.race?.startAt ?? 0, seats, score: last?.score ? JSON.parse(last.score) : {}, done: !!last && !readCoins(last.end).length };
}
export const nextSeat = (seats, id, alive) => { const i = seats.indexOf(id); for (let k = 1; k <= seats.length; k++) { const q = seats[(i + k) % seats.length]; if (q === "bot" || alive(q)) return q; } return id; };
export const carromRules = {
  setup: (active, options) => { const scores = {}, p3 = {}; active.forEach(([id], slot) => { scores[id] = { score: 0, slot, ...(options.team === "tim" ? { team: slot % 2 } : {}) }; p3[id] = { x: 0, y: 0, z: 0, a: 0 }; }); return { scores, p3, lasts: 1200000 }; },
  over: (room, now, active) => { const b = board(room); if (b.done) return now > b.since + 2500; return now >= room.race.endAt || !b.seats.some((id) => id !== "bot" && active(id)); },
  results: (room) => { const b = board(room), scores = Object.fromEntries(Object.entries(room.live.scores).map(([id, s]) => [id, { ...s, score: Math.max(0, b.score[id] ?? 0) }])); return arcadeResults({ ...room, live: { ...room.live, scores } }, { pick: () => (b.score.bot !== undefined ? { bot: b.score.bot } : {}) }); },
};
