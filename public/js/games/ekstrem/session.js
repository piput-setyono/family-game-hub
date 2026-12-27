// Taman Trik 3D: atraksi papan luncur, BMX, dan sepatu roda. Mode Bebas dan Tim.
import { BufferGeometry, Float32BufferAttribute, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial } from "../../../vendor/three.js";
import { $ } from "../../ui/dom.js";
import { AssetManager } from "../../core/asset-manager.js";
import { FLAG } from "../../core/actor.js";
import { unpackAvatar } from "../../core/avatar.js";
import { CHARACTER_FILE, Character } from "../../core/character.js";
import { disposeMaterial, paletteMaterial } from "../../core/palette.js";
import { nameTag, showType } from "../../core/rider.js";
import { instances, setInstance } from "../../core/scenery.js";
import { rideOf } from "../../shared/rides.js";
import { LIP_Y, PARK, TRICKS, goldAt, groundAt, newStunt, parkOf, stepStunt, stuntStart } from "../../shared/ekstrem.js";
import { crowd } from "../common/crowd.js";
import { FootScene } from "../common/foot-scene.js";
import { ArcadeSession } from "../common/arcade-session.js";
import { preloadFiles } from "../common/session3d.js";

const FILES = [CHARACTER_FILE, "vehicles/ekstrem.glb", "environment/taman.glb", "environment/stadion.glb"], TRICK = 32, GRIND = 128, Q = Math.PI / 2;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Badan tanjakan dari profil [[jarak, tinggi], ...] selebar 2*w. */
function prism(pts, w) {
  const p = [], tri = (...v) => v.forEach((q) => p.push(...q)), L = (i, s) => [s * w, pts[i][1], pts[i][0]]; for (let i = 0; i < pts.length - 1; i++) { tri(L(i, 1), L(i, -1), L(i + 1, -1)); tri(L(i, 1), L(i + 1, -1), L(i + 1, 1)); for (const s of [1, -1]) { const a = [s * w, 0, pts[i][0]], b = [s * w, 0, pts[i + 1][0]]; if (s > 0) { tri(a, L(i, 1), L(i + 1, 1)); tri(a, L(i + 1, 1), b); } else { tri(a, L(i + 1, -1), L(i, -1)); tri(a, b, L(i + 1, -1)); } } }
  const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}
class Stunter {
  constructor(g, { look, name, color, ride, tag = true }) {
    this.color = color; this.spec = rideOf("ekstrem", ride); this.root = new Group(); this.pivot = new Group(); this.body = new Group(); this.root.add(this.pivot); this.pivot.position.y = 0.75; this.body.position.y = -0.75; this.pivot.add(this.body);
    this.mat = paletteMaterial({ shirt: color, accent: "#ffffff" }, { glossy: true }); this.gear = AssetManager.copy(g[FILES[1]], this.mat); showType(this.gear, this.spec.part); this.body.add(this.gear); this.char = new Character(g[FILES[0]], unpackAvatar(look)); this.bmx = this.spec.part === "tipe_bmx"; this.char.root.position.set(0, this.bmx ? 0.2 : this.spec.part === "tipe_skate" ? 0.16 : 0.2, this.bmx ? -0.16 : 0); if (this.spec.part === "tipe_skate") this.char.root.rotation.y = 1.15; this.body.add(this.char.root); this.char.play(this.bmx ? "ride" : "idle", 0);
    this.wheels = ["roda_depan", "roda_belakang"].map((n) => this.gear.getObjectByName(n)).filter(Boolean); if (tag) { this.tag = nameTag(name, color); this.tag.position.y = 2.4; this.root.add(this.tag); } this.k = 0; this.t = 0; this.pitch = 0; this.lean = 0; this.fall = 0;
  }
  place(p, dt) {
    const f = p.f ?? 0, k = (f >> 5) & 3, air = f & FLAG.AIR, grind = f & GRIND, stun = f & FLAG.STUN; if (k !== this.k) { this.k = k; this.t = 0; } else if (k) this.t += dt * this.spec.spin; const s = k ? Math.min(1, this.t / TRICKS[k].s) : 0, e = s * s * (3 - 2 * s);
    this.root.position.set(p.x, p.y, p.z); this.root.rotation.y = p.a; const turn = wrap(p.a - (this.a ?? p.a)) / Math.max(dt, 0.001); this.a = p.a; const q = 1 - Math.exp(-10 * dt); this.pitch += ((air || !p.slope ? (air ? -0.12 : 0) : -Math.atan(p.slope)) - this.pitch) * q; this.lean += ((grind || air ? 0 : Math.max(-0.35, Math.min(0.35, -turn * 0.12))) - this.lean) * q; this.fall += ((stun ? 1 : 0) - this.fall) * (1 - Math.exp(-9 * dt));
    this.pivot.rotation.set(this.pitch - (k === 2 ? e * Math.PI * 2 : 0) - this.fall * 1.35, (k === 1 ? e * Math.PI * 2 : 0) + (grind ? Q * 0.85 : 0), this.lean + (k === 3 ? Math.sin(s * Math.PI) * 0.75 : 0)); this.body.position.y = -0.75 + this.fall * 0.35;
    this.char.play(this.bmx && k !== 3 ? "ride" : k === 3 ? "cheer" : air && !k ? "jump" : k === 2 ? "slide" : !this.bmx && this.spec.part === "tipe_roda" && p.v > 1 && !air ? "run" : "idle", 0.12, this.spec.part === "tipe_roda" ? 0.55 : 1); for (const w of this.wheels) w.rotation.x += (p.v * dt) / 0.25; this.char.update(dt);
  }
  shadows(on) { this.root.traverse((o) => { if (o.isMesh) o.castShadow = on; }); }
  destroy() { this.char.destroy(); disposeMaterial(this.mat); if (this.tag) { this.tag.material.map.dispose(); this.tag.material.dispose(); } this.root.removeFromParent(); }
}
class ParkScene extends FootScene {
  async load(progress) {
    const g = (this.g = await this.e.assets.loadAll(FILES, progress)), park = (this.park = parkOf(this.p.park)), C = park.colors, geo = (f, n) => AssetManager.geometry(g[FILES[f]], n), lam = (color) => this.own(new MeshLambertMaterial({ color, side: 2 })); this.sky(...park.sky, 60, 150); this.world = { t: 0, ground: (x, z) => ({ y: groundAt(park, x, z) }) };
    const put = (geom, mat, x, y, z, a = 0) => { const m = new Mesh(this.own(geom), mat); m.position.set(x, y, z); m.rotation.y = a; m.receiveShadow = true; this.root.add(m); return m; }, floor = lam(C[0]), wall = lam(C[1]), edge = this.own(new MeshLambertMaterial({ color: 0xffffff }));
    const N = 12, arc = Array.from({ length: N + 1 }, (_, i) => { const e = (i / N) * PARK.LIP; return [e, PARK.R - Math.sqrt(PARK.R ** 2 - e * e)]; }); put(prism([[-PARK.Z, 0], [PARK.Z, 0.0001]], PARK.X), floor, 0, 0, 0);
    for (const s of [1, -1]) { put(prism([...arc, [PARK.LIP + 2.4, LIP_Y]], PARK.X + PARK.LIP + 2.4), wall, 0, 0, s * PARK.Z, s > 0 ? 0 : Math.PI); put(prism([...arc, [PARK.LIP + 2.4, LIP_Y]], PARK.Z + PARK.LIP + 2.4), wall, s * PARK.X, 0, 0, s * Q); }
    const pipe = (x1, y1, z1, x2, z2, r, mat) => { const l = Math.hypot(x2 - x1, z2 - z1), c = new CylinderGeometry(r, r, l, 10); c.rotateX(Q); const m = put(c, mat, (x1 + x2) / 2, y1, (z1 + z2) / 2, Math.atan2(x2 - x1, z2 - z1)); m.castShadow = true; }, W = PARK.X + PARK.LIP, D = PARK.Z + PARK.LIP; for (const s of [1, -1]) { pipe(-W, LIP_Y, s * D, W, s * D, 0.08, edge); pipe(s * W, LIP_Y, -D, s * W, D, 0.08, edge); }
    for (const q of park.ramps) { const m = put(prism([[-q.half, 0], [-q.half + q.up, q.h], ...(q.flat > 0.31 ? [[-q.half + q.up + q.flat, q.h]] : [[-q.half + q.up + q.flat, q.h]]), [q.half, 0]], q.w), lam(C[q.c]), q.x, 0.01, q.z, q.a); m.castShadow = true; const sx = Math.sin(q.a), cz = Math.cos(q.a); for (const s of [-q.half + q.up, -q.half + q.up + q.flat]) pipe(q.x + sx * s - cz * q.w, q.h, q.z + cz * s + sx * q.w, q.x + sx * s + cz * q.w, q.z + cz * s - sx * q.w, 0.05, edge); }
    const steel = this.own(new MeshLambertMaterial({ color: 0xff5a4d })); for (const r of park.rails) { pipe(r.x1, r.y, r.z1, r.x2, r.z2, 0.07, steel); for (const s of [0.3, r.l / 2, r.l - 0.3]) put(new CylinderGeometry(0.05, 0.05, r.y, 8), steel, r.x1 + r.dx * s, r.y / 2, r.z1 + r.dz * s); }
    this.mat = paletteMaterial({ stone: "#c9d2e8", accent: "#ffd23f" }); this.own({ destroy: () => disposeMaterial(this.mat) }); const S = [-15, -5, 5, 15].map((x) => ({ x, y: LIP_Y, z: D + 3.2, a: Math.PI })); this.add(instances(geo(3, "tribun"), this.mat, S, { cast: false })); this.crowd = crowd(this, geo(3, "penonton"), S);
    this.add(instances(geo(2, "awan"), this.mat, Array.from({ length: 16 }, (_, i) => ({ x: Math.cos(i * 0.4) * 52, y: -3 - (i % 3) * 3, z: Math.sin(i * 0.4) * 44, s: 3 + (i % 3), a: i })))); this.goldMesh = new Mesh(this.own(new CylinderGeometry(1, 1, 1, 4, 1, true)), this.own(new MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.32, side: 2, depthWrite: false }))); this.root.add(this.goldMesh); this.star = this.add(instances(geo(2, "bintang"), this.mat, [{ x: 0, y: -50, z: 0 }], { dynamic: true })); this.star.frustumCulled = false;
    this.setupFx(16); this.setupFeet(); this.me = this.makeBody({ ...this.p, tag: false }); this.root.add(this.me.root); this.spec = this.me.spec; this.place(stuntStart(this.p.slot));
    this.quality(this.e.perf.spec); this.e.input.setLayout({ stick: true, tilt: "stick", buttons: [{ id: "t3", label: "Gaya", icon: "🙌", keys: ["KeyL", "Digit3"] }, { id: "t2", label: "Salto", icon: "🤸", keys: ["KeyK", "Digit2"] }, { id: "t1", label: "Putar", icon: "🌀", keys: ["KeyJ", "Digit1"] }, { id: "jump", label: "Lompat", icon: "⬆️", keys: ["Space"], big: true }] }); this.e.cameras.set("orbit", { dist: 4.4, high: 1.6, look: 0.9 }); this.intro = true;
  }
  makeBody(info) { return new Stunter(this.g, info); }
  place(p) { this.b = newStunt(p); this.prev = { ...this.b }; this.stun = 0; }
  restore(pos) { this.place({ x: Math.max(-PARK.X, Math.min(PARK.X, pos.x)), y: 0, z: Math.max(-PARK.Z, Math.min(PARK.Z, pos.z)), a: pos.a }); this.b.y = groundAt(this.park, this.b.x, this.b.z); }
  begin() { if (!this.intro) return; this.intro = false; this.e.cameras.set("iso", { dist: 11.5, high: 7.6, look: 1.1, move: 6, fov: 46, yaw: 0 }); this.e.audio.music(true); }
  step(dt) {
    const { input, audio, cameras } = this.e, b = this.b, t = Math.max(0, this.p.clock()); this.prev = { x: b.x, y: b.y, z: b.z, a: b.a }; this.time += dt; this.gold = goldAt(this.park, this.p.seed, t); const mv = input.move(), w = this.running ? cameras.toWorld(mv.x, mv.y) : { x: 0, z: 0 }, jump = input.take("jump"); let trick = 0; for (const k of [1, 2, 3]) if (input.take(`t${k}`)) trick = k;
    if (this.running && trick && b.onGround && !b.grind && !b.stun) { this.want = trick; this.wantT = 0.25; } this.wantT = Math.max(0, (this.wantT ?? 0) - dt); // tombol trik di tanah = lompat lalu trik
    const auto = this.wantT > 0 && b.onGround && !b.grind; stepStunt(b, { ...w, jump: this.running && (jump || auto), trick: this.running ? trick || (!b.onGround && this.wantT > 0 ? this.want : 0) : 0 }, this.park, dt, this.spec, this.gold.i); if (!b.onGround && this.wantT && b.trick) this.wantT = 0;
    for (const ev of b.ev) { if (ev === "jump") audio.play("jump"); else if (ev === "land") audio.play("land"); else if (ev === "start") audio.play("whoosh", { gap: 120 }); else if (ev === "trick") audio.play("coin", { gap: 40 }); else if (ev === "grind") audio.play("spring"); else if (ev === "crash") { audio.play("hit"); cameras.shake(0.3); this.sparks.burst(b.x, b.y + 0.3, b.z, 14, ["#ffffff", "#ffe9b8"], 2); this.p.onCrash(); } else if (ev === "score") { audio.play(b.won >= 400 ? "gem" : "coin"); this.sparks.burst(b.x, b.y + 0.6, b.z, Math.min(26, 8 + b.won / 25)); this.joy = 2.5; this.p.onScore(b.won, b.last, b.gold); } }
  }
  myFlags() { const b = this.b; return (!b.onGround && !b.grind ? FLAG.AIR : 0) | (b.stun ? FLAG.STUN : 0) | (b.trick * TRICK) | (b.grind ? GRIND : 0); }
  slope(p) { if ((p.f ?? 0) & (FLAG.AIR | GRIND)) return 0; const d = 0.35, s = Math.sin(p.a) * d, c = Math.cos(p.a) * d; return Math.max(-2.2, Math.min(2.2, (groundAt(this.park, p.x + s, p.z + c) - groundAt(this.park, p.x - s, p.z - c)) / (2 * d))); }
  frame(alpha, dt) {
    const me = this.pose(alpha); this.me.place({ ...me, slope: this.slope(me) }, dt); this.p.onFrame?.(dt); for (const o of this.others.values()) if (o.s) o.s.slope = this.slope(o.s);
    const g = this.gold, q = this.park.ramps[g?.i ?? 0]; if (g) { const pop = 0.94 + Math.sin(this.time * (g.left < 3 ? 14 : 4)) * 0.06; this.goldMesh.position.set(q.x, q.h / 2 + 0.6, q.z); this.goldMesh.rotation.y = q.a + Math.PI / 4; this.goldMesh.scale.set((q.w + 0.4) * 1.42 * pop, q.h + 1.2, (q.w + 0.4) * 1.42 * pop); setInstance(this.star, 0, { x: q.x, y: q.h + 3 + Math.sin(this.time * 2) * 0.25, z: q.z, a: this.time * 2, s: 2.4 }); this.star.instanceMatrix.needsUpdate = true; }
    this.blobs.begin(); this.shadeAt(me, 0.45); this.drawOthers(dt, (p) => this.shadeAt(p, 0.45), 1.5, 2); this.blobs.end(); const all = this.live(); this.drawFeet([{ p: me, color: this.p.color }, ...all.map((o) => ({ p: o.s, color: o.info.color }))]); this.joy = Math.max(0.3, (this.joy ?? 0.3) - dt); this.crowd(this.time, this.joy); this.sparks.update(dt); this.light(me); this.e.cameras.update({ ...me, a: 0, y: me.y * 0.75 }, dt);
  }
}
export const preload = () => preloadFiles(FILES);
const NAMES = ["", "Putar", "Salto", "Gaya", "Rel"];
export class GameSession extends ArcadeSession {
  constructor(room) { super(room); this.labels("Skor", this.opt.mode === "tim" ? "Tim" : "Posisi"); this.begin(); }
  sceneSpec() { return { Scene: ParkScene, params: { seed: this.race.seed, park: this.opt.park, onCrash: () => this.msg("Aduh! Mendarat dulu sebelum trik habis", 1200), onScore: (n, chain, gold) => { this.score({ score: n, tricks: chain.length }); if (n > (this.sum.best ?? 0)) this.sum.best = n; const names = [...new Set(chain)].map((k) => NAMES[k]).join(" + "); this.msg(`${gold ? "🌟 " : ""}${names} +${n}`, 1300); } } }; }
  otherInfo(p, sc) { return { ...super.otherInfo(p, sc), ride: p.ride }; }
  flags() { return this.scene.myFlags(); }
  hint() { return "Naiki tanjakan, lalu tekan tombol trik di udara!"; }
  stat(me, rows) { $("r3Lap").textContent = me?.team !== undefined ? ["Merah", "Biru"][me.team] : `${[...rows].sort((a, b) => b.score - a.score).findIndex((r) => r.me) + 1}/${rows.length}`; }
  info(rows) { const b = rows.find((r) => r.me)?.best; return b ? `Trik terbaik ${b}` : ""; }
}
