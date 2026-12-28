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
import { addSky } from "./sky.js";

const LAYOUT = { stick: true, buttons: [{ id: "s3", label: "Skill 3", icon: "3", keys: ["Digit4"] }, { id: "s2", label: "Skill 2", icon: "2", keys: ["Digit3"] }, { id: "s1", label: "Skill 1", icon: "1", keys: ["Digit2", "KeyL"] }, { id: "dodge", label: "Hindar", icon: "💨", keys: ["ShiftLeft", "KeyJ"] }, { id: "s0", label: "Serang", icon: "0", keys: ["Digit1", "KeyK", "Space"], big: true }] };
/** Kamera sedikit menyamping supaya lawan tidak tertutup hewan sendiri. */
const SIDE = 0.55;
const HUE = { fire: ["#ff4d2e", "#ffc93c", "#ffffff"], nature: ["#4cc97a", "#bdf5a0", "#ffffff"], water: ["#45b9e6", "#ffffff"], electric: ["#ffe14d", "#ffffff"], earth: ["#b0784a", "#ffd9a0"], wind: ["#bfeeff", "#ffffff"] };
/** Lawan liar berwarna lebih gelap supaya mudah dibedakan dari milik sendiri. */
const WILD_COLORS = { flare_fox: { shirt: "#8d3f8f", accent: "#e23a6e", white: "#e9d8f5" }, leaf_bunny: { shirt: "#c9a6e8", leaf: "#6a4fc9", leaf2: "#a78bf0" } };

export class BattleScene {
  constructor(engine, { save, supports, foe, hard, onEvent }) { this.e = engine; this.o = { save, supports, foe, hard }; this.onEvent = onEvent; this.root = new Scene(); this.trash = []; this.time = 0; this.views = new Map(); this.held = 2.2; }
  own(x) { this.trash.push(x); return x; }
  async load(progress) {
    const { save, supports, foe, hard } = this.o, team = [save.main, ...supports], files = ["environment/taman.glb", ...new Set([...team, foe].map(modelOf))], g = await this.e.assets.loadAll(files, progress), nature = g[files[0]]; this.sun = addSky(this.root, (x) => this.own(x));
    this.b = new Battle({ main: save.main, supports, foe, hard }); this.stage(nature);
    [this.b.main, ...this.b.supports, this.b.foe].forEach((u) => { const view = new MonsterView(g[modelOf(u.m)], u.m, u.side === "foe" ? WILD_COLORS[u.m.sp] : undefined); if (u.side === "foe") view.root.scale.setScalar(1.25); this.root.add(view.root); this.views.set(u, view); u.prev = { x: u.x, z: u.z, a: u.a }; });
    const input = this.e.input; input.enabled = true; input.root.hidden = false; input.root.className = "pad3d latih"; input.setLayout(LAYOUT); skillsOf(save.main).forEach((s, i) => { input.setButton(`s${i}`, { icon: s.icon, label: s.name }); input.root.querySelector(`[data-key="s${i}"]`).classList.toggle("shut", !s.open); });
    this.e.cameras.set("follow", { dist: 6.6, high: 3.5, look: 0.6, ahead: 1.5, turn: 1.9, move: 7, fov: 55 }); this.quality(this.e.perf.spec);
  }
  stage(nature) {
    const disk = (r, color, y) => { const G = this.own(new CircleGeometry(r, 48)); G.rotateX(-Math.PI / 2); const m = new Mesh(G, this.own(new MeshLambertMaterial({ color }))); m.position.y = y; m.receiveShadow = true; this.root.add(m); return m; }; disk(70, 0x7bd578, -0.06); disk(ARENA + 1.5, 0xf6dca6, -0.03); disk(ARENA + 0.9, 0x98e492, 0); disk(3, 0x86da82, 0.012);
    const rnd = mulberry32(4128), ring = (n, r0, r1, s0, s1) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283 + rnd() * 0.2, r = r0 + rnd() * (r1 - r0); return { x: Math.sin(a) * r, y: 0, z: Math.cos(a) * r, a: rnd() * 6.283, s: s0 + rnd() * (s1 - s0) }; }); this.mat = paletteMaterial(); this.plants = {};
    for (const [k, l] of [["batu", ring(20, ARENA + 1.6, ARENA + 2.4, 0.7, 1.2)], ["pohon", ring(22, 16, 24, 1, 1.5)], ["cemara", ring(20, 20, 32, 1.1, 1.7)], ["semak", ring(22, 13, 16, 0.9, 1.4)], ["bunga", ring(60, ARENA + 1.6, 18, 0.9, 1.6)], ["jamur", ring(10, 13, 17, 0.9, 1.6)]]) { const m = instances(AssetManager.geometry(nature, k), this.mat, l, { cast: k === "pohon" }); this.plants[k] = m; this.root.add(this.own(m)); }
    this.blobs = this.own(new BlobShadows(8)); this.root.add(this.blobs.mesh); this.sparks = this.own(new Sparks(64)); this.root.add(this.sparks.mesh);
    const red = (opacity) => this.own(new MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })), flat = (G, m) => { this.own(G).rotateX(-Math.PI / 2); const o = new Mesh(G, m); o.position.y = 0.05; o.visible = false; this.root.add(o); return o; };
    this.zone = flat(new RingGeometry(0.93, 1, 40), red(0.95)); this.fill = flat(new CircleGeometry(1, 40), red(0.36)); this.dome = new Mesh(this.own(new SphereGeometry(0.95, 18, 12)), this.own(new MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.28, depthWrite: false }))); this.dome.visible = false; this.root.add(this.dome);
  }
  quality(q) { this.e.cameras.resize(this.e.renderer.width, this.e.renderer.height, q.far * 1.6); this.root.fog.near = q.far * 0.42; this.root.fog.far = q.far; this.sun.castShadow = q.shadows; for (const v of this.views.values()) v.shadows(q.shadows); this.plants.bunga.count = Math.round(60 * q.density); this.root.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
  screen(x, y, z) { const v = (this.v3 ??= this.e.cameras.camera.position.clone()).set(x, y, z).project(this.e.cameras.camera); return v.z > 1 ? null : { x: ((v.x + 1) / 2) * this.e.renderer.width, y: ((1 - v.y) / 2) * this.e.renderer.height }; }

  step(dt) {
    this.time += dt; const { input, cameras } = this.e, b = this.b; for (const u of this.views.keys()) u.prev = { x: u.x, z: u.z, a: u.a }; if ((this.held -= dt) > 0) { input.queue.clear(); return; } if (this.paused) return;
    const mv = input.move(), w = cameras.toWorld(mv.x, mv.y); if (input.take("dodge") && b.dodge(w.x, w.z)) { this.e.audio.play("whoosh"); this.sparks.burst(b.main.x, 0.2, b.main.z, 8, ["#ffffff", "#d8f3ff"], 2); }
    b.main.skills.forEach((s, i) => { const id = `s${i}`, hold = i === 0 && input.held(id); if (!input.take(id) && !hold) return; const why = b.why(s.id); if (why) { if (!hold) this.onEvent({ type: "no", why, s }); return; } b.use(s.id); this.views.get(b.main).once(s.clip); this.e.audio.play(s.kind === "hit" ? "whoosh" : "spring"); });
    for (const ev of b.step(dt, w)) this.show(ev);
  }
  show(ev) {
    const b = this.b, play = (n) => this.e.audio.play(n), at = (u, y = 0.7) => [u.x, y, u.z];
    if (ev.type === "hit") { const foe = ev.on === b.foe, view = this.views.get(ev.on), el = ev.s?.element ?? b.foe.elements[0]; if (!ev.quiet) { this.sparks.burst(...at(ev.on), foe ? 9 + ev.s.power * 4 : 14, HUE[el] ?? HUE.fire, foe ? 3 : 3.6); play("hit"); if (!foe || ev.s.power > 2) this.e.cameras.shake(foe ? 0.16 : 0.3); if (!ev.on.cast && !(view.hold > 0)) view.once("hit"); if (!foe) navigator.vibrate?.(35); } else this.sparks.burst(...at(ev.on), 4, HUE.fire, 1.5); }
    if (ev.type === "heal") { this.sparks.burst(...at(ev.on, 0.9), 8, HUE.nature, 1.6); } if (ev.type === "help") { this.views.get(ev.by).once(ev.s.clip); play("gem"); } if (ev.type === "cast") this.sparks.burst(...at(ev.on, 0.8), 16, HUE[ev.s.element], 2.2);
    if (ev.type === "windup") this.wind = ev.move; if (ev.type === "slam") { this.wind = null; this.sparks.burst(ev.x, 0.15, ev.z, 16, ["#ffffff", "#ffe9b8", "#ff6f5e"], 3.2); play("land"); } if (ev.type === "dodged" && ev.near) play("coin");
    if (ev.type === "over") { this.wind = null; for (const [u, v] of this.views) { const won = (u.side === "foe") !== (ev.result === "menang"); if (won) v.once("victory", 3); else { v.hold = 0; v.down = true; } } play(ev.result === "menang" ? "mission" : "land"); }
    this.onEvent(ev);
  }
  frame(alpha, dt) {
    const b = this.b, { cameras } = this.e; this.blobs.begin();
    for (const [u, v] of this.views) { const p = u.prev, x = p.x + (u.x - p.x) * alpha, z = p.z + (u.z - p.z) * alpha; v.root.position.set(x, 0, z); v.root.rotation.set(0, p.a + wrapAngle(u.a - p.a) * alpha, 0); v.pose(b.over ? 0 : u.v, true, v.down ? "sleep" : "idle"); v.update(dt); this.blobs.add(x, 0, z, u === b.foe ? 0.5 : 0.36); if (b.has(u, "burn") && Math.random() < dt * 9) this.sparks.burst(x, 0.7, z, 2, HUE.fire, 1.2); if (b.has(u, "regen") && Math.random() < dt * 5) this.sparks.burst(x, 0.8, z, 1, HUE.nature, 1); }
    this.blobs.end(); const w = this.wind, k = w ? Math.min(1, (b.t - w.from) / (w.at - w.from)) : 0; this.zone.visible = this.fill.visible = !!w; if (w) { this.zone.position.set(w.x, 0.05, w.z); this.zone.scale.setScalar(w.radius); this.fill.position.set(w.x, 0.045, w.z); this.fill.scale.setScalar(Math.max(0.05, w.radius * k)); const v = this.views.get(b.foe); if (w.at - b.t < (w.kind === "bite" ? 0.3 : 0.5) && this.struck !== w) { this.struck = w; v.once(w.clip); } else if (this.struck !== w) v.root.rotation.z = Math.sin(this.time * 46) * 0.05; }
    this.dome.visible = b.has(b.main, "shield"); if (this.dome.visible) this.dome.position.set(b.main.x, 0.6, b.main.z); this.sparks.update(dt);
    const m = b.main, f = b.foe, a = Math.atan2(f.x - m.x, f.z - m.z), far = Math.hypot(f.x - m.x, f.z - m.z); cameras.spec.dist = 4.9 + Math.min(3.4, far * 0.36); cameras.update({ x: m.x, y: 0, z: m.z, a: far > 0.6 ? a + SIDE : cameras.yaw, v: 5 }, dt, null); if (this.sun.castShadow) { this.sun.position.set(m.x + 9, 22, m.z + 7); this.sun.target.position.set(m.x, 0, m.z); }
  }
  destroy() { for (const v of this.views.values()) v.destroy(); this.views.clear(); for (const t of this.trash) t.destroy ? t.destroy() : t.dispose?.(); if (this.mat) disposeMaterial(this.mat); this.e.input.root.className = "pad3d"; this.root.clear(); }
}
