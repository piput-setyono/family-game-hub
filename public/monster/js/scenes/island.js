// Pulau pribadi: adegan 3D pertama Tameria. Isinya digambar dari data/island.js.
import { BufferGeometry, SphereGeometry, CircleGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, Scene } from "../../../vendor/three.js";
import { AssetManager } from "../../../js/core/asset-manager.js";
import { ArcadeWorld, newRunner, stepRunner, wrapAngle } from "../../../js/core/arcade-physics.js";
import { savedAvatar } from "../../../js/core/avatar.js";
import { CHARACTER_FILE, Character } from "../../../js/core/character.js";
import { disposeMaterial, paletteMaterial } from "../../../js/core/palette.js";
import { BlobShadows, Sparks, instances, setInstance } from "../../../js/core/scenery.js";
import { addSky } from "./sky.js";
import { Follower, clearPath } from "../entities/follower.js";
import { MonsterView, modelOf } from "../entities/monster-view.js";
import { skillsOf } from "../systems/monster.js";
import { heartLevel, sulk } from "../systems/mood.js";
import { CareActs } from "./care-acts.js";
import { SkillFx } from "../entities/skill-fx.js";
import { SPECIES } from "../data/species.js";
import { FOODS, FRUIT_SPOTS } from "../data/care.js";
import { Training } from "../systems/training.js";
import { AREAS, DOCK, DUMMY, EDGE, PAD, PATHS, PLAZA, RINGSIDE, SEA, START, TOILET, areaAt, buildIsland, height, openSpot } from "../data/island.js";

const NEST = AREAS.find((s) => s.id === "sarang");
const FILES = [CHARACTER_FILE, "environment/taman.glb", "environment/pulau.glb"];
export const VIEWS = {
  belakang: { name: "Dari belakang", mode: "follow", over: { dist: 6, high: 3.1, look: 1.1 } },
  atas: { name: "Dari atas", mode: "iso", over: { dist: 12, high: 17, fov: 42, yaw: Math.PI } },
  mata: { name: "Mata pemain", mode: "follow", over: { dist: 0.02, high: 1.42, look: 1.32, ahead: 3, fov: 68, move: 30, turn: 2.6 } },
};
/** Tombol skill selalu ada di papan kendali, tetapi hanya tampil saat berlatih (kelas "latih"). */
const LAYOUT = { stick: true, look: true, tilt: "stick", buttons: [{ id: "s3", label: "Skill 3", icon: "3", keys: ["Digit4"] }, { id: "s2", label: "Skill 2", icon: "2", keys: ["Digit3"] }, { id: "s1", label: "Skill 1", icon: "1", keys: ["Digit2", "KeyL"] }, { id: "s0", label: "Serang", icon: "0", keys: ["Digit1", "KeyK"], big: true }, { id: "call", label: "Panggil", icon: "📣", keys: ["KeyQ"] }, { id: "pet", label: "Elus", icon: "❤️", keys: ["KeyE"] }, { id: "jump", label: "Lompat", icon: "⬆️", keys: ["Space"], big: true }] };

/** Hewan berkeliaran sampai ROAM meter dari alun-alun. FAR = jauh sehingga bisa dipanggil; sesudah dipanggil ia ikut selama STAY detik. */
const ROAM = 26, FAR = 6, STAY = 45, GATHER = 9;
export class IslandScene {
  constructor(engine, { onArea = () => {}, onTrain = () => {}, onExp = () => {}, onAct = () => {}, onCare = () => {}, onFruit = () => {}, onCall = () => {}, start = START } = {}) { this.e = engine; this.onArea = onArea; this.onTrain = onTrain; this.onExp = onExp; this.start = start; this.onFruit = onFruit; this.onCall = onCall; this.follow = 15; this.gather = 0; this.calling = 0; this.onAct = onAct; this.onCare = onCare; this.fruits = []; this.pals = {}; this.root = new Scene(); this.trash = []; this.time = 0; }
  own(...x) { this.trash.push(...x); return x[0]; }
  async load(progress) {
    const g = await this.e.assets.loadAll(FILES, progress), nature = g[FILES[1]], isle = g[FILES[2]], land = (this.land = buildIsland());
    this.world = new ArcadeWorld({ height, boxes: land.boxes, posts: land.posts, radius: EDGE + 1 }); this.sun = addSky(this.root, (x) => this.own(x));
    const flat = this.own(new MeshLambertMaterial({ vertexColors: true })), seaG = this.own(new CircleGeometry(240, 36)), foamG = this.own(new CircleGeometry(EDGE + 1.6, 56)); seaG.rotateX(-Math.PI / 2); foamG.rotateX(-Math.PI / 2);
    this.sea = new Mesh(seaG, this.own(new MeshLambertMaterial({ color: 0x3fb4e4 }))); this.sea.position.y = SEA; this.foam = new Mesh(foamG, this.own(new MeshLambertMaterial({ color: 0x9fe6f7 }))); this.foam.position.y = SEA + 0.03;
    this.ground = new Mesh(this.terrain(), flat); this.ground.receiveShadow = true; this.root.add(this.sea, this.foam, this.ground);
    this.mat = paletteMaterial(); const add = (m) => (this.root.add(m), this.own(m), m); this.plants = {};
    for (const kind of ["palem", "pohon", "batu", "jamur", "semak", "bunga"]) this.plants[kind] = add(instances(AssetManager.geometry(kind === "palem" ? isle : nature, kind), this.mat, land.plants.filter((p) => p.kind === kind), { cast: kind === "palem" || kind === "pohon" }));
    this.clouds = add(instances(AssetManager.geometry(nature, "awan"), this.mat, Array.from({ length: 8 }, (_, i) => ({ x: Math.cos(i * 0.8) * (34 + (i % 3) * 14), y: 19 + (i % 4) * 3, z: Math.sin(i * 0.8) * (34 + (i % 3) * 14), s: 1.5 + (i % 3) * 0.6, a: i }))));
    this.isle = isle; this.build(isle);
    this.blobs = this.own(new BlobShadows(84)); this.blobs.begin(); for (const p of land.plants) if (["palem", "pohon", "batu"].includes(p.kind)) this.blobs.add(p.x, p.y, p.z, { palem: 0.8, pohon: 1, batu: 0.62 }[p.kind] * p.s); this.fixed = this.blobs.n; this.root.add(this.blobs.mesh);
    this.care = this.own(new CareActs(this, { onAct: this.onAct, onChange: this.onCare })); this.fruitMesh = add(instances(new SphereGeometry(0.2, 10, 8), this.own(new MeshLambertMaterial()), FRUIT_SPOTS.map(([x, z]) => ({ x, y: 0, z, s: 0 })), { dynamic: true })); this.fruitMesh.frustumCulled = false; FRUIT_SPOTS.forEach((_, i) => this.fruitMesh.setColorAt(i, new Color(0xffffff)));
    this.sparks = this.own(new Sparks(36)); this.root.add(this.sparks.mesh); this.fx = this.own(new SkillFx(this.root));
    this.me = new Character(g[FILES[0]], savedAvatar()); this.root.add(this.me.root); this.b = newRunner(this.start.x, this.start.z, this.start.a); this.b.y = this.world.ground(this.b.x, this.b.z).y; this.prev = { ...this.b };
    this.e.input.enabled = true; this.e.input.root.hidden = false; this.e.input.setLayout(LAYOUT); this.setView("belakang"); this.quality(this.e.perf.spec); this.world.step(0);
  }
  /** Alas berwarna (satu draw call) dan bangunan tiap area. */
  build(isle) {
    const G = this.own(new CircleGeometry(PAD, 28)); G.rotateX(-Math.PI / 2); const pads = instances(G, this.own(new MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })), AREAS.map((s) => ({ x: s.x, y: 0.07, z: s.z }))); AREAS.forEach((s, i) => pads.setColorAt(i, new Color(s.color))); pads.receiveShadow = true; this.root.add(this.own(pads));
    this.root.add(new Mesh(this.own(this.paths()), this.own(new MeshLambertMaterial({ color: 0xf6dca6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })))); this.root.children.at(-1).receiveShadow = true;
    this.houses = new Group(); for (const s of AREAS) { const m = new Mesh(AssetManager.geometry(isle, s.id), this.mat); m.position.set(s.x, 0.03, s.z); m.rotation.y = s.a; m.castShadow = true; m.name = s.id; this.houses.add(m); }
    const d = new Mesh(AssetManager.geometry(isle, "dermaga"), this.mat); d.position.set(DOCK.x, 0, DOCK.z); d.rotation.y = Math.PI; this.houses.add(d); const t = new Mesh(AssetManager.geometry(isle, "toilet"), this.mat); t.position.set(TOILET.x, 0.03, TOILET.z); t.rotation.y = TOILET.a; t.castShadow = true; this.houses.add(t); this.root.add(this.houses);
  }
  paths() {
    const pos = [], idx = []; for (const p of PATHS) { const n = Math.ceil((p.to - p.from) / 1.2), o = pos.length / 3; for (let i = 0; i <= n; i++) { const r = p.from + ((p.to - p.from) * i) / n; for (const q of [-p.half, p.half]) { const x = p.x * r + p.z * q, z = p.z * r - p.x * q; pos.push(x, height(x, z) + 0.05, z); } if (i < n) { const k = o + i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } }
    const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  terrain() {
    const R = [0, 1.8, 3.6, PLAZA - 0.5, PLAZA, 7.5, 9.5, 11.5, 13.5, 15.5, 17.5, 19.5, 21.5, 23.5, 25.5, 27.3, 29, 31, 33, 35.5, 39], N = { 48: 64, 64: 80, 88: 112 }[this.e.perf.spec.terrain] ?? 64, pos = [], nor = [], col = [], c = new Color(), e = 0.4;
    const put = (r, t) => { const x = Math.sin(t) * r, z = Math.cos(t) * r; pos.push(x, height(x, z), z); const nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e), l = Math.hypot(nx, 2 * e, nz); nor.push(nx / l, (2 * e) / l, nz / l); c.toArray(col, col.length); };
    const paint = (r, i, k) => { if (r < PLAZA - 0.5) return (k + (i >> 2)) % 2 ? "#ffe9bf" : "#f8d79a"; if (r < PLAZA) return "#ffb087"; if (r > 28) return i % 2 ? "#ffe9b5" : "#ffe2a4"; return ((i >> 1) + k) % 2 ? "#8be086" : "#80d97c"; };
    for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < N; i++) { const a = (i / N) * 2 * Math.PI, b = ((i + 1) / N) * 2 * Math.PI; c.set(paint((R[k] + R[k + 1]) / 2, i, k)); put(R[k], a); put(R[k + 1], a); put(R[k + 1], b); if (k) { put(R[k], a); put(R[k + 1], b); put(R[k], b); } }
    const g = new BufferGeometry(); for (const [n, v] of [["position", pos], ["normal", nor], ["color", col]]) g.setAttribute(n, new Float32BufferAttribute(v, 3)); this.groundGeo?.dispose(); return (this.groundGeo = g);
  }
  quality(q) {
    this.ground.geometry = this.terrain(); this.e.cameras.resize(this.e.renderer.width, this.e.renderer.height, q.far * 1.6); this.root.fog.near = q.far * 0.42; this.root.fog.far = q.far; this.sun.castShadow = q.shadows; this.me.shadows(q.shadows); for (const p of Object.values(this.pals)) p.view.shadows(q.shadows);
    for (const k of ["semak", "bunga"]) if (this.plants[k]) this.plants[k].count = Math.round(this.land.plants.filter((p) => p.kind === k).length * q.density); this.root.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
  }
  setView(id) { this.view = Object.hasOwn(VIEWS, id) ? id : "belakang"; const v = VIEWS[this.view]; this.e.cameras.set(v.mode, v.over); this.me.root.visible = this.training || this.view !== "mata"; }

  /** Memasang monster milik pemain. Dipanggil lagi setiap datanya berubah. */
  async setMonsters(save) {
    this.save = save;
    if (save.main) { this.train ? this.train.set(save.main) : (this.train = new Training(save.main)); skillsOf(save.main).forEach((s, i) => { this.e.input.setButton(`s${i}`, { icon: s.icon, label: s.name }); this.e.input.root.querySelector(`[data-key="s${i}"]`)?.classList.toggle("shut", !s.open); }); }
    const want = { main: save.main, ...Object.fromEntries(Object.entries(save.forest).filter(([, m]) => m.st !== "egg").sort(([i, a], [j, b]) => (b.st !== "owned" || j === this.newborn) - (a.st !== "owned" || i === this.newborn)).slice(0, 5)) }; this.setEgg(Object.values(save.forest).find((m) => m.st === "egg") ?? null); this.setPoop(save.main.fe?.po ?? null);
    for (const [slot, m] of Object.entries(want)) {
      const file = modelOf(m), old = this.pals[slot]; if (old?.id === m.id && old.file === file) { old.view.dress(m); if (slot === "main") old.view.setHat(save.so?.hat); continue; }
      const g = await this.e.assets.load(file), last = old && { ...old.f.b }; if (!this.root.parent && !this.me) return; this.drop(slot); const view = new MonsterView(g, m), home = AREAS.find((s) => s.id === "panggung"), at = slot === this.newborn ? { x: NEST.x + Math.sin(NEST.a) * 2.5, z: NEST.z + Math.cos(NEST.a) * 2.5, a: NEST.a } : slot === "main" && last ? last : slot === "main" ? { x: this.b.x + 1.4, z: this.b.z, a: this.b.a } : { x: home.x + Math.sin(home.a) * 2.6, z: home.z + Math.cos(home.a) * 2.6, a: home.a };
      this.pals[slot] = { id: m.id, file, view, home: { x: home.x + Math.sin(home.a) * 2.2, z: home.z + Math.cos(home.a) * 2.2 }, f: new Follower(at.x, at.z, at.a, this.world) }; view.shadows(this.e.perf.spec.shadows); if (slot === "main") view.setHat(save.so?.hat); this.root.add(view.root);
    }
    for (const slot of Object.keys(this.pals)) if (!want[slot]) this.drop(slot);
  }
  /** Telur di sarang; warnanya memberi petunjuk tentang isinya. */
  setEgg(m) {
    if ((this.eggSp ?? null) === (m?.sp ?? null) || !this.isle) return; this.eggSp = m?.sp ?? null; if (this.egg) { this.egg.removeFromParent(); disposeMaterial(this.egg.material); this.egg = null; } if (!m) return;
    this.egg = new Mesh(AssetManager.geometry(this.isle, "telur"), paletteMaterial(SPECIES[m.sp].colors)); this.egg.position.set(NEST.x, 0.3, NEST.z); this.egg.castShadow = this.e.perf.spec.shadows; this.root.add(this.egg);
  }
  /** Panah yang melompat-lompat di atas tempat tujuan. */
  setMark(at) { if (!at) { if (this.mark) this.mark.visible = false; return; } if (!this.mark) { const G = this.own(new SphereGeometry(0.6, 4, 2)); G.scale(1, 1.5, 1); this.mark = new Mesh(G, this.own(new MeshBasicMaterial({ color: 0xffd23f }))); this.root.add(this.mark); } this.mark.visible = true; this.mark.at = at; }
  setPoop(po) {
    this.poops ??= []; const list = (this.isle && po) || []; while (this.poops.length > list.length) this.poops.pop().removeFromParent(); this.dirt ??= { id: "kotoran", name: "Ups!", icon: "💩", note: "Bersihkan supaya pulaunya wangi lagi." };
    list.forEach((p, i) => { const n = (this.poops[i] ??= new Mesh(AssetManager.geometry(this.isle, "kotoran"), this.mat)); n.position.set(p.x, height(p.x, p.z), p.z); n.rotation.y = Math.atan2(-p.x, 20 - p.z); this.root.add(n); });
  }
  get poop() { return this.poops?.[0] ?? null; }
  /** Nomor kotoran terdekat yang terjangkau, atau -1. */
  poopNear(b = this.b) { let best = -1, far = 1.7; this.poops?.forEach((n, i) => { const d = Math.hypot(n.position.x - b.x, n.position.z - b.z); if (d < far) { far = d; best = i; } }); return best; }
  /** Yang paling dekat dengan pemain didahulukan: kotoran, teman hutan, lalu tempat. */
  nearby(b) {
    if (this.poopNear(b) >= 0) return this.dirt; const mate = this.peers?.near(b, this.area); if (mate) return mate; const at = areaAt(b.x, b.z); if (at && at.id !== "panggung" && at.id !== "sarang") return at; let best = null, far = 2;
    for (const [slot, p] of Object.entries(this.pals)) { const d = slot === "main" ? 9 : Math.hypot(p.f.b.x - b.x, p.f.b.z - b.z) - (this.area === p.near ? 0.7 : 0); if (d < far) { far = d; best = p; p.near ??= { id: "teman", slot, place: null }; } } if (best) best.near.place = at; return at?.id === "sarang" && this.egg ? at : best?.near ?? at;
  }
  /** Kamera mendekat ke sarang selama telur diketuk. */
  nesting(on) { this.atNest = on; this.e.input.enabled = !on; this.e.input.root.hidden = on; if (on) { this.wide = innerWidth > innerHeight; this.e.cameras.set("iso", { dist: this.wide ? 4.4 : 5.6, high: 2.2, look: 0.75, fov: 42, move: 5, yaw: NEST.a + Math.PI - 0.35 }); } else this.setView(this.view); this.me.root.visible = !on && this.view !== "mata"; }
  tapEgg(n) { this.rock = 0.45; const c = SPECIES[this.eggSp].colors; this.sparks.burst(NEST.x, 0.95, NEST.z, 5 + n * 3, [c.shirt, c.accent, "#ffffff"], 1.6 + n * 0.4); this.e.audio.play("tap"); navigator.vibrate?.(20); }
  born(slot) { this.newborn = slot; const c = SPECIES[this.eggSp].colors; this.sparks.burst(NEST.x, 0.9, NEST.z, 36, [c.shirt, c.accent, "#ffd23f", "#ffffff"], 4.6); this.e.audio.play("mission"); }
  /** list: buah yang masih ada, dari systems/care.js. */
  setFruits(list) { this.fruits = list; for (const f of list) this.fruitMesh.setColorAt(f.i, new Color(FOODS[f.food].color)); this.fruitMesh.instanceColor.needsUpdate = true; }
  drop(slot) { const p = this.pals[slot]; if (p) { p.view.destroy(); delete this.pals[slot]; } }
  /** Kamera mengitari hewan utama, untuk memilih gender dan nama. */
  showcase(on, wide = innerWidth > innerHeight) { this.posing = on; this.e.input.enabled = !on; this.e.input.root.hidden = on; this.me.root.visible = !on && this.view !== "mata"; if (on) { const f = this.pals.main.f; Object.assign(f.b, { x: 0, z: 16, y: 0, a: 0 }); f.prev = { ...f.b }; this.e.cameras.set("orbit", { dist: wide ? 3.6 : 4.6, high: 1.3, look: 0.62, swing: 0.7 }); this.e.cameras.shift(wide ? 0.2 : 0, wide ? 0 : 0.2); } else this.setView(this.view); }
  /** Evolusi: cahaya membesar menutupi monster, lalu bentuk barunya muncul saat bloom() dipanggil. */
  evolving(on) { if (on) { this.showcase(true); this.e.cameras.shift(0, 0); this.e.cameras.set("orbit", { dist: innerWidth > innerHeight ? 5 : 6.6, high: 1.7, look: 0.95, swing: 0.7 }); this.glow = new Mesh(new SphereGeometry(1, 24, 16), new MeshBasicMaterial({ color: 0xfff1b8, transparent: true, opacity: 0, depthWrite: false })); this.glow.t = 0; this.root.add(this.glow); this.pals.main.view.once("skill", 2); } else { this.dim(); this.showcase(false); } }
  dim() { this.glow?.removeFromParent(); this.glow?.geometry.dispose(); this.glow?.material.dispose(); this.glow = null; }
  bloom(m) { const c = SPECIES[m.sp].colors, b = this.pals.main.f.b; this.glow.t = 2; this.pals.main.view.once("victory", 3); for (const [n, v] of [[30, 4.6], [24, 2.6]]) this.sparks.burst(b.x, b.y + 1, b.z, n, [c.accent, "#ffd23f", "#ffffff"], v); this.e.audio.play("mission"); }
  frameGlow(dt) { const g = this.glow, b = this.pals.main?.f.b; if (!g || !b) return; const was = g.t; g.t = Math.min(g.t + dt, was < 2 ? 1.99 : 9); const k = Math.min(1, g.t / 1.9), out = Math.max(0, g.t - 2); g.position.set(b.x, b.y + 0.85, b.z); g.scale.setScalar(was < 2 ? 0.25 + k * k * 1.35 : 1.6 + out * 1.6); g.material.opacity = was < 2 ? 0.25 + 0.73 * k : Math.max(0, 0.98 - out * 1.5); if (was < 2 && Math.random() < dt * 22) { const a = Math.random() * 6.28; this.sparks.burst(b.x + Math.sin(a) * 1.3, b.y + Math.random() * 1.6, b.z + Math.cos(a) * 1.3, 2, ["#ffd23f", "#ffffff"], 0.9); } }
  cheer(big = true) { const p = this.pals.main; if (!p) return; p.view.once(big ? "victory" : "happy", 2); this.sparks.burst(p.f.b.x, p.f.b.y + 0.9, p.f.b.z, 18); }
  /** Titik dunia menjadi posisi layar (piksel), untuk angka kerusakan dan batang HP. */
  screen(x, y, z) { const v = (this.v3 ??= this.e.cameras.camera.position.clone()).set(x, y, z).project(this.e.cameras.camera); return v.z > 1 ? null : { x: ((v.x + 1) / 2) * this.e.renderer.width, y: ((1 - v.y) / 2) * this.e.renderer.height }; }
  love(dt, p) { if ((this.shine = (this.shine ?? 0) + dt) > 2.2) { this.shine = 0; this.sparks.burst(p.f.b.x, p.f.b.y + 1, p.f.b.z, 5, ["#ff9fb6", "#ffd23f"], 1.1); } }
  stepPals(dt) {
    const b = this.b, p = this.pals.main;
    if (p) {
      // Berlatih dimulai saat pemain berhenti di Area Latihan, dan selesai begitu joystick digerakkan: arah joystick tidak pernah berubah di tengah jalan.
      const mv = this.e.input.move(), still = Math.hypot(mv.x, mv.y) < 0.25; if (this.care.kind) this.care.step(dt, p, !still); this.follow = Math.max(0, this.follow - dt); this.gather = Math.max(0, this.gather - dt); this.keys(p); if (this.e.input.take("call")) this.call(); const training = !this.posing && !this.care.kind && this.area?.id === "latihan" && still && (this.training || b.v < 0.5); if (training !== !!this.training) { this.training = training; if (training) this.e.cameras.set("iso", { dist: 5.9, high: 2.9, look: 1.15, fov: 46, move: 5, yaw: DUMMY.a + 1.25 + Math.PI }); else this.setView(this.view); this.e.input.root.classList.toggle("latih", training); this.onTrain(training ? this.train : null); if (!training) this.e.input.queue.clear(); }
      if (training) { p.near = p.f.toward(RINGSIDE.x, RINGSIDE.z, dt, { gap: 0.3, face: RINGSIDE.a, warp: 30 }); skillsOf(this.save.main).forEach((s, i) => { if (this.e.input.take(`s${i}`)) this.strike(s, p); }); }
      else if (this.care.kind) { /* bergerak menurut aktivitasnya */ } else if (this.petting > 0) { this.petting -= dt; p.f.toward(b.x, b.z, dt, { gap: 1, face: Math.atan2(b.x - p.f.b.x, b.z - p.f.b.z) }); if (this.petting <= 0) { p.view.once("happy", 1); b.a = Math.atan2(p.f.b.x - b.x, p.f.b.z - b.z); this.onAct("pet"); } }
      else if (this.posing) p.f.toward(0, 16, dt); else if (this.atNest) p.f.toward(NEST.x + Math.sin(NEST.a + 2.5) * 2.7, NEST.z + Math.cos(NEST.a + 2.5) * 2.7, dt, { gap: 0.4, face: NEST.a, warp: 1.5 }); else if (this.calling > 0) { // berlari ke pemain; bila tersangkut terlalu lama, muncul di dekatnya
        this.calling -= dt; p.f.mood = "idle"; const near = p.f.toward(b.x, b.z, dt, { gap: 1.7, speed: 1.15, warp: this.calling < 0.1 ? 3 : 90 }); if (near) { this.calling = 0; p.view.once("happy", 2); this.sparks.burst(p.f.b.x, p.f.b.y + 1, p.f.b.z, 9, ["#ff9fb6", "#ffd23f", "#ffffff"], 1.8); this.e.audio.play("gem"); }
      } else if (this.free) { p.f.roam(ROAM, dt, Math.random, false); if (this.save && heartLevel(this.save.main).id === "sayang") this.love(dt, p); } else { p.f.mood = "idle"; // makin jengkel makin jauh dan lambat mengikuti; yang jengkel berdiri membelakangi pemain
        const n = this.save ? sulk(this.save.main) : 0, side = b.a + 2.5 - n * 0.3, d = 1.5 + n * 0.55; p.f.toward(b.x + Math.sin(side) * d, b.z + Math.cos(side) * d, dt, { gap: 0.55 + n * 0.3, speed: 1 - n * 0.08, ...(n > 1 ? { face: Math.atan2(p.f.b.x - b.x, p.f.b.z - b.z) } : {}) });
        if (this.save && heartLevel(this.save.main).id === "sayang") this.love(dt, p);
      }
      if (this.e.input.take("pet") && !this.care.kind && !(this.petting > 0)) { if (this.gapTo(p) > FAR) this.call(); else { this.petting = 0.7; this.follow = Math.max(this.follow, 12); this.calling = 0; } }
      for (const ev of this.train.step(dt)) this.trained(ev, p);
    }
    for (const [slot, q] of Object.entries(this.pals)) if (slot !== "main") { const m = this.save?.forest[slot]; if (m?.st === "breeding") { const k = Object.keys(this.save.forest).filter((s) => this.save.forest[s].st === "breeding").indexOf(slot) ? 1 : -1, t = NEST.a + k * 1.05; q.f.mood = this.time % 24 > 15 ? "sleep" : "idle"; q.f.toward(NEST.x + Math.sin(t) * 2.35, NEST.z + Math.cos(t) * 2.35, dt, { gap: 0.4, face: t + Math.PI, warp: 40, speed: 0.6 }); } else if (this.area?.slot === slot) { q.f.mood = "idle"; q.f.toward(q.f.b.x, q.f.b.z, dt, { face: Math.atan2(b.x - q.f.b.x, b.z - q.f.b.z) }); } else if (this.atNest) { q.f.mood = "idle"; q.f.toward(q.f.b.x, q.f.b.z, dt, { face: NEST.a }); } else if (this.gather > 0) { const i = Object.keys(this.pals).indexOf(slot), t = b.a + ([0, -1.5, 1.5, -0.8, 0.8, 0][i] ?? 0); q.f.mood = "idle"; q.f.toward(b.x + Math.sin(t) * 2.8, b.z + Math.cos(t) * 2.8, dt, { gap: 0.6, warp: 90, face: Math.atan2(b.x - q.f.b.x, b.z - q.f.b.z) }); } else q.f.roam(ROAM, dt, Math.random, true, openSpot); }
  }
  /** Bebas berkeliaran hanya di pulau sendiri, selama tidak baru dipanggil. */
  get free() { return !this.visit && !(this.follow > 0) && !(this.calling > 0); }
  gapTo(p) { return Math.hypot(p.f.b.x - this.b.x, p.f.b.z - this.b.z); }
  /** Memanggil semua hewan: yang utama ikut berjalan bersama pemain, teman hutan berkumpul sebentar. */
  call() {
    const p = this.pals.main; if (!p || this.visit || this.posing || this.atNest || this.training || this.care.still || this.care.kind === "play") return; const woke = this.care.kind === "rest"; if (woke) this.care.stop();
    for (const q of Object.values(this.pals)) { q.f.goal = null; q.f.mood = "idle"; } this.calling = 14; this.gather = GATHER; this.follow = STAY; const b = this.b; for (const k of [0, 1]) this.sparks.burst(b.x, b.y + 1.7, b.z, 7, ["#ffd23f", "#ffffff"], 1.6 + k); this.onCall(woke);
  }
  /** Tombol Elus saat hewan utama dekat; tombol Panggil saat ada yang jauh atau sedang tidur. */
  keys(p) {
    const away = this.gapTo(p) > FAR, asleep = this.care.kind === "rest", others = Object.entries(this.pals).some(([k, q]) => k !== "main" && this.save?.forest[k]?.st !== "breeding" && this.gapTo(q) > FAR + 3), pet = !away && !asleep, call = !this.visit && !(this.calling > 0) && (away || asleep || others), now = `${pet}${call}`; if (now === this.shown) return; this.shown = now;
    for (const [id, on] of [["pet", pet], ["call", call]]) this.e.input.root.querySelector(`[data-key="${id}"]`)?.classList.toggle("shut", !on);
  }
  strike(s, p) { const why = p.near ? this.train.why(s.id) : "jalan"; if (why) { this.onTrain(this.train, { why, skill: s }); return; } this.train.use(s.id); this.fx.start(s, p.f.b, DUMMY); p.view.once(s.clip); this.e.audio.play(s.kind === "hit" ? "whoosh" : "spring"); }
  trained(ev, p) {
    const x = DUMMY.x, z = DUMMY.z, c = p.f.b;
    if (ev.skill) this.fx.land(ev.skill, c, DUMMY); if (ev.guard) { this.sparks.burst(c.x, c.y + 0.6, c.z, 14, ["#ffd23f", "#ffffff"], 2); this.e.audio.play("gem"); }
    if (ev.hit) { this.sparks.burst(x + Math.sin(DUMMY.a) * 0.4, 1.1, z + Math.cos(DUMMY.a) * 0.4, ev.skill.kind === "area" ? 26 : 10, ["#ff4d2e", "#ffc93c", "#ffffff"], ev.skill.kind === "area" ? 4.2 : 3); this.shakeDummy = 0.35; this.e.audio.play("hit"); if (ev.skill.power > 2) this.e.cameras.shake(0.18); }
    if (ev.ko) this.onExp(ev.exp); if (ev.up) this.e.audio.play("land"); this.onTrain(this.training ? this.train : null, ev);
  }
  framePals(alpha, dt) {
    for (const p of Object.values(this.pals)) { const q = p.f.prev, b = p.f.b, L = (k) => q[k] + (b[k] - q[k]) * alpha, a = q.a + wrapAngle(b.a - q.a) * alpha; p.view.root.position.set(L("x"), L("y"), L("z")); p.view.root.rotation.y = a; p.view.pose(b.v, b.onGround, p === this.pals.main ? this.care.mood() ?? (this.care.kind || this.training ? "idle" : p.f.mood) : p.f.mood); p.view.update(dt); this.blobs.add(L("x"), this.world.ground(b.x, b.z, b.y + 0.1).y, L("z"), 0.36); }
    const d = this.houses.getObjectByName("latihan"); this.shakeDummy = Math.max(0, (this.shakeDummy ?? 0) - dt); d.rotation.z = Math.sin(this.shakeDummy * 60) * this.shakeDummy * 0.16;
  }

  step(dt) {
    const { input, cameras, audio } = this.e, b = this.b, mv = input.move(), w = cameras.toWorld(mv.x, mv.y); this.prev = { x: b.x, y: b.y, z: b.z, a: b.a }; this.world.step(dt); this.time += dt;
    stepRunner(b, { x: w.x, z: w.z, jump: input.take("jump"), slide: false }, this.world, dt);
    this.peers?.step(dt); this.stepPals(dt); for (const ev of b.ev) { audio.play(ev); if (ev === "land") this.sparks.burst(b.x, b.y + 0.1, b.z, 5, ["#ffffff", "#ffe9b8"], 1.4); }
    for (const f of this.fruits) if (Math.hypot(f.x - b.x, f.z - b.z) < 1.1) { this.sparks.burst(f.x, 0.6, f.z, 10, [FOODS[f.food].color, "#ffffff"], 2.4); this.fruits = this.fruits.filter((x) => x !== f); this.onFruit(f); break; }
    const now = this.nearby(b); if (now !== this.area) { this.area = now; this.onArea(now); }
  }
  frame(alpha, dt) {
    const p = this.prev, b = this.b, L = (k) => p[k] + (b[k] - p[k]) * alpha, a = p.a + wrapAngle(b.a - p.a) * alpha, x = L("x"), y = L("y"), z = L("z"), { cameras, input } = this.e;
    this.me.root.position.set(x, y, z); this.me.root.rotation.y = a; this.me.pose(b); this.me.update(dt); this.clouds.rotation.y += dt * 0.006; const s = 1 + Math.sin(this.time * 0.9) * 0.012; this.foam.scale.set(s, 1, s);
    const g = this.world.ground(x, z, y + 0.1).y, up = Math.max(0, y - g); this.blobs.begin(this.fixed); if (this.view !== "mata") this.blobs.add(x, g, z, 0.38 * (1 - Math.min(0.9, up / 8))); this.framePals(alpha, dt); this.peers?.frame(alpha, dt); this.blobs.end(); FRUIT_SPOTS.forEach(([fx, fz], i) => { const on = this.fruits.some((f) => f.i === i); setInstance(this.fruitMesh, i, { x: fx, y: height(fx, fz) + 0.45 + Math.sin(this.time * 2.2 + i) * 0.08, z: fz, s: on ? 1 : 0, a: this.time }); }); this.fruitMesh.instanceMatrix.needsUpdate = true; this.frameGlow(dt); this.sparks.update(dt); this.fx.update(dt, this.e.cameras.camera);
    if (this.egg) { this.rock = Math.max(0, (this.rock ?? 0) - dt); const w = this.rock ? Math.sin(this.rock * 48) * this.rock * 0.5 : this.eggReady ? Math.max(0, Math.sin(this.time * 1.7)) ** 6 * Math.sin(this.time * 38) * 0.09 : 0; this.egg.rotation.set(0, 0.6, w); }
    const f = this.pals.main?.f.b, m = (this.posing && f) || (this.atNest && { x: NEST.x + Math.sin(NEST.a) * (this.newborn && !this.egg ? 2.5 : 0), y: 0, z: NEST.z + Math.cos(NEST.a) * (this.newborn && !this.egg ? 2.5 : 0), a: 0 }) || (this.training && { x: (f.x + DUMMY.x) / 2, y: 0, z: (f.z + DUMMY.z) / 2, a: 0 }) || this.care.focus(); cameras.drag(input.takeLook()); cameras.update(m ? { x: m.x, y: m.y, z: m.z, a: m.a, v: 0 } : { x, y, z, a, v: b.v }, dt, m || this.view !== "belakang" ? null : height);
    this.peek(x, z); if (this.sun.castShadow) { this.sun.position.set(x + 9, y + 22, z + 7); this.sun.target.position.set(x, y, z); }
    if (this.mark?.visible) { const q = this.mark.at; this.mark.position.set(q.x, height(q.x, q.z) + 2.7 + Math.abs(Math.sin(this.time * 4)) * 0.5, q.z); this.mark.rotation.y = this.time * 2; }
    this.after?.();
  }
  /** Rumah disembunyikan selama menutupi pandangan kamera ke pemain. */
  peek(x, z) { const h = this.houses.getObjectByName("rumah"), c = this.e.cameras.camera.position, near = (r) => !clearPath([{ x: h.position.x, z: h.position.z, r }], c.x, c.z, x, z, 0); h.visible = this.view === "atas" || this.care.still || this.posing || c.y > 6 || !(Math.hypot(c.x - h.position.x, c.z - h.position.z) < 3.4 || near(1.9)); }
  destroy() { this.peers?.destroy(); this.peers = null; this.dim(); if (this.egg) disposeMaterial(this.egg.material); this.egg = null; for (const s of Object.keys(this.pals)) this.drop(s); this.me?.destroy(); this.me = null; for (const t of this.trash) t.destroy ? t.destroy() : t.dispose?.(); this.groundGeo?.dispose(); if (this.mat) disposeMaterial(this.mat); this.e.input.root.className = "pad3d"; this.root.clear(); }
}
