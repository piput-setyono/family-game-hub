// Balapan tanpa room: bentuknya sama dengan net/room.js, tetapi seluruhnya di HP ini dan tidak memakai internet.
import { BOTS, botAware, botEntries, isBot, withBots } from "../../shared/bots.js";
import { rakitRules } from "../../shared/rakit.js";

export class LocalRoom {
  /** io: { plan, me: { name, char, look }, kit, onFinish(room), now } */
  constructor(io) {
    this.io = io; this.plan = io.plan; this.local = true; this.me = "aku"; this.code = "LOKAL"; this.game = "rakit"; this.isHost = true; this.round = 0; this.call = (name, d) => this.answer(name, d); this.now = io.now ?? Date.now; this.start();
  }
  start() {
    clearInterval(this.timer); const { options, slots } = this.plan, seed = this.io.seed ?? 1 + Math.floor(Math.random() * 1e9), people = [[this.me, this.io.me]], { scores, p3, lasts } = rakitRules.setup([...people, ...botEntries(slots.aiPlayers)], options, seed); scores[this.me].kit = this.io.kit; this.round++; this.lasts = this.plan.free ? 3600e3 : lasts; const far = this.now() + 1e9;
    this.data = { meta: { game: "rakit", status: "racing", round: this.round, hostId: this.me }, options, players: withBots({ [this.me]: { ...this.io.me, joinedAt: 1 } }), presence: { [this.me]: { online: true } }, race: { seed, startAt: far, endAt: far + this.lasts }, live: { scores }, p3: Object.fromEntries(Object.entries(p3).map(([id, p]) => [id, { ...p, v: 0, f: 0, t: 1 }])), results: null, runs: null, session: null };
    this.timer = setInterval(() => this.watch(), 250);
  }
  /** Hitung mundur baru dimulai setelah gambar siap, jadi HP lambat tidak tertinggal. */
  sceneReady() { const { race } = this.data; if (race.startAt - this.now() < 1e8) return; race.startAt = this.now() + 4200; race.endAt = race.startAt + this.lasts; }
  get playing() { return true; }
  isOnline(id) { return id === this.me || isBot(id); }
  roster() { return [{ id: this.me, ...this.io.me, online: true, host: true, me: true }]; }
  onPos3(cb) { cb(this.data.p3); return () => {}; }
  writePos3() { return Promise.resolve(); }
  writeBots() { return Promise.resolve(); }
  async answer(name, { set }) { const { scores } = this.data.live; if (this.data.meta.status !== "racing") return { ok: false }; if (name === "g3Report") Object.assign(scores[this.me], set); else if (name === "g3Bots") for (const [id, s] of Object.entries(set)) if (scores[id]) Object.assign(scores[id], s); return { ok: true }; }
  watch() { if (this.data.meta.status !== "racing" || this.plan.free) return; if (rakitRules.over(this.data, this.now(), botAware(this.data.live, () => true))) this.finish(); }
  finish() {
    clearInterval(this.timer); const rows = rakitRules.results(this.data), g = this.ghost, mine = rows.find((r) => r.uid === this.me);
    if (g && this.plan.sub === "bayangan" && mine) { rows.push({ ...mine, uid: "ghost", name: g.coach ? "👻 Pelatih" : "👻 Rekormu", char: g.coach ? BOTS.ai1.char : mine.char, look: g.coach ? BOTS.ai1.look : mine.look, ms: g.ms, lap: undefined, jenis: "bayangan", kit: g.kit, mobil: g.mobil, score: 0 }); rows.sort((a, b) => (a.ms ?? Infinity) - (b.ms ?? Infinity)); rows.forEach((r, i) => (r.rank = i + 1)); }
    this.data.results = rows.map((r) => ({ ...r, pts: 0, win: false })); this.data.meta.status = "finished"; this.io.onFinish(this);
  }
  destroy() { clearInterval(this.timer); }
}
