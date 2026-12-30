// Menjalankan pemain komputer di HP pengatur, dan mengabarkan posisi serta skornya ke pemain lain.
import { BOTS, BOT_LEVEL, isBot } from "../../shared/bots.js";
import { mulberry32 } from "../../shared/track.js";
import { makeBrain } from "./bot-brains.js";

const DT = 1 / 60, r2 = (n) => Math.round(n * 100) / 100;
export class BotCrew {
  /** g: Session3D. io: { call(nama, data) } supaya bisa diuji. */
  constructor(g, call) { this.g = g; this.call = call; this.list = null; this.acc = 0; this.sentAt = 0; this.saidAt = 0; this.pend = {}; }
  static has(live) { return Object.keys(live?.scores ?? {}).some(isBot); }
  get driving() { return this.g.room.isHost; }
  /** Mulai, atau mengambil alih dari pengatur sebelumnya, dari posisi dan skor terakhir. */
  start(now) {
    const g = this.g, { live } = g, L = BOT_LEVEL[g.opt.aiLevel] ?? BOT_LEVEL.mudah, ids = Object.keys(live.scores ?? {}).filter(isBot), pos = (id) => g.tracks[id]?.view ?? g.tracks[id]?.buf.at(-1); if (!ids.length || ids.some((id) => !pos(id))) return false; const late = now > g.race.startAt + 1500;
    this.api = { now: () => g.now(), start: () => g.race.startAt, live: () => g.live, others: (q) => this.seen.filter((o) => o.id !== q.id), report: (q, set) => { this.pend[q.id] = { ...this.pend[q.id], ...set }; if (set.fin || set.out) this.saidAt = 0; },
      claim: (q, kind, i, n) => this.send("g3Claim", { kind, id: i, n, as: q.id }).then((r) => !!r?.ok), put: (q, kind, value, key, ms) => this.send("g3Put", { kind, value, id: key ?? undefined, as: q.id }).then((r) => { if (ms && r?.id) setTimeout(() => { if (g.alive) this.send("g3Put", { kind, value: null, id: r.id }); }, ms); }), drop: (kind, key) => this.send("g3Put", { kind, value: null, id: key }) };
    this.brain = makeBrain({ game: g.room.game, opt: g.opt, seed: g.race.seed, api: this.api });
    this.list = ids.map((id) => { const sc = live.scores[id], rnd = mulberry32((g.race.seed + sc.slot * 7919 + Math.floor(now)) >>> 0), q = { id, slot: sc.slot, team: sc.team, ride: BOTS[id].ride, lv: L, rnd, own: 0.96 + ((sc.slot * 37 + g.race.seed) % 9) * 0.01, f: 0, fin: sc.fin, out: sc.out }; this.brain.spawn(q, pos(id), sc, late); return q; }); return true;
  }
  send(name, data) { const g = this.g; return this.call(name, { code: g.room.code, round: g.round, ...data }).catch((e) => { if (e.code !== "game/failed-precondition") console.warn("pemain komputer", e.message); }); }
  /** Semua yang bermain, dilihat dari HP ini. */
  look() { const { g } = this, sc = g.live.scores ?? {}, s = g.scene, out = []; for (const [id, v] of Object.entries(sc)) { if (isBot(id)) { const q = this.list.find((x) => x.id === id); if (q) out.push({ id, s: q.b, sc: v, fin: q.fin, out: q.out }); continue; } const me = id === g.uid, p = me ? s.b : s.others.get(id)?.s; if (p && (me || g.room.isOnline(id))) out.push({ id, human: true, s: p, sc: me && s.pr ? { ...v, n: s.pr.n } : v, fin: v.fin, out: v.out || (me && s.finished ? 1 : undefined) }); } return out; }
  frame(dt, now) {
    const g = this.g; if (!this.driving) { this.list = null; return; } if (!this.list && !this.start(now)) return; const t = g.clock();
    if (g.scene.running) { this.acc = Math.min(0.1, this.acc + dt); while (this.acc >= DT) { this.acc -= DT; const at = Math.max(0, t - this.acc); this.brain.tick?.(at); this.seen = this.look(); for (const q of this.list) this.brain.step(q, DT, at); } }
    for (const q of this.list) g.scene.setOther(q.id, { x: q.b.x, y: q.b.y ?? 0, z: q.b.z, a: q.b.a, v: q.b.v ?? 0, f: q.f }, !q.out);
    // Hanya dikirim sering bila ada orang lain yang menonton; sendirian cukup sekali sedetik.
    const watched = g.room.roster().some((p) => !p.me && p.online), clockNow = performance.now(); if (now > g.race.startAt - 400 && now < g.race.endAt + 1000 && clockNow - this.sentAt > (watched ? 150 : 1000) && !(this.busy > 3)) { this.sentAt = clockNow; this.busy = (this.busy ?? 0) + 1; const done = () => { this.busy--; }; g.room.writeBots(Object.fromEntries(this.list.map((q) => { const w = g.wire({ ...q.b, y: q.b.y ?? 0 }); return [q.id, { x: r2(w.x), y: r2(Math.max(-50, w.y)), z: r2(w.z), a: r2(Math.atan2(Math.sin(w.a), Math.cos(w.a))), v: r2(w.v ?? 0), f: q.f }]; }))).then(done, done); }
    if (clockNow - this.saidAt > 700 && Object.keys(this.pend).length) { this.saidAt = clockNow; const set = this.pend; this.pend = {}; this.send("g3Bots", { set }); }
  }
}
