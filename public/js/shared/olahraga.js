// Olahraga Bola: sepak bola, basket, dan bisbol. Persiapan ronde, tanda selesai, dan hasil (murni).
import { Ball, newBall, spawn, squads } from "./bola.js";
import { gameMs, inningsOf, tally } from "./bisbol.js";

export const SPORTS = { bola: "Sepak bola", basket: "Basket", bisbol: "Bisbol" };
const MIN = { pendek: 2, sedang: 3, panjang: 5 };
export const teamsOf = (scores) => [0, 1].map((t) => Object.entries(scores).filter(([, s]) => s.team === t).sort((a, b) => a[1].slot - b[1].slot).map(([id]) => id));
export const bbCfg = (room) => ({ seed: room.race.seed, level: room.options.level, teams: teamsOf(room.live.scores) });
function final(room) {
  const { options, live, race } = room; if (options.sport === "bisbol") { const t = tally(bbCfg(room), live, race.endAt - race.startAt + 5000, inningsOf(options)); return { runs: t.runs, me: t.me }; }
  const b = live.ball?.b; if (!b) return { runs: [0, 0], me: {} }; const ball = new Ball(options.sport).set(b); if (!b.own) ball.at(race.endAt, null); return { runs: ball.score(), me: {} };
}
export const sportRules = {
  setup: (active, options) => {
    const scores = {}, p3 = {}, bot = options.lawan === "komputer"; active.forEach(([id], slot) => { scores[id] = { score: 0, slot, team: bot ? 0 : slot % 2 }; }); if (options.sport === "bisbol") { active.forEach(([id], i) => { p3[id] = { x: i * 1.2, y: 0, z: 0, a: 0 }; }); return { scores, p3, lasts: gameMs(inningsOf(options)) }; }
    for (const q of squads(scores, options, options.sport)) if (q.human) p3[q.id] = spawn(options.sport, q); return { scores, p3, lasts: MIN[options.lama] * 60000, live: { ball: { b: newBall(0) } } };
  },
  over: (room, now, active) => now >= room.race.endAt + 800 || (now > room.race.startAt + 15000 && !Object.keys(room.live.scores).some(active)),
  results: (room) => {
    const { runs, me } = final(room), T = teamsOf(room.live.scores), draw = runs[0] === runs[1], solo = !T[0].length || !T[1].length; return Object.entries(room.live.scores).filter(([id]) => room.players[id]).map(([uid, s]) => { const m = me[uid] ?? {}, own = room.options.sport === "bisbol" ? (m.runs ?? 0) * 2 + (m.hits ?? 0) + (m.catches ?? 0) : (s.gol ?? 0) * 3 + (s.oper ?? 0) + (s.rebut ?? 0); return { uid, name: room.players[uid].name, char: room.players[uid].char, ...(room.players[uid].look ? { look: room.players[uid].look } : {}), team: s.team, sport: room.options.sport, wins: runs[s.team], lost: runs[1 - s.team], ...(room.options.sport === "bisbol" ? { hits: m.hits ?? 0, hr: m.hr ?? 0, catches: m.catches ?? 0 } : { gol: s.gol ?? 0, oper: s.oper ?? 0, rebut: s.rebut ?? 0 }), ...(solo ? { bot: true } : {}), ...(draw ? { seri: true } : {}), rank: draw || runs[s.team] > runs[1 - s.team] ? 1 : 2, score: own * 5 + (runs[s.team] > runs[1 - s.team] ? 30 : 10) }; }).sort((a, b) => a.rank - b.rank || b.score - a.score || (a.uid < b.uid ? -1 : 1));
  },
};
