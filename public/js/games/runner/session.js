// Crazy Runner 3D: lomba lintasan rintangan dan eliminasi ubin runtuh.
import { isBot } from "../../shared/bots.js";
import { CylinderGeometry, Mesh, MeshLambertMaterial } from "../../../vendor/three.js";
import { $, mmss } from "../../ui/dom.js";
import { AssetManager } from "../../core/asset-manager.js";
import { CHARACTER_FILE } from "../../core/character.js";
import { ArcadeWorld } from "../../core/arcade-physics.js";
import { disposeMaterial, paletteMaterial } from "../../core/palette.js";
import { instances } from "../../core/scenery.js";
import { FootScene } from "../common/foot-scene.js";
import { ArcadeSession } from "../common/arcade-session.js";
import { Session3D, colorOf, preloadFiles } from "../common/session3d.js";
import { RUN, barAngle, buildCourse, buildStage, hammerAt, hazardHit, runStart } from "../../shared/runner.js";
import { clockText } from "../../shared/naga.js";

export const FILES = [CHARACTER_FILE, "environment/arena.glb", "environment/taman.glb", "environment/lintasan.glb"];
const LAYOUT = { stick: true, look: true, buttons: [{ id: "slide", label: "Luncur", icon: "🛝", keys: ["ShiftLeft", "KeyK"] }, { id: "jump", label: "Lompat", icon: "⬆️", keys: ["Space"], big: true }] };

export class RunnerScene extends FootScene {
  async load(progress) {
    const g = await this.e.assets.loadAll([...FILES, ...(this.more ?? [])], progress), geo = (f, n) => AssetManager.geometry(g[FILES[f]], n), out = (this.out = this.p.mode === "eliminasi"), c = (this.course = this.p.course); this.charGltf = g[FILES[0]];
    this.sky(...(c.sky ?? (out ? ["#7a6cf0", "#ffd6ec"] : ["#4fb0f3", "#cdeeff"])), 45, 120); this.world = new ArcadeWorld({ height: c.height ? (x, z) => c.height(x, z, this.world.t) : () => -60, boxes: c.boxes, posts: c.posts ?? [] }); this.buildBoxes(c.boxes); this.mat = paletteMaterial({ accent: "#ff6f5e", pink: "#ff6f9f", shirt: "#ff6f5e" }); this.own({ destroy: () => disposeMaterial(this.mat) });
    const len = out ? 30 : c.length; this.add(instances(geo(2, "awan"), this.mat, Array.from({ length: 26 }, (_, i) => ({ x: Math.sin(i * 2.7) * (12 + (i % 5) * 7), y: -9 - (i % 4) * 2.5, z: (i / 26) * (len + 40) - 20, s: 2.4 + (i % 3), a: i }))));
    if (!out) { this.add(instances(geo(1, "bendera"), this.mat, c.cps.flatMap((q) => [{ x: q.x - 2.7, y: q.y, z: q.z + 1.6, a: 0 }, { x: q.x + 2.7, y: q.y, z: q.z + 1.6, a: Math.PI }]))); this.add(instances(geo(3, "gapura_mulai"), this.mat, [{ x: c.goal.x, y: c.goal.y, z: c.goal.z, s: 0.52 }])); }
    const barG = (h) => { const m = this.own(new CylinderGeometry(0.24, 0.24, h.half * 2, 12)); m.rotateZ(Math.PI / 2); return m; }; this.hz = c.hazards.map((h) => { const m = h.type === "palu" ? new Mesh(geo(1, "palu"), this.mat) : new Mesh(barG(h), this.own(new MeshLambertMaterial({ color: h.high ? 0xffd23f : 0xff5a4d }))); m.castShadow = true; m.position.set(h.x, h.y, h.z); this.root.add(m); if (h.type === "batang") { const q = new Mesh(this.own(new CylinderGeometry(0.4, 0.5, h.y + 0.5, 14)), this.own(new MeshLambertMaterial({ color: 0x3f4a86 }))); q.position.set(h.x, h.y / 2, h.z); if (!h.high || !out) this.root.add(q); } return m; });
    this.extraLoad?.(g); this.setupFx(24); this.setupFeet(); this.me = this.makeBody({ ...this.p, tag: false }); this.root.add(this.me.root); this.place(this.p.start); this.cp = 0; this.world.setTime(0);
    this.quality(this.e.perf.spec); this.e.input.setLayout(this.layout ?? LAYOUT); this.e.cameras.set("orbit", { dist: 4.4, high: 1.6, look: 0.9 }); this.intro = true;
  }
  restore(pos, live) { this.cp = live.cp ?? 0; if (this.out) this.place(pos); else this.respawn(true); }
  begin() { if (!this.intro) return; this.intro = false; this.e.cameras.set("follow", this.out ? { dist: 10.5, high: 8.5, look: 0.4, ahead: 0, turn: 3, fov: 50 } : { dist: 6.4, high: 3.5, look: 1.1, ahead: 2.4, turn: 3, fov: 60 }); this.e.audio.music(true); }
  respawn(quiet) { const q = this.course.cps[this.cp]; this.place({ x: q.x + (this.p.slot % 3 - 1) * 0.8, y: q.y, z: q.z, a: 0 }); if (!quiet) { this.e.audio.play("whoosh"); this.sparks.burst(q.x, q.y + 0.6, q.z, 14); } }
  step(dt) {
    const b = this.b, t = Math.max(0, this.p.clock()); this.prev = { x: b.x, y: b.y, z: b.z, a: b.a }; this.time += dt; this.world.setTime(t); if (this.out && this.finished) return; this.walk(dt); if (!this.running) return;
    if (!this.finished && this.stun <= 0) { const h = hazardHit(this.course.hazards, b, t, b.slide ? 0.7 : 1.5, this.wide); if (h) this.knock(h, RUN.STUN); }
    if (b.y < RUN.FALL + (this.course.cps?.[this.cp]?.y ?? 0)) { if (this.out) { if (!this.finished) this.p.onOut(); } else { this.p.onEvent("Coba lagi!", 900); this.respawn(); } return; }
    if (this.out || this.finished) return; const c = this.course; if (this.cp < c.cps.length - 1 && b.onGround && b.z > c.cps[this.cp + 1].z - 2) { this.cp++; this.e.audio.play("lap"); this.sparks.burst(b.x, b.y + 1, b.z, 20); this.p.onEvent("🚩 Titik simpan!", 1000); this.p.onCp(this.cp); } if (b.z > c.finish && b.onGround) this.p.onFinish();
  }
  frame(alpha, dt) {
    const me = this.pose(alpha), { cameras, input } = this.e, t = Math.max(0, this.p.clock()), gone = this.out && this.finished; this.me.place(me, dt); this.me.root.visible = !gone; this.p.onFrame?.(dt); this.drawBoxes();
    this.course.hazards.forEach((h, i) => { const m = this.hz[i]; if (h.type === "palu") m.rotation.z = hammerAt(h, t).q; else m.rotation.y = barAngle(h, t); });
    this.blobs.begin(); const shade = (q) => { if (this.world.ground(q.x, q.z, q.y + 0.1).y > -20) this.shadeAt(q, 0.38); }; if (!gone) shade(me); this.drawOthers(dt, shade, 2.2, 3.5); this.blobs.end(); this.drawFeet([...(gone ? [] : [{ p: me, color: this.p.color }]), ...this.live().map((o) => ({ p: o.s, color: o.info.color }))]);
    this.extraFrame?.(dt, t, me); this.sparks.update(dt); this.light(me); cameras.drag(input.takeLook()); const see = gone ? this.live()[0]?.s ?? { x: 0, y: 0, z: 0 } : me; cameras.update({ ...see, y: this.out ? Math.max(-2, see.y) : see.y, a: 0, v: 4 }, dt);
  }
}
export const preload = () => preloadFiles(FILES);
const RUNNER_CFG = { Scene: RunnerScene, build: buildCourse, stage: buildStage };
export class RaceMode extends Session3D {
  constructor(room, cfg = RUNNER_CFG) { super(room); this.cfg = cfg; this.course = cfg.build(this.opt.level); this.labels("Posisi", "Titik"); this.begin(); }
  sceneSpec() { return { Scene: this.cfg.Scene, params: { ...(this.cfg.extra?.(this) ?? {}), mode: this.opt.mode, level: this.opt.level, course: this.course, seed: this.race.seed, start: runStart(this.opt.mode, this.mine?.slot ?? 0, 1), onCp: (cp) => this.report({ cp, far: this.course.cps[cp].z }), onFinish: () => { this.fin = Math.round(this.now()); this.scene.finished = true; this.engine.audio.play("finish"); const n = Object.entries(this.live.scores).filter(([id, s]) => id !== this.uid && s.fin && s.fin < this.fin).length + 1; this.msg(`Finis ke-${n}!`, 3200, true); this.scene.sparks.burst(this.scene.b.x, this.scene.b.y + 1.5, this.scene.b.z, 40, undefined, 5); this.report({ fin: this.fin, far: this.course.finish }); } } }; }
  flags() { return this.scene.myFlags(); }
  hint() { return this.cfg.hint ?? "Lari sampai garis finis! Jatuh? Kembali ke bendera terakhir."; }
  ready(s, live) { if (live.fin) { this.fin = live.fin; s.finished = true; } }
  hud(now) {
    const { players } = this.room.data, s = this.scene, list = Object.entries(this.live.scores ?? {}).filter(([id]) => players[id]).map(([id, v]) => { const me = id === this.uid, z = me ? s?.b.z : s?.others.get(id)?.s?.z; return { id, me, name: players[id].name, color: colorOf(v), fin: me ? this.fin ?? v.fin : v.fin, far: Math.max(v.far ?? 0, z ?? 0) }; }).sort((a, b) => (a.fin ?? Infinity) - (b.fin ?? Infinity) || b.far - a.far);
    const i = list.findIndex((r) => r.me), first = list.find((r) => r.fin && !isBot(r.id)), late = first && !this.fin ? Math.ceil((Math.min(this.race.endAt, first.fin + RUN.LATE_MS) - now) / 1000) : null; $("r3Place").textContent = `${i + 1}/${list.length}`; $("r3Lap").textContent = `${(s?.cp ?? this.mine?.cp ?? 0) + (this.fin ? 1 : 0)}/${this.course.cps.length}`; this.time(late !== null ? `Sisa ${mmss(Math.max(0, late) * 1000)}` : clockText(Math.max(0, (this.fin ?? now) - this.race.startAt)), late !== null);
    this.board(list.map((r) => ({ ...r, note: r.fin ? "🏁" : `${Math.max(0, Math.min(99, Math.round((100 * r.far) / this.course.finish)))}%` })));
  }
}
export class OutMode extends ArcadeSession {
  constructor(room, cfg = RUNNER_CFG) { super(room); this.cfg = cfg; this.survive = true; this.labels("Waktu", "Tersisa"); this.begin(); }
  sceneSpec() { return { Scene: this.cfg.Scene, params: { ...(this.cfg.extra?.(this) ?? {}), mode: this.opt.mode, seed: this.race.seed, course: this.cfg.stage(this.race.seed), start: runStart(this.opt.mode, this.mine?.slot ?? 0, Object.keys(this.live.scores ?? {}).length), onOut: () => this.eliminate("Kamu jatuh!") } }; }
  flags() { return this.scene.myFlags(); }
  hint() { return this.cfg.outHint ?? "Lompati batang merah, luncur di bawah batang kuning. Ubin yang bergetar akan jatuh!"; }
  extraFrame() { for (const [id, o] of this.scene.others) if (this.live.scores?.[id]?.out) o.online = false; }
  stat(me, rows) { $("r3Place").textContent = clockText(Math.max(0, (this.outAt ?? this.now()) - this.race.startAt)); $("r3Lap").textContent = rows.filter((r) => !r.out).length; }
}
export const GameSession = function (room) { return room.data.options.mode === "eliminasi" ? new OutMode(room) : new RaceMode(room); };
