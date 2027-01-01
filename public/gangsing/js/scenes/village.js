// Kampung Gangsing: alun-alun yang dijelajahi dengan berjalan, dan bengkel dengan gangsing besar di mejanya.
import { prefs } from "../../../js/core/prefs.js";
import { CircleGeometry, Mesh, MeshLambertMaterial, Scene } from "../../../vendor/three.js";
import { ArcadeWorld, newRunner, stepRunner, wrapAngle } from "../../../js/core/arcade-physics.js";
import { AssetManager } from "../../../js/core/asset-manager.js";
import { savedAvatar } from "../../../js/core/avatar.js";
import { CHARACTER_FILE, Character } from "../../../js/core/character.js";
import { disposeMaterial, paletteMaterial } from "../../../js/core/palette.js";
import { BlobShadows, Sparks, instances } from "../../../js/core/scenery.js";
import { EDGE, PLACES, START, near, plants } from "../data/village.js";
import { FAMILIES } from "../data/parts.js";
import { Solid } from "../entities/solid.js";
import { SoulFx, party } from "../entities/effects.js";
import { TopView } from "../entities/top-view.js";
import { addSky } from "../../../monster/js/scenes/sky.js";

const FILES = [CHARACTER_FILE, "environment/taman.glb"], TABLE = { x: 9.9, y: 1.06, z: -5.2 }, POD = { y: 1.02 }, WOOD = "#b9743c", WOOD2 = "#8a5128", CREAM = "#fff1d0", RED = "#f0503c", BLUE = "#2f7df6", GOLD = "#ffc53d";
const LAYOUT = { stick: true, look: true, buttons: [{ id: "jump", label: "Lompat", icon: "⬆️", keys: ["Space"], big: true }] };
export class VillageScene {
  constructor(engine, { kit, evo = 0, start = START, onPlace = () => {} }) { this.e = engine; this.kit = kit; this.evo = evo; this.start = start; this.onPlace = onPlace; this.root = new Scene(); this.trash = []; this.time = 0; this.pop = 0; this.turn = 0.4; }
  own(x) { this.trash.push(x); return x; }
  async load(progress) {
    const g = await this.e.assets.loadAll(FILES, progress), list = plants(); this.sun = addSky(this.root, (x) => this.own(x)); this.mat = paletteMaterial(); this.flat = this.own(new MeshLambertMaterial({ vertexColors: true }));
    const add = (m) => (this.root.add(m), this.own(m), m); this.plants = {}; for (const kind of ["pohon", "cemara", "semak", "bunga"]) this.plants[kind] = add(instances(AssetManager.geometry(g[FILES[1]], kind), this.mat, list.filter((p) => p.kind === kind).map((p) => ({ ...p, y: 0 })), { cast: kind === "pohon" || kind === "cemara" }));
    add(instances(AssetManager.geometry(g[FILES[1]], "awan"), this.mat, Array.from({ length: 8 }, (_, i) => ({ x: Math.cos(i * 0.8) * (34 + (i % 3) * 12), y: 18 + (i % 4) * 3, z: Math.sin(i * 0.8) * (34 + (i % 3) * 12), s: 1.5 + (i % 3) * 0.6, a: i }))));
    const far = this.own(new CircleGeometry(120, 40)); far.rotateX(-Math.PI / 2); const grass = new Mesh(far, this.own(new MeshLambertMaterial({ color: 0x86dc7c }))); grass.position.y = -0.03; this.root.add(grass);
    for (const s of [this.ground(), this.build()]) { const m = new Mesh(this.own(s.geometry()), this.flat); m.receiveShadow = true; m.castShadow = s.tall; this.root.add(m); }
    const post = (x, z, r, top = 3) => ({ x, y: 0, z, r, top }), [A, B, T, H, J, C] = PLACES;
    this.world = new ArcadeWorld({ height: () => 0, radius: EDGE, boxes: [{ x: B.x + 0.6, y: 1.6, z: B.z, hx: 2.6, hy: 1.6, hz: 2.6 }], posts: [post(0, 0, 1.5, 1), post(A.x, A.z, 4.4), post(-2.7, -8.3, 0.4), post(2.7, -8.3, 0.4), post(TABLE.x, TABLE.z, 0.85, 1), post(T.x, T.z, 2.7), post(H.x, H.z, 3), post(J.x, J.z, 2.6), post(C.x, C.z - 1.1, 0.35), post(C.x, C.z, 0.35), post(C.x, C.z + 1.1, 0.35), ...list.filter((p) => p.big).map((p) => post(p.x, p.z, 0.45 * p.s))] });
    this.top = new TopView(this.kit, { scale: 2, evo: this.evo }); this.root.add(this.top.root); this.bench = new TopView(this.kit, { scale: 1.15, evo: this.evo }); this.root.add(this.bench.root); this.blobs = this.own(new BlobShadows(76)); this.blobs.begin(); for (const p of list) if (p.big) this.blobs.add(p.x, 0, p.z, p.s); this.fixed = this.blobs.n; this.root.add(this.blobs.mesh); this.sparks = this.own(new Sparks(110)); this.root.add(this.sparks.mesh);
    this.me = new Character(g[FILES[0]], savedAvatar()); this.root.add(this.me.root); this.b = newRunner(this.start.x, this.start.z, this.start.a); this.prev = { ...this.b }; this.e.input.enabled = true; this.e.input.root.hidden = false; this.e.input.setLayout(LAYOUT); this.setShop(false); this.e.cameras.player(this, "kampung", prefs.cam === "belakang" ? "bawaan" : prefs.cam); this.quality(this.e.perf.spec);
  }
  ground() {
    const s = new Solid(), ring = (r0, r1, y, colors, n = 48) => s.loft([{ y, r: r1, c: (i) => colors[i % colors.length] }, { y: y + 0.001, r: r0, c: colors[0] }], { n }); ring(6.4, 9, 0.02, ["#ffd99a", "#fbcf86"]); ring(5.9, 6.4, 0.03, ["#ff9f6b", "#fff1d0"]); ring(0, 5.9, 0.02, ["#ffe9bf", "#ffe2ae"]); ring(2.1, 2.5, 0.035, [BLUE, CREAM], 24);
    const path = (x0, z0, x1, z1, w) => { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), n = Math.round(l / 1.1), px = (dz / l) * w, pz = (-dx / l) * w; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, P = (t, k) => [x0 + dx * t + px * k, 0.015, z0 + dz * t + pz * k]; s.quad(P(a, -1), P(a, 1), P(b, 1), P(b, -1), i % 2 ? "#ffd99a" : "#fbcf86"); } };
    path(0, 8.4, 0, 20, 1.7); path(0, -8.4, 0, -13, 2.1); path(8.2, -2.5, 13, -2.5, 1.9); path(-8.2, 0, -20, 0, 1.4); path(7, 4.6, 10.4, 6.8, 1.7); path(-7, 4.6, -10.4, 6.8, 1.7); path(-5.7, -6.4, -8.4, -9.2, 1.7); return s;
  }
  build() {
    const s = new Solid(); s.tall = true; const [A, B, T, H, J, C] = PLACES, star = (t) => 0.62 + 0.38 * Math.max(0, Math.cos(t * 5)) ** 2;
    // Panggung tengah untuk gangsing andalan
    s.move(0, 0, 0); s.loft([{ y: 0, r: 1.55, c: WOOD2 }, { y: 0.32, r: 1.45, c: RED }, { y: 0.42, r: 1.45, c: CREAM }, { y: 0.46, r: 1.15, c: WOOD }, { y: 0.92, r: 0.95, c: GOLD }, { y: 1, r: 0.95, c: CREAM }], { n: 24, cap: CREAM });
    // Arena: gelanggang kayu bundar dengan atap terbuka dan umbul-umbul
    s.move(A.x, 0, A.z); s.loft([{ y: 0, r: 4.5, c: WOOD2 }, { y: 0.5, r: 4.35, c: (i) => (i % 2 ? RED : CREAM) }, { y: 1.9, r: 4.35, c: GOLD }, { y: 2.15, r: 4.55, c: WOOD }, { y: 2.25, r: 4.2, c: WOOD2 }], { n: 28 }); s.loft([{ y: 2.25, r: 4.2, c: "#d99a5b" }, { y: 1.2, r: 3, c: "#e8b87a" }, { y: 1, r: 0.2, c: "#e8b87a" }], { n: 28 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.39, x = A.x + Math.sin(a) * 4.3, z = A.z + Math.cos(a) * 4.3; s.move(x, 0, z, a); s.loft([{ y: 0, r: 0.16, c: WOOD2 }, { y: 4.3, r: 0.12, c: WOOD2 }], { n: 7, cap: WOOD2 }); s.move(x, 4.3, z, a); s.loft([{ y: 0, r: 0.2, c: GOLD }, { y: 0.35, r: 0.02, c: GOLD }], { n: 7 }); const F = Object.values(FAMILIES)[i % 6]; s.tri([0, -0.1, 0.02], [0, -1.05, 0.02], [1.15, -0.55, 0.02], F.color); s.tri([0, -1.05, 0], [0, -0.1, 0], [1.15, -0.55, 0], F.color); }
    // Gapura arena dengan gangsing emas
    for (const x of [-2.7, 2.7]) { s.move(x, 0, -8.3); s.loft([{ y: 0, r: 0.42, c: WOOD2 }, { y: 0.4, r: 0.3, c: RED }, { y: 3.3, r: 0.26, c: GOLD }, { y: 3.5, r: 0.4, c: GOLD }], { n: 10, cap: GOLD }); } s.move(0, 3.3, -8.3); s.box(6.6, 0.55, 0.42, RED, GOLD); s.move(0, 3.85, -8.3); s.loft([{ y: 0, r: 0.05, c: BLUE }, { y: 0.45, r: 0.35, c: BLUE }, { y: 0.62, r: (t) => 1.05 * star(t), c: GOLD }, { y: 0.8, r: (t) => 1.05 * star(t), c: GOLD }, { y: 0.95, r: 0.4, c: CREAM }], { n: 40, cap: RED });
    // Bengkel: rumah kayu beratap gangsing
    s.move(B.x + 0.6, 0, B.z, B.a); s.box(5.2, 0.25, 5.2, "#c9b8a0"); s.move(B.x + 0.6, 0.25, B.z, B.a); s.box(4.6, 2.5, 4.4, CREAM); for (const x of [-2.2, 2.2]) for (const z of [-2.1, 2.1]) { s.move(B.x + 0.6 - z, 0.25, B.z + x); s.box(0.3, 2.6, 0.3, WOOD2); }
    s.move(B.x + 0.6, 2.75, B.z, B.a); s.loft([{ y: 0, r: 3.9, c: BLUE, turn: Math.PI / 4 }, { y: 0.18, r: 3.9, c: "#2566d8", turn: Math.PI / 4 }, { y: 1.9, r: 0.9, c: "#2566d8", turn: Math.PI / 4 }], { n: 4, cap: BLUE, base: "#1f4fae" }); s.move(B.x + 0.6, 4.55, B.z); s.loft([{ y: 0, r: 0.1, c: RED }, { y: 0.4, r: 0.4, c: RED }, { y: 0.55, r: (t) => 1.25 * star(t + 0.3), c: GOLD }, { y: 0.78, r: (t) => 1.25 * star(t + 0.3), c: "#ffe08a" }, { y: 0.95, r: 0.5, c: CREAM }], { n: 40, cap: BLUE });
    const f = B.x - 1.63; s.move(f, 0.25, B.z, B.a); s.box(1.3, 1.9, 0.08, WOOD); for (const z of [-1.5, 1.5]) { s.move(f, 1.15, B.z + z, B.a); s.box(0.9, 0.9, 0.08, "#8fdcff"); } s.move(f - 0.25, 2.2, B.z, B.a); s.box(3.6, 0.1, 0.8, RED);
    // Meja kerja di samping bengkel
    s.move(TABLE.x, 0, TABLE.z); s.loft([{ y: 0, r: 0.35, c: WOOD2 }, { y: 0.8, r: 0.28, c: WOOD2 }, { y: 0.85, r: 0.95, c: WOOD }, { y: 1, r: 0.95, c: "#d99a5b" }], { n: 20, cap: "#e8b87a" });
    // Toko: kios bundar beratap garis dengan dagangan di meja
    s.move(T.x, 0, T.z, T.a); s.loft([{ y: 0, r: 2.75, c: "#c9b8a0" }, { y: 0.2, r: 2.7, c: "#e8d9bd" }], { n: 20, cap: "#e8d9bd" }); s.loft([{ y: 0.2, r: 2, c: CREAM }, { y: 2.5, r: 2, c: CREAM }], { n: 12 }); s.loft([{ y: 2.35, r: 3.05, c: (i) => (i % 2 ? GOLD : CREAM) }, { y: 2.6, r: 2.95, c: (i) => (i % 2 ? GOLD : CREAM) }, { y: 4, r: 0.5, c: RED }, { y: 4.25, r: 0.5, c: RED }], { n: 16, cap: RED, base: "#d9932b" });
    const at = (P, lx, y, lz, turn = 0) => { const c = Math.cos(P.a), q = Math.sin(P.a); s.move(P.x + lx * c + lz * q, y, P.z - lx * q + lz * c, P.a + turn); }; at(T, 0, 0.2, 1.95); s.box(2.9, 0.95, 0.8, WOOD, "#d99a5b"); at(T, 0, 1.3, 1.72); s.box(2.6, 0.9, 0.5, "#5a3a22"); Object.values(FAMILIES).slice(0, 5).forEach((F, i) => { at(T, -1.1 + i * 0.55, 1.16, 2.1); s.loft([{ y: 0, r: 0.08, c: F.color }, { y: 0.09, r: (t) => 0.21 * star(t), c: F.color }, { y: 0.16, r: (t) => 0.19 * star(t), c: F.glow }], { n: 20, cap: F.glow }); });
    at(T, 0, 4.25, 0); s.loft([{ y: 0, r: 0.12, c: GOLD }, { y: 0.2, r: 0.12, c: GOLD }], { n: 8 }); at(T, 0, 4.45, 0, 0); for (const k of [0.08, -0.08]) { at(T, 0, 5.05, k); for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283, b = ((i + 1) / 20) * 6.283, P = [[0, 0, 0], [Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0], [Math.cos(b) * 0.62, Math.sin(b) * 0.62, 0]]; k > 0 ? s.tri(P[0], P[1], P[2], i % 4 ? GOLD : "#ffe08a") : s.tri(P[0], P[2], P[1], GOLD); } }
    // Balai Koleksi: pendapa bundar bertiang dengan kubah
    s.move(H.x, 0, H.z, H.a); s.loft([{ y: 0, r: 3.1, c: "#d8c9ae" }, { y: 0.18, r: 3.1, c: "#efe2c6" }, { y: 0.18, r: 2.85, c: "#d8c9ae" }, { y: 0.38, r: 2.85, c: "#efe2c6" }], { n: 28, cap: "#efe2c6" }); s.loft([{ y: 0.38, r: 1.75, c: "#7a5cd0" }, { y: 2.7, r: 1.75, c: "#7a5cd0" }], { n: 24 }); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.39; at(H, Math.sin(a) * 2.4, 0.38, Math.cos(a) * 2.4); s.loft([{ y: 0, r: 0.27, c: GOLD }, { y: 0.16, r: 0.19, c: CREAM }, { y: 2.1, r: 0.17, c: CREAM }, { y: 2.32, r: 0.28, c: GOLD }], { n: 10 }); }
    s.move(H.x, 2.7, H.z, H.a); s.loft([{ y: 0, r: 2.95, c: CREAM }, { y: 0.35, r: 2.95, c: GOLD }, { y: 0.45, r: 2.5, c: "#8f6fe6" }, { y: 1.2, r: 2.15, c: "#7a5cd0" }, { y: 1.8, r: 1.35, c: "#8f6fe6" }, { y: 2.1, r: 0.4, c: GOLD }, { y: 2.4, r: 0.12, c: GOLD }], { n: 24, base: "#c8b48c" }); s.move(H.x, 5.05, H.z); s.loft([{ y: 0, r: 0.08, c: GOLD }, { y: 0.24, r: (t) => 0.7 * star(t), c: GOLD }, { y: 0.4, r: (t) => 0.7 * star(t), c: "#ffe08a" }, { y: 0.55, r: 0.2, c: RED }], { n: 40, cap: RED }); at(H, 0, 0.38, 1.72); s.box(1.1, 1.8, 0.12, "#3b2a7a");
    // Panggung Turnamen: podium juara, tirai, dan piala raksasa
    s.move(J.x, 0, J.z, J.a); s.loft([{ y: 0, r: 3.1, c: "#5b2440" }, { y: 0.42, r: 3, c: RED }, { y: 0.5, r: 3, c: GOLD }], { n: 28, cap: "#c84257" }); for (const [x, h, c] of [[0, 1.05, GOLD], [-1.25, 0.72, "#d5deec"], [1.25, 0.48, "#d9935a"]]) { at(J, x, 0.5, 0.9); s.box(1.2, h, 1.1, c, "#fffaf0"); }
    for (const x of [-2.3, 2.3]) { at(J, x, 0.5, -1.5); s.loft([{ y: 0, r: 0.3, c: GOLD }, { y: 0.3, r: 0.2, c: CREAM }, { y: 4, r: 0.18, c: CREAM }, { y: 4.2, r: 0.34, c: GOLD }], { n: 10, cap: GOLD }); } at(J, 0, 0.5, -1.6); s.box(4.4, 3.4, 0.14, "#7a1a2c"); for (let i = 0; i < 7; i++) { at(J, -1.86 + i * 0.62, 0.5, -1.48); s.box(0.3, 3.3, 0.1, "#a5243a"); } at(J, 0, 3.9, -1.5); s.box(5.4, 0.5, 0.5, GOLD, "#ffe08a");
    at(J, 0, 1.55, 0.9); s.loft([{ y: 0, r: 0.42, c: "#8a5128" }, { y: 0.16, r: 0.36, c: "#8a5128" }, { y: 0.17, r: 0.12, c: GOLD }, { y: 0.45, r: 0.12, c: GOLD }, { y: 0.55, r: 0.36, c: GOLD }, { y: 1.15, r: 0.56, c: "#ffd76a" }, { y: 1.22, r: 0.56, c: "#ffe9a8" }, { y: 1.1, r: 0.46, c: "#d9932b" }], { n: 20 }); for (const x of [-0.62, 0.62]) { at(J, x, 2.2, 0.9); s.box(0.12, 0.5, 0.16, GOLD); at(J, x * 0.82, 2.62, 0.9); s.box(0.34, 0.12, 0.16, GOLD); } at(J, 0, 4.4, -1.5); s.loft([{ y: 0, r: 0.1, c: GOLD }, { y: 0.24, r: (t) => 0.8 * star(t), c: GOLD }, { y: 0.44, r: (t) => 0.8 * star(t), c: "#ffe08a" }, { y: 0.6, r: 0.2, c: RED }], { n: 40, cap: RED });
    // Papan Hadir
    for (const z of [-1.25, 1.25]) { s.move(C.x, 0, C.z + z); s.box(0.26, 2.7, 0.26, WOOD2); } s.move(C.x, 0.85, C.z, C.a); s.box(2.9, 1.7, 0.16, WOOD); s.move(C.x + 0.09, 1.0, C.z, C.a); s.box(2.6, 1.4, 0.06, CREAM); Object.values(FAMILIES).forEach((F, i) => { s.move(C.x + 0.16, 1.12 + (i % 2) * 0.6, C.z - 0.85 + Math.floor(i / 2) * 0.85, C.a); s.box(0.62, 0.42, 0.04, F.color); }); s.move(C.x, 2.6, C.z, C.a); s.box(3.4, 0.16, 0.9, BLUE, BLUE);
    // Pagar rendah di tepi kampung
    for (let i = 0; i < 64; i++) { const a = (i / 64) * 6.283; s.move(Math.sin(a) * (EDGE + 0.7), 0, Math.cos(a) * (EDGE + 0.7), a); s.box(0.22, 0.85, 0.22, i % 2 ? CREAM : RED); s.move(Math.sin(a + 0.049) * (EDGE + 0.7), 0.45, Math.cos(a + 0.049) * (EDGE + 0.7), a + 0.049); s.box(2.02, 0.14, 0.09, CREAM); } return s;
  }
  quality(q) { this.e.cameras.resize(this.e.renderer.width, this.e.renderer.height, q.far * 1.5); this.sun.castShadow = q.shadows; this.me.shadows(q.shadows); for (const k of ["semak", "bunga"]) { const m = this.plants[k]; m.userData.all ??= m.count; m.count = Math.round(m.userData.all * q.density); } this.root.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
  /** Masuk atau keluar bengkel: kamera mendekati gangsing di meja. */
  setShop(on) { this.shop = on; const wide = this.e.renderer.width >= this.e.renderer.height; this.e.input.enabled = !on; this.e.input.root.hidden = on; if (on) { this.e.cameras.set("iso", { dist: 2.7, high: 1.9, look: 0.12, fov: 38, yaw: Math.PI * 0.76 }); this.e.cameras.shift(wide ? 0.24 : 0, wide ? 0 : 0.27); } else this.e.cameras.set("follow", { dist: 6.4, high: 3.2, look: 1.2 }); this.me.root.visible = !on; }
  setKit(kit, evo = 0) { this.kit = kit; this.evo = evo; this.top.set(kit, evo); this.preview(kit, evo); }
  /** Hanya gangsing di meja, untuk melihat komponen yang belum dimiliki. */
  /** cast: memperagakan jurus Rohnya; cheer: memperagakan efek menang. */
  preview(kit, evo = 0, { cast = false, cheer = null } = {}) { this.bench.set(kit, evo); this.pop = 1; this.whirl = 2.6; if (cast) { this.fx ??= this.own(new SoulFx(this.root)); this.fx.play(() => ({ x: TABLE.x, y: TABLE.y - 0.1, z: TABLE.z }), kit.soul, this.bench.evo.rank, false, 0.6); } this.fete = cheer ? { id: cheer, t: 0 } : null; }
  screen(x, y, z) { const v = (this.v3 ??= this.e.cameras.camera.position.clone()).set(x, y, z).project(this.e.cameras.camera); return v.z > 1 ? null : { x: ((v.x + 1) / 2) * this.e.renderer.width, y: ((1 - v.y) / 2) * this.e.renderer.height }; }
  cheer() { this.wave = 1.2; }
  step(dt) {
    this.time += dt; this.world.step(dt); Object.assign(this.prev, this.b); const { input, cameras } = this.e, m = this.shop ? { x: 0, y: 0 } : input.move(), w = cameras.toWorld(m.x, m.y); stepRunner(this.b, { x: w.x, z: w.z, jump: !this.shop && input.take("jump") }, this.world, dt); for (const ev of this.b.ev) if (ev === "jump" || ev === "land") this.e.audio.play(ev);
    const p = this.shop ? null : near(this.b.x, this.b.z) ?? this.peers?.near(this.b) ?? null; if (p?.id !== this.at) { this.at = p?.id; this.onPlace(p); }
  }
  frame(alpha, dt) {
    const b = this.b, p = this.prev, x = p.x + (b.x - p.x) * alpha, y = p.y + (b.y - p.y) * alpha, z = p.z + (b.z - p.z) * alpha, a = p.a + wrapAngle(b.a - p.a) * alpha; this.me.root.position.set(x, y, z); this.me.root.rotation.y = a; this.wave = Math.max(0, (this.wave ?? 0) - dt); if (this.wave > 0 && b.v < 0.6 && b.onGround) this.me.play("cheer"); else this.me.pose({ onGround: b.onGround, v: b.v }); this.me.update(dt);
    this.top.place({ x: 0, y: POD.y + Math.abs(Math.sin(this.time * 1.4)) * 0.06, z: 0 }, 0.12, dt, 1, true); this.pop = Math.max(0, this.pop - dt * 2.6); this.whirl = Math.max(0, (this.whirl ?? 0) - dt); this.fx?.update(dt); if (this.fete) { this.fete.t += dt; party(this.sparks, this.fete.id, { x: TABLE.x, y: TABLE.y, z: TABLE.z }, this.fete.t, dt, 0.42); if (this.fete.t > 2.4) this.fete = null; } const k = this.pop; this.bench.place({ x: TABLE.x, y: TABLE.y + Math.sin(k * Math.PI) * 0.3, z: TABLE.z }, this.shop ? Math.min(0.9, this.whirl) : 0, dt * (this.shop ? 0.28 : 0.1), 1, true); this.turn += dt;
    this.blobs.begin(this.fixed); this.peers?.frame(dt); this.blobs.add(x, 0, z, 0.42); this.blobs.add(TABLE.x, 1.0, TABLE.z, 0.5); this.blobs.end(); this.sparks.update(dt); this.sun.position.set(x + 18, 30, z + 12); this.sun.target.position.set(x, 0, z); this.sun.target.updateMatrixWorld();
    if (this.shop) { this.e.cameras.update({ ...TABLE, a: 0, v: 0, hold: true }, dt); this.me.root.visible = false; } else { const l = this.e.input.takeLook(); if (l) this.e.cameras.drag(l); this.e.cameras.update({ x, y, z, a, v: b.v }, dt, () => 0); }
  }
  destroy() { this.peers?.destroy(); this.peers = null; this.me?.destroy(); this.top?.destroy(); this.bench?.destroy(); this.e.cameras.shift(); for (const t of this.trash) t.destroy ? t.destroy() : t.dispose?.(); if (this.mat) disposeMaterial(this.mat); this.root.clear(); }
}
