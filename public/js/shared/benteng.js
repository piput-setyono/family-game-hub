// Perang Benteng 3D: dua tim menaruh pasukan di lima jalur dengan uang, beberapa ronde.
// Semua HP menghitung pertempuran yang sama dari daftar pembelian (hanya + - x /, langkah tetap 0,1 detik), jadi tanpa wasit.
import { mulberry32 } from "./track.js";

export const FORT = { TICK: 100, LANES: 5, COLS: 9, OWN: 4, BASE: 20, ROUND: 850, REST: 60, DELAY: 500, START: 200, INCOME: 13 };
export const TROOPS = [
  { id: "celengan", name: "Celengan", tip: "Menghasilkan uang", icon: "🐷", cost: 50, hp: 60, every: 45, gain: 25 },
  { id: "ketapel", name: "Ketapel", tip: "Menembak di jalurnya", icon: "🏹", cost: 100, hp: 80, dmg: 15, every: 15, range: 6 },
  { id: "tembok", name: "Tembok", tip: "Menahan lawan", icon: "🧱", cost: 50, hp: 340 },
  { id: "prajurit", name: "Prajurit", tip: "Maju menyerang", icon: "💂", cost: 60, hp: 95, dmg: 18, every: 10, range: 0.7, speed: 0.055, siege: 2 },
  { id: "ksatria", name: "Ksatria", tip: "Lambat, sangat kuat", icon: "🛡️", cost: 120, hp: 250, dmg: 30, every: 12, range: 0.7, speed: 0.038, siege: 4 },
  { id: "mobil", name: "Mobil pegas", tip: "Cepat menerobos", icon: "🏎️", cost: 80, hp: 55, dmg: 14, every: 8, range: 0.7, speed: 0.13, siege: 1 },
  { id: "bom", name: "Bom cat", tip: "Meledak saat didekati", icon: "💣", cost: 90, hp: 30, blast: 170 },
];
const T = Object.fromEntries(TROOPS.map((t, i) => [t.id, i])), rnd = (S) => { S.rng = (Math.imul(S.rng, 1103515245) + 12345) >>> 0; return S.rng / 4294967296; };
export function newWar({ seed, teams, rounds, level }) { const S = { rng: seed >>> 0, tick: 0, round: 0, wins: [0, 0], phase: "jeda", until: 0, base: [FORT.BASE, FORT.BASE], units: [], purse: {}, id: 1, fx: [], dealt: {}, teams, rounds, bot: teams[1].length ? null : { mudah: 0.62, sedang: 0.95, sulit: 1.35, ahli: 1.75 }[level] ?? 0.95, history: [] }; begin(S); return S; }
function begin(S) { S.round++; S.phase = "main"; S.until = S.tick + FORT.ROUND; S.base = [FORT.BASE, FORT.BASE]; S.units = []; S.purse = {}; S.teams.forEach((t) => t.forEach((id) => { S.purse[id] = FORT.START / t.length; })); if (S.bot) S.purse.bot = FORT.START * S.bot; }
const need = (S) => Math.floor(S.rounds / 2) + 1;
/** Letak dari sisi pemiliknya: 0 = benteng sendiri, 9 = benteng lawan. */
const facing = (a, b) => FORT.COLS - b.x - a.x;
export function buy(S, { who, k, lane, col }) {
  const u = TROOPS[k], team = who === "bot" ? 1 : S.teams.findIndex((t) => t.includes(who)); if (!u || team < 0 || S.phase !== "main" || !(S.purse[who] >= u.cost) || !Number.isInteger(lane) || lane < 0 || lane >= FORT.LANES || !Number.isInteger(col) || col < 0 || col >= FORT.OWN) return false; const x = col + 0.5; if (!u.speed && S.units.some((o) => o.team === team && o.lane === lane && !TROOPS[o.k].speed && o.x === x)) return false;
  S.purse[who] -= u.cost; S.units.push({ id: S.id++, k, team, who, lane, x, hp: u.hp, cd: u.every ?? 0 }); S.fx.push({ t: S.tick, type: "taruh", team, lane, x }); return true;
}
function robot(S) {
  if (S.tick % 9) return; const mine = S.units.filter((u) => u.team === 1), foe = S.units.filter((u) => u.team === 0), count = (id) => mine.filter((u) => u.k === T[id]).length, lane = Math.floor(rnd(S) * FORT.LANES); let want, at = lane, col = Math.floor(rnd(S) * 2) + 1; if (count("celengan") < 3 && rnd(S) < 0.7) { want = "celengan"; col = 0; } else { const threat = foe.filter((u) => TROOPS[u.k].speed && u.x > 3.2).sort((a, b) => b.x - a.x || a.id - b.id)[0]; if (threat && rnd(S) < 0.8) { at = threat.lane; want = rnd(S) < 0.4 ? "tembok" : rnd(S) < 0.5 ? "bom" : "prajurit"; col = 2; } else want = ["prajurit", "ketapel", "mobil", "ksatria", "prajurit", "ketapel"][Math.floor(rnd(S) * 6)]; } buy(S, { who: "bot", k: T[want], lane: at, col });
}
export function stepWar(S, events = []) {
  S.tick++; if (S.fx.length) S.fx = S.fx.filter((f) => S.tick - f.t < 12); if (S.phase === "selesai") return S; if (S.phase === "jeda") { if (S.tick >= S.until) begin(S); return S; }
  for (const e of events) buy(S, e); S.teams.forEach((t) => t.forEach((id) => { S.purse[id] = Math.min(999, S.purse[id] + FORT.INCOME / 10 / t.length); })); if (S.bot) { S.purse.bot = Math.min(999, S.purse.bot + (FORT.INCOME / 10) * S.bot); robot(S); }
  const U = S.units, hurt = (o, d, who) => { o.hp -= d; S.dealt[who] = (S.dealt[who] ?? 0) + d; };
  for (const u of U) {
    if (u.hp <= 0) continue; const k = TROOPS[u.k]; u.cd = Math.max(0, (u.cd ?? 0) - 1); if (k.gain) { if (!u.cd) { u.cd = k.every; S.purse[u.who] = Math.min(999, S.purse[u.who] + k.gain); S.fx.push({ t: S.tick, type: "uang", team: u.team, lane: u.lane, x: u.x }); } continue; }
    let goal = null, gd = 99; for (const o of U) { if (o.team === u.team || o.lane !== u.lane || o.hp <= 0) continue; const d = facing(u, o); if (d > -0.6 && d < gd) { gd = d; goal = o; } }
    if (k.blast) { if (goal && gd < 0.95) { u.hp = 0; for (const o of U) if (o.team !== u.team && Math.abs(o.lane - u.lane) <= 1 && Math.abs(facing(u, o)) < 1.5) hurt(o, k.blast, u.who); S.fx.push({ t: S.tick, type: "ledak", team: u.team, lane: u.lane, x: u.x }); } continue; }
    if (!k.dmg) continue; if (goal && gd <= k.range) { if (!u.cd) { u.cd = k.every; hurt(goal, k.dmg, u.who); S.fx.push({ t: S.tick, type: k.speed ? "pukul" : "tembak", team: u.team, lane: u.lane, x: u.x, to: FORT.COLS - goal.x }); } } else if (k.speed) { u.x += k.speed; if (u.x >= FORT.COLS) { u.hp = 0; S.base[1 - u.team] -= k.siege; S.dealt[u.who] = (S.dealt[u.who] ?? 0) + k.siege * 25; S.fx.push({ t: S.tick, type: "gempur", team: u.team, lane: u.lane, x: FORT.COLS }); } }
  }
  S.units = U.filter((u) => u.hp > 0); const dead = S.base[0] <= 0 || S.base[1] <= 0; if (dead || S.tick >= S.until) { const w = S.base[0] === S.base[1] ? -1 : S.base[0] > S.base[1] ? 0 : 1; if (w >= 0) S.wins[w]++; S.history.push(w); S.phase = S.wins.some((n) => n >= need(S)) || S.round >= S.rounds ? "selesai" : "jeda"; S.until = S.tick + FORT.REST; S.ended = S.tick; } return S;
}
/** Menjalankan pertempuran sampai waktu now; pembelian yang datang terlambat dihitung ulang dari catatan sebelumnya. */
export class War {
  constructor(cfg) { this.cfg = cfg; this.S = newWar(cfg); this.saves = [[0, JSON.stringify(this.S)]]; this.sig = new Map(); }
  sync(shots, startAt, now) {
    let back = Infinity; for (const [id, e] of Object.entries(shots ?? {})) if (!this.sig.has(id)) { const at = Math.max(1, Math.ceil((e.t - startAt + FORT.DELAY) / FORT.TICK)); this.sig.set(id, { ...e, who: e.by ?? e.who, id, at }); if (at <= this.S.tick) back = Math.min(back, at); }
    if (back < Infinity) { while (this.saves.length > 1 && this.saves.at(-1)[0] >= back) this.saves.pop(); this.S = JSON.parse(this.saves.at(-1)[1]); this.rolled = true; } if (back < Infinity || this.sig.size !== this.count) { this.count = this.sig.size; this.by = new Map(); for (const e of [...this.sig.values()].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))) this.by.set(e.at, [...(this.by.get(e.at) ?? []), e]); }
    const goal = Math.floor((now - startAt) / FORT.TICK); while (this.S.tick < goal) { this.prev = this.S.units.map((u) => [u.id, u.x]); stepWar(this.S, this.by?.get(this.S.tick + 1)); if (this.S.tick % 40 === 0) this.saves.push([this.S.tick, JSON.stringify(this.S)]); } return this.S;
  }
}
const wars = new Map();
/** Pertempuran bersama untuk satu room; dipakai tampilan dan penentu akhir. */
export function warOf(room) { const key = `${room.race.seed}:${room.race.startAt}`; if (!wars.has(key)) { if (wars.size > 3) wars.clear(); const s = Object.entries(room.live.scores).sort((a, b) => a[1].slot - b[1].slot); wars.set(key, new War({ seed: room.race.seed, level: room.options.level, rounds: room.options.rounds, teams: [0, 1].map((t) => s.filter(([, v]) => v.team === t).map(([id]) => id)) })); } return wars.get(key); }
export const fortRules = {
  setup: (active, options, seed) => { void seed; const scores = {}, p3 = {}, bot = options.lawan === "komputer" || active.length < 2; active.forEach(([id], slot) => { scores[id] = { score: 0, slot, team: bot ? 0 : slot % 2 }; p3[id] = { x: 0, y: 0, z: 0, a: 0 }; }); return { scores, p3, lasts: options.rounds * (FORT.ROUND + FORT.REST) * FORT.TICK + 4000 }; },
  over: (room, now, active) => { const S = warOf(room).sync(room.live.units, room.race.startAt, now); return (S.phase === "selesai" && S.tick > S.ended + 35) || now > room.race.endAt || (now > room.race.startAt + 15000 && !Object.keys(room.live.scores).some(active)); },
  results: (room) => { const S = warOf(room).sync(room.live.units, room.race.startAt, room.finishAt ?? room.race.startAt + warOf(room).S.tick * FORT.TICK), w = S.wins[0] === S.wins[1] ? -1 : S.wins[0] > S.wins[1] ? 0 : 1; return Object.entries(room.live.scores).filter(([id]) => room.players[id]).map(([uid, s]) => ({ uid, name: room.players[uid].name, char: room.players[uid].char, ...(room.players[uid].look ? { look: room.players[uid].look } : {}), team: s.team, wins: S.wins[s.team], lost: S.wins[1 - s.team], dealt: Math.round(S.dealt[uid] ?? 0), rank: w === s.team || w < 0 ? 1 : 2, ...(S.bot ? { bot: true } : {}), score: Math.round((S.dealt[uid] ?? 0) / 10) + S.wins[s.team] * 50 })).sort((a, b) => a.rank - b.rank || b.score - a.score || (a.uid < b.uid ? -1 : 1)); },
};
