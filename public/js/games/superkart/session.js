// Super Kart Battle: balapan kart dengan drift, item, lumpur, bola bergulir, dan jalan pintas.
import { AssetManager } from "../../core/asset-manager.js";
import { instances, setInstance } from "../../core/scenery.js";
import { paletteMaterial } from "../../core/palette.js";
import { RaceScene } from "../common/race-scene.js";
import { RaceSession } from "../common/race-session.js";
import { preloadFiles } from "../common/session3d.js";
import { EFFECT, ITEMS3, KART_TRACKS, drift, kartSpec, kartTrack, rollItem, rollerAt } from "../../shared/superkart.js";

const PROPS = "environment/kart.glb", LAYOUT = { look: true, buttons: [
  { id: "left", label: "Kiri", icon: "◀", keys: ["ArrowLeft", "KeyA"], side: "left", big: true }, { id: "right", label: "Kanan", icon: "▶", keys: ["ArrowRight", "KeyD"], side: "left", big: true },
  { id: "item", label: "Item", icon: "·", keys: ["KeyE", "Enter"] }, { id: "brake", label: "Rem", icon: "✋", keys: ["ArrowDown", "KeyS"] }, { id: "drift", label: "Drift", icon: "💨", keys: ["Space", "ShiftLeft"] }, { id: "gas", label: "Gas", icon: "🔥", keys: ["ArrowUp", "KeyW"], big: true }] };

class KartScene extends RaceScene {
  static files() { return [...RaceScene.files("superkart"), PROPS]; }
  get files() { return KartScene.files(); }
  extraLoad(g) {
    const geo = (n) => AssetManager.geometry(g[PROPS], n), t = this.track; this.propMat = paletteMaterial({ glass: "#ffd23f", accent: "#ff6f9f" }); this.own({ destroy: () => { this.propMat.map.dispose(); this.propMat.dispose(); } });
    this.boxes = this.add(instances(geo("kotak"), this.propMat, t.boxes, { dynamic: true })); this.boxes.frustumCulled = false; this.balls = this.add(instances(geo("bola"), this.propMat, t.rollers, { dynamic: true })); this.balls.frustumCulled = false; this.slimes = this.discs(24, 0x8a4fe0, 0.85); this.setupBubbles();
    t.boxes.forEach((b) => (b.back = 0)); this.st = {}; this.item = null; this.shield = this.spin = 0; this.traps = {}; this.e.input.setButton?.("item", { icon: "·" });
  }
  begin() { if (this.intro) this.showItem(); super.begin(); }
  showItem() { this.e.input.setButton("item", this.item ? { icon: ITEMS3[this.item].icon, label: ITEMS3[this.item].name, lit: true } : { icon: "·", label: "Item", lit: false }); }
  hurt(why) {
    if (this.spin || this.safe > 0) return false; if (this.shield) { this.shield = 0; this.safe = 1; this.e.audio.play("bounce"); this.p.onEvent("🛡️ Perisai menahan!"); return false; }
    this.spin = EFFECT.spin; this.safe = 2.4; this.boost = 0; this.b.vx *= 0.35; this.b.vz *= 0.35; this.e.audio.play("hit"); this.e.cameras.shake(0.3); this.p.onEvent(why); return true;
  }
  drive(inp, k, dt) {
    const b = this.b, { input } = this.e, base = (this.base ??= { grip: k.grip, turn: k.turn }); this.safe = Math.max(0, (this.safe ?? 0) - dt); this.shield = Math.max(0, this.shield - dt); this.spin = Math.max(0, this.spin - dt);
    const own = (input.held("right") ? 1 : 0) - (input.held("left") ? 1 : 0), go = drift(this.st, input.held("drift") && b.onGround, own || inp.steer, b.v, dt); if (go) { this.give(go); this.p.onEvent("💨 Drift!"); }
    k.grip = this.st.on ? 2.6 : base.grip; k.turn = base.turn * (this.st.on ? 1.32 : 1); this.twistTo = this.st.on ? -Math.sign(b.steer) * 0.34 : 0;
    if (this.spin) { inp.gas = false; inp.steer = 0; inp.brake = false; }
    if (input.take("item") && this.item && !this.spin) { const it = this.item; this.item = null; this.showItem(); if (it === "boost") this.give(EFFECT.boost); else if (it === "shield") { this.shield = EFFECT.shield; this.e.audio.play("gem"); } else { const x = b.x - Math.sin(b.a) * 2.6, z = b.z - Math.cos(b.a) * 2.6; this.e.audio.play("splash"); this.p.onSlime({ x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 }); } }
  }
  extraStep(dt) {
    const b = this.b, t = this.track, now = this.p.clock();
    if (!this.finished) t.boxes.forEach((o) => { if (o.back) { o.back = Math.max(0, o.back - dt); return; } if (Math.hypot(b.x - o.x, b.z - o.z) < 1.5 && Math.abs(b.y - o.y) < 2) { o.back = EFFECT.box; this.sparks.burst(o.x, o.y + 0.9, o.z, 14); this.e.audio.play("coin"); if (!this.item) { this.item = rollItem(this.p.behind(), Math.random()); this.showItem(); this.p.onEvent(`${ITEMS3[this.item].icon} ${ITEMS3[this.item].name}`); } } });
    for (const r of t.rollers) { const p = rollerAt(t, r, now), dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz), m = r.r + 0.65; if (d < m && b.y < p.y + 1.9) { b.x += (dx / (d || 1)) * (m - d); b.z += (dz / (d || 1)) * (m - d); if (!this.finished) this.hurt("⚽ Kena bola!"); } }
    if (!this.finished) for (const [id, s] of Object.entries(this.traps)) if (Math.hypot(b.x - s.x, b.z - s.z) < 1.35 && b.onGround && !(s.mine && now * 1000 - s.at < 1500) && !this.used?.has(id)) { (this.used ??= new Set()).add(id); this.hurt("🫧 Terpeleset lumpur!"); this.p.onSlimeHit(id); }
  }
  extraFrame(dt, me) {
    const t = this.track, now = this.p.clock(); this.twist = this.spin ? (this.twist ?? 0) + dt * 15 : (this.spinWas ? 0 : (this.twist ?? 0)) + ((this.twistTo ?? 0) - (this.spinWas ? 0 : this.twist ?? 0)) * Math.min(1, dt * 9); this.spinWas = this.spin > 0;
    if (this.st?.on && Math.random() < dt * 34) this.sparks.burst(me.x - Math.sin(me.a) * 0.8, me.y + 0.1, me.z - Math.cos(me.a) * 0.8, 1, [this.st.charge > 1.7 ? "#ff6f5e" : this.st.charge > 0.7 ? "#ffd23f" : "#ffffff"], 1.6);
    t.boxes.forEach((o, i) => setInstance(this.boxes, i, { x: o.x, y: o.y + 1 + Math.sin(this.time * 2.4 + i) * 0.1, z: o.z, a: this.time * 1.4 + i, s: o.back ? 0 : 1 })); this.boxes.instanceMatrix.needsUpdate = true;
    t.rollers.forEach((r, i) => { const p = rollerAt(t, r, now); setInstance(this.balls, i, { x: p.x, y: p.y + r.r, z: p.z, a: p.a, s: r.r, tilt: p.d * 1.05 }); this.blobs.add(p.x, p.y, p.z, r.r); }); this.balls.instanceMatrix.needsUpdate = true;
    let n = 0; for (const s of Object.values(this.traps)) if (n < 24) setInstance(this.slimes, n++, { x: s.x, y: t.height(s.x, s.z) + 0.06, z: s.z, s: 1.25 + Math.sin(this.time * 4 + n) * 0.06, sy: 1 }); this.slimes.count = n; this.slimes.instanceMatrix.needsUpdate = true;
    this.drawBubbles([...(this.shield ? [me] : []), ...this.live().filter((o) => o.s.f & 2).map((o) => o.s)]); for (const o of this.live()) if (o.s.f & 4) o.rider.root.rotation.y += this.time * 15;
  }
}
export const preload = () => preloadFiles(KartScene.files());
export class GameSession extends RaceSession {
  constructor(room) {
    const { options } = room.data; super(room, { game: "superkart", Scene: KartScene, track: kartTrack(options.track), params: {
      theme: KART_TRACKS[options.track].theme, seat: -0.52, wheel: 0.3, leanBy: 0.3, shade: 0.95, layout: LAYOUT, get spec() { return kartSpec(room.roster().find((p) => p.me)?.ride); },
      behind: () => (this.place?.of > 1 ? this.place.i / (this.place.of - 1) : 0.4), onSlime: (p) => this.put("traps", p), onSlimeHit: (id) => this.put("traps", null, id) } });
  }
  flags() { const s = this.scene; return (s.finished ? 1 : 0) | (s.shield ? 2 : 0) | (s.spin ? 4 : 0) | (s.st?.on ? 8 : 0); }
  extraFrame(dt, now) { super.extraFrame(); this.scene.traps = Object.fromEntries(Object.entries(this.live.traps ?? {}).filter(([, t]) => now - t.t < EFFECT.slimeLife).map(([id, t]) => [id, { x: t.x, z: t.z, mine: t.by === this.uid, at: t.t - this.race.startAt }])); }
}
