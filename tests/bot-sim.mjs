// Menjalankan pemain komputer tanpa layar: dipakai uji unit dan untuk menyetel tingkat kepintarannya.
import { makeBrain } from "../public/js/games/common/bot-brains.js";
import { BOTS, BOT_LEVEL, botEntries } from "../public/js/shared/bots.js";
import { G3 } from "../public/js/shared/g3.js";
import { cleanOptions } from "../public/js/shared/games.js";
import { mulberry32 } from "../public/js/shared/track.js";
import { unpack } from "../public/js/shared/traffic.js";
export function simulate(game, set, { n = 4, aiLevel = "mudah", seed = 1234, limit = 400, onStep, levels } = {}) {
  const options = cleanOptions(game, set), { scores, p3, lasts } = G3[game].setup(botEntries(n), options, seed), T0 = 1e12, live = { scores: structuredClone(scores) }; let t = 0, key = 0; const now = () => T0 + t * 1000, L = BOT_LEVEL[aiLevel]; let list = [];
  const api = { now, start: () => T0, live: () => live, others: (q) => list.filter((o) => o.id !== q.id).map((o) => ({ id: o.id, s: o.b, sc: live.scores[o.id], fin: o.fin, out: o.out })), report: (q, s) => Object.assign(live.scores[q.id], s), claim: async (q, kind, i, k) => { const at = ((live[kind] ??= {})[i]); if ((at?.n ?? 0) !== k) return false; live[kind][i] = { n: k + 1, t: now(), by: q.id }; return true; }, put: async (q, kind, v, id) => { (live[kind] ??= {})[id ?? `k${++key}`] = { ...v, by: q.id, t: now() }; }, drop: (kind, id) => { delete live[kind]?.[id]; } };
  const brain = makeBrain({ game, opt: options, seed, api }); list = Object.keys(scores).map((id) => { const sc = scores[id], q = { id, slot: sc.slot, team: sc.team, ride: BOTS[id].ride, lv: levels ? BOT_LEVEL[levels[sc.slot]] : L, rnd: mulberry32(seed + sc.slot * 7919), own: 0.96 + ((sc.slot * 37 + seed) % 9) * 0.01, f: 0 }; brain.spawn(q, game === "traffic" ? unpack(p3[id]) : p3[id], sc, false); return q; });
  return (async () => { const end = Math.min(limit, lasts / 1000), jumps = []; let k = 0; while (t < end && list.some((q) => !q.fin && !q.out)) { t += 1 / 60; brain.tick?.(t); for (const q of list) { const x = q.b.x, y = q.b.y, z = q.b.z; brain.step(q, 1 / 60, t); const d = Math.hypot(q.b.x - x, q.b.y - y, q.b.z - z); if (d > 1.2) jumps.push([q.id, +t.toFixed(1), +d.toFixed(1)]); } onStep?.(list, t, live); if (++k % 6 === 0) await null; } await null; return { t, list, live, options, jumps, T0, times: list.map((q) => (q.fin ? +((q.fin - T0) / 1000).toFixed(1) : q.out ? -((q.out - T0) / 1000).toFixed(1) : null)) }; })();
}
