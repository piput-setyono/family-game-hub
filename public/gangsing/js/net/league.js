// Turnamen bareng teman di kampung: live/p/<id> = { h: pembuka, t, lv, z: kursi, w: { pertandingan: hasil }, k: { pemain: "pertandingan" siap, "pertandingan!" sedang main }, o: { pemain: keluar } }.
// Tiap pertandingan antarpemain memakai duel biasa. Pertandingan melawan komputer dimainkan di HP masing-masing.
import { toast } from "../../../js/ui/dom.js";
import { me, now } from "../../../monster/js/net/world.js";
import { cast, champion, lostBy, nextOf, readSeats, seatsFor, table } from "../systems/league.js";

const AGE = 45 * 60000, WAIT = 60000, IDLE = 120000, LONG = 420000, AWAY = 12000;
export class League {
  /** c: { crowd, free(): sedang di kampung, show(): buka bagan, paint(), bot({ foe, level, key }), champion(id) } */
  constructor(c) { this.c = c; this.id = null; this.p = null; this.memo = {}; this.since = {}; this.gone = {}; this.sent = {}; }
  get on() { return !!this.p; }
  put(path, v) { return this.c.crowd.net?.write(`live/p/${this.id}/${path}`, v).catch(() => {}); }
  open(who) { const id = `${Math.floor(now()).toString(36)}${me().slice(-4)}`; return this.c.crowd.net.write(`live/p/${id}`, { h: me(), t: Math.floor(now()), lv: "sedang", z: seatsFor(who).join("|") }).catch(() => toast("Belum tersambung. Coba lagi ya.")); }
  /** Dipanggil tiap ada kabar room dan sekali per detik. */
  sync(r) {
    if (!r) return; const my = me(), hit = Object.entries(r.live?.p ?? {}).filter(([id, p]) => readSeats(p)?.includes(my) && !p.o?.[my] && now() - p.t < AGE && id !== this.shut).sort((a, b) => b[1].t - a[1].t)[0];
    if (!hit) { if (this.p) { this.id = this.p = null; this.c.paint(); } return; } const [id, p] = hit, fresh = id !== this.id; if (fresh) { this.id = id; this.memo = {}; this.since = {}; this.gone = {}; this.sent = {}; this.told = null; this.z = readSeats(p); this.all = cast(this.z, p.t % 1e9); this.seat = this.z.indexOf(my); } this.p = p; this.r = r;
    this.rounds = table(this.z, this.all, p, p.lv === "sulit" || p.lv === "mudah" ? p.lv : "sedang", this.memo); if (fresh && !this.over) { toast("🏆 Turnamen dimulai!"); if (this.c.free()) this.c.show(); }
    this.guard(); const m = this.next; if (m && this.told !== m.key && this.c.free()) { this.told = m.key; if (!fresh) toast("Giliranmu bertanding!"); this.c.show(); }
    if (this.over && this.told !== "juara") { this.told = "juara"; if (champion(this.rounds) === this.seat) this.c.champion(id); if (this.c.free()) this.c.show(); } this.c.paint();
  }
  get over() { return !!this.p && champion(this.rounds) !== null; } get next() { return this.p ? nextOf(this.rounds, this.seat) : null; } get lost() { return !!this.p && lostBy(this.rounds, this.seat); }
  name(i) { const e = this.all[i]; return e.bot ? `🤖 ${e.name}` : this.c.crowd.nameOf(e.uid); }
  foe(m = this.next) { return m ? (m.a === this.seat ? m.b : m.a) : null; }
  flag(uid) { return String(this.p?.k?.[uid] ?? ""); }
  /** Pemain yang sudah pergi dari kampung atau keluar dari turnamen. */
  away(uid) { if (uid === me()) return false; if (this.p.o?.[uid]) return true; if (this.r.players[uid]) { delete this.gone[uid]; return false; } this.gone[uid] ??= now(); return now() - this.gone[uid] > AWAY; }
  playing(key) { return Object.values(this.r.live?.d ?? {}).some((d) => d?.p === this.id && d.k === key && !d.e); }
  report(key, seat, score) { const m = this.rounds?.flat().find((q) => q.key === key); if (!m || m.win !== null || this.sent[key] || (m.a !== seat && m.b !== seat)) return; this.sent[key] = true; const side = m.b === seat ? 1 : 0, w = score ?? (side ? [0, 2] : [2, 0]); this.put(`w/${key}`, `${side}|${w[0]}-${w[1]}`); }
  /** Pertandinganku selesai. win = aku menang; mine, theirs = ronde yang dimenangkan. */
  finish(key, win, mine, theirs) { if (!this.p) return; const m = this.rounds.flat().find((q) => q.key === key); if (!m) return; const first = m.a === this.seat; this.report(key, win ? this.seat : first ? m.b : m.a, first ? [mine, theirs] : [theirs, mine]); this.put(`k/${me()}`, null); }
  ready() { const m = this.next; if (!m || this.flag(me()) === m.key) return; const foe = this.all[this.foe(m)]; if (foe.bot) { this.put(`k/${me()}`, `${m.key}!`); this.c.bot({ foe, level: this.p.lv, key: m.key }); return; } this.readyAt = now(); this.put(`k/${me()}`, m.key); }
  quit() { this.shut = this.id; this.put(`o/${me()}`, true); this.id = this.p = null; this.c.paint(); }
  close() { this.shut = this.id; this.id = this.p = null; this.c.paint(); }
  /** Menjaga turnamen tidak menggantung bila ada yang pergi. */
  guard() {
    const t = now(), my = me(), boss = this.z.find((u) => u !== "*" && !this.away(u)) === my, crowd = this.c.crowd; if (this.over) { if (boss && t - (this.since.over ??= t) > 90000) crowd.net?.write(`live/p/${this.id}`, null).catch(() => {}); return; }
    const m = this.next; if (m && !this.all[this.foe(m)].bot) { const foe = this.all[this.foe(m)].uid, both = this.flag(my) === m.key && this.flag(foe) === m.key; if (both && !crowd.duel && !this.playing(m.key) && m.a === this.seat && t - (this.sent.launch ?? 0) > 6000) { this.sent.launch = t; crowd.launchDuel([my, foe], "duel", { p: this.id, k: m.key }); } else if (this.flag(my) === m.key && !crowd.duel && !this.playing(m.key) && (this.away(foe) || (this.flag(foe) !== m.key && t - (this.readyAt ?? t) > WAIT))) this.report(m.key, this.seat); }
    if (boss) for (const q of this.rounds.flat()) { if (q.win !== null || q.a === null || q.b === null) continue; const age = t - (this.since[q.key] ??= t), A = this.all[q.a], B = this.all[q.b], bad = (e) => !e.bot && (this.away(e.uid) || (this.flag(e.uid) !== q.key && age > (this.flag(e.uid) === `${q.key}!` ? LONG : IDLE))); if (this.playing(q.key) && age < LONG) continue; const a = bad(A), b = bad(B); if (a || b) this.report(q.key, a ? q.b : q.a); }
  }
}
