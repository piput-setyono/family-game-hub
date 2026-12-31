// Rantai Warna 3D: rantai bola menyusuri jalur, ditembak supaya tiga warna sama bertemu (murni; berjalan di HP masing-masing).
import { mulberry32 } from "./track.js";
import { arcadeOver, arcadeResults } from "./sky.js";

export const MARBLE = { D: 0.84, SHOT: 27, BACK: 10, GIFT: 5 };
const LEVEL = { mudah: { speed: 0.5, colors: 3, n: 26 }, sedang: { speed: 0.68, colors: 4, n: 32 }, sulit: { speed: 0.88, colors: 4, n: 40 }, ahli: { speed: 1.02, colors: 5, n: 46 } };
const SHAPES = {
  spiral: (u) => { const a = 0.6 + u * Math.PI * 4.7, r = 9.2 - u * 5.9; return [Math.cos(a) * r * 1.22, Math.sin(a) * r * 0.86]; },
  bunga: (u) => { const a = -1.2 + u * Math.PI * 4.2, r = (9 - u * 5.2) * (1 + 0.1 * Math.sin(a * 5)); return [Math.cos(a) * r * 1.2, Math.sin(a) * r * 0.86]; },
  ular: (u) => { const k = u * 4, i = Math.min(3, Math.floor(k)), f = k - i, dir = i % 2 ? -1 : 1, y = [-6.6, -3.6, 3.6, 6.6][i], turn = Math.max(0, (f - 0.82) / 0.18), next = [-6.6, -3.6, 3.6, 6.6][Math.min(3, i + 1)]; return [dir * (-10 + 20 * Math.min(1, f / 0.9)), i === 3 ? y : y + (next - y) * (turn * turn * (3 - 2 * turn))]; },
};
const cache = {};
/** Jalur terukur menurut jarak: at(s) = { x, y, a }. */
export function marblePath(id) {
  const key = Object.hasOwn(SHAPES, id) ? id : "spiral"; if (cache[key]) return cache[key]; const raw = Array.from({ length: 901 }, (_, i) => SHAPES[key](i / 900)), p = [{ x: raw[0][0], y: raw[0][1], s: 0 }]; for (let i = 1; i < raw.length; i++) { const q = p[i - 1]; p.push({ x: raw[i][0], y: raw[i][1], s: q.s + Math.hypot(raw[i][0] - q.x, raw[i][1] - q.y) }); } const length = p.at(-1).s;
  return (cache[key] = { length, at(s) { const v = Math.max(0, Math.min(length, s)); let lo = 0, hi = p.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p[m].s <= v) lo = m; else hi = m; } const a = p[lo], b = p[hi], k = (v - a.s) / (b.s - a.s || 1); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, a: Math.atan2(b.y - a.y, b.x - a.x) }; } });
}
export function newBoard(seed, level, path) { const L = LEVEL[level] ?? LEVEL.mudah, S = { L, path, r: mulberry32(seed), wave: 0, balls: [], left: 0, shots: [], score: 0, popped: 0, best: 0, combo: 0, leaks: 0, rush: 0, id: 1, ev: [] }; nextWave(S); S.now = pick(S); S.next = pick(S); return S; }
const colorsOf = (S) => Math.min(6, S.L.colors + Math.floor(S.wave / 2));
function nextWave(S) { S.wave++; S.left = S.L.n + S.wave * 4; S.balls = []; S.rush = 2.2; S.run = 0; S.ev.push("wave"); }
/** Bola meriam selalu berwarna yang masih ada di rantai. */
function pick(S) { const have = [...new Set(S.balls.map((b) => b.c))], n = colorsOf(S); return have.length ? have[Math.floor(S.r() * have.length)] : Math.floor(S.r() * n); }
function fresh(S) { const n = colorsOf(S); if (S.run > 0) S.run--; else { S.last = Math.floor(S.r() * n); S.run = S.r() < 0.45 ? 1 : 0; } return { id: S.id++, c: S.last }; }
export function fire(S, angle) { if (S.shots.length > 1 || S.cool > 0) return false; S.shots.push({ id: S.id++, c: S.now, x: Math.cos(angle) * 0.9, y: Math.sin(angle) * 0.9, vx: Math.cos(angle) * MARBLE.SHOT, vy: Math.sin(angle) * MARBLE.SHOT }); S.now = S.next; S.next = pick(S); S.cool = 0.22; S.ev.push("fire"); return true; }
export function swap(S) { [S.now, S.next] = [S.next, S.now]; }
/** Kiriman lawan: bola tambahan dan dorongan sesaat. */
export function receive(S, n = MARBLE.GIFT) { S.left += n; S.rush = Math.max(S.rush, 0.9); S.ev.push("gift"); }
function burst(S, k, combo) {
  const B = S.balls, c = B[k]?.c; if (c === undefined) return 0; let a = k, b = k; while (a > 0 && B[a - 1].c === c && B[a].s - B[a - 1].s < MARBLE.D + 0.2) a--; while (b < B.length - 1 && B[b + 1].c === c && B[b + 1].s - B[b].s < MARBLE.D + 0.2) b++; const n = b - a + 1; if (n < 3) return 0;
  S.gone = B.splice(a, n); S.combo = combo; S.best = Math.max(S.best, combo); S.popped += n; S.score += n * 10 * combo; S.ev.push("pop"); if (combo >= 2 || n >= 6) S.ev.push("attack"); return n;
}
export function stepBoard(S, dt) {
  S.ev.length = 0; S.cool = Math.max(0, (S.cool ?? 0) - dt); S.rush = Math.max(0, S.rush - dt); const B = S.balls, D = MARBLE.D, v = S.L.speed * (1 + S.wave * 0.07) * (S.rush > 0 ? 9 : 1);
  if (!B.length && S.left > 0) { S.left--; B.push({ ...fresh(S), s: 0 }); } if (B.length) B[0].s += v * dt; for (let i = 1; i < B.length; i++) if (B[i].s < B[i - 1].s + D) B[i].s = B[i - 1].s + D; while (S.left > 0 && B.length && B[0].s >= D) { S.left--; B.unshift({ ...fresh(S), s: B[0].s - D }); }
  // Celah dengan warna sama di kedua ujungnya saling menarik; bertemu = ledakan beruntun.
  for (let i = 1; i < B.length; i++) { const gap = B[i].s - B[i - 1].s - D; if (gap < 0.02 || B[i].c !== B[i - 1].c) continue; let j = i; while (j < B.length - 1 && B[j + 1].s - B[j].s < D + 0.05) j++; const move = Math.min(gap, MARBLE.BACK * dt); for (let k = i; k <= j; k++) B[k].s -= move; if (move === gap) { if (!burst(S, i, S.combo + 1)) S.combo = 0; } break; }
  for (const q of S.shots) {
    q.x += q.vx * dt; q.y += q.vy * dt; let near = -1, nd = D * 0.92; B.forEach((b, i) => { const p = S.path.at(b.s), d = Math.hypot(p.x - q.x, p.y - q.y); if (d < nd) { nd = d; near = i; } }); if (near < 0) { if (Math.hypot(q.x, q.y) > 15) q.dead = true; continue; }
    q.dead = true; const p = S.path.at(B[near].s), ahead = (q.x - p.x) * Math.cos(p.a) + (q.y - p.y) * Math.sin(p.a) > 0, k = ahead ? near + 1 : near, s = ahead ? B[near].s + D : B[near].s; B.splice(k, 0, { id: q.id, c: q.c, s, pop: 1 }); for (let i = k + 1; i < B.length; i++) if (B[i].s < B[i - 1].s + D) B[i].s = B[i - 1].s + D; S.ev.push("hit"); if (!burst(S, k, 1)) S.combo = 0;
  } S.shots = S.shots.filter((q) => !q.dead);
  if (B.length && B.at(-1).s >= S.path.length) { S.leaks++; S.score = Math.max(0, S.score - 60); S.wave = Math.max(0, S.wave - 1); S.ev.push("leak"); nextWave(S); } else if (!B.length && !S.left) { S.score += 100; S.ev.push("clear"); nextWave(S); } return S;
}
/** Sasaran terbaik untuk bantuan bidik dan uji: bola dengan warna sama yang sudah berpasangan. */
export function bestShot(S) { let best = null; S.balls.forEach((b, i) => { if (b.c !== S.now || b.s < 0.5) return; const pair = S.balls[i + 1]?.c === b.c || S.balls[i - 1]?.c === b.c, p = S.path.at(b.s), d = Math.hypot(p.x, p.y), clear = S.balls.every((o) => { if (o === b) return true; const q = S.path.at(o.s), u = (q.x * p.x + q.y * p.y) / d; return u < 0 || u > d - 0.5 || Math.abs(q.x * p.y - q.y * p.x) / d > MARBLE.D * 0.85; }); const v = (pair ? 2 : 0) + (clear ? 3 : 0) + b.s / S.path.length; if (!best || v > best.v) best = { v, angle: Math.atan2(p.y, p.x) }; }); return best?.angle ?? null; }
export const zumaRules = {
  setup: (active, options) => { const scores = {}, p3 = {}; active.forEach(([id], slot) => { scores[id] = { score: 0, slot, ...(options.team === "tim" ? { team: slot % 2 } : {}) }; p3[id] = { x: 0, y: 0, z: 0, a: 0 }; }); return { scores, p3, lasts: options.minutes * 60000 }; },
  over: (room, now, active) => arcadeOver(room, now, active, false), results: (room) => arcadeResults(room, { pick: (s) => ({ popped: s.popped ?? 0, best: s.best ?? 0, wave: s.wave ?? 1 }) }),
};
