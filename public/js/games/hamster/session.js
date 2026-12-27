// Bola Hamster 3D: lomba menggelinding dan sumo, bola pemain saling bertubrukan.
import { CanvasTexture, CylinderGeometry, Group, Mesh, MeshLambertMaterial, Quaternion, SRGBColorSpace, SphereGeometry, Vector3 } from "../../../vendor/three.js";
import { Actor, FLAG } from "../../core/actor.js";
import { BALL, buildRoll, buildSumo, clash, newBall, stepBall } from "../../shared/hamster.js";
import { OutMode, RaceMode, RunnerScene, preload as base } from "../runner/session.js";

const LAYOUT = { tilt: "stick", stick: true, look: true, buttons: [{ id: "slide", label: "Seruduk", icon: "💨", keys: ["ShiftLeft", "KeyK"], big: true }, { id: "jump", label: "Lompat", icon: "⬆️", keys: ["Space"] }] };
const axis = new Vector3(), turn = new Quaternion();
/** Karakter berlari di dalam bola tembus pandang yang berputar sesuai geraknya. */
class HamsterBody {
  constructor(gltf, info) {
    this.root = new Group(); this.actor = new Actor(gltf, info); this.actor.root.scale.setScalar(0.66); this.tag = this.actor.tag; if (this.tag) { this.tag.position.y = 2.9; this.tag.scale.multiplyScalar(1.4); } this.root.add(this.actor.root);
    const cv = document.createElement("canvas"); cv.width = 256; cv.height = 128; const c = cv.getContext("2d"); c.fillStyle = "#ffffff30"; c.fillRect(0, 0, 256, 128); c.fillStyle = `${info.color}cc`; c.fillRect(0, 56, 256, 16); for (let i = 0; i < 4; i++) c.fillRect(i * 64 + 26, 0, 12, 128); this.map = new CanvasTexture(cv); this.map.colorSpace = SRGBColorSpace;
    this.mat = new MeshLambertMaterial({ map: this.map, transparent: true, depthWrite: false, side: 2 }); this.geo = new SphereGeometry(BALL.R, 24, 16); this.shell = new Mesh(this.geo, this.mat); this.shell.position.y = BALL.R; this.shell.renderOrder = 3; this.root.add(this.shell);
  }
  place(p, dt) { const dx = this.px === undefined ? 0 : p.x - this.px, dz = this.px === undefined ? 0 : p.z - this.pz, d = Math.hypot(dx, dz); this.px = p.x; this.pz = p.z; if (d > 0.0005 && d < 3) { axis.set(dz / d, 0, -dx / d); this.shell.quaternion.premultiply(turn.setFromAxisAngle(axis, d / BALL.R)); } this.root.position.set(p.x, p.y, p.z); this.actor.place({ ...p, x: 0, y: 0.07, z: 0, f: (p.f ?? 0) & FLAG.DONE }, dt); }
  shadows(on) { this.actor.shadows(on); }
  destroy() { this.actor.destroy(); this.geo.dispose(); this.mat.dispose(); this.map.dispose(); this.root.removeFromParent(); }
}
class HamsterScene extends RunnerScene {
  constructor(e, p) { super(e, p); this.layout = LAYOUT; this.wide = 0.62; }
  extraLoad() {
    const c = this.course, g = this.own(new CylinderGeometry(1, 1, 1, 18)), a = this.own(new MeshLambertMaterial({ color: 0xff6fa8 })), w = this.own(new MeshLambertMaterial({ color: 0xffffff })); for (const p of c.posts ?? []) { const m = new Mesh(g, a), top = new Mesh(g, w); m.scale.set(p.r, 1.3, p.r); m.position.set(p.x, p.y + 0.65, p.z); top.scale.set(p.r * 0.8, 0.16, p.r * 0.8); top.position.set(p.x, p.y + 1.36, p.z); m.castShadow = true; this.root.add(m, top); }
    if (c.disc) { const mk = (color, y, h, k) => { const m = new Mesh(this.own(new CylinderGeometry(k, k * 0.94, h, 48)), this.own(new MeshLambertMaterial({ color }))); m.position.y = y; m.receiveShadow = true; this.root.add(m); return m; }; this.discs3 = [mk(0xffe9bf, -0.5, 1, 1), mk(0xff8f6b, -0.72, 1.3, 1.05), mk(0x7fc8ff, -0.485, 1, 0.55)]; }
  }
  makeBody(info) { return new HamsterBody(this.charGltf, info); }
  place(p) { this.b = newBall(p.x, p.z, p.a, p.y); this.prev = { ...this.b }; this.stun = 0; }
  walk(dt) {
    const { input, cameras, audio } = this.e, b = this.b, mv = input.move(), go = this.running && !this.finished && this.stun <= 0, w = go ? cameras.toWorld(mv.x, mv.y) : { x: 0, z: 0 }; this.stun = Math.max(0, this.stun - dt); const dash = input.take("slide"), jump = input.take("jump"); stepBall(b, { x: w.x, z: w.z, dash: go && dash, jump: go && jump }, this.world, dt); if (this.finished) { b.vx *= 0.95; b.vz *= 0.95; }
    for (const [id, o] of this.others) { if (!o.s || !o.online || (o.s.f & 1 && this.out)) continue; o.id = id; const c = clash(b, o.s), hit = c?.hit ?? 0; if (c) { o.met = this.time; if (c.mine > 2 && this.time - (o.sent ?? -9) > 0.35) { o.sent = this.time; this.p.onBump(o.id, c); } } if (hit > 1.5) { audio.play("bounce", { gap: 150 }); this.sparks.burst((b.x + o.s.x) / 2, b.y + 0.8, (b.z + o.s.z) / 2, Math.min(18, 5 + hit * 2)); if (hit > 6) cameras.shake(0.2); } }
    const push = go && this.p.bumped(); if (push) { const o = this.others.get(push.by); if (this.time - (o?.met ?? -9) > 0.5) { b.vx += push.x; b.vz += push.z; if (o) o.met = this.time; audio.play("bounce"); cameras.shake(0.2); this.sparks.burst(b.x, b.y + 0.8, b.z, 14); } }
    const S = { dash: "whoosh", jump: "jump", bump: "bounce", land: "land" }; for (const ev of b.ev) audio.play(S[ev], { gap: 120 });
  }
  extraFrame() { const cd = Math.ceil(this.b.cd ?? 0); if (cd !== this.cdWas) { this.cdWas = cd; this.e.input.setButton("slide", { icon: cd ? String(cd) : "💨", lit: !cd }); } if (this.discs3) { const R = this.course.disc(this.world.t); this.discs3.forEach((m) => m.scale.set(R, 1, R)); } }
}
export const preload = base;
/** Kabar serudukan lewat live/bumps/<penyeruduk>; masing-masing hanya menerapkan yang ditujukan kepadanya. */
const extra = (g) => { const seen = {}; return { onBump: (to, c) => g.put("bumps", { to, x: Math.round(c.x * 100) / 100, z: Math.round(c.z * 100) / 100 }, g.uid), bumped: () => { for (const [by, q] of Object.entries(g.live.bumps ?? {})) if (q.to === g.uid && seen[by] !== q.t) { seen[by] = q.t; if (g.now() - q.t < 1200) return { ...q, by }; } return null; } }; };
export const GameSession = function (room) { return room.data.options.mode === "eliminasi" ? new OutMode(room, { Scene: HamsterScene, extra, stage: buildSumo, outHint: "Seruduk bola lawan sampai jatuh. Panggungnya makin kecil!" }) : new RaceMode(room, { Scene: HamsterScene, extra, build: buildRoll, hint: "Gelindingkan bolamu sampai finis. Hati-hati, bolanya sulit berhenti!" }); };
