// Olahraga Bola: sepak bola, basket, dan bisbol; tim lawan tim atau bersama melawan komputer.
import { $, mmss } from "../../ui/dom.js";
import { RemoteTrack3D } from "../../net/track3d.js";
import { ArcadeSession } from "../common/arcade-session.js";
import { TEAM_COLORS, TEAM_NAMES, preloadFiles } from "../common/session3d.js";
import { AFTER, newBall, squads } from "../../shared/bola.js";
import { BB, batterOf, inningsOf, key, slotAt, tally } from "../../shared/bisbol.js";
import { bbCfg } from "../../shared/olahraga.js";
import { CourtScene, FILES } from "./lapangan.js";
import { DiamondScene } from "./bisbol.js";

export const preload = () => preloadFiles(FILES);
export class GameSession extends ArcadeSession {
  constructor(room) { super(room); this.sport = this.opt.sport; this.bb = this.sport === "bisbol"; this.labels(...TEAM_NAMES); this.bots = {}; this.local = null; this.begin(); }
  sceneSpec() { return this.bb ? this.diamond() : this.court(); }
  // ---- Sepak bola dan basket ----------------------------------------------------
  /** Pengatur komputer: pengatur room bila masih tersambung, kalau tidak pemain tersambung dengan nomor terkecil. */
  boss() { const list = Object.entries(this.live.scores ?? {}).filter(([id]) => id === this.uid || this.room.isOnline(id)).sort((a, b) => a[1].slot - b[1].slot).map(([id]) => id), host = this.room.data.meta.hostId; return (list.includes(host) ? host : list[0]) === this.uid; }
  /** Catatan bola terbaru: kiriman sendiri dipakai dulu sampai server memutuskan. */
  state() { const r = this.live.ball?.b ?? (this.zero ??= newBall(0)); if (this.local && r.n >= this.local.n) this.local = null; return this.local ?? r; }
  court() {
    this.squad = squads(this.live.scores, this.opt, this.sport); return { Scene: CourtScene, params: { sport: this.sport, level: this.opt.level, seed: this.race.seed, uid: this.uid, squad: this.squad, now: () => this.now(), state: () => this.state(), boss: () => this.boss(),
      onAct: (S) => { this.onChange(this.state(), S); this.local = S; this.next("ball", "b", S).then((ok) => { if (!ok && this.local === S) this.local = null; }); },
      onChange: (a, b) => this.onChange(a, b), onSteal: () => { this.score({ rebut: 1 }); this.msg("Bola direbut!", 800); }, onGoal: (ball) => this.onGoal(ball), onBots: (list) => this.sendBots(list), botView: (dt, bots) => this.viewBots(dt, bots) } };
  }
  onChange(a, b) { if (b.own && b.own !== this.uid && a.k === "oper" && a.by === this.uid && b.team === this.mine?.team && b.n === a.n + 1 && this.counted !== b.n) { this.counted = b.n; this.score({ oper: 1 }); this.msg("Operan bagus!", 800); } }
  onGoal(ball) { const g = ball.goal, S = ball.S, mine = S.by === this.uid && S.team === g.team && g.team === this.mine?.team; this.msg(`${this.sport === "basket" ? `Masuk! +${g.pts}` : "GOL!"} Tim ${TEAM_NAMES[g.team]}`, 1900, true); if (mine) setTimeout(() => { const now = this.state(); if (this.alive && (now.n === S.n || now.k === "mulai") && this.goalN !== S.n) { this.goalN = S.n; this.score({ gol: 1 }); this.msg("Kamu yang mencetaknya! ⭐", 1500); } }, 600); void AFTER; }
  sendBots(list) { const now = performance.now(); if (now - (this.botAt ?? 0) < 165 || (this.botWait ?? 0) > 3) return; this.botAt = now; this.botWait = (this.botWait ?? 0) + 1; const r = (n) => Math.round(n * 100) / 100, p = {}; for (const b of list) p[b.id] = [r(b.x), r(b.y ?? 0), r(b.z), r(b.a), r(b.v)].join(","); this.put("bots", p, "all").finally(() => { this.botWait--; }); }
  viewBots(dt, bots) {
    if (this.boss()) { this.bots = {}; return; } const w = this.live.bots?.all, now = this.now(); if (w && w.t !== this.botT) { this.botT = w.t; for (const [id, v] of Object.entries(w)) if (typeof v === "string" && bots.has(id)) { const [x, y, z, a, v2] = v.split(",").map(Number); (this.bots[id] ??= new RemoteTrack3D()).push({ x, y, z, a, v: v2, f: y > 0.05 ? 4 : 0, t: w.t }, now); } }
    for (const [id, t] of Object.entries(this.bots)) { const s = t.sample(now, dt), b = bots.get(id); if (s && b) b.s = s; }
  }
  // ---- Bisbol -------------------------------------------------------------------
  diamond() {
    this.cfg = bbCfg(this.room.data); this.innings = inningsOf(this.opt); this.sent = { p: {}, s: {}, c: {} }; const send = (kind, i, v) => { this.sent[kind][key(i)] = { ...v, by: this.uid }; this.put(kind, v, key(i)); };
    return { Scene: DiamondScene, params: { cfg: this.cfg, innings: this.innings, seed: this.race.seed, uid: this.uid, ms: () => this.now() - this.race.startAt, live: () => this.merged(), lookOf: (id) => this.room.data.players[id]?.look, view: (ms, s) => { const b = batterOf(s, this.cfg.teams); return b && b !== this.uid ? Math.max(s.start, ms - 260) : ms; },
      onPick: (i, k) => send("p", i, { k }), onSwing: (i, e, k) => send("s", i, { e, k }), onCatch: (i, e) => send("c", i, { e }), onTurn: (s, role) => this.turn(s, role), onResult: (o) => this.outcome(o) } };
  }
  /** Kiriman sendiri langsung terlihat; tangkapan pertama yang tercatat di server tetap menang. */
  merged() { const L = this.live, m = {}; for (const k of ["p", "s", "c"]) m[k] = { ...this.sent[k], ...(L[k] ?? {}) }; return m; }
  turn(s, role) { const who = batterOf(s, this.cfg.teams), name = who ? this.room.data.players[who]?.name : "Komputer"; this.msg(role === "pukul" ? "Giliranmu memukul! Tekan saat lingkaran hijau" : role === "lempar" ? "Pilih lemparanmu!" : `${name} memukul`, 1700); }
  outcome(o) {
    const { audio } = this.scene.e, ours = o.bat === this.mine?.team, T = { diam: "Tidak diayun", luput: "Luput!", homerun: "HOME RUN! 🎆", base1: "Pukulan bagus! Base 1", base2: "Mantap! Base 2", base3: "Hebat! Base 3" }; if (o.res === "homerun") { this.scene.joy = 4; audio.play("finish"); this.scene.sparks.burst(0, 3, 6, 24); } else audio.play(o.bases ? (ours ? "gem" : "coin") : "tap");
    this.msg(o.res === "out" ? (o.caught === "tanah" ? "Bola pendek, out" : o.caught === "komputer" ? "Tertangkap komputer!" : `Ditangkap ${this.room.data.players[o.caught]?.name ?? ""}! 🧤`) : T[o.res], 1700, o.res === "homerun");
  }
  // ---- Tampilan -----------------------------------------------------------------
  flags() { return this.bb ? 0 : this.scene.myFlags(); }
  ready(s, live) { if (!this.bb) for (const k of ["gol", "oper", "rebut"]) live[k] ??= 0; void s; }
  hint() { return this.bb ? "Pukul bola tepat saat lingkaran menjadi hijau!" : `Kamu Tim ${TEAM_NAMES[this.mine?.team ?? 0]}. ${this.sport === "basket" ? "Ring" : "Gawang"} lawan di sebelah kanan!`; }
  hud(now) {
    const ms = Math.max(0, now - this.race.startAt), left = Math.max(0, Math.ceil((this.race.endAt - Math.max(now, this.race.startAt)) / 1000)), rows = this.rows(); let runs = [0, 0], me = {};
    if (this.bb) { if (!this.cfg) return; const t = tally(this.cfg, this.merged(), ms - 250, this.innings), s = slotAt(ms, this.innings); runs = t.runs; me = t.me; this.time(`Babak ${s.inning + 1}/${this.innings}`); $("r3Info").textContent = s.change ? `Tim ${TEAM_NAMES[s.bat]} siap memukul` : `Tim ${TEAM_NAMES[s.bat]} memukul · bola ${s.k + 1}/${BB.PITCHES}`; }
    else { this.time(mmss(left * 1000), left <= 15); if (this.scene?.ball) runs = this.scene.ball.score(); else { const b = this.state(); runs = [b.sa, b.sb]; } if (left !== this.leftWas) { if (left <= 5 && left > 0 && this.leftWas) this.engine?.audio.play("count"); this.leftWas = left; } $("r3Info").textContent = ""; }
    if (now >= this.race.endAt && !this.over) { this.over = true; this.msg("Pertandingan selesai!", 2500, true); this.engine?.audio.play("finish"); } $("r3Place").textContent = runs[0]; $("r3Lap").textContent = runs[1];
    this.board(rows.sort((a, b) => a.team - b.team || a.slot - b.slot).map((r) => ({ ...r, color: TEAM_COLORS[r.team], note: this.bb ? `${me[r.id]?.hits ?? 0} 🏏` : `${r.gol ?? 0} ${this.sport === "basket" ? "🏀" : "⚽"}` })));
  }
}
