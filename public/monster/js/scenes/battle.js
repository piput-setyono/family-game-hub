// Arena pertarungan: menggambar systems/battle.js, meneruskan tombol pemain, dan mengabarkan kejadian ke antarmuka.
import { CircleGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, RingGeometry, Scene, SphereGeometry } from "../../../vendor/three.js";
import { wrapAngle } from "../../../js/core/arcade-physics.js";
import { AssetManager } from "../../../js/core/asset-manager.js";
import { disposeMaterial, paletteMaterial } from "../../../js/core/palette.js";
import { BlobShadows, Sparks, instances } from "../../../js/core/scenery.js";
import { mulberry32 } from "../../../js/shared/track.js";
import { ARENA } from "../data/battle.js";
import { MonsterView, modelOf } from "../entities/monster-view.js";
import { Battle } from "../systems/battle.js";
import { skillsOf } from "../systems/monster.js";
import { REACH } from "../data/battle.js";
import { SKILLS } from "../data/skills.js";
import { SPECIES } from "../data/species.js";
import { wildMove } from "../data/skill-fx.js";
import { SkillFx } from "../entities/skill-fx.js";
import { addSky } from "./sky.js";

const LAYOUT = { stick: true, buttons: [{ id: "s3", label: "Skill 3", icon: "3", keys: ["Digit4"] }, { id: "s2", label: "Skill 2", icon: "2", keys: ["Digit3"] }, { id: "s1", label: "Skill 1", icon: "1", keys: ["Digit2", "KeyL"] }, { id: "dodge", label: "Hindar", icon: "💨", keys: ["ShiftLeft", "KeyJ"] }, { id: "s0", label: "Serang", icon: "0", keys: ["Digit1", "KeyK", "Space"], big: true }] };
/** Kamera sedikit menyamping supaya lawan tidak tertutup hewan sendiri. */
const SIDE = 0.55;
const HUE = { fire: ["#ff4d2e", "#ffc93c", "#ffffff"], nature: ["#4cc97a", "#bdf5a0", "#ffffff"], water: ["#45b9e6", "#ffffff"], electric: ["#ffe14d", "#ffffff"], earth: ["#b0784a", "#ffd9a0"], wind: ["#bfeeff", "#ffffff"] };
/** Lawan liar berwarna lebih gelap supaya mudah dibedakan dari milik sendiri. */
const WILD_COLORS = { flare_fox: { shirt: "#8d3f8f", accent: "#e23a6e", skin: "#ecd5f5", gold: "#ff8ad0" }, aqua_drake: { shirt: "#7a5fc4", accent: "#c23a8e", glass: "#f0a5e0", skin: "#ead9f5" }, leaf_guardian: { shirt: "#7d6a9c", leaf: "#8a3f9c", leaf2: "#d07ae0", skin: "#e6daf0" }, volt_lynx: { shirt: "#8a6ac9", accent: "#c23a8e", hair: "#3a2a5c", skin: "#e6d9f5" }, terra_golem: { stone: "#7d6a9c", wood: "#54467a", skin: "#cdb5e0", leaf: "#a04fb5", leaf2: "#d58ae8", white: "#dccbe8" }, zephyr_wolf: { shirt: "#c9b2e6", accent: "#8a3fa5", glass: "#e59be0", white: "#eadcf7" }, leaf_bunny: { shirt: "#a985d6", skin: "#d9c2ee", leaf: "#6a4fc9", leaf2: "#a78bf0" }, aqua_turtle: { shirt: "#7a5fc4", accent: "#b08ae0", glass: "#f0a5e0" }, volt_chick: { shirt: "#5a2f7a", accent: "#e08ad8", skin: "#f3d0f0", gold: "#ff8ad0", glass: "#c98aff" } };

export class BattleScene {
  constructor(engine, { save, supports, foe, hard, blood = 1, wild = false, mood = 1, guard = null, theme, onEvent }) { this.e = engine; this.o = { save, supports, foe, hard, blood, guard, theme: guard ? theme : undefined }; this.wild = wild; this.mood = mood; this.onEvent = onEvent; this.root = new Scene(); this.trash = []; this.time = 0; this.views = new Map(); this.held = 2.2; }
  own(x) { this.trash.push(x); return x; }
  async load(progress) {
    this.b = this.battle(); const { save, supports, foe } = this.o, team = [save.main, ...supports], files = ["environment/taman.glb", ...new Set([...team, foe].map(modelOf))], g = await this.e.assets.loadAll(files, progress), nature = g[files[0]]; this.sun = addSky(this.root, (x) => this.own(x), this.o.theme);
    this.stage(nature);
    [this.b.main, ...this.b.supports, this.b.foe].forEach((u) => { const view = new MonsterView(g[modelOf(u.m)], u.m, u.side === "foe" && !this.wild && !this.duel && !this.o.guard ? WILD_COLORS[u.m.sp] : undefined); if (u.side === "foe" && !this.duel) view.root.scale.setScalar(1.25); view.setHat(u.m.hat ?? (u === this.b.main ? this.o.save.so?.hat : null)); this.root.add(view.root); this.views.set(u, view); u.prev = { x: u.x, z: u.z, a: u.a }; });
    const input = this.e.input; input.enabled = true; input.root.hidden = false; input.root.className = "pad3d latih"; input.setLayout(LAYOUT); skillsOf(save.main).forEach((s, i) => { input.setButton(`s${i}`, { icon: s.icon, label: s.name }); input.root.querySelector(`[data-key="s${i}"]`).classList.toggle("shut", !s.open); });
    this.e.cameras.set("follow", { dist: 6.6, high: 3.5, look: 0.6, ahead: 1.5, turn: 1.9, move: 7, fov: 55 }); this.quality(this.e.perf.spec);
  }
  battle() { const { save, supports, foe, hard, blood } = this.o; return new Battle({ blood, main: save.main, supports, foe, hard, gentle: this.wild, mood: this.mood }); }
  stage(nature) {
    const disk = (r, color, y) => { const G = this.own(new CircleGeometry(r, 48)); G.rotateX(-Math.PI / 2); const m = new Mesh(G, this.own(new MeshLambertMaterial({ color }))); m.position.y = y; m.receiveShadow = true; this.root.add(m); return m; }; const T = this.o.guard ? this.o.theme : null; disk(70, T?.ground[1] ?? 0x7bd578, -0.06); disk(ARENA + 1.5, T?.path ?? 0xf6dca6, -0.03); disk(ARENA + 0.9, T?.ground[0] ?? 0x98e492, 0); disk(3, T?.ground[1] ?? 0x86da82, 0.012);
    const rnd = mulberry32(4128), ring = (n, r0, r1, s0, s1) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283 + rnd() * 0.2, r = r0 + rnd() * (r1 - r0); return { x: Math.sin(a) * r, y: 0, z: Math.cos(a) * r, a: rnd() * 6.283, s: s0 + rnd() * (s1 - s0) }; }); this.mat = paletteMaterial(this.o.theme?.plants); this.plants = {};
    for (const [k, l] of [["batu", ring(20, ARENA + 1.6, ARENA + 2.4, 0.7, 1.2)], ["pohon", ring(22, 16, 24, 1, 1.5)], ["cemara", ring(20, 20, 32, 1.1, 1.7)], ["semak", ring(22, 13, 16, 0.9, 1.4)], ["bunga", ring(60, ARENA + 1.6, 18, 0.9, 1.6)], ["jamur", ring(10, 13, 17, 0.9, 1.6)]]) { const m = instances(AssetManager.geometry(nature, k), this.mat, l, { cast: k === "pohon" }); this.plants[k] = m; this.root.add(this.own(m)); }
    this.blobs = this.own(new BlobShadows(8)); this.root.add(this.blobs.mesh); this.sparks = this.own(new Sparks(64)); this.root.add(this.sparks.mesh); this.fx = this.own(new SkillFx(this.root)); this.due = [];
    const red = (opacity) => this.own(new MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })), flat = (G, m) => { this.own(G).rotateX(-Math.PI / 2); const o = new Mesh(G, m); o.position.y = 0.05; o.visible = false; this.root.add(o); return o; };
    this.zone = flat(new RingGeometry(0.93, 1, 40), red(0.95)); this.fill = flat(new CircleGeometry(1, 40), red(0.36)); this.dome = new Mesh(this.own(new SphereGeometry(0.95, 18, 12)), this.own(new MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.28, depthWrite: false }))); this.dome.visible = false; this.root.add(this.dome);
    this.bubble = new Mesh(this.dome.geometry, this.own(new MeshBasicMaterial({ color: 0x8fe3ff, transparent: true, opacity: 0.42, depthWrite: false }))); this.bubble.visible = false; this.root.add(this.bubble);
  }
  quality(q) { this.e.cameras.resize(this.e.renderer.width, this.e.renderer.height, q.far * 1.6); this.root.fog.near = q.far * 0.42; this.root.fog.far = q.far; this.sun.castShadow = q.shadows; for (const v of this.views.values()) v.shadows(q.shadows); this.plants.bunga.count = Math.round(60 * q.density); this.root.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
  screen(x, y, z) { const v = (this.v3 ??= this.e.cameras.camera.position.clone()).set(x, y, z).project(this.e.cameras.camera); return v.z > 1 ? null : { x: ((v.x + 1) / 2) * this.e.renderer.width, y: ((1 - v.y) / 2) * this.e.renderer.height }; }

  /** Melempar gelembung sahabat; ok = hasil yang sudah diputuskan systems/forest.js. Pertarungan berhenti selama gelembung bekerja. */
  throwBubble(ok) { if (this.toss || this.b.over || this.held > 0) return false; this.toss = { t: 0, ok, from: { x: this.b.main.x, z: this.b.main.z } }; this.wind = null; this.b.move = null; this.views.get(this.b.main).once("attack"); this.e.audio.play("whoosh"); return true; }
  stepToss(dt) {
    const q = this.toss, f = this.b.foe, v = this.views.get(f), was = q.t; q.t += dt; const at = (t) => was < t && q.t >= t;
    if (at(0.55)) { v.once("capture"); v.hold = 99; this.e.audio.play("gem"); this.sparks.burst(f.x, 0.8, f.z, 14, HUE.water, 2.4); } for (const t of [1.45, 1.95, 2.45]) if (at(t)) this.e.audio.play("tap");
    if (q.t < 2.9) return; this.toss = null; this.sparks.burst(f.x, 0.8, f.z, q.ok ? 30 : 18, q.ok ? ["#ffd23f", "#8fe3ff", "#ffffff", "#ff9fae"] : HUE.water, q.ok ? 4 : 3); this.e.audio.play(q.ok ? "mission" : "land");
    if (q.ok) { this.b.over = "tangkap"; for (const [u, w] of this.views) if (u !== f) w.once("victory", 3); } else { v.hold = 0; v.play("idle", 0); this.b.soothe(1.4); } this.onEvent({ type: q.ok ? "caught" : "free" });
  }
  step(dt) {
    this.time += dt; const { input, cameras } = this.e, b = this.b; for (const u of this.views.keys()) u.prev = { x: u.x, z: u.z, a: u.a }; if ((this.held -= dt) > 0) { input.queue.clear(); return; } if (this.paused) return; if (this.toss) { input.queue.clear(); this.stepToss(dt); return; }
    const mv = input.move(), w = cameras.toWorld(mv.x, mv.y); if (input.take("dodge") && b.dodge(w.x, w.z)) { this.due = this.due.filter((q) => q.u !== b.main); this.e.audio.play("whoosh"); this.sparks.burst(b.main.x, 0.2, b.main.z, 8, ["#ffffff", "#d8f3ff"], 2); }
    b.main.skills.forEach((s, i) => { const id = `s${i}`, hold = i === 0 && input.held(id); if (!input.take(id) && !hold) return; const why = b.why(s.id); if (why) { if (!hold) this.onEvent({ type: "no", why, s }); return; } b.use(s.id); this.cast(b.main, s); this.views.get(b.main).once(s.clip); this.e.audio.play(s.kind === "hit" ? "whoosh" : "spring"); });
    for (const ev of b.step(dt, w)) this.show(ev); this.due = this.due.filter((q) => { if (q.at > this.time) return true; this.impact(q.u, q.s); return false; });
  }
  /** Gambar jurus: dilepas sekarang, lalu mengenai sasaran sesudah jedanya. */
  cast(u, s) { this.fx.start(s, u, this.target(u, s)); this.due.push({ u, s, at: this.time + s.at }); }
  /** Serangan ke lawan (atau ke depan bila terlalu jauh); pelindung dan pemulih ke yang ditolong. */
  target(u, s) { const b = this.b; if (s.kind !== "hit" && s.kind !== "area") return u.side === "support" ? b.main : u; const f = u === b.foe ? b.main : b.foe, d = Math.hypot(f.x - u.x, f.z - u.z), r = REACH[s.kind] + 0.6; return d <= r + 1.5 ? f : { x: u.x + Math.sin(u.a) * r, z: u.z + Math.cos(u.a) * r }; }
  impact(u, s) { if (this.b.over) return; const to = this.target(u, s), help = s.kind !== "hit" && s.kind !== "area"; this.fx.land(s, help ? to : u, to); if (help && to === this.b.main) this.dome.material.color.set(HUE[s.element][0]); }
  show(ev) {
    const b = this.b, play = (n) => this.e.audio.play(n), at = (u, y = 0.7) => [u.x, y, u.z];
    if (ev.type === "hit") { const foe = ev.on === b.foe, view = this.views.get(ev.on), el = ev.s?.element ?? b.foe.elements[0]; if (!ev.quiet) { this.sparks.burst(...at(ev.on), foe ? 9 + ev.s.power * 4 : 14, HUE[el] ?? HUE.fire, foe ? 3 : 3.6); play("hit"); if (!foe || ev.s.power > 2) this.e.cameras.shake(foe ? 0.16 : 0.3); if (!ev.on.cast && !(view.hold > 0)) view.once("hit"); if (!foe) navigator.vibrate?.(35); } else this.sparks.burst(...at(ev.on), 4, HUE.fire, 1.5); }
    if (ev.type === "heal") { this.sparks.burst(...at(ev.on, 0.9), 8, HUE.nature, 1.6); } if (ev.type === "help") { this.cast(ev.by, ev.s); this.views.get(ev.by).once(ev.s.clip); play("gem"); } if (ev.type === "cast") this.sparks.burst(...at(ev.on, 0.8), 16, HUE[ev.s.element], 2.2);
    if (ev.type === "tired") { this.wind = null; play("gem"); } if (ev.type === "windup") this.wind = ev.move; if (ev.type === "slam") { const id = wildMove(SPECIES[b.foe.m.sp], SKILLS, this.wind?.kind ?? "bite"); this.fx.land({ id, ...SKILLS[id] }, b.foe, { x: ev.x, z: ev.z }); this.wind = null; this.sparks.burst(ev.x, 0.15, ev.z, 16, ["#ffffff", "#ffe9b8", "#ff6f5e"], 3.2); play("land"); } if (ev.type === "dodged" && ev.near) play("coin");
    if (ev.type === "over") { this.wind = null; for (const [u, v] of this.views) { const won = (u.side === "foe") !== (ev.result === "menang"); if (won) v.once("victory", 3); else { v.hold = 0; v.down = true; } } play(ev.result === "menang" ? "mission" : "land"); }
    this.onEvent(ev);
  }
  frame(alpha, dt) {
    const b = this.b, { cameras } = this.e; this.blobs.begin();
    for (const [u, v] of this.views) { const p = u.prev, x = p.x + (u.x - p.x) * alpha, z = p.z + (u.z - p.z) * alpha; v.root.position.set(x, 0, z); v.root.rotation.set(0, p.a + wrapAngle(u.a - p.a) * alpha, 0); v.pose(b.over ? 0 : u.v, true, v.down ? "sleep" : "idle"); v.update(dt); this.blobs.add(x, 0, z, u === b.foe ? 0.5 : 0.36); if (b.has(u, "burn") && Math.random() < dt * 9) this.sparks.burst(x, 0.7, z, 2, HUE.fire, 1.2); if (b.has(u, "regen") && Math.random() < dt * 5) this.sparks.burst(x, 0.8, z, 1, HUE.nature, 1); }
    this.blobs.end(); const w = this.wind, k = w ? Math.min(1, (b.t - w.from) / (w.at - w.from)) : 0; this.zone.visible = this.fill.visible = !!w; if (w) { this.zone.position.set(w.x, 0.05, w.z); this.zone.scale.setScalar(w.radius); this.fill.position.set(w.x, 0.045, w.z); this.fill.scale.setScalar(Math.max(0.05, w.radius * k)); const v = this.views.get(b.foe); if (w.at - b.t < (w.kind === "bite" ? 0.3 : 0.5) && this.struck !== w) { this.struck = w; v.once(w.clip); } else if (this.struck !== w) v.root.rotation.z = Math.sin(this.time * 46) * 0.05; }
    if (b.tired && !b.over && !this.toss && Math.random() < dt * 5) this.sparks.burst(b.foe.x, 1.1, b.foe.z, 1, ["#ffffff", "#bfeeff"], 0.9); if (this.wind && !b.move) this.wind = null;
    const q = this.toss, f0 = b.foe, held = q || b.over === "tangkap"; this.bubble.visible = !!held; if (held) { const t = q?.t ?? 9, fly = Math.min(1, t / 0.55), shake = q && t > 1.4 ? Math.sin((t - 1.4) * 12.6) * 0.14 * Math.max(0, Math.sin((t - 1.4) * 6.28 * 2) * 0.5 + 0.5) : 0, s = t < 0.55 ? 0.26 : t < 1.3 ? 0.26 + (t - 0.55) * 1.35 : Math.max(0.62, 1.27 - (t - 1.3) * 3); this.bubble.position.set(q ? q.from.x + (f0.x - q.from.x) * fly + shake : f0.x, t < 0.55 ? 0.7 + Math.sin(fly * 3.14) * 1.5 : 0.72, q ? q.from.z + (f0.z - q.from.z) * fly : f0.z); this.bubble.scale.setScalar(s); }
    this.dome.visible = b.has(b.main, "shield") || b.has(b.main, "counter"); if (this.dome.visible) this.dome.position.set(b.main.x, 0.6, b.main.z); this.sparks.update(dt); this.fx.update(dt, cameras.camera);
    const m = b.main, f = b.foe, a = Math.atan2(f.x - m.x, f.z - m.z), far = Math.hypot(f.x - m.x, f.z - m.z); cameras.spec.dist = 4.9 + Math.min(3.4, far * 0.36); cameras.update({ x: m.x, y: 0, z: m.z, a: far > 0.6 ? a + SIDE : cameras.yaw, v: 5 }, dt, null); if (this.sun.castShadow) { this.sun.position.set(m.x + 9, 22, m.z + 7); this.sun.target.position.set(m.x, 0, m.z); }
  }
  destroy() { for (const v of this.views.values()) v.destroy(); this.views.clear(); for (const t of this.trash) t.destroy ? t.destroy() : t.dispose?.(); if (this.mat) disposeMaterial(this.mat); this.e.input.root.className = "pad3d"; this.root.clear(); }
}
