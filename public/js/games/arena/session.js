// Hero Arena 3D: rebutan bintang di arena, zona bonus, dan kemampuan khusus. Mode Bebas dan Tim.
import { CylinderGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, RingGeometry } from "../../../vendor/three.js";
import { $ } from "../../ui/dom.js";
import { AssetManager } from "../../core/asset-manager.js";
import { CHARACTER_FILE } from "../../core/character.js";
import { ArcadeWorld } from "../../core/arcade-physics.js";
import { FLAG } from "../../core/actor.js";
import { disposeMaterial, paletteMaterial } from "../../core/palette.js";
import { instances, setInstance } from "../../core/scenery.js";
import { FootScene } from "../common/foot-scene.js";
import { ArcadeSession } from "../common/arcade-session.js";
import { preloadFiles } from "../common/session3d.js";
import { ARENA, BOXES, PILLARS, arenaStart, powerOf, shoved, starAt, starReady, zoneAt } from "../../shared/arena.js";

const FILES = [CHARACTER_FILE, "environment/arena.glb", "environment/taman.glb"];
class ArenaScene extends FootScene {
  async load(progress) {
    const g = await this.e.assets.loadAll(FILES, progress), geo = (f, n) => AssetManager.geometry(g[FILES[f]], n); this.charGltf = g[FILES[0]]; this.sky("#5aa9f5", "#d5f0ff", 50, 130); this.world = new ArcadeWorld({ height: () => 0, boxes: BOXES, posts: PILLARS, radius: ARENA.R - 0.6 }); this.buildBoxes(BOXES);
    this.mat = paletteMaterial({ accent: "#ffd23f" }); this.own({ destroy: () => disposeMaterial(this.mat) }); const disc = (r, y, h, color) => { const m = new Mesh(this.own(new CylinderGeometry(r, r * 0.96, h, 56)), this.own(new MeshLambertMaterial({ color }))); m.position.y = y; m.receiveShadow = true; this.root.add(m); return m; }; disc(ARENA.R + 1.4, -0.72, 1.4, 0xff8f6b); disc(ARENA.R, -0.5, 1, 0xffe9bf); disc(12.6, -0.49, 1, 0xffd998); disc(5.4, -0.48, 1, 0xfff3d9);
    this.add(instances(geo(1, "pilar"), this.mat, PILLARS, { cast: true })); const rim = (n, r, o = {}) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return { x: Math.cos(a) * r, y: o.y ?? 0, z: Math.sin(a) * r, s: o.s ?? 1, a: -a + (o.a ?? 0) }; }); this.add(instances(geo(1, "kristal"), this.mat, rim(9, ARENA.R + 0.5, { s: 1.1 }), { cast: true })); this.add(instances(geo(1, "bendera"), this.mat, rim(6, ARENA.R + 0.9, { s: 1.15 }))); this.add(instances(geo(2, "awan"), this.mat, rim(12, 34, { y: -7, s: 3 })));
    this.starMesh = this.add(instances(geo(2, "bintang"), this.mat, Array.from({ length: ARENA.STARS }, () => ({ x: 0, y: -50, z: 0 })), { dynamic: true })); this.starMesh.frustumCulled = false; this.zone = this.discs(1, 0x2fd3e6, 0.42); const wave = this.own(new RingGeometry(0.86, 1, 40)); wave.rotateX(-Math.PI / 2); this.waves = this.add(instances(wave, this.own(new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false, side: 2 })), Array.from({ length: 8 }, () => ({ x: 0, y: -50, z: 0 })), { dynamic: true })); this.waves.frustumCulled = false; this.waveList = [];
    this.setupFx(24); this.setupFeet(); this.setupBubbles(1.1, 0xffd23f); this.me = this.makeBody({ ...this.p, tag: false }); this.root.add(this.me.root); this.place(this.p.start); this.power = powerOf(this.p.ride); this.cool = 0; this.dash = this.magnet = 0; this.zoneT = 0; this.taken = {}; this.seen = new Set();
    this.quality(this.e.perf.spec); this.e.input.setLayout({ stick: true, buttons: [{ id: "power", label: this.power.name, icon: this.power.icon, keys: ["KeyE", "KeyK", "ShiftLeft"] }, { id: "jump", label: "Lompat", icon: "⬆️", keys: ["Space"], big: true }] }); this.e.cameras.set("orbit", { dist: 4.4, high: 1.6, look: 0.9 }); this.intro = true;
  }
  restore(pos) { this.place(pos); }
  begin() { if (!this.intro) return; this.intro = false; this.e.cameras.set("iso", { dist: 11, high: 12.5, fov: 42, yaw: 0 }); this.e.audio.music(true); }
  wave(x, y, z, r) { this.waveList.push({ x, y, z, r, t: 0 }); }
  usePower() {
    const b = this.b, { audio } = this.e; this.cool = this.power.cool; if (this.power.part === "kilat") { this.dash = 0.38; const m = Math.hypot(b.vx, b.vz) > 1 ? Math.atan2(b.vx, b.vz) : b.a; b.a = m; this.dashA = m; audio.play("whoosh"); this.hitOnce = false; } else if (this.power.part === "magnet") { this.magnet = 3.2; audio.play("gem"); } else { audio.play("bounce"); this.wave(b.x, b.y, b.z, ARENA.WAVE_R); this.p.onShove({ x: b.x, z: b.z, r: ARENA.WAVE_R }); }
  }
  step(dt) {
    const { input, audio } = this.e, b = this.b, t = Math.max(0, this.p.clock()), now = this.p.now(); this.prev = { x: b.x, y: b.y, z: b.z, a: b.a }; this.time += dt; this.world.setTime(t); this.cool = Math.max(0, this.cool - dt); this.magnet = Math.max(0, this.magnet - dt); const play = this.running;
    if (input.take("power") && play && !this.cool && this.stun <= 0) this.usePower(); this.walk(dt); if (this.dash > 0) { this.dash = Math.max(0, this.dash - dt); b.vx = Math.sin(this.dashA) * 17; b.vz = Math.cos(this.dashA) * 17; if (!this.hitOnce) for (const o of this.live()) if (Math.hypot(o.s.x - b.x, o.s.z - b.z) < 1.5) { this.hitOnce = true; this.wave(b.x, b.y, b.z, ARENA.DASH_R); this.p.onShove({ x: b.x, z: b.z, r: ARENA.DASH_R }); break; } if (!this.dash) { b.vx *= 0.4; b.vz *= 0.4; } }
    // Dorongan pemain lain: tiap HP memutuskan sendiri apakah dirinya kena.
    for (const [id, f] of Object.entries(this.p.shoves())) { if (this.seen.has(id)) continue; this.seen.add(id); if (now - f.t > 1500 || f.by === this.p.uid) continue; this.wave(f.x, 0, f.z, f.r); const hit = play && !this.p.friend(f.by) && this.dash <= 0 && shoved(f, b); if (hit) { this.knock(hit, ARENA.STUN); this.p.onHit(f.by); } }
    this.list = Array.from({ length: ARENA.STARS }, (_, i) => { const s = this.p.stars()[i], n = s?.n ?? 0; return starReady(s, now) && !(this.taken[i] > n) ? { ...starAt(this.p.seed, i, n), i, n } : null; }); if (!play) return;
    for (const s of this.list) { if (!s) continue; const d = Math.hypot(s.x - b.x, s.y - (b.y + 0.7), s.z - b.z); if (d < (this.magnet ? 5.2 : 1.05)) { this.taken[s.i] = s.n + 1; this.sparks.burst(s.x, s.y, s.z, s.gold ? 22 : 11); audio.play(s.gold ? "gem" : "coin", { gap: 30 }); this.p.onStar(s); } }
    const z = zoneAt(this.p.seed, t); this.z = z; if (Math.hypot(b.x - z.x, b.z - z.z) < ARENA.ZONE_R) { this.zoneT += dt; if (this.zoneT > 0.5) { this.zoneT = 0; this.p.onZone(); audio.play("tap", { gap: 200 }); } } else this.zoneT = 0;
  }
  myFlags() { return super.myFlags() | (this.dash > 0 || this.magnet > 0 ? FLAG.POWER : 0); }
  frame(alpha, dt) {
    const me = this.pose(alpha), { cameras, input } = this.e; this.me.place(me, dt); this.p.onFrame?.(dt); this.drawBoxes(); const cd = Math.ceil(this.cool); if (cd !== this.cdWas) { this.cdWas = cd; input.setButton("power", { icon: cd ? String(cd) : this.power.icon, lit: !cd && this.running }); }
    this.list?.forEach((s, i) => setInstance(this.starMesh, i, s ? { x: s.x, y: s.y + Math.sin(this.time * 2.6 + i) * 0.1, z: s.z, a: this.time * 2 + i, s: s.gold ? 1.75 : 1 } : { x: 0, y: -50, z: 0, s: 0 })); this.starMesh.instanceMatrix.needsUpdate = true;
    const z = this.z; this.zone.count = z && this.running ? 1 : 0; if (z) { setInstance(this.zone, 0, { x: z.x, y: 0.05, z: z.z, s: ARENA.ZONE_R * (z.left < 2 ? 0.94 + Math.sin(this.time * 18) * 0.06 : 1), sy: 1 }); this.zone.instanceMatrix.needsUpdate = true; }
    this.waveList = this.waveList.filter((w) => (w.t += dt) < 0.45); for (let i = 0; i < 8; i++) { const w = this.waveList[i]; setInstance(this.waves, i, w ? { x: w.x, y: w.y + 0.3, z: w.z, s: w.r * Math.min(1, w.t / 0.35), sy: 1 } : { x: 0, y: -50, z: 0, s: 0 }); } this.waves.instanceMatrix.needsUpdate = true;
    this.blobs.begin(); this.shadeAt(me, 0.4); this.drawOthers(dt, (q) => this.shadeAt(q, 0.4), 1.5, 2); this.blobs.end(); const all = this.live(); this.drawFeet([{ p: me, color: this.p.color }, ...all.map((o) => ({ p: o.s, color: o.info.color }))]); this.drawBubbles([...(this.dash || this.magnet ? [me] : []), ...all.filter((o) => o.s.f & FLAG.POWER).map((o) => o.s)]);
    this.sparks.update(dt); this.light(me); cameras.update({ ...me, a: 0 }, dt);
  }
}
export const preload = () => preloadFiles(FILES);
export class GameSession extends ArcadeSession {
  constructor(room) { super(room); this.labels("Skor", this.opt.mode === "tim" ? "Tim" : "Posisi"); this.begin(); }
  sceneSpec() {
    return { Scene: ArenaScene, params: { seed: this.race.seed, uid: this.uid, start: arenaStart(this.mine?.slot ?? 0, Object.keys(this.live.scores ?? {}).length), now: () => this.now(), stars: () => this.live.stars ?? {}, shoves: () => this.live.shoves ?? {}, friend: (id) => this.mine?.team !== undefined && this.live.scores?.[id]?.team === this.mine.team,
      onStar: (s) => this.claim("stars", s.i, s.n).then((ok) => { if (ok && this.alive) { this.score({ score: s.gold ? ARENA.GOLD : ARENA.POINT, stars: 1 }); if (s.gold) this.msg(`🌟 +${ARENA.GOLD}`, 800); } }),
      onZone: () => this.score({ score: ARENA.ZONE_POINT, zone: 1 }), onHit: () => { if ((this.sum?.score ?? 0) >= ARENA.DROP) { this.score({ score: -ARENA.DROP }); this.msg(`💥 -${ARENA.DROP}`, 800); } }, onShove: (f) => this.put("shoves", { x: Math.round(f.x * 100) / 100, z: Math.round(f.z * 100) / 100, r: f.r }).then((r) => { this.score({ hits: 1 }); if (r) setTimeout(() => { if (this.alive) this.put("shoves", null, r.id); }, 2500); }) } };
  }
  flags() { return this.scene.myFlags(); }
  hint() { return "Rebut bintang dan berdiri di lingkaran biru!"; }
  stat(me, rows) { $("r3Lap").textContent = me?.team !== undefined ? ["Merah", "Biru"][me.team] : `${[...rows].sort((a, b) => b.score - a.score).findIndex((r) => r.me) + 1}/${rows.length}`; }
}
