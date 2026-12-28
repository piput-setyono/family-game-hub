// Pulau pribadi: adegan 3D pertama Monster Pals. Isinya digambar dari data/island.js.
import { BufferGeometry, CanvasTexture, CircleGeometry, Color, DirectionalLight, Float32BufferAttribute, Fog, Group, HemisphereLight, Mesh, MeshLambertMaterial, SRGBColorSpace, Scene } from "../../../vendor/three.js";
import { AssetManager } from "../../../js/core/asset-manager.js";
import { ArcadeWorld, newRunner, stepRunner, wrapAngle } from "../../../js/core/arcade-physics.js";
import { savedAvatar } from "../../../js/core/avatar.js";
import { CHARACTER_FILE, Character } from "../../../js/core/character.js";
import { disposeMaterial, paletteMaterial } from "../../../js/core/palette.js";
import { BlobShadows, Sparks, instances, setInstance } from "../../../js/core/scenery.js";
import { AREAS, DOCK, EDGE, PAD, PATHS, PLAZA, SEA, START, areaAt, buildIsland, height } from "../data/island.js";

const FILES = [CHARACTER_FILE, "environment/taman.glb", "environment/pulau.glb"];
export const VIEWS = {
  belakang: { name: "Dari belakang", mode: "follow", over: { dist: 6, high: 3.1, look: 1.1 } },
  atas: { name: "Dari atas", mode: "iso", over: { dist: 12, high: 17, fov: 42, yaw: Math.PI } },
  mata: { name: "Mata pemain", mode: "follow", over: { dist: 0.02, high: 1.42, look: 1.32, ahead: 3, fov: 68, move: 30, turn: 2.6 } },
};
const LAYOUT = { stick: true, look: true, tilt: "stick", buttons: [{ id: "jump", label: "Lompat", icon: "⬆️", keys: ["Space"], big: true }] };

export class IslandScene {
  constructor(engine, { onArea = () => {} } = {}) { this.e = engine; this.onArea = onArea; this.root = new Scene(); this.trash = []; this.time = 0; }
  own(...x) { this.trash.push(...x); return x[0]; }
  async load(progress) {
    const g = await this.e.assets.loadAll(FILES, progress), nature = g[FILES[1]], isle = g[FILES[2]], land = (this.land = buildIsland());
    this.world = new ArcadeWorld({ height, boxes: land.boxes, posts: land.posts, radius: EDGE + 1 }); this.sky();
    const flat = this.own(new MeshLambertMaterial({ vertexColors: true })), seaG = this.own(new CircleGeometry(240, 36)), foamG = this.own(new CircleGeometry(EDGE + 1.6, 56)); seaG.rotateX(-Math.PI / 2); foamG.rotateX(-Math.PI / 2);
    this.sea = new Mesh(seaG, this.own(new MeshLambertMaterial({ color: 0x3fb4e4 }))); this.sea.position.y = SEA; this.foam = new Mesh(foamG, this.own(new MeshLambertMaterial({ color: 0x9fe6f7 }))); this.foam.position.y = SEA + 0.03;
    this.ground = new Mesh(this.terrain(), flat); this.ground.receiveShadow = true; this.root.add(this.sea, this.foam, this.ground);
    this.mat = paletteMaterial(); const add = (m) => (this.root.add(m), this.own(m), m); this.plants = {};
    for (const kind of ["palem", "pohon", "batu", "jamur", "semak", "bunga"]) this.plants[kind] = add(instances(AssetManager.geometry(kind === "palem" ? isle : nature, kind), this.mat, land.plants.filter((p) => p.kind === kind), { cast: kind === "palem" || kind === "pohon" }));
    this.clouds = add(instances(AssetManager.geometry(nature, "awan"), this.mat, Array.from({ length: 8 }, (_, i) => ({ x: Math.cos(i * 0.8) * (34 + (i % 3) * 14), y: 19 + (i % 4) * 3, z: Math.sin(i * 0.8) * (34 + (i % 3) * 14), s: 1.5 + (i % 3) * 0.6, a: i }))));
    this.build(isle);
    this.blobs = this.own(new BlobShadows(64)); this.blobs.begin(); for (const p of land.plants) if (["palem", "pohon", "batu"].includes(p.kind)) this.blobs.add(p.x, p.y, p.z, { palem: 0.8, pohon: 1, batu: 0.62 }[p.kind] * p.s); this.fixed = this.blobs.n; this.root.add(this.blobs.mesh);
    this.sparks = this.own(new Sparks(36)); this.root.add(this.sparks.mesh);
    this.me = new Character(g[FILES[0]], savedAvatar()); this.root.add(this.me.root); this.b = newRunner(START.x, START.z, START.a); this.b.y = this.world.ground(START.x, START.z).y; this.prev = { ...this.b };
    this.e.input.setLayout(LAYOUT); this.setView("belakang"); this.quality(this.e.perf.spec); this.world.step(0);
  }
  sky() {
    const cv = document.createElement("canvas"); cv.width = 2; cv.height = 256; const c = cv.getContext("2d"), grd = c.createLinearGradient(0, 0, 0, 256); grd.addColorStop(0, "#58bdf7"); grd.addColorStop(0.55, "#cdf1ff"); grd.addColorStop(1, "#cdf1ff"); c.fillStyle = grd; c.fillRect(0, 0, 2, 256);
    const t = this.own(new CanvasTexture(cv)); t.colorSpace = SRGBColorSpace; this.root.background = t; this.root.fog = new Fog(0xcdf1ff, 40, 95);
    this.root.add(new HemisphereLight(0xf6faff, 0xb2d6a0, 1.8)); this.sun = new DirectionalLight(0xfff0d2, 1.9); this.sun.position.set(18, 30, 12); this.sun.shadow.mapSize.set(1024, 1024); Object.assign(this.sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 }); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.04; this.root.add(this.sun, this.sun.target);
  }
  /** Alas berwarna (satu draw call) dan bangunan tiap area. */
  build(isle) {
    const G = this.own(new CircleGeometry(PAD, 28)); G.rotateX(-Math.PI / 2); const pads = instances(G, this.own(new MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })), AREAS.map((s) => ({ x: s.x, y: 0.07, z: s.z }))); AREAS.forEach((s, i) => pads.setColorAt(i, new Color(s.color))); pads.receiveShadow = true; this.root.add(this.own(pads));
    this.root.add(new Mesh(this.own(this.paths()), this.own(new MeshLambertMaterial({ color: 0xf6dca6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })))); this.root.children.at(-1).receiveShadow = true;
    this.houses = new Group(); for (const s of AREAS) { const m = new Mesh(AssetManager.geometry(isle, s.id), this.mat); m.position.set(s.x, 0.03, s.z); m.rotation.y = s.a; m.castShadow = true; m.name = s.id; this.houses.add(m); }
    const d = new Mesh(AssetManager.geometry(isle, "dermaga"), this.mat); d.position.set(DOCK.x, 0, DOCK.z); d.rotation.y = Math.PI; this.houses.add(d); this.root.add(this.houses);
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
    this.ground.geometry = this.terrain(); this.e.cameras.resize(this.e.renderer.width, this.e.renderer.height, q.far * 1.6); this.root.fog.near = q.far * 0.42; this.root.fog.far = q.far; this.sun.castShadow = q.shadows; this.me.shadows(q.shadows);
    for (const k of ["semak", "bunga"]) this.plants[k].count = Math.round(this.land.plants.filter((p) => p.kind === k).length * q.density); this.root.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
  }
  setView(id) { this.view = Object.hasOwn(VIEWS, id) ? id : "belakang"; const v = VIEWS[this.view]; this.e.cameras.set(v.mode, v.over); this.me.root.visible = this.view !== "mata"; }

  step(dt) {
    const { input, cameras, audio } = this.e, b = this.b, mv = input.move(), w = cameras.toWorld(mv.x, mv.y); this.prev = { x: b.x, y: b.y, z: b.z, a: b.a }; this.world.step(dt); this.time += dt;
    stepRunner(b, { x: w.x, z: w.z, jump: input.take("jump"), slide: false }, this.world, dt);
    for (const ev of b.ev) { audio.play(ev); if (ev === "land") this.sparks.burst(b.x, b.y + 0.1, b.z, 5, ["#ffffff", "#ffe9b8"], 1.4); }
    const now = areaAt(b.x, b.z); if (now !== this.area) { this.area = now; this.onArea(now); }
  }
  frame(alpha, dt) {
    const p = this.prev, b = this.b, L = (k) => p[k] + (b[k] - p[k]) * alpha, a = p.a + wrapAngle(b.a - p.a) * alpha, x = L("x"), y = L("y"), z = L("z"), { cameras, input } = this.e;
    this.me.root.position.set(x, y, z); this.me.root.rotation.y = a; this.me.pose(b); this.me.update(dt); this.clouds.rotation.y += dt * 0.006; const s = 1 + Math.sin(this.time * 0.9) * 0.012; this.foam.scale.set(s, 1, s);
    const g = this.world.ground(x, z, y + 0.1).y, up = Math.max(0, y - g); this.blobs.begin(this.fixed); if (this.view !== "mata") this.blobs.add(x, g, z, 0.38 * (1 - Math.min(0.9, up / 8))); this.blobs.end(); this.sparks.update(dt);
    cameras.drag(input.takeLook()); cameras.update({ x, y, z, a, v: b.v }, dt, this.view === "belakang" ? height : null);
    if (this.sun.castShadow) { this.sun.position.set(x + 9, y + 22, z + 7); this.sun.target.position.set(x, y, z); }
  }
  destroy() { this.me?.destroy(); for (const t of this.trash) t.destroy ? t.destroy() : t.dispose?.(); this.groundGeo?.dispose(); if (this.mat) disposeMaterial(this.mat); this.root.clear(); }
}
