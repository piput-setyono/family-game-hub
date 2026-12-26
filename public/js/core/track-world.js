// Dunia 3D dari sebuah Track3D: tanah, jalan, pagar, gapura, papan lompat, pemacu, dan tanaman.
import { BoxGeometry, BufferGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, Float32BufferAttribute, Fog, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace } from "../../vendor/three.js";
import { AssetManager } from "./asset-manager.js";
import { disposeMaterial, paletteMaterial } from "./palette.js";
import { instances, setInstance } from "./scenery.js";
import { mulberry32 } from "../shared/track.js";

export const THEMES = {
  hijau:  { sky: ["#57b8f5", "#c4ecff"], ground: ["#86dc80", "#7bd578"], road: "#8d93b8", curb: ["#ffffff", "#ff6f5e"], ramp: "#ffb03a", light: [0xf4f8ff, 0xa9cf9c], plants: [["pohon", 105], ["cemara", 80], ["semak", 70], ["bunga", 90], ["batu", 20]], pal: {} },
  gurun:  { sky: ["#4fb4ee", "#ffe3b8"], ground: ["#f3cd87", "#efc379"], road: "#a07a68", curb: ["#fff3d6", "#e8703f"], ramp: "#3fb8c9", light: [0xfff6e6, 0xe0b67c], plants: [["kaktus", 130], ["batu", 90], ["semak", 40]], pal: { leaf: "#5cb87a", leaf2: "#8bbf62", stone: "#d59a6a" } },
  permen: { sky: ["#8f8bf5", "#ffd3ec"], ground: ["#ffc4e0", "#fbb6d8"], road: "#7a6bb5", curb: ["#ffffff", "#36c6d9"], ramp: "#ffd23f", light: [0xfff2fb, 0xe6a9d0], plants: [["permen", 110], ["pohon", 60], ["jamur", 60], ["bunga", 50]], pal: { leaf: "#7be0d0", leaf2: "#a9f0dc", wood: "#c98adf", pink: "#ff6fa8", stone: "#c9b6f2" } },
};
export const TRACK_FILES = ["environment/taman.glb", "environment/lintasan.glb"];

export class TrackWorld {
  constructor(root, track, themeId, gltf, gates, spec) {
    this.root = root; this.track = track; this.theme = THEMES[themeId]; this.trash = []; this.group = new Group(); root.add(this.group); const T = this.theme, own = (x) => (this.trash.push(x), x), geo = (n) => AssetManager.geometry(gltf[TRACK_FILES[gltf[TRACK_FILES[1]].scene.getObjectByName(n) ? 1 : 0]], n);
    const cv = document.createElement("canvas"); cv.width = 2; cv.height = 256; const c = cv.getContext("2d"), g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, T.sky[0]); g.addColorStop(0.55, T.sky[1]); g.addColorStop(1, T.sky[1]); c.fillStyle = g; c.fillRect(0, 0, 2, 256); const bg = own(new CanvasTexture(cv)); bg.colorSpace = SRGBColorSpace; root.background = bg; root.fog = new Fog(new Color(T.sky[1]), 40, 95);
    root.add(new HemisphereLight(T.light[0], T.light[1], 1.8)); this.sun = new DirectionalLight(0xfff0d2, 1.9); this.sun.position.set(18, 30, 12); this.sun.shadow.mapSize.set(1024, 1024); Object.assign(this.sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 80 }); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05; root.add(this.sun, this.sun.target);
    this.flat = own(new MeshLambertMaterial({ vertexColors: true })); this.mat = paletteMaterial(T.pal); this.markMat = paletteMaterial({ shirt: "#ff6f5e", accent: "#ff6f5e" }); const put = (m) => (this.group.add(m), own(m), m);
    this.land = new Mesh(new BufferGeometry(), this.flat); this.road = new Mesh(new BufferGeometry(), this.flat); this.road.receiveShadow = this.land.receiveShadow = true; this.group.add(this.land, this.road);
    // Pagar mengikuti tepi; tiap potong 4 m.
    const fences = []; for (const side of [1, -1]) for (let s = 0; s < track.length; s += 4) { const p = track.at(s, side * track.limit), q = track.at(s + 4, side * track.limit), len = Math.hypot(q.x - p.x, q.z - p.z); if (len < 1.2) continue; fences.push({ x: p.x, y: track.height(p.x, p.z), z: p.z, a: Math.atan2(q.x - p.x, q.z - p.z) + Math.PI, k: len / 4, tilt: Math.atan2(track.height(q.x, q.z) - track.height(p.x, p.z), len) }); }
    this.fence = put(instances(geo("pagar"), this.markMat, fences)); 
    const gap = track.length / gates; this.gates = Array.from({ length: gates }, (_, i) => track.at(i * gap)); this.arch = put(instances(geo("gapura"), this.markMat, this.gates.slice(1), { dynamic: true })); this.start = put(instances(geo("gapura_mulai"), this.markMat, [this.gates[0]]));
    // Papan panah di luar tikungan tajam.
    const signs = []; for (let s = 0, last = -99; s < track.length; s += 3) { const k = track.at(s).k; if (Math.abs(k) > 0.038 && s - last > 16) { last = s; const side = k > 0 ? -1 : 1, p = track.at(s + 5, side * (track.half + 2.4)); signs.push({ x: p.x, y: track.height(p.x, p.z), z: p.z, a: p.a, turn: k > 0 ? 1 : -1 }); } }
    this.signs = put(instances(geo("panah"), this.markMat, signs)); signs.forEach((q, i) => setInstance(this.signs, i, { ...q, a: q.a + (q.turn > 0 ? Math.PI : 0) })); this.signs.material = own(this.markMat.clone()); this.signs.material.side = DoubleSide;
    for (const r of track.ramps) { const G = own(new BoxGeometry(r.hx * 2, r.hy * 2, r.hz * 2)), p = G.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && p.getZ(i) > 0) p.setY(i, p.getY(i) + r.rise); G.computeVertexNormals(); const m = new Mesh(G, (this.rampMat ??= own(new MeshLambertMaterial({ color: new Color(T.ramp) })))); m.position.set(r.x, r.y, r.z); m.rotation.y = r.a; m.receiveShadow = true; this.group.add(m); }
    this.pads(own); this.plant(geo, put);
    this.clouds = put(instances(geo("awan"), this.mat, Array.from({ length: 12 }, (_, i) => ({ x: (track.box.x0 + track.box.x1) / 2 + Math.cos(i * 0.9) * (70 + (i % 3) * 26), y: 30 + (i % 4) * 5, z: (track.box.z0 + track.box.z1) / 2 + Math.sin(i * 0.9) * (70 + (i % 3) * 26), s: 2 + (i % 3) * 0.8, a: i }))));
    this.quality(spec);
  }
  /** Pemacu: papan panah yang bergerak di atas jalan. */
  pads(own) {
    const cv = document.createElement("canvas"); cv.width = cv.height = 64; const c = cv.getContext("2d"); c.fillStyle = "#2fd3e6"; c.fillRect(0, 0, 64, 64); c.strokeStyle = "#fff"; c.lineWidth = 11; for (const y of [-6, 26, 58]) { c.beginPath(); c.moveTo(8, y + 22); c.lineTo(32, y); c.lineTo(56, y + 22); c.stroke(); }
    this.padMap = own(new CanvasTexture(cv)); this.padMap.colorSpace = SRGBColorSpace; this.padMap.wrapS = this.padMap.wrapT = RepeatWrapping; this.padMap.repeat.set(1, 1.6); const G = own(new PlaneGeometry(3.2, 5.2)); G.rotateX(-Math.PI / 2); G.rotateY(Math.PI);
    const items = this.track.boosts.map((b) => ({ x: b.x, y: b.y + 0.09, z: b.z, a: b.a, tilt: -Math.atan2(this.track.at(b.s + 2).y - this.track.at(b.s - 2).y, 4) })); const m = own(instances(G, own(new MeshBasicMaterial({ map: this.padMap, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), items)); this.group.add(m);
  }
  plant(geo, put) {
    const { track } = this, rnd = mulberry32(777), used = []; this.plants = [];
    for (const [kind, n] of this.theme.plants) { const items = []; for (let i = 0, t = 0; i < n && t < n * 30; t++) { const s = rnd() * track.length, side = rnd() < 0.5 ? 1 : -1, d = side * (track.limit + 2.5 + rnd() ** 1.5 * 26), p = track.at(s, d), q = track.near(p.x, p.z); if (Math.abs(q.d) < track.limit + 2 || used.some((u) => Math.hypot(u.x - p.x, u.z - p.z) < 3)) continue; const it = { x: p.x, y: track.height(p.x, p.z), z: p.z, a: rnd() * 6.283, s: ({ pohon: 1.25, cemara: 1.35, kaktus: 1.1, permen: 1.3, batu: 1.4, jamur: 2.2, semak: 1.3, bunga: 1.6 }[kind] ?? 1) * (0.8 + rnd() * 0.5) }; used.push(it); items.push(it); i++; } if (items.length) this.plants.push(put(instances(geo(kind), this.mat, items, { cast: true }))); }
    this.used = used;
  }
  /** Menghitung ulang jalan dan tanah sesuai tingkat grafis. */
  quality(q) {
    const { track, theme: T } = this, L = track.limit, h = track.half, c = new Color(), step = q.density < 0.6 ? 2 : 1, N = Math.floor(track.n / step), off = [-(L + 7), -(L + 6), -L, -(h + 0.7), -h, -0.13, 0.13, h, h + 0.7, L, L + 6, L + 7];
    const normal = (x, z) => { const e = 0.6, nx = track.height(x - e, z) - track.height(x + e, z), nz = track.height(x, z - e) - track.height(x, z + e), l = Math.hypot(nx, 2 * e, nz); return [nx / l, (2 * e) / l, nz / l]; };
    const rows = Array.from({ length: N }, (_, i) => off.map((d, k) => { const p = track.at(i * step * track.step, d), road = k > 2 && k < 9, y = (road ? p.y : track.height(p.x, p.z)) + (k === 0 || k === 11 ? -1.8 : 0.02); return { p: [p.x, y, p.z], n: normal(p.x, p.z) }; }));
    const pos = [], nor = [], col = [], put = (v) => { pos.push(...v.p); nor.push(...v.n); c.toArray(col, col.length); };
    const paint = (k, i) => (k < 3 || k > 7 ? T.ground[(i >> 2) % 2] : k === 3 || k === 7 ? T.curb[(i * step >> 1) % 2] : k === 5 ? ((i * step >> 2) % 2 ? T.road : "#ffffff") : T.road);
    for (let i = 0; i < N; i++) for (let k = 0; k < off.length - 1; k++) { const a = rows[i], b = rows[(i + 1) % N]; c.set(paint(k, i)); put(a[k]); put(b[k]); put(b[k + 1]); put(a[k]); put(b[k + 1]); put(a[k + 1]); }
    this.fill(this.road, pos, nor, col);
    const { x0, x1, z0, z1 } = track.box, cell = q.terrain < 60 ? 5.5 : q.terrain < 80 ? 4.5 : 3.6, w = Math.ceil((x1 - x0) / cell), d = Math.ceil((z1 - z0) / cell), V = [], P = [], M = [], K = [];
    for (let j = 0; j <= d; j++) for (let i = 0; i <= w; i++) { const x = x0 + i * cell, z = z0 + j * cell, near = Math.abs(track.near(x, z).d), edge = Math.min(i, j, w - i, d - j) === 0; V.push({ p: [x, track.height(x, z) - (near < L + 5.4 ? 1.6 : 0) - (edge ? 6 : 0), z], n: normal(x, z) }); }
    const put2 = (v) => { P.push(...v.p); M.push(...v.n); c.toArray(K, K.length); };
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const a = V[j * (w + 1) + i], b = V[j * (w + 1) + i + 1], e = V[(j + 1) * (w + 1) + i], f = V[(j + 1) * (w + 1) + i + 1]; c.set(T.ground[(i + j) % 2]); put2(a); put2(e); put2(b); put2(b); put2(e); put2(f); }
    this.fill(this.land, P, M, K);
    this.root.fog.near = q.far * 0.45; this.root.fog.far = q.far; this.sun.castShadow = q.shadows; for (const p of this.plants) { p.userData.all ??= p.count; p.count = Math.round(p.userData.all * q.density); } this.root.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
  }
  fill(mesh, pos, nor, col) { mesh.geometry.dispose(); const g = (mesh.geometry = new BufferGeometry()); g.setAttribute("position", new Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new Float32BufferAttribute(nor, 3)); g.setAttribute("color", new Float32BufferAttribute(col, 3)); }
  /** next = nomor gapura berikutnya, dibuat berdenyut supaya mudah dikenali. */
  frame(time, dt, next, p) {
    this.padMap.offset.y -= dt * 1.6; this.gates.slice(1).forEach((g, i) => setInstance(this.arch, i, { ...g, s: i + 1 === next ? 1 + Math.sin(time * 5) * 0.03 : 0.96 })); this.arch.instanceMatrix.needsUpdate = true;
    if (this.sun.castShadow) { this.sun.position.set(p.x + 9, p.y + 22, p.z + 7); this.sun.target.position.set(p.x, p.y, p.z); }
  }
  destroy() { for (const t of this.trash) t.dispose?.(); this.land.geometry.dispose(); this.road.geometry.dispose(); disposeMaterial(this.mat); disposeMaterial(this.markMat); }
}
