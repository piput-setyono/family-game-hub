// Adegan balapan di atas Track3D, dipakai Moto Rush dan Super Kart.
import { CHARACTER_FILE } from "../../core/character.js";
import { ArcadeWorld, newVehicle, stepVehicle, wrapAngle } from "../../core/arcade-physics.js";
import { Rider } from "../../core/rider.js";
import { TRACK_FILES, TrackWorld } from "../../core/track-world.js";
import { MOTO, advance, assistInput, autoGas, fence, gridSpot, newProgress, onRoadFactor, unstick } from "../../shared/moto.js";
import { rideOf, RIDES } from "../../shared/rides.js";
import { prefs } from "../../core/prefs.js";
import { raceLayout } from "./race-layout.js";
import { MatchScene } from "./match-scene.js";

export class RaceScene extends MatchScene {
  /** p: { game, track, theme, spec, seat, wheel, layout, slot, look, name, ride, onGate, onEvent, onFrame } */
  constructor(engine, p) { super(engine, p); this.assist = "ringan"; this.pull = 1; this.boost = 0; }
  static files(game) { return [CHARACTER_FILE, RIDES[game].file, ...TRACK_FILES]; }
  get files() { return RaceScene.files(this.p.game); }
  async load(progress) {
    const F = this.files, g = (this.gltf = await this.e.assets.loadAll(F, progress)), { slot, track, theme } = this.p; this.track = track;
    this.kit = { vehicle: g[F[1]], character: g[F[0]], seat: this.p.seat, wheel: this.p.wheel }; this.world = new ArcadeWorld({ height: (x, z) => track.height(x, z), boxes: track.ramps });
    this.view = new TrackWorld(this.root, track, theme, g, MOTO.GATES, this.e.perf.spec); this.me = new Rider(this.kit, { ...this.p, part: rideOf(this.p.game, this.p.ride).part, tag: false }); this.root.add(this.me.root); this.setupFx();
    this.blobs.begin(); for (const u of this.view.used) if (this.blobs.n < 100 && u.s > 1) this.blobs.add(u.x, u.y, u.z, 1.1 * u.s); this.fixed = this.blobs.n;
    const s = gridSpot(track, slot); this.b = newVehicle(s.x, s.z, s.a, s.y); this.prev = { ...this.b }; this.pr = newProgress(s.s); this.q = track.near(s.x, s.z); this.spec = this.p.spec; this.top = this.spec.top; await this.extraLoad?.(g);
    this.quality(this.e.perf.spec); this.relayout(); this.e.cameras.set("orbit", { dist: 5.4, high: 1.9, look: 1 }); this.intro = true;
  }
  relayout() { this.e.input.setLayout(raceLayout(this.p.game)); this.showItem?.(); this.lit = undefined; }
  makeBody(info) { return new Rider(this.kit, info); }
  /** Melanjutkan setelah halaman dimuat ulang. */
  restore(pos, live) { const q = this.track.near(pos.x, pos.z), s = this.track.at(q.s, Math.max(-3, Math.min(3, q.d))); this.b = newVehicle(s.x, s.z, s.a, s.y); this.prev = { ...this.b }; this.pr = { ...newProgress(q.s), n: live.n ?? 0 }; this.q = this.track.near(s.x, s.z); }
  quality(q) { this.e.cameras.resize(this.e.renderer.width, this.e.renderer.height, q.far * 1.5); this.view.quality(q); this.shadowsAll(q.shadows); }
  begin() { if (!this.intro) return; this.intro = false; this.e.cameras.set("chase"); this.e.audio.engine(true); }
  reset() { const s = this.track.at(this.pr.s, Math.max(-2, Math.min(2, this.q.d))); Object.assign(this.b, newVehicle(s.x, s.z, s.a, s.y)); this.prev = { ...this.b }; this.boost = 0; this.b.still = 0; this.e.audio.play("whoosh"); this.sparks.burst(s.x, s.y + 0.4, s.z, 8); }
  give(sec, sound = "boost") { this.boost = Math.max(this.boost, sec); this.e.audio.play(sound, { gap: 500 }); this.sparks.burst(this.b.x, this.b.y + 0.3, this.b.z, 12, ["#2fd3e6", "#ffffff"]); }

  step(dt) {
    const { input, audio, cameras } = this.e, b = this.b, t = this.track; this.prev = { x: b.x, y: b.y, z: b.z, a: b.a, pitch: b.pitch, lean: b.lean }; this.time += dt;
    let inp = { steer: input.steer(), gas: input.held("gas"), brake: input.held("brake") };
    if (!this.running) inp = { steer: 0, gas: false, brake: false }; else if (this.finished) { inp = assistInput(t, b, { steer: 0, gas: false, brake: false }, "penuh"); if (b.v > 9) inp.gas = false; } else { if (prefs.gas === "auto") inp.gas = autoGas(t, b, inp); inp = assistInput(t, b, inp, this.assist); }
    if (this.running && !this.finished && input.take("reset")) this.reset();
    const k = this.spec; k.top = this.top * onRoadFactor(t, this.q, k.rough) * this.pull; if (this.running && !this.finished) this.drive?.(inp, k, dt); this.boost = Math.max(0, this.boost - dt); inp.boost = this.boost > 0;
    stepVehicle(b, inp, this.world, dt, k); const f = fence(t, b); this.q = f.q; if (f.hit) b.ev.push("hit");
    // Menyenggol pemain lain: keduanya terdorong pelan, tidak ada yang jatuh.
    for (const o of this.live()) { const dx = b.x - o.s.x, dz = b.z - o.s.z, d = Math.hypot(dx, dz), R = k.radius * 2 - 0.1; if (d < R && d > 0.01 && Math.abs(b.y - o.s.y) < 1.2) { const m = (R - d) * 0.5; b.x += (dx / d) * m; b.z += (dz / d) * m; b.vx += (dx / d) * m * 6; b.vz += (dz / d) * m * 6; } }
    if (this.running && b.onGround && !this.q.cut) for (const p of t.boosts) if (this.boost < MOTO.BOOST_S - 0.3 && Math.abs(this.q.d - p.d) < 2 && Math.abs(this.q.s - p.s) < 2.8) { this.give(MOTO.BOOST_S); this.p.onEvent?.("🚀 Melaju!"); }
    if (this.running) this.extraStep?.(dt);
    for (const ev of b.ev) { audio.play(ev, { gap: 180 }); if (ev === "hit") cameras.shake(0.22); if (ev === "land") { cameras.shake(0.12); this.sparks.burst(b.x, b.y + 0.1, b.z, 7, ["#ffffff", "#ffe9b8"], 2); } }
    if (!this.running || this.finished) return;
    if (unstick(t, b, inp.gas && !inp.brake, this.q, dt)) this.reset();
    this.wrong = Math.cos(b.a - this.q.a) < -0.25 && b.v > 2 ? (this.wrong ?? 0) + dt : 0; const ev = advance(t, this.pr, this.q.s); if (ev) this.p.onGate(ev);
  }
  frame(alpha, dt) {
    const p = this.prev, b = this.b, L = (k) => p[k] + (b[k] - p[k]) * alpha, me = { x: L("x"), y: L("y"), z: L("z"), a: p.a + wrapAngle(b.a - p.a) * alpha, v: b.v, pitch: L("pitch"), lean: L("lean") * (this.p.leanBy ?? 1), steer: b.steer }, { audio, cameras, input } = this.e;
    this.me.cheer(this.finished && b.v < 12); this.me.place({ ...me, a: me.a + (this.twist ?? 0) }, dt); audio.setEngine(Math.abs(b.v) * 14 + (this.boost ? 60 : 0), input.held("gas")); this.p.onFrame?.(dt);
    this.blobs.begin(this.fixed); const r = this.p.shade ?? 0.62; this.shadeAt(me, r); this.drawOthers(dt, (s) => this.shadeAt(s, r)); this.extraFrame?.(dt, me); this.blobs.end();
    if (this.boost && Math.random() < dt * 30) this.sparks.burst(me.x - Math.sin(me.a) * 0.9, me.y + 0.45, me.z - Math.cos(me.a) * 0.9, 1, ["#ffd23f", "#ff6f5e"], 1.2);
    this.sparks.update(dt); this.view.frame(this.time, dt, (this.pr.n + 1) % MOTO.GATES, me); cameras.drag(input.takeLook()); cameras.update(this.aim?.(me) ?? me, dt, (x, z) => this.track.height(x, z));
  }
}
