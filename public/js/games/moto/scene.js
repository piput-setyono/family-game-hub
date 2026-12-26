// Moto Rush 3D: fisika motor, lintasan, dan pemain lain. Aturan jaringan ada di session.js.
import { Scene } from "../../../vendor/three.js";
import { CHARACTER_FILE } from "../../core/character.js";
import { ArcadeWorld, newVehicle, stepVehicle, wrapAngle } from "../../core/arcade-physics.js";
import { Rider } from "../../core/rider.js";
import { BlobShadows, Sparks } from "../../core/scenery.js";
import { TRACK_FILES, TrackWorld } from "../../core/track-world.js";
import { rideOf } from "../../shared/rides.js";
import { MOTO, advance, assistInput, fence, gridSpot, motoSpec, motoTrack, newProgress, onRoadFactor } from "../../shared/moto.js";

export const FILES = [CHARACTER_FILE, "vehicles/motor.glb", ...TRACK_FILES];
export const LAYOUT = { look: true, buttons: [
  { id: "left", label: "Kiri", icon: "◀", keys: ["ArrowLeft", "KeyA"], side: "left", big: true }, { id: "right", label: "Kanan", icon: "▶", keys: ["ArrowRight", "KeyD"], side: "left", big: true },
  { id: "reset", label: "Ulang", icon: "↩", keys: ["KeyR"] }, { id: "brake", label: "Rem", icon: "✋", keys: ["ArrowDown", "KeyS", "Space"] }, { id: "gas", label: "Gas", icon: "🔥", keys: ["ArrowUp", "KeyW"], big: true }] };

export class MotoScene {
  /** p: { trackId, slot, look, name, progress, onGate(ev), onEvent(nama) } */
  constructor(engine, p) { this.e = engine; this.p = p; this.root = new Scene(); this.others = new Map(); this.running = false; this.finished = false; this.assist = "ringan"; this.time = 0; this.pull = 1; this.boost = 0; this.stuck = 0; }
  async load(progress) {
    const g = (this.gltf = await this.e.assets.loadAll(FILES, progress)), { trackId, slot } = this.p, track = (this.track = motoTrack(trackId));
    this.kit = { vehicle: g[FILES[1]], character: g[FILES[0]], seat: -0.5, wheel: 0.33 }; this.world = new ArcadeWorld({ height: (x, z) => track.height(x, z), boxes: track.ramps });
    this.view = new TrackWorld(this.root, track, trackId, g, MOTO.GATES, this.e.perf.spec); this.me = new Rider(this.kit, { ...this.p, part: rideOf("moto", this.p.ride).part, tag: false }); this.root.add(this.me.root); this.blobs = new BlobShadows(120); this.root.add(this.blobs.mesh); this.sparks = new Sparks(); this.root.add(this.sparks.mesh);
    this.blobs.begin(); for (const u of this.view.used) if (this.blobs.n < 100 && u.s > 1) this.blobs.add(u.x, u.y, u.z, 1.1 * u.s); this.fixed = this.blobs.n;
    const s = gridSpot(track, slot); this.b = newVehicle(s.x, s.z, s.a, s.y); this.prev = { ...this.b }; this.pr = newProgress(s.s); this.q = track.near(s.x, s.z);
    this.quality(this.e.perf.spec); this.e.input.setLayout(LAYOUT); this.e.cameras.set("orbit", { dist: 5.4, high: 1.9, look: 1 }); this.intro = true;
  }
  /** Melanjutkan setelah halaman dimuat ulang. */
  restore(pos, n) { const q = this.track.near(pos.x, pos.z), s = this.track.at(q.s, Math.max(-3, Math.min(3, q.d))); this.b = newVehicle(s.x, s.z, s.a, s.y); this.prev = { ...this.b }; this.pr = { ...newProgress(q.s), n }; this.q = q; }
  quality(q) { this.e.cameras.resize(this.e.renderer.width, this.e.renderer.height, q.far * 1.5); this.view.quality(q); for (const r of [this.me, ...[...this.others.values()].map((o) => o.rider)]) r.shadows(q.shadows); }
  chase() { if (!this.intro) return; this.intro = false; this.e.cameras.set("chase"); this.e.audio.engine(true); }

  addOther(id, info) { const rider = new Rider(this.kit, info); rider.shadows(this.e.perf.spec.shadows); rider.root.visible = false; this.root.add(rider.root); const o = { rider, s: null }; this.others.set(id, o); return o; }
  removeOther(id) { this.others.get(id)?.rider.destroy(); this.others.delete(id); }
  setOther(id, s, online) { const o = this.others.get(id); if (o) { o.s = s; o.online = online; } }

  reset() { const s = this.track.at(this.pr.s, Math.max(-2, Math.min(2, this.q.d))); Object.assign(this.b, newVehicle(s.x, s.z, s.a, s.y)); this.prev = { ...this.b }; this.boost = 0; this.stuck = 0; this.e.audio.play("whoosh"); this.sparks.burst(s.x, s.y + 0.4, s.z, 8); }
  step(dt) {
    const { input, audio, cameras } = this.e, b = this.b, t = this.track; this.prev = { x: b.x, y: b.y, z: b.z, a: b.a, pitch: b.pitch, lean: b.lean }; this.time += dt;
    let inp = { steer: (input.held("right") ? 1 : 0) - (input.held("left") ? 1 : 0), gas: input.held("gas"), brake: input.held("brake") };
    if (!this.running) inp = { steer: 0, gas: false, brake: false }; else if (this.finished) { inp = assistInput(t, b, { steer: 0, gas: false, brake: false }, "penuh"); if (b.v > 9) inp.gas = false; } else inp = assistInput(t, b, inp, this.assist);
    if (this.running && !this.finished && input.take("reset")) this.reset();
    this.boost = Math.max(0, this.boost - dt); const k = (this.spec ??= motoSpec(this.p.ride)); this.top ??= k.top; k.top = this.top * onRoadFactor(t, this.q.d, k.rough) * this.pull; inp.boost = this.boost > 0;
    stepVehicle(b, inp, this.world, dt, k); const f = fence(t, b); this.q = f.q; if (f.hit) b.ev.push("hit");
    // Menyenggol pemain lain: keduanya terdorong pelan, tidak ada yang jatuh.
    for (const o of this.others.values()) if (o.s && o.online) { const dx = b.x - o.s.x, dz = b.z - o.s.z, d = Math.hypot(dx, dz); if (d < 1.15 && d > 0.01 && Math.abs(b.y - o.s.y) < 1.2) { const m = (1.15 - d) * 0.5; b.x += (dx / d) * m; b.z += (dz / d) * m; b.vx += (dx / d) * m * 6; b.vz += (dz / d) * m * 6; } }
    if (this.running && b.onGround) for (const p of t.boosts) if (this.boost < MOTO.BOOST_S - 0.3 && Math.abs(this.q.d - p.d) < 2 && Math.abs(this.q.s - p.s) < 2.8) { this.boost = MOTO.BOOST_S; audio.play("boost", { gap: 500 }); this.sparks.burst(b.x, b.y + 0.3, b.z, 12, ["#2fd3e6", "#ffffff"]); this.p.onEvent?.("boost"); }
    for (const ev of b.ev) { audio.play(ev, { gap: 180 }); if (ev === "hit") cameras.shake(0.22); if (ev === "land") { cameras.shake(0.12); this.sparks.burst(b.x, b.y + 0.1, b.z, 7, ["#ffffff", "#ffe9b8"], 2); } }
    if (!this.running || this.finished) return;
    this.stuck = inp.gas && Math.abs(b.v) < 0.8 ? this.stuck + dt : 0; if (this.stuck > 2.5) this.reset();
    this.wrong = Math.cos(b.a - this.q.a) < -0.25 && b.v > 2 ? (this.wrong ?? 0) + dt : 0; const ev = advance(t, this.pr, this.q.s); if (ev) this.p.onGate(ev);
  }
  frame(alpha, dt) {
    const p = this.prev, b = this.b, L = (k) => p[k] + (b[k] - p[k]) * alpha, me = { x: L("x"), y: L("y"), z: L("z"), a: p.a + wrapAngle(b.a - p.a) * alpha, v: b.v, pitch: L("pitch"), lean: L("lean"), steer: b.steer }, { audio, cameras, input } = this.e;
    this.me.cheer(this.finished && b.v < 12); this.me.place(me, dt); audio.setEngine(Math.abs(b.v) * 14 + (this.boost ? 60 : 0), input.held("gas")); this.p.onFrame?.(dt);
    this.blobs.begin(this.fixed); const shade = (q, on) => { if (!on) return; const g = this.world.ground(q.x, q.z, q.y + 0.1).y; this.blobs.add(q.x, g, q.z, Math.max(0.2, 0.62 * (1 - (q.y - g) / 8))); }; shade(me, true);
    for (const o of this.others.values()) { const on = !!o.s && o.online; o.rider.root.visible = on; if (on) { o.rider.place(o.s, dt); shade(o.s, true); const d = cameras.camera.position.distanceTo(o.rider.root.position); o.rider.root.visible = d > 4.3; o.rider.tag.visible = d > 6.5 || this.intro; } } // yang tepat di depan kamera tidak menutupi pandangan this.blobs.end();
    if (this.boost && Math.random() < dt * 30) this.sparks.burst(me.x - Math.sin(me.a) * 0.9, me.y + 0.45, me.z - Math.cos(me.a) * 0.9, 1, ["#ffd23f", "#ff6f5e"], 1.2);
    this.sparks.update(dt); this.view.frame(this.time, dt, (this.pr.n + 1) % MOTO.GATES, me); cameras.drag(input.takeLook()); cameras.update(me, dt, (x, z) => this.track.height(x, z));
  }
  destroy() { for (const id of [...this.others.keys()]) this.removeOther(id); this.me?.destroy(); this.view?.destroy(); this.blobs?.destroy(); this.sparks?.destroy(); this.root.clear(); }
}
