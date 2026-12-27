// Sky Fighter 3D: pesawat mainan mengumpulkan bintang, melewati cincin, dan mengejar drone. Mode Tim dan Bertahan.
import { CanvasTexture, CircleGeometry, Color, DirectionalLight, Fog, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial, SRGBColorSpace, SphereGeometry } from "../../../vendor/three.js";
import { $ } from "../../ui/dom.js";
import { AssetManager } from "../../core/asset-manager.js";
import { CHARACTER_FILE } from "../../core/character.js";
import { ArcadeWorld, newFlyer, stepFlyer, wrapAngle } from "../../core/arcade-physics.js";
import { disposeMaterial, paletteMaterial } from "../../core/palette.js";
import { Rider } from "../../core/rider.js";
import { instances, setInstance } from "../../core/scenery.js";
import { MatchScene } from "../common/match-scene.js";
import { ArcadeSession } from "../common/arcade-session.js";
import { preloadFiles } from "../common/session3d.js";
import { RIDES, rideOf } from "../../shared/rides.js";
import { SKY, aimAt, balloonAt, buildSky, droneAlive, droneAt, hitWorld, skySpawn, skySpec, stormAt } from "../../shared/sky.js";

const FILES = [CHARACTER_FILE, RIDES.sky.file, "environment/taman.glb", "environment/langit.glb"];
const LAYOUT = { tilt: "fly", stick: true, look: true, buttons: [{ id: "down", label: "Turun", icon: "⬇️", keys: ["KeyK", "KeyQ"] }, { id: "up", label: "Naik", icon: "⬆️", keys: ["KeyI", "KeyE"] }, { id: "boost", label: "Kencang", icon: "🚀", keys: ["ShiftLeft"] }, { id: "fire", label: "Tembak", icon: "🎯", keys: ["Space"], big: true }] };
const SHOTS = 48;

class SkyScene extends MatchScene {
  async load(progress) {
    const g = await this.e.assets.loadAll(FILES, progress), geo = (n) => { const f = [FILES[3], FILES[2]].find((x) => g[x].scene.getObjectByName(n)); return AssetManager.geometry(g[f], n); }, w = (this.map = buildSky(this.p.seed)); this.world = new ArcadeWorld({ height: () => 0, radius: SKY.RADIUS });
    const cv = document.createElement("canvas"); cv.width = 2; cv.height = 256; const c = cv.getContext("2d"), grd = c.createLinearGradient(0, 0, 0, 256); for (const [k, q] of [[0, "#3f9df0"], [0.6, "#bfeaff"], [1, "#dff6ff"]]) grd.addColorStop(k, q); c.fillStyle = grd; c.fillRect(0, 0, 2, 256); const bg = this.own(new CanvasTexture(cv)); bg.colorSpace = SRGBColorSpace; this.root.background = bg; this.root.fog = new Fog(new Color("#cdefff"), 60, 150);
    this.sun = new DirectionalLight(0xfff0d2, 2); this.sun.position.set(20, 40, 14); this.root.add(new HemisphereLight(0xf4f8ff, 0x8fc6e0, 1.9), this.sun); const seaG = this.own(new CircleGeometry(320, 48)); seaG.rotateX(-Math.PI / 2); this.root.add(new Mesh(seaG, this.own(new MeshLambertMaterial({ color: 0x3fb2e4 }))));
    this.mat = paletteMaterial({ shirt: "#ff5a7d" }); this.own({ destroy: () => disposeMaterial(this.mat) }); const put = (n, list, dyn) => { const m = this.add(instances(geo(n), this.mat, list, { dynamic: dyn })); m.frustumCulled = false; return m; };
    put("pulau", w.islands); this.balloons = put("balon", w.balloons, true); this.rings = put("cincin", w.rings, true); this.stars = put("bintang", w.stars, true); this.drones = put("drone", Array.from({ length: SKY.DRONES }, () => ({ x: 0, y: -50, z: 0 })), true); if (this.p.survive) this.storms = put("badai", Array.from({ length: SKY.STORMS }, () => ({ x: 0, y: -50, z: 0 })), true);
    put("awan", Array.from({ length: 14 }, (_, i) => ({ x: Math.cos(i * 2.4) * (30 + i * 7), y: i % 2 ? 36 + (i % 5) : 2.5, z: Math.sin(i * 2.4) * (30 + i * 7), s: 2 + (i % 3), a: i })));
    this.shotMesh = this.add(instances(this.own(new SphereGeometry(0.32, 10, 7)), this.own(new MeshBasicMaterial({ color: 0xfff27a })), Array.from({ length: SHOTS }, () => ({ x: 0, y: -50, z: 0, s: 0 })), { dynamic: true })); this.shotMesh.frustumCulled = false;
    this.shots = Array.from({ length: SHOTS }, () => ({ t: 0 })); this.shotI = 0; for (const o of [...w.stars, ...w.rings]) o.back = 0; this.kit = { vehicle: g[FILES[1]], character: g[FILES[0]], seat: -0.42, wheel: 1 }; this.setupFx(24); this.setupBubbles(2.1);
    this.me = new Rider(this.kit, { ...this.p, part: rideOf("sky", this.p.ride).part, tag: false }); this.root.add(this.me.root); const s = this.p.start; this.b = newFlyer(s.x, s.z, s.a, s.y); this.prev = { ...this.b }; this.spec = skySpec(this.p.ride); this.safe = SKY.SAFE; this.cool = 0; this.hp = this.p.hp;
    this.quality(this.e.perf.spec); this.e.input.setLayout(LAYOUT); this.e.cameras.set("orbit", { dist: 8, high: 2.4, look: 0.4 }); this.intro = true;
  }
  makeBody(info) { const r = new Rider(this.kit, info); r.tag.scale.set(3.4, 0.85, 1); r.tag.position.y = 2.6; return r; }
  restore(pos) { this.b = newFlyer(pos.x, pos.z, pos.a, Math.max(6, pos.y)); this.prev = { ...this.b }; }
  quality(q) { this.e.cameras.resize(this.e.renderer.width, this.e.renderer.height, 330); const far = 60 + q.far * 0.9; this.root.fog.near = far * 0.4; this.root.fog.far = far; this.shadowsAll(false); }
  begin() { if (!this.intro) return; this.intro = false; this.e.cameras.set("follow", { dist: 8.6, high: 2.5, look: 0.5, ahead: 6, turn: 4.6, fov: 64, speedFov: 0.35 }); this.e.audio.engine(true); }
  droneList(now) { const live = this.p.drones(), t = this.p.clock(); this.dr = Array.from({ length: SKY.DRONES }, (_, i) => { const d = live[i], n = d?.n ?? 0; return droneAlive(d, now) && !(this.popped?.[i] > n) ? { ...droneAt(this.p.seed, i, n, t), i, n } : null; }); return this.dr; }
  fire(b, own, target) { const s = this.shots[this.shotI++ % SHOTS], dir = target ? [target.x - b.x, target.y - b.y, target.z - b.z] : [Math.sin(b.a), -Math.sin(b.pitch ?? 0) * 0.6, Math.cos(b.a)], l = Math.hypot(...dir) || 1; Object.assign(s, { x: b.x + Math.sin(b.a) * 1.6, y: b.y, z: b.z + Math.cos(b.a) * 1.6, vx: (dir[0] / l) * SKY.SHOT_SPEED, vy: (dir[1] / l) * SKY.SHOT_SPEED, vz: (dir[2] / l) * SKY.SHOT_SPEED, t: SKY.SHOT_LIFE, own, i: target?.i }); }
  hurt(why) { if (!this.p.survive || this.safe > 0 || this.finished) return; this.safe = SKY.SAFE; this.hp--; this.e.audio.play("hit"); this.e.cameras.shake(0.4); this.sparks.burst(this.b.x, this.b.y, this.b.z, 18, ["#ff6f5e", "#ffd23f"]); this.p.onHurt(this.hp, why); }

  step(dt) {
    const { input, audio, cameras } = this.e, b = this.b, t = this.p.clock(), P = SKY.POINTS; this.prev = { x: b.x, y: b.y, z: b.z, a: b.a, pitch: b.pitch, bank: b.bank }; this.time += dt; const mv = input.move(), play = this.running && !this.finished;
    const inp = !play ? { x: this.running ? 0.35 : 0, y: 0 } : { x: mv.x, y: Math.max(-1, Math.min(1, mv.y + (input.held("up") ? 1 : 0) - (input.held("down") ? 1 : 0))), boost: input.held("boost") }; this.boosting = !!inp.boost; if (!this.running) { b.v = 0.01; return; } stepFlyer(b, inp, this.world, dt, this.spec); this.safe = Math.max(0, this.safe - dt); this.cool = Math.max(0, this.cool - dt);
    const h = hitWorld(this.map, b, t); if (h) { b.x += h.nx * (h.over + 0.05); b.y += h.ny * h.over; b.z += h.nz * (h.over + 0.05); const out = Math.atan2(h.nx, h.nz); b.a = wrapAngle(b.a + Math.max(-0.12, Math.min(0.12, wrapAngle(out - b.a)))); b.vy += h.ny * 3; if (this.bump !== 1) { audio.play("bounce", { gap: 300 }); cameras.shake(0.2); } this.bump = 1; this.hurt("Menabrak!"); } else this.bump = 0;
    if (!play) return; const list = this.droneList(this.p.now()).filter(Boolean);
    this.firing = input.held("fire"); if (this.firing && !this.cool) { this.cool = SKY.FIRE; this.fire(b, true, aimAt(b, list)); audio.play("pew", { gap: 100 }); }
    for (const s of this.shots) if (s.t > 0 && s.own) { const d = list.find((o) => Math.hypot(o.x - s.x, o.y - s.y, o.z - s.z) < 1.9); if (d) { s.t = 0; this.pop(d); } }
    for (const d of list) if (Math.hypot(d.x - b.x, d.y - b.y, d.z - b.z) < 1.9) { if (this.p.survive) this.hurt("Drone!"); else this.pop(d); }
    for (const o of this.map.stars) { if (o.back) { o.back = Math.max(0, o.back - dt); continue; } if (Math.hypot(o.x - b.x, o.y - b.y, o.z - b.z) < 2.1) { o.back = 14; this.sparks.burst(o.x, o.y, o.z); audio.play("coin"); this.p.onScore({ score: P.star, stars: 1 }); } }
    for (const o of this.map.rings) { if (o.back) { o.back = Math.max(0, o.back - dt); continue; } const dx = b.x - o.x, dz = b.z - o.z, along = dx * Math.sin(o.a) + dz * Math.cos(o.a), off = Math.hypot(dx * Math.cos(o.a) - dz * Math.sin(o.a), b.y - o.y); if (Math.abs(along) < 0.9 && off < 2.9) { o.back = 10; this.sparks.burst(b.x, b.y, b.z, 22); audio.play("gem"); this.p.onEvent(`⭕ +${P.ring}`, 800); this.p.onScore({ score: P.ring, rings: 1 }); } }
    if (this.p.survive) for (let i = 0; i < SKY.STORMS; i++) { const s = stormAt(this.p.seed, i, t); if (s && Math.hypot(s.x - b.x, (s.y - b.y) * 1.2, s.z - b.z) < s.r + 0.7) this.hurt("⛈️ Awan badai!"); }
  }
  /** Drone dianggap kena di HP ini dulu; poin diberikan setelah database memastikan siapa yang pertama. */
  pop(d) { (this.popped ??= {})[d.i] = d.n + 1; this.sparks.burst(d.x, d.y, d.z, 24, ["#ff5a7d", "#ffffff", "#ffd23f"], 5); this.e.audio.play("bounce"); this.p.onDrone(d); }
  frame(alpha, dt) {
    const p = this.prev, b = this.b, L = (k) => p[k] + ((b[k] ?? 0) - p[k]) * alpha, me = { x: L("x"), y: L("y"), z: L("z"), a: p.a + wrapAngle(b.a - p.a) * alpha, v: b.v, pitch: L("pitch"), lean: L("bank") * 0.8, steer: 0 }, { cameras, input, audio } = this.e, t = this.p.clock(), blink = this.safe > 0 && this.p.survive && this.running && Math.sin(this.time * 24) > 0.3; this.me.place(me, dt); this.me.root.visible = !(this.finished && this.p.survive) && !blink; audio.setEngine(b.v * 15, this.boosting); this.p.onFrame?.(dt);
    this.blobs.begin(); const shade = (q) => { if (q.y < 26) this.blobs.add(q.x, 0.05, q.z, 1.5 * (1 - q.y / 40)); }; shade(me); this.drawOthers(dt, shade, 5, 12); this.blobs.end(); this.drawBubbles([]);
    for (const o of this.live()) if (o.s.f & 8 && (o.next ?? 0) < this.time) { o.next = this.time + SKY.FIRE; this.fire({ ...o.s, pitch: 0 }, false, aimAt(o.s, (this.dr ?? []).filter(Boolean))); }
    this.shots.forEach((s, i) => { if (s.t > 0) { s.t -= dt; if (s.i !== undefined && this.dr?.[s.i]) { const d = this.dr[s.i], l = Math.hypot(d.x - s.x, d.y - s.y, d.z - s.z) || 1, k = Math.min(1, dt * 9); s.vx += ((d.x - s.x) / l * SKY.SHOT_SPEED - s.vx) * k; s.vy += ((d.y - s.y) / l * SKY.SHOT_SPEED - s.vy) * k; s.vz += ((d.z - s.z) / l * SKY.SHOT_SPEED - s.vz) * k; } s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; } setInstance(this.shotMesh, i, { x: s.x ?? 0, y: s.t > 0 ? s.y : -50, z: s.z ?? 0, s: s.t > 0 ? 1 : 0 }); }); this.shotMesh.instanceMatrix.needsUpdate = true;
    if (!this.running) this.droneList(this.p.now()); this.dr?.forEach((d, i) => setInstance(this.drones, i, d ? { ...d, s: 1.25 } : { x: 0, y: -50, z: 0, s: 0 })); this.drones.instanceMatrix.needsUpdate = true; this.map.balloons.forEach((o, i) => setInstance(this.balloons, i, balloonAt(o, t))); this.balloons.instanceMatrix.needsUpdate = true;
    this.map.stars.forEach((o, i) => setInstance(this.stars, i, { ...o, a: this.time * 2 + i, s: o.back ? 0 : 1.5 })); this.stars.instanceMatrix.needsUpdate = true; this.map.rings.forEach((o, i) => setInstance(this.rings, i, { ...o, s: o.back ? 0.25 : 1.28 + Math.sin(this.time * 3 + i) * 0.04 })); this.rings.instanceMatrix.needsUpdate = true;
    if (this.storms) { for (let i = 0; i < SKY.STORMS; i++) { const s = stormAt(this.p.seed, i, t); setInstance(this.storms, i, s ? { ...s, s: 1.35 + Math.sin(this.time * 4 + i) * 0.05 } : { x: 0, y: -50, z: 0, s: 0 }); } this.storms.instanceMatrix.needsUpdate = true; }
    if (this.boosting && Math.random() < dt * 40) this.sparks.burst(me.x - Math.sin(me.a) * 1.7, me.y, me.z - Math.cos(me.a) * 1.7, 1, ["#ffffff", "#ffd23f"], 1);
    this.sparks.update(dt); cameras.drag(input.takeLook()); const see = this.finished && this.p.survive ? this.live()[0]?.s : null; cameras.update(see ?? me, dt, () => 0.4);
  }
}
export const preload = () => preloadFiles(FILES);
export class GameSession extends ArcadeSession {
  constructor(room) { super(room); this.survive = this.opt.mode === "bertahan"; this.labels("Skor", this.survive ? "Nyawa" : "Tim"); this.begin(); }
  sceneSpec() {
    const p = skySpawn(this.mine?.slot ?? 0, Object.keys(this.live.scores ?? {}).length); return { Scene: SkyScene, params: { seed: this.race.seed, survive: this.survive, start: p, hp: this.mine?.hp ?? SKY.HP, now: () => this.now(), drones: () => this.live.drones ?? {}, onScore: (s) => this.score(s),
      onDrone: (d) => this.claim("drones", d.i, d.n).then((ok) => { if (!this.alive) return; if (ok) { this.score({ score: SKY.POINTS.drone, drones: 1 }); this.engine?.audio.play("lap"); this.msg(`🎯 +${SKY.POINTS.drone}`, 800); } }),
      onHurt: (hp, why) => { this.score({ hp: -1 }); if (hp <= 0) this.eliminate("Kamu mendarat!"); else this.msg(`${why} Sisa ${hp} nyawa`, 1500); } } };
  }
  flags() { const s = this.scene; return (s.finished ? 1 : 0) | (s.firing && !s.finished ? 8 : 0) | (s.boosting ? 16 : 0); }
  otherInfo(p, sc) { return { ...super.otherInfo(p, sc), part: rideOf("sky", p.ride).part }; }
  hint() { return this.survive ? "Hindari awan badai! Yang bertahan paling lama menang." : "Kumpulkan poin sebanyak-banyaknya untuk timmu!"; }
  extraFrame() { for (const [id, o] of this.scene.others) if (this.survive && this.live.scores?.[id]?.out) o.online = false; }
  stat(me) { $("r3Lap").textContent = this.survive ? (this.outAt ? "💤" : "❤️".repeat(Math.max(0, me?.hp ?? 0))) : ["Merah", "Biru"][me?.team ?? 0]; }
  info(rows) { return this.survive ? `${rows.filter((r) => !r.out).length} pesawat masih terbang` : ""; }
}
