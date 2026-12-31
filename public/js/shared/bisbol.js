// Bisbol mini: jadwal lemparan menurut waktu; tiap pukulan dan tangkapan dihitung sama di semua HP (murni).
import { mulberry32 } from "./track.js";

export const BB = { PITCHES: 6, GAP: 6800, CHANGE: 3600, WIND: 1700, PICK: 1400, HOME: { x: 0, z: 0 }, MOUND: 13, BASE: 13, CATCH: 190, SHOW: 900 };
/** Jenis lemparan: lama terbang (ms), jendela pukul (ms), tenaga tambahan, belokan ke samping. */
export const PITCH = [{ id: "lurus", name: "Lurus", icon: "➡️", fly: 1050, win: 250, far: 0, curve: 0 }, { id: "cepat", name: "Cepat", icon: "⚡", fly: 760, win: 195, far: 8, curve: 0 }, { id: "belok", name: "Belok", icon: "↪️", fly: 1150, win: 205, far: 3, curve: 1.7 }, { id: "pelan", name: "Pelan", icon: "🐢", fly: 1650, win: 230, far: -2, curve: 0 }];
const AI = { mudah: { err: 175, miss: 0.32, catch: 0.12, fast: 0.05 }, sedang: { err: 135, miss: 0.2, catch: 0.22, fast: 0.25 }, sulit: { err: 95, miss: 0.1, catch: 0.34, fast: 0.4 }, ahli: { err: 65, miss: 0.05, catch: 0.42, fast: 0.55 } };
/** Kunci berupa teks: angka polos ditolak atau berubah menjadi larik di Realtime Database. */
export const key = (i) => `k${i}`;
const HALF = BB.PITCHES * BB.GAP + BB.CHANGE;
export const gameMs = (innings) => innings * 2 * HALF;
/** Lemparan ke-i: babak, tim pemukul, dan waktu mulai (ms sejak permainan dimulai). */
export function slot(i, innings) { const half = Math.floor(i / BB.PITCHES); if (half >= innings * 2) return null; return { i, half, inning: Math.floor(half / 2), bat: half % 2, k: i % BB.PITCHES, start: half * HALF + BB.CHANGE + (i % BB.PITCHES) * BB.GAP }; }
export function slotAt(ms, innings) { const half = Math.max(0, Math.min(innings * 2 - 1, Math.floor(ms / HALF))), k = Math.floor((ms - half * HALF - BB.CHANGE) / BB.GAP); return k < 0 ? { change: true, half, bat: half % 2, inning: Math.floor(half / 2) } : slot(half * BB.PITCHES + Math.min(BB.PITCHES - 1, k), innings); }
/** Siapa memukul dan melempar; null = komputer. teams: [[id...], [id...]] */
export const batterOf = (s, teams) => (teams[s.bat].length ? teams[s.bat][(s.k + s.inning) % teams[s.bat].length] : null);
export const pitcherOf = (s, teams) => { const l = teams[1 - s.bat]; return l.length ? l[(s.k + s.inning) % l.length] : null; };
/** Hasil satu lemparan. cfg: { seed, level, teams }, live: { p, s, c } = pilihan lempar, ayunan, tangkapan. */
export function play(s, cfg, live = {}) {
  const r = mulberry32(cfg.seed + s.i * 7919), A = AI[cfg.level], swung = live.s?.[key(s.i)]?.k, q = [r(), r(), r(), r(), r(), r(), r()], chosen = live.p?.[key(s.i)]?.k, type = PITCH[swung] ? swung : pitcherOf(s, cfg.teams) && PITCH[chosen] ? chosen : q[0] < A.fast ? 1 : q[0] < A.fast + 0.2 ? 2 : q[0] < A.fast + 0.4 ? 3 : 0, P = PITCH[type], release = s.start + BB.WIND, arrive = release + P.fly, side = q[6] < 0.5 ? -1 : 1, human = batterOf(s, cfg.teams), sw = live.s?.[key(s.i)];
  let e = null; if (human) { if (sw) e = sw.e; } else if (q[1] > A.miss) e = (q[2] + q[3] - 1) * A.err * 1.6; const win = P.win * (cfg.level === "mudah" ? 1.25 : ({ sulit: 0.85, ahli: 0.72 }[cfg.level] ?? 1)), out = { ...s, type, release, arrive, side, e, hit: null, bases: 0, done: arrive + BB.SHOW }; if (e === null || Math.abs(e) > win) return { ...out, res: e === null ? "diam" : "luput" };
  const f = 1 - Math.abs(e) / win, dist = 6 + f ** 1.6 * 44 + q[4] * 13 + P.far * f, ang = (e / win) * 0.72 + (q[5] - 0.5) * 0.12, hr = dist >= 56, hang = 900 + Math.min(62, dist) * 26, land = arrive + hang, bases = hr ? 4 : dist >= 45 ? 3 : dist >= 31 ? 2 : dist >= 15 ? 1 : 0; let caught = null;
  if (!hr) { if (bases === 0) caught = "tanah"; else if (cfg.teams[1 - s.bat].length) { const c = live.c?.[key(s.i)]; if (c && Math.abs(c.e) <= BB.CATCH * (({ sulit: 0.8, ahli: 0.68 }[cfg.level] ?? 1.1))) caught = c.by ?? "orang"; } else if (r() < A.catch * (bases === 1 ? 1 : 0.7)) caught = "komputer"; }
  return { ...out, hit: { dist, ang, hang, land, hr }, caught, bases: caught ? 0 : bases, done: land + BB.SHOW, res: hr ? "homerun" : caught ? "out" : `base${bases}` };
}
/** Titik bola saat dipukul; t = 0..1 sepanjang terbang. */
export const hitAt = (h, t) => ({ x: -Math.sin(h.ang) * h.dist * t, y: 0.9 + 4 * (h.hr ? 11 : 3.2 + h.dist * 0.09) * t * (1 - t) - 0.7 * t, z: Math.cos(h.ang) * h.dist * t });
export const pitchAt = (o, t) => ({ x: Math.sin(t * Math.PI) * PITCH[o.type].curve * o.side, y: 1.75 - 0.75 * t + Math.sin(t * Math.PI) * (o.type === 3 ? 1.5 : 0.35), z: BB.MOUND * (1 - t) });
/** Rekap sampai `ms`: angka tiap tim, pelari di base, dan catatan tiap pemain. */
export function tally(cfg, live, ms, innings) {
  const runs = [0, 0], me = {}, on = []; let half = -1, last = null; const stat = (id) => (me[id] ??= { hits: 0, hr: 0, catches: 0, runs: 0 });
  for (let i = 0; ; i++) { const s = slot(i, innings); if (!s || s.start > ms) break; if (s.half !== half) { half = s.half; on.length = 0; } const o = play(s, cfg, live); if (o.done - BB.SHOW + 60 > ms) break; last = o; const who = batterOf(s, cfg.teams); if (o.caught && cfg.teams[1 - s.bat].includes(o.caught)) stat(o.caught).catches++; if (!o.bases) continue; let got = 0; const moved = on.map((b) => b + o.bases); on.length = 0; for (const b of [...moved, o.bases]) if (b >= 4) got++; else on.push(b); runs[s.bat] += got; if (who) { const m = stat(who); m.hits++; m.runs += got; if (o.res === "homerun") m.hr++; } }
  return { runs, on: [...on].sort(), me, last, half };
}
export const inningsOf = (options) => ({ pendek: 1, sedang: 2, panjang: 3 })[options.lama] ?? 2;
