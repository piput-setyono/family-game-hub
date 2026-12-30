// Tanding Persahabatan: arena yang sama dengan Padang Liar, tetapi lawannya hewan pemain lain.
import { RemoteTrack3D } from "../../../js/net/track3d.js";
import { PvpBattle } from "../systems/pvp.js";
import { BattleScene } from "./battle.js";

export class DuelScene extends BattleScene {
  /** send(teks) mengirim keadaan sendiri; now() = jam server; startAt() = waktu mulai, atau null bila lawan belum siap. */
  constructor(engine, { save, foe, first, send, now, startAt, onEvent }) { super(engine, { save, supports: [], foe, hard: null, onEvent }); this.duel = true; this.first = first; this.send = send; this.now = now; this.startAt = startAt; this.track = new RemoteTrack3D(); this.gap = 0; this.held = 99; }
  battle() { const b = new PvpBattle({ me: { ...this.o.save.main, hat: this.o.save.so?.hat }, foe: this.o.foe, first: this.first }); this.o.save = { ...this.o.save, main: b.main.m }; this.o.foe = b.foe.m; return b; }
  receive(text) { const p = PvpBattle.read(text); if (!p || !this.b) return; const now = this.now(); this.heard = now; if (p.t <= (this.newest ?? 0)) return; this.newest = p.t; this.track.push(p, now); this.b.receive(p, Math.max(0, Math.min(1, (now - p.t) / 1000))); }
  step(dt) {
    const at = this.startAt(), now = this.now(); this.held = at ? (at - now) / 1000 + dt : 99; this.b.place(this.track.sample(now, dt)); super.step(dt);
    if ((this.gap -= dt) <= 0 || this.b.seq !== this.told) { this.gap = 0.11; this.told = this.b.seq; this.send(this.b.pack(now)); }
  }
  show(ev) { if (ev.type === "swing") { this.cast(ev.by, ev.s); this.views.get(ev.by).once(ev.s.clip); this.e.audio.play(ev.s.kind === "hit" ? "whoosh" : "spring"); if (ev.s.kind === "area") this.sparks.burst(ev.by.x, 0.2, ev.by.z, 10, ["#ffffff", "#ffd23f"], 2); return this.onEvent(ev); } if (ev.type === "over" && ev.result === "seri") { for (const v of this.views.values()) v.once("happy", 2); this.e.audio.play("gem"); return this.onEvent(ev); } super.show(ev); }
}
