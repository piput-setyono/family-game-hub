// Menjelajah Hutan Hijau dan empat tempat lain: menemukan monster atau Penjaga, dan memungut barang. Isinya dari data/zones.js dan systems/zones.js.
import { BufferGeometry, CircleGeometry, Color, Float32BufferAttribute, Mesh, MeshLambertMaterial, SphereGeometry } from "../../../vendor/three.js";
import { AssetManager } from "../../../js/core/asset-manager.js";
import { ArcadeWorld, newRunner, stepRunner, wrapAngle } from "../../../js/core/arcade-physics.js";
import { savedAvatar } from "../../../js/core/avatar.js";
import { CHARACTER_FILE, Character } from "../../../js/core/character.js";
import { paletteMaterial } from "../../../js/core/palette.js";
import { BlobShadows, Sparks, instances, setInstance } from "../../../js/core/scenery.js";
import { TALL } from "../data/land.js";
import { ZONES } from "../data/zones.js";
import { MonsterView, modelOf } from "../entities/monster-view.js";
import { Wild } from "../entities/wild.js";
import { itemOf } from "../systems/forest.js";
import { IslandScene } from "./island.js";
import { addSky } from "./sky.js";

const FILES = [CHARACTER_FILE, "environment/taman.glb", "environment/hutan.glb"], NEAR = 2.9, HOLD = 3.9, ZONE_FILE = "environment/zona.glb", KINDS = ["pohon", "cemara", "batu", "jamur", "semak", "bunga", "awan"], WOODS = ["batang", "kristal", "teratai"], CAST = ["pohon", "cemara", "batang", "kristal", "stalagmit", "kering", "pilar"], BLOB = { pohon: 1, cemara: 0.85, batu: 0.62, stalagmit: 0.8, batulava: 0.8, kering: 0.45, pilar: 0.75 };
const LAYOUT = { stick: true, look: true, tilt: "stick", buttons: [{ id: "jump", label: "Lompat", icon: "⬆️", keys: ["Space"], big: true }] };

export class ForestScene extends IslandScene {
  constructor(engine, { onArea, onLoot = () => {}, onPlace = () => {}, onScared = () => {}, zone = "hutan", start = ZONES[zone].START } = {}) { super(engine, { onArea, start }); this.zone = zone; this.map = ZONES[zone]; this.onLoot = onLoot; this.onPlace = onPlace; this.onScared = onScared; this.wilds = new Map(); this.loot = []; this.care = { kind: null, still: false, stop() {}, focus: () => null }; this.wild = true; }
  async load(progress) {
    const M = this.map, { EDGE, EXIT, GIANT, LOOT_SPOTS, POND, height, theme } = M, files = this.zone === "hutan" ? FILES : [...FILES, ZONE_FILE], g = await this.e.assets.loadAll(files, progress), nature = g[FILES[1]], woods = g[FILES[2]], zona = g[ZONE_FILE], land = (this.land = M.build()), from = (kind) => (KINDS.includes(kind) ? nature : WOODS.includes(kind) || kind === "raksasa" ? woods : zona);
    this.world = new ArcadeWorld({ height, posts: land.posts, radius: EDGE }); this.sun = addSky(this.root, (x) => this.own(x), theme); this.mat = paletteMaterial(theme.plants); if (theme.glow) { this.shine = this.own(paletteMaterial(theme.plants)); this.shine.emissive.set(0xffffff); this.shine.emissiveMap = this.shine.map; this.shine.emissiveIntensity = 0.55; } const add = (m) => (this.root.add(m), this.own(m), m); this.plants = {};
    this.ground = new Mesh(this.terrain(), this.own(new MeshLambertMaterial({ vertexColors: true }))); this.ground.receiveShadow = true; this.root.add(this.ground);
    const path = new Mesh(this.own(this.trails()), this.own(new MeshLambertMaterial({ color: theme.path, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }))), pondG = this.own(new CircleGeometry(POND.r + 0.6, 40)); path.receiveShadow = true; pondG.rotateX(-Math.PI / 2); const pond = new Mesh(pondG, this.own(new MeshLambertMaterial(theme.hot ? { color: theme.water, emissive: 0xff4a00, emissiveIntensity: 0.6 } : { color: theme.water, transparent: true, opacity: 0.82 }))); pond.position.set(POND.x, POND.level, POND.z); this.root.add(path, pond);
    for (const kind of new Set(land.plants.map((p) => p.kind))) this.plants[kind] = add(instances(AssetManager.geometry(from(kind), kind), theme.glow?.includes(kind) ? this.shine : this.mat, land.plants.filter((p) => p.kind === kind), { cast: CAST.includes(kind) }));
    for (const [name, x, y, z, a] of [[GIANT.model, GIANT.x, 0, GIANT.z, 0], ["gapura", 0, 0, 26.4, 0], ["perahu", EXIT.x, -0.05, EXIT.z + 1.8, 1.9]]) { const m = new Mesh(AssetManager.geometry(["gapura", "perahu"].includes(name) ? woods : from(name), name), name === "menara" ? this.shine : this.mat); m.position.set(x, y, z); m.rotation.y = a; m.castShadow = true; this.root.add(m); }
    this.blobs = this.own(new BlobShadows(150)); this.blobs.begin(); for (const p of land.plants) if (BLOB[p.kind] && Math.hypot(p.x, p.z) < EDGE + 1) this.blobs.add(p.x, p.y, p.z, BLOB[p.kind] * p.s); this.fixed = this.blobs.n; this.root.add(this.blobs.mesh);
    this.lootMesh = add(instances(new SphereGeometry(0.26, 12, 9), this.own(new MeshLambertMaterial({ transparent: true, opacity: 0.88 })), LOOT_SPOTS.map(([x, z]) => ({ x, y: 0, z, s: 0 })), { dynamic: true })); this.lootMesh.frustumCulled = false; LOOT_SPOTS.forEach((_, i) => this.lootMesh.setColorAt(i, new Color(0xffffff)));
    this.tall = TALL.filter((k) => this.plants[k]).flatMap((kind) => land.plants.filter((p) => p.kind === kind).map((p, i) => ({ ...p, i, mesh: this.plants[kind], k: 1 }))).filter((p) => Math.hypot(p.x, p.z) < EDGE + 2);
    this.sparks = this.own(new Sparks(36)); this.root.add(this.sparks.mesh); this.me = new Character(g[FILES[0]], savedAvatar()); this.root.add(this.me.root); this.b = newRunner(this.start.x, this.start.z, this.start.a); this.world.push(this.b, 0.5); this.b.y = this.world.ground(this.b.x, this.b.z).y; this.prev = { ...this.b };
    this.e.input.enabled = true; this.e.input.root.hidden = false; this.e.input.root.className = "pad3d"; this.e.input.setLayout(LAYOUT); this.setView("belakang"); this.quality(this.e.perf.spec);
  }
  terrain() {
    const { POND, habitatAt, height, EDGE, theme: T } = this.map, R = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36.5, 39.5, 43, 48], N = { 48: 72, 64: 88, 88: 112 }[this.e.perf.spec.terrain] ?? 72, pos = [], nor = [], col = [], c = new Color(), e = 0.4;
    const paint = (x, z, i, k) => { const p = Math.hypot(x - POND.x, z - POND.z); if (p < POND.r + 0.9) return T.shore; const odd = ((i >> 1) + k) % 2 ? 0 : 1; if (T.edge && Math.hypot(x, z) > EDGE + 1.5) return T.edge; return (T.spot[habitatAt(x, z)?.id] ?? T.ground)[odd]; };
    const put = (r, t) => { const x = Math.sin(t) * r, z = Math.cos(t) * r; pos.push(x, height(x, z), z); const nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e), l = Math.hypot(nx, 2 * e, nz); nor.push(nx / l, (2 * e) / l, nz / l); c.toArray(col, col.length); };
    for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < N; i++) { const a = (i / N) * 2 * Math.PI, b = ((i + 1) / N) * 2 * Math.PI, m = (R[k] + R[k + 1]) / 2, t = (a + b) / 2; c.set(paint(Math.sin(t) * m, Math.cos(t) * m, i, k)); put(R[k], a); put(R[k + 1], a); put(R[k + 1], b); if (k) { put(R[k], a); put(R[k + 1], b); put(R[k], b); } }
    const g = new BufferGeometry(); for (const [n, v] of [["position", pos], ["normal", nor], ["color", col]]) g.setAttribute(n, new Float32BufferAttribute(v, 3)); this.groundGeo?.dispose(); return (this.groundGeo = g);
  }
  /** Jalan setapak: pita yang dihaluskan di tikungan dan mengikuti tanah. */
  trails() {
    const { TRAILS, height } = this.map, pos = [], idx = []; for (const line of TRAILS) {
      const pts = []; line.forEach((p, i) => { if (!i) return; const [ax, az] = line[i - 1], n = Math.ceil(Math.hypot(p[0] - ax, p[1] - az) / 0.9); for (let k = 0; k < n; k++) pts.push([ax + ((p[0] - ax) * k) / n, az + ((p[1] - az) * k) / n]); }); pts.push(line.at(-1)); for (let r = 0; r < 4; r++) for (let i = 1; i < pts.length - 1; i++) pts[i] = [(pts[i - 1][0] + pts[i][0] * 2 + pts[i + 1][0]) / 4, (pts[i - 1][1] + pts[i][1] * 2 + pts[i + 1][1]) / 4];
      const o = pos.length / 3; pts.forEach(([x, z], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l; for (const q of [-0.85, 0.85]) { const u = x + nx * q, v = z + nz * q; pos.push(u, height(u, v) + 0.06, v); } if (i < pts.length - 1) { const k = o + i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }); }
    const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  quality(q) { super.quality(q); for (const w of this.wilds.values()) w.view.shadows(q.shadows); }
  /** Hanya hewan utama yang ikut menjelajah; pendamping muncul saat bertarung. */
  setMonsters(save) { return super.setMonsters({ ...save, forest: {} }); }
  /** list dari wildNow(): yang sudah ada tetap di tempatnya, yang hilang dihapus. */
  async setWild({ s, list }) {
    const want = new Map(list.map((w) => [`${s}-${w.i}`, w])); for (const [k, w] of this.wilds) if (!want.has(k)) { w.view.destroy(); this.wilds.delete(k); }
    await Promise.all([...want].map(async ([k, w]) => { if (this.wilds.has(k)) return; const g = await this.e.assets.load(modelOf(w.m)); if (!this.me || this.wilds.has(k)) return; const view = new MonsterView(g, w.m), f = new Wild(w, this.world); view.shadows(this.e.perf.spec.shadows); this.root.add(view.root); this.wilds.set(k, { ...w, view, f }); }));
  }
  /** Bintang Jatuh yang belum diambil: [{ i, x, z }]. */
  setStars(list) {
    if (!this.starMesh && list.length) { const G = new SphereGeometry(0.34, 5, 2); this.starMesh = this.own(instances(G, this.own(new MeshLambertMaterial({ color: 0xffd23f, emissive: 0xffa800, emissiveIntensity: 0.75 })), Array.from({ length: 12 }, () => ({ x: 0, y: 0, z: 0, s: 0 })), { dynamic: true })); this.own(G); this.starMesh.frustumCulled = false; this.root.add(this.starMesh); } this.stars = list;
  }
  twinkle() { const { POND, height } = this.map; if (!this.starMesh) return; for (let i = 0; i < 12; i++) { const q = this.stars[i]; setInstance(this.starMesh, i, q ? { x: q.x, y: Math.max(height(q.x, q.z), POND.level) + 1 + Math.sin(this.time * 2.4 + i) * 0.16, z: q.z, s: 1 + Math.sin(this.time * 5 + i) * 0.08, a: this.time * 1.8 } : { x: 0, y: -9, z: 0, s: 0 }); } this.starMesh.instanceMatrix.needsUpdate = true; }
  /** Boleh ditempati bintang: tidak di dalam pohon, batu, atau kolam. */
  open(x, z) { return this.map.open(this.land.posts, x, z); }
  setLoot(list) { this.loot = list; for (const q of list) this.lootMesh.setColorAt(q.i, new Color(itemOf(q.item).color)); this.lootMesh.instanceColor.needsUpdate = true; }

  step(dt) {
    const { EXIT, habitatAt } = this.map;
    const { input, cameras, audio } = this.e, b = this.b, mv = input.move(), w = cameras.toWorld(mv.x, mv.y); this.prev = { x: b.x, y: b.y, z: b.z, a: b.a }; this.time += dt;
    stepRunner(b, { x: w.x, z: w.z, jump: input.take("jump"), slide: false }, this.world, dt); for (const ev of b.ev) { audio.play(ev); if (ev === "land") this.sparks.burst(b.x, b.y + 0.1, b.z, 5, ["#ffffff", "#d8f7c8"], 1.4); }
    const p = this.pals.main; if (p) { const side = b.a + 2.5; p.f.toward(b.x + Math.sin(side) * 1.5, b.z + Math.cos(side) * 1.5, dt, { gap: 0.55 }); }
    let best = null, far = Infinity; for (const q of this.wilds.values()) { const d = Math.hypot(q.f.b.x - b.x, q.f.b.z - b.z); if (d < (this.area?.wild === q ? HOLD : NEAR) && d < far && !(q.f.away > 0)) { best = q; far = d; } }
    for (const q of this.wilds.values()) { q.f.live(b, q === best, dt); if (q.f.scared) { q.f.scared = false; audio.play("whoosh"); this.onScared(q); } }
    for (const q of this.loot) if (Math.hypot(q.x - b.x, q.z - b.z) < 1.15) { this.sparks.burst(q.x, b.y + 0.6, q.z, 10, [itemOf(q.item).color, "#ffffff"], 2.4); this.loot = this.loot.filter((x) => x !== q); this.onLoot(q); break; }
    this.peers?.step(dt); for (const q of this.stars ?? []) if (Math.hypot(q.x - b.x, q.z - b.z) < 1.4) { this.sparks.burst(q.x, b.y + 0.8, q.z, 18, ["#ffd23f", "#fff6c2", "#ffffff"], 3); this.stars = this.stars.filter((x) => x !== q); this.onStar?.(q); break; }
    const now = best ? (best.area ??= { id: "liar", wild: best }) : this.peers?.near(b, this.area) ?? (Math.hypot(EXIT.x - b.x, EXIT.z - b.z) < 3 ? EXIT : null); if (now !== this.area) { this.area = now; this.onArea(now); }
    const h = habitatAt(b.x, b.z); if (h !== this.place) { this.place = h; if (h) this.onPlace(h); }
  }
  frame(alpha, dt) {
    const { LOOT_SPOTS, POND, height } = this.map;
    const p = this.prev, b = this.b, L = (k) => p[k] + (b[k] - p[k]) * alpha, a = p.a + wrapAngle(b.a - p.a) * alpha, x = L("x"), y = L("y"), z = L("z"), { cameras, input } = this.e;
    this.me.root.position.set(x, y, z); this.me.root.rotation.y = a; this.me.pose(b); this.me.update(dt); const g = this.world.ground(x, z, y + 0.1).y; this.blobs.begin(this.fixed); if (this.view !== "mata") this.blobs.add(x, g, z, 0.38 * (1 - Math.min(0.9, Math.max(0, y - g) / 8)));
    for (const q of [...Object.values(this.pals), ...this.wilds.values()]) { const c = q.f.b, o = q.f.prev, M = (k) => o[k] + (c[k] - o[k]) * alpha, qx = M("x"), qz = M("z"), near = Math.hypot(qx - x, qz - z) < 34; q.view.root.visible = near; if (!near) continue; const wet = Math.max(0, POND.level - 0.2 - M("y")); q.view.root.position.set(qx, M("y") + wet, qz); q.view.root.rotation.y = o.a + wrapAngle(c.a - o.a) * alpha; q.view.pose(c.v, true, q.f.mood === "idle" || !q.f.mood ? "idle" : q.f.mood); q.view.update(dt); if (!wet) this.blobs.add(qx, M("y"), qz, 0.36); }
    this.peers?.frame(alpha, dt); this.blobs.end(); this.twinkle(); LOOT_SPOTS.forEach(([lx, lz], i) => { const on = this.loot.some((q) => q.i === i); setInstance(this.lootMesh, i, { x: lx, y: Math.max(height(lx, lz), POND.level) + 0.5 + Math.sin(this.time * 2.2 + i) * 0.09, z: lz, s: on ? 1 : 0, a: this.time }); }); this.lootMesh.instanceMatrix.needsUpdate = true; this.sparks.update(dt);
    cameras.drag(input.takeLook()); cameras.update({ x, y, z, a, v: b.v }, dt, this.view === "belakang" ? height : null); this.clear(x, z, dt); if (this.sun.castShadow) { this.sun.position.set(x + 9, y + 22, z + 7); this.sun.target.position.set(x, y, z); }
    this.after?.();
  }
  /** Pohon di antara kamera dan pemain mengecil, supaya pemain tidak pernah tertutup. */
  clear(x, z, dt) {
    const c = this.e.cameras.camera.position, dx = x - c.x, dz = z - c.z, l = dx * dx + dz * dz || 1, touched = new Set();
    for (const p of this.tall) { const t = ((p.x - c.x) * dx + (p.z - c.z) * dz) / l, q = Math.max(-0.3, Math.min(0.92, t)), hide = this.view !== "mata" && Math.abs(t - 0.31) < 0.72 && Math.hypot(p.x - c.x - dx * q, p.z - c.z - dz * q) < 1.25 * p.s, k = Math.max(0.02, Math.min(1, p.k + (hide ? -5 : 3) * dt)); if (k === p.k) continue; p.k = k; setInstance(p.mesh, p.i, { x: p.x, y: p.y, z: p.z, a: p.a, s: p.s * k }); touched.add(p.mesh); }
    for (const m of touched) m.instanceMatrix.needsUpdate = true;
  }
  destroy() { for (const w of this.wilds.values()) w.view.destroy(); this.wilds.clear(); super.destroy(); }
}
