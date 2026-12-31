// Arena mangkuk kayu: membidik, melepas, lalu bertarung. Aturannya ada di systems/battle.js; adegan ini hanya menampilkan dan meneruskan tombol.
import { AdditiveBlending, BufferGeometry, CircleGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, MeshLambertMaterial, RingGeometry, Scene, Sprite, SpriteMaterial } from "../../../vendor/three.js";
import { AssetManager } from "../../../js/core/asset-manager.js";
import { savedAvatar, unpackAvatar } from "../../../js/core/avatar.js";
import { CHARACTER_FILE, Character } from "../../../js/core/character.js";
import { disposeMaterial, paletteMaterial } from "../../../js/core/palette.js";
import { BlobShadows, Sparks, instances } from "../../../js/core/scenery.js";
import { mulberry32 } from "../../../js/shared/track.js";
import { addSky } from "../../../monster/js/scenes/sky.js";
import { FAMILIES } from "../data/parts.js";
import { NET } from "../systems/netplay.js";
import { RULE, Round, quality } from "../systems/battle.js";
import { emblemTexture } from "../entities/emblem.js";
import { Solid } from "../entities/solid.js";
import { TopView } from "../entities/top-view.js";

const FILES = [CHARACTER_FILE, "environment/taman.glb"], BASE = 0.42, WOOD = "#b9743c", WOOD2 = "#8a5128", CREAM = "#fff1d0", RED = "#f0503c", BLUE = "#2f7df6", GOLD = "#ffc53d";
const LAYOUT = { look: true, stick: true, buttons: [{ id: "skill", label: "Jurus", icon: "✨", keys: ["KeyK", "Digit2"] }, { id: "push", label: "Dorong", icon: "💨", keys: ["Space", "KeyJ", "Digit1"], big: true }] };
/** Kemiringan dan tinggi lantai mangkuk pada jarak r dari tengah. */
const floor = (r) => BASE + 0.06 * r * r, slope = 0.12, SPOT = [{ x: 4.35, z: 1.9, a: -Math.PI / 2 - 0.35 }, { x: -4.7, z: 0, a: Math.PI / 2 }];
export const NEEDLE = { online: 0.72, latihan: 0.42, mudah: 0.5, sedang: 0.66, sulit: 0.84, ahli: 1 };
export class ArenaScene {
  /** sides: [saya, lawan] = { spec, look }; rival: otak lawan; online = { now, released, wait } untuk duel dua HP */
  constructor(engine, { sides, rival, level, seed, online = null, on = () => {} }) { this.e = engine; this.online = online; this.soft = [{ x: 0, z: 0 }, { x: 0, z: 0 }]; this.sides = sides; this.rival = rival; this.level = level; this.seed = seed; this.on = on; this.root = new Scene(); this.trash = []; this.time = 0; this.aim = 0; this.phase = "muat"; this.n = 0; this.spirits = []; this.rings = []; }
  own(x) { this.trash.push(x); return x; }
  async load(progress) {
    const g = await this.e.assets.loadAll(FILES, progress), r = mulberry32(31); this.sun = addSky(this.root, (x) => this.own(x), { sky: ["#4aa6ee", "#ffe9c4"], fog: [34, 90] }); this.mat = paletteMaterial(); this.flat = this.own(new MeshLambertMaterial({ vertexColors: true })); const add = (m) => (this.root.add(m), this.own(m), m), trees = Array.from({ length: 34 }, (_, i) => { const a = r() * 6.283, d = 13 + r() * 14; return { x: Math.sin(a) * d, y: 0, z: Math.cos(a) * d, a: r() * 6, s: 1.1 + r() * 0.6, k: i % 3 }; });
    for (const [k, i] of [["pohon", 0], ["cemara", 1], ["semak", 2]]) add(instances(AssetManager.geometry(g[FILES[1]], k), this.mat, trees.filter((t) => t.k === i))); const far = this.own(new CircleGeometry(90, 36)); far.rotateX(-Math.PI / 2); const grass = new Mesh(far, this.own(new MeshLambertMaterial({ color: 0x86dc7c }))); grass.position.y = -0.03; this.root.add(grass);
    const m = new Mesh(this.own(this.build(r).geometry()), this.flat); m.receiveShadow = m.castShadow = true; this.root.add(m);
    this.blobs = this.own(new BlobShadows(6)); this.root.add(this.blobs.mesh); this.sparks = this.own(new Sparks(90)); this.root.add(this.sparks.mesh); this.men = this.sides.map((s, i) => { const c = new Character(g[FILES[0]], s.look ? unpackAvatar(s.look) : savedAvatar()); c.root.position.set(SPOT[i].x, 0.1, SPOT[i].z); c.root.rotation.y = SPOT[i].a; this.root.add(c.root); return c; });
    this.tops = this.sides.map((s) => { const v = new TopView(s.spec.kit, { scale: 1.15, evo: s.evo ?? 0 }); this.root.add(v.root); return v; }); this.arrow = this.makeArrow(); this.root.add(this.arrow); this.skins = {}; for (const s of this.sides) this.skins[s.spec.fam] ??= this.own(emblemTexture(s.spec.fam, { disc: false, halo: true }));
    this.shields = this.sides.map((s) => { const q = new Mesh(this.own(new RingGeometry(0.62, 0.78, 6)), this.own(new MeshBasicMaterial({ color: FAMILIES[s.spec.fam].glow, transparent: true, opacity: 0.85, side: DoubleSide, depthWrite: false }))); q.rotation.x = -Math.PI / 2; q.visible = false; this.root.add(q); return q; });
    this.lights = this.sides.map((s) => { const q = new Mesh(this.lightGeo ??= this.own(new CylinderGeometry(0.62, 0.78, 3.4, 20, 1, true)), this.own(new MeshBasicMaterial({ color: FAMILIES[s.spec.fam].glow, transparent: true, opacity: 0, side: DoubleSide, depthWrite: false, blending: AdditiveBlending }))); q.visible = false; this.root.add(q); return q; });
    this.hint = this.makeArrow(); this.hint.material.color.set(0xffffff); this.hint.visible = false; this.root.add(this.hint);
    this.e.input.enabled = true; this.e.input.root.hidden = false; this.e.input.setLayout(LAYOUT); this.quality(this.e.perf.spec); this.start();
  }
  build(r) {
    const s = new Solid(); s.loft([{ y: 0, r: 7.4, c: "#ffd99a" }, { y: 0.02, r: 7.2, c: "#ffd99a" }], { n: 40, cap: "#ffe2ae" }); s.loft([{ y: 0.02, r: 4.1, c: WOOD2 }, { y: 0.55, r: 4, c: (i) => (i % 2 ? RED : CREAM) }, { y: 1.02, r: 3.9, c: GOLD }, { y: 1.14, r: 3.78, c: GOLD }, { y: 1.14, r: 3.46, c: WOOD2 }, { y: floor(3.3), r: 3.34, c: WOOD2 }], { n: 40 });
    const R = [3.34, 3, 2.5, 2, 1.45, 0.9, 0.4], col = ["#c9803f", "#e0a05c", "#d8944f", "#e8b270", "#dc9c58", "#ffcf6b"]; s.loft(R.map((q, i) => ({ y: floor(q), r: q, c: col[i] })), { n: 40, cap: RED });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283 + 0.2; if (Math.abs(Math.sin(a)) > 0.9) continue; s.move(Math.sin(a) * 6.6, 0.02, Math.cos(a) * 6.6, a + Math.PI); const c = [RED, BLUE, GOLD, "#3ecf7a", "#a583f2"][i % 5], skin = ["#ffd2a8", "#e8a878", "#b8784e"][Math.floor(r() * 3)], k = 0.85 + r() * 0.3; s.at.s = k; s.loft([{ y: 0, r: 0.3, c: "#33415f" }, { y: 0.4, r: 0.3, c }, { y: 0.95, r: 0.2, c: skin }, { y: 1.1, r: 0.3, c: skin }, { y: 1.4, r: 0.34, c: i % 2 ? "#4a2c1a" : "#2a2230" }, { y: 1.62, r: 0.2, c: "#2a2230" }], { n: 9, cap: i % 2 ? "#4a2c1a" : "#2a2230" }); }
    for (const [x, z] of [[-5.6, 5.4], [-5.6, -5.4], [5.2, -5.6]]) { s.move(x, 0, z); s.loft([{ y: 0, r: 0.18, c: WOOD2 }, { y: 5, r: 0.13, c: WOOD2 }], { n: 7, cap: GOLD }); const F = Object.values(FAMILIES)[Math.floor(r() * 6)]; s.move(x, 0, z, Math.PI / 2); for (const w of [0.03, -0.03]) { const P = [[0, 4.9, w], [0, 2.7, w], [0.55, 2.2, w], [1.1, 2.7, w], [1.1, 4.9, w]], q = w > 0 ? P : [...P].reverse(); for (let i = 1; i < 4; i++) s.tri(q[0], q[i], q[i + 1], F.color); } } return s.move();
  }
  makeArrow() { const g = new BufferGeometry(), p = [], q = (a, b, c) => p.push(...a, ...b, ...c); q([-0.13, 0, 0.6], [0.13, 0, 0.6], [0.13, 0, 1.5]); q([-0.13, 0, 0.6], [0.13, 0, 1.5], [-0.13, 0, 1.5]); q([-0.36, 0, 1.45], [0.36, 0, 1.45], [0, 0, 2.05]); g.setAttribute("position", new Float32BufferAttribute(p, 3)); const m = new Mesh(this.own(g), this.own(new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide, transparent: true, opacity: 0.95, depthTest: false }))); m.renderOrder = 5; return m; }
  quality(q) { this.e.cameras.resize(this.e.renderer.width, this.e.renderer.height, q.far * 1.5); this.sun.castShadow = q.shadows; for (const c of this.men) c.shadows(q.shadows); this.root.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
  camera(near) { const tall = this.e.renderer.width < this.e.renderer.height; this.e.cameras.set("iso", near ? { dist: 6, high: 5.1, look: 0.2, fov: 44, yaw: -Math.PI / 2, move: 3 } : { dist: tall ? 6.4 : 5.3, high: tall ? 8.6 : 6.1, look: 0.1, fov: tall ? 50 : 45, yaw: -Math.PI / 2, move: 2.4 }); this.e.cameras.fresh = !this.moved; this.moved = true; }
  /** Ronde baru: membidik sambil jarum tenaga bergerak. */
  start() {
    this.n++; this.phase = "bidik"; this.since = this.time; this.needle = 0; this.round = null; this.aim = 0; this.acc = 0; this.camera(true); this.tops.forEach((t, i) => { if (t.fly || this.n > 1) t.set(this.sides[i].spec.kit, this.sides[i].evo ?? 0); t.root.visible = true; t.ghost(false); }); for (const q of [...this.shields, ...this.lights, this.hint]) q.visible = false; for (const m of this.men) m.play("idle"); this.on("bidik", this.n); this.e.input.root.classList.add("tunggu");
  }
  /** Letak jarum 0..1 untuk antarmuka. */
  get at() { const u = (this.needle * NEEDLE[this.level]) % 2; return u < 1 ? u : 2 - u; }
  release() {
    if (this.phase !== "bidik") return null; const me = this.sides[0], q = quality(this.at, me.spec.launcher); this.q = q; if (this.online) { this.phase = "tunggu"; this.men[0].play("cheer", 0.1); this.on("tunggu", q); this.online.released(this.n, this.aim, q); return q; } const foe = this.rival.launch(); this.round = new Round([{ spec: me.spec, aim: this.aim, q }, { spec: this.sides[1].spec, ...foe }], this.seed + this.n * 7919); this.phase = "lepas"; this.wait = 0.75; this.prev = this.round.tops.map((t) => ({ x: t.x, z: t.z }));
    for (const m of this.men) m.play("cheer", 0.1); this.e.audio.play("whoosh"); this.camera(false); this.on("lepas", q); return q;
  }
  /** Duel: kedua pemain sudah melepas; gangsing mendarat tepat pada waktu mulai bersama. */
  launch(net, wait) { this.round = net; this.phase = "lepas"; this.wait = wait; this.prev = net.tops.map((t) => ({ x: t.x, z: t.z })); for (const s of this.soft) s.x = s.z = 0; for (const m of this.men) m.play("cheer", 0.1); this.e.audio.play("whoosh"); this.camera(false); this.on("lepas", null); }
  step(dt) {
    this.time += dt; const { input } = this.e, look = input.takeLook(); if (this.phase === "bidik") { if (this.online && this.time - this.since > this.online.wait) return this.release(); this.needle += dt * 2; this.aim = Math.max(-1, Math.min(1, this.aim - look * 0.007 + (input.keys.has("ArrowLeft") || input.keys.has("KeyA") ? dt * 1.6 : 0) - (input.keys.has("ArrowRight") || input.keys.has("KeyD") ? dt * 1.6 : 0))); input.take("skill"); if (input.take("push")) this.release(); return; }
    if (this.phase === "lepas") { this.wait -= dt; if (this.wait <= 0) { this.phase = "tarung"; input.root.classList.remove("tunggu"); input.queue.clear(); this.on("tarung"); } return; }
    if (this.phase === "usai") { this.wait -= dt; if (this.wait <= 0) { this.phase = "jeda"; this.on("lanjut"); } return; } if (this.phase !== "tarung") return;
    if (input.take("push")) this.ask = { ...this.ask, push: true }; if (input.take("skill")) this.ask = { ...this.ask, skill: true }; this.acc += dt; if (this.acc < 1 / RULE.HZ - 1e-6) return; this.acc -= 1 / RULE.HZ;
    const R = this.round; if (this.online && R.ahead(this.online.now()) > NET.AHEAD && (this.skip = !this.skip)) return; this.prev = R.tops.map((t) => ({ x: t.x, z: t.z })); const mine = this.ask ?? {}, m = input.move(), w = this.e.cameras.toWorld(m.x, m.y); this.ask = null; mine.x = w.x; mine.z = w.z; this.steer = Math.hypot(m.x, m.y) > 0.1 ? w : null; for (const ev of R.step([mine, this.online ? null : this.rival.think(R, 1)])) this.event(ev);
  }
  event(ev) {
    const R = this.round, fx = this.e.audio, y = (x, z) => floor(Math.hypot(x, z)) + 0.3; this.on("kejadian", ev);
    if (ev.k === "bentur") { const k = Math.min(1, ev.f / 3.2), F = this.sides.map((s) => FAMILIES[s.spec.fam]); fx.play(k > 0.55 ? "dentang" : "denting", { gap: 60 }); this.sparks.burst(ev.x, y(ev.x, ev.z), ev.z, 5 + Math.round(k * 12), ["#fff7c2", "#ffd23f", F[0].color, F[1].color], 1.8 + k * 2.6); if (k > 0.5) { this.e.cameras.shake(0.1 + k * 0.16); this.ring(ev.x, y(ev.x, ev.z) - 0.1, ev.z, "#ffffff", 0.35, 5); } }
    if (ev.k === "bentur") ev.jurus.forEach((on, i) => { const n = Math.round(ev.lost[1 - i]); if (on && n > 0) this.pop(1 - i, `−${n} putaran`, "bad"); });
    if (ev.k === "pinggir") { fx.play("denting", { gap: 90 }); this.sparks.burst(ev.x, y(ev.x, ev.z), ev.z, 5, ["#ffd23f", "#ffffff"], 1.6); }
    if (ev.k === "dorong") { fx.play("whoosh", { gap: 90 }); const t = R.tops[ev.i]; this.ring(t.x, y(t.x, t.z) - 0.15, t.z, FAMILIES[t.q.fam].glow, 0.3, 4); }
    if (ev.k === "jurus") { const t = R.tops[ev.i], F = FAMILIES[ev.fam]; fx.play(ev.fam === "kura" || ev.fam === "feniks" ? "roh2" : "roh"); this.spirit(ev.i, ev.fam); const say = { serigala: [1 - ev.i, "❄️ Melambat", "cold"], kura: [ev.i, "🛡️ Bertahan", "good"], kumbang: [ev.i, "Samar", "cold"], feniks: [ev.i, "Memulihkan…", "good"] }[ev.fam]; if (say) this.pop(...say); this.ring(t.x, y(t.x, t.z) - 0.15, t.z, F.color, 0.5, 6); this.sparks.burst(t.x, y(t.x, t.z), t.z, 18, [F.color, F.glow, "#ffffff"], 3); }
    if (ev.k === "selesai") { this.phase = "usai"; this.wait = 2.6; this.lose = 1 - ev.win; this.men[ev.win].play("cheer"); this.men[1 - ev.win].play("idle"); if (ev.how === "terlepas") { this.tops[this.lose].burst(); fx.play("hit"); this.e.cameras.shake(0.4); } else if (ev.how === "terlempar") fx.play("whoosh"); this.e.input.root.classList.add("tunggu"); }
  }
  /** Tulisan singkat di atas gangsing, supaya akibat jurus terlihat. */
  pop(i, text, kind) { const t = this.round.tops[i], q = this.screen(t.x, floor(Math.hypot(t.x, t.z)) + 0.9, t.z); this.on("tulisan", { ...q, text, kind }); }
  spirit(i, fam) { const m = new SpriteMaterial({ map: this.skins[fam], transparent: true, depthWrite: false, depthTest: false }), s = new Sprite(m); s.renderOrder = 6; this.root.add(s); this.spirits.push({ s, i, t: 0, big: 1 + (this.sides[i].evo ?? 0) * 0.17 }); }
  ring(x, y, z, color, r, grow) { const m = new Mesh(this.ringGeo ??= this.own(new RingGeometry(0.82, 1, 28)), new MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.scale.setScalar(r); this.root.add(m); this.rings.push({ m, t: 0, r, grow }); }
  frame(alpha, dt) {
    if (this.online && this.round) this.round.slip.forEach((s, i) => { this.soft[i].x += s.x; this.soft[i].z += s.z; this.prev[i].x -= s.x; this.prev[i].z -= s.z; s.x = s.z = 0; const f = Math.exp(-dt * 11); this.soft[i].x *= f; this.soft[i].z *= f; });
    const T = this.round?.tops, k = Math.min(1, this.acc * RULE.HZ); this.blobs.begin();
    this.tops.forEach((v, i) => {
      if (v.fly) return v.flyStep(dt, 0); let p, spin = 1; const hand = { x: i ? -3.4 : 3.4, y: 1.75, z: 0 }; if (!T) { p = { ...hand, y: 1.55 + Math.sin(this.time * 2 + i) * 0.03 }; spin = 0.1; }
      else { const t = T[i], q = this.prev[i], x = q.x + (t.x - q.x) * k + this.soft[i].x, z = q.z + (t.z - q.z) * k + this.soft[i].z, r = Math.hypot(x, z), y = floor(Math.min(r, 3.4)); spin = Math.max(0, t.spin / 100); p = { x, y, z, nx: (-x / (r || 1)) * Math.min(1, r / 3) * slope * 2, nz: (-z / (r || 1)) * Math.min(1, r / 3) * slope * 2 }; if (this.phase === "lepas") { const u = 1 - Math.max(0, Math.min(0.75, this.wait)) / 0.75, h = u * u; p = { x: hand.x + (x - hand.x) * u, z: z * u, y: hand.y + (y - hand.y) * h + Math.sin(u * Math.PI) * 0.5 }; spin = 0.3 + u * 0.7; }
        if (this.round.over && (this.phase === "usai" || this.phase === "jeda")) { const how = this.round.over.how; if (i === this.lose && how === "terlempar") { const l = 2.6 - this.wait, o = Math.hypot(t.x, t.z) || 1; p.x = t.x + (t.x / o) * l * 3.4; p.z = t.z + (t.z / o) * l * 3.4; p.y = Math.max(0.05, y + 0.35 + l * 3.6 - l * l * 6.5); } if (i === this.lose) spin = Math.max(0, spin * 0.2 - 0.05); v.tilt = i === this.lose && how !== "terlempar" ? Math.min(0.42, (v.tilt || 0) + dt * 0.5) : 0; } else v.tilt = 0;
        v.ghost(t.ghost > 0); const sh = this.shields[i]; sh.visible = (t.shield > 0 || t.heal > 0 || t.slow > 0) && this.phase === "tarung"; if (sh.visible) { sh.position.set(p.x, p.y + 0.22, p.z); sh.rotation.z += dt * 2.4; sh.scale.setScalar(1.05 + Math.sin(this.time * 9) * 0.05); sh.material.color.set(t.slow > 0 && t.shield <= 0 && t.heal <= 0 ? "#9fe6ff" : FAMILIES[t.q.fam].glow); }
        const L = this.lights[i], heal = t.heal > 0 && this.phase === "tarung"; L.visible = heal; if (heal) { L.position.set(p.x, p.y + 1.6, p.z); L.rotation.y += dt * 3; L.material.opacity = 0.42 * Math.min(1, t.heal * 3, (2 - t.heal) * 6) + Math.sin(this.time * 14) * 0.06; if (Math.random() < dt * 45) this.sparks.burst(p.x + (Math.random() - 0.5), p.y + 0.3, p.z + (Math.random() - 0.5), 1, ["#fff0c2", "#ff5c8a", "#ffc53d"], 2.2); } if (this.healing?.[i] && !heal && t.healed >= 0.5) this.pop(i, `+${Math.round(t.healed)} putaran`, "good"); (this.healing ??= [])[i] = heal;
        if (i === 0) { const h = this.hint, s = this.steer; h.visible = !!s && this.phase === "tarung"; if (h.visible) { h.position.set(p.x, p.y + 0.12, p.z); h.rotation.y = Math.atan2(s.x, s.z); h.scale.setScalar(0.62); h.material.opacity = 0.7; } }
        if (t.dash > 0 && t.boost > 0 && Math.random() < dt * 60) this.sparks.burst(p.x, p.y + 0.2, p.z, 1, [FAMILIES[t.q.fam].color, FAMILIES[t.q.fam].glow], 0.8); }
      v.place(p, spin, dt, i ? -1 : 1, !T); if (p.y < 1.4) this.blobs.add(p.x, Math.min(p.y, floor(Math.hypot(p.x, p.z))), p.z, 0.55);
    });
    this.men.forEach((m, i) => { this.blobs.add(SPOT[i].x, 0.02, SPOT[i].z, 0.42); m.update(dt); }); this.blobs.end(); this.sparks.update(dt); const aiming = this.phase === "bidik" || this.phase === "tunggu"; this.arrow.visible = aiming; if (aiming) { const vx = -1.2, vz = 1.6 + this.aim * 1.1; this.arrow.position.set(2.1, floor(2.1) + 0.25, 0); this.arrow.rotation.y = Math.atan2(vx, vz); this.arrow.scale.setScalar(1 + Math.sin(this.time * 6) * 0.05); this.arrow.material.color.set(FAMILIES[this.sides[0].spec.fam].glow); }
    this.spirits = this.spirits.filter((q) => { q.t += dt; const u = q.t / 1.15, t = T?.[q.i]; if (u >= 1 || !t) { q.s.material.dispose(); q.s.removeFromParent(); return false; } const e = 1 - (1 - Math.min(1, u * 3)) ** 3; q.s.position.set(t.x, floor(Math.hypot(t.x, t.z)) + 0.8 + e * 0.75 * q.big, t.z); q.s.scale.setScalar((0.5 + e * 2.1 + u * 0.25) * q.big); q.s.material.opacity = Math.min(1, (1 - u) * 2.4) * 0.95; return true; });
    this.rings = this.rings.filter((q) => { q.t += dt; const u = q.t / 0.42; if (u >= 1) { q.m.material.dispose(); q.m.removeFromParent(); return false; } q.m.scale.setScalar(q.r + q.grow * q.t); q.m.material.opacity = 0.9 * (1 - u); return true; });
    const f = this.phase === "bidik" || this.phase === "tunggu" ? { x: 1.5, z: 0 } : T ? { x: (T[0].x + T[1].x) * 0.16, z: (T[0].z + T[1].z) * 0.16 } : { x: 0, z: 0 }; this.e.cameras.update({ ...f, y: 0.4, a: 0, v: 0 }, dt);
  }
  screen(x, y, z) { const v = (this.v3 ??= this.e.cameras.camera.position.clone()).set(x, y, z).project(this.e.cameras.camera); return { x: ((v.x + 1) / 2) * this.e.renderer.width, y: ((1 - v.y) / 2) * this.e.renderer.height }; }
  destroy() { for (const q of [...this.spirits.map((s) => s.s), ...this.rings.map((s) => s.m)]) { q.material.dispose(); q.removeFromParent(); } this.men?.forEach((m) => m.destroy()); this.tops?.forEach((t) => t.destroy()); for (const t of this.trash) t.destroy ? t.destroy() : t.dispose?.(); if (this.mat) disposeMaterial(this.mat); this.e.input.root.classList.remove("tunggu"); this.root.clear(); }
}
