// Dunia 3D dari sebuah Track3D: tanah, jalan, pagar, gapura, papan lompat, pemacu, dan tanaman.
import { BoxGeometry, BufferGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, Float32BufferAttribute, Fog, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace } from "../../vendor/three.js";
import { AssetManager } from "./asset-manager.js";
import { disposeMaterial, paletteMaterial } from "./palette.js";
import { instances, setInstance } from "./scenery.js";
import { Tiles } from "./tiles.js";
import { mulberry32 } from "../shared/track.js";

export const THEMES = {
  hijau:  { sky: ["#57b8f5", "#c4ecff"], ground: ["#86dc80", "#7bd578"], road: "#8d93b8", curb: ["#ffffff", "#ff6f5e"], ramp: "#ffb03a", light: [0xf4f8ff, 0xa9cf9c], plants: [["pohon", 105], ["cemara", 80], ["semak", 70], ["bunga", 90], ["batu", 20]], pal: {} },
  gurun:  { sky: ["#4fb4ee", "#ffe3b8"], ground: ["#f3cd87", "#efc379"], road: "#a07a68", curb: ["#fff3d6", "#e8703f"], ramp: "#3fb8c9", light: [0xfff6e6, 0xe0b67c], plants: [["kaktus", 130], ["batu", 90], ["semak", 40]], pal: { leaf: "#5cb87a", leaf2: "#8bbf62", stone: "#d59a6a" } },
  jamur:  { sky: ["#57b8f5", "#d2f1ff"], ground: ["#8edb86", "#83d27d"], road: "#a99ad0", curb: ["#ffffff", "#ff7fb0"], ramp: "#ffd23f", dirt: "#d9a978", light: [0xf4f8ff, 0xb2d6a0], plants: [["jamur", 120], ["pohon", 80], ["bunga", 90], ["semak", 50]], big: { jamur: 4.2 }, pal: { pink: "#ff5f7e" } },
  salju:  { sky: ["#7fb7ee", "#eef8ff"], ground: ["#f3f8ff", "#e6effb"], road: "#8fa7cf", curb: ["#ffffff", "#4f8cff"], ramp: "#ff8f6b", dirt: "#c5d6ee", light: [0xffffff, 0xb9cdec], plants: [["cemara", 150], ["boneka_salju", 26], ["batu", 40]], pal: { leaf: "#dcebf7", leaf2: "#8fc3c9", stone: "#b9c8e2" } },
  pantai: { sky: ["#43b4f0", "#d9f6ff"], ground: ["#ffe3a6", "#fbdb99"], road: "#e79a6b", curb: ["#ffffff", "#2fb9e6"], ramp: "#3ecf7a", dirt: "#f3c97c", light: [0xfffaf0, 0xe2cd9c], plants: [["palem", 110], ["payung", 46], ["batu", 30], ["semak", 40]], pal: { stone: "#d6b58c", pink: "#ff6f5e" } },
  permen: { sky: ["#8f8bf5", "#ffd3ec"], ground: ["#ffc4e0", "#fbb6d8"], road: "#7a6bb5", curb: ["#ffffff", "#36c6d9"], ramp: "#ffd23f", light: [0xfff2fb, 0xe6a9d0], plants: [["permen", 110], ["pohon", 60], ["jamur", 60], ["bunga", 50]], pal: { leaf: "#7be0d0", leaf2: "#a9f0dc", wood: "#c98adf", pink: "#ff6fa8", stone: "#c9b6f2" } },
};
// Lintasan tanah Motocross: tema yang sama dengan warna jalan tanah.
for (const [id, from, road, curb] of [["tanah_hijau", "hijau", "#e0935a", "#ffd9a8"], ["tanah_gurun", "gurun", "#c96f45", "#ffe0b0"], ["tanah_pantai", "pantai", "#d98a55", "#2fb9e6"], ["tanah_salju", "salju", "#b98a78", "#8fc3f2"]]) THEMES[id] = { ...THEMES[from], road, curb: ["#ffffff", curb] };
// Trek aksi: jalan jingga seperti lintasan mainan plastik, pinggirannya biru dan kuning.
for (const [id, from, ramp] of [["mainan", "hijau", "#2f7df6"], ["mainan_gurun", "gurun", "#2f7df6"], ["mainan_permen", "permen", "#2fb9e6"]]) THEMES[id] = { ...THEMES[from], road: "#ff7f24", curb: ["#ffd23f", "#2f7df6"], ramp };
export const TRACK_FILES = ["environment/taman.glb", "environment/lintasan.glb", "environment/kart.glb"];

export class TrackWorld {
  constructor(root, track, themeId, gltf, gates, spec) {
    this.root = root; this.track = track; this.theme = THEMES[themeId]; this.trash = []; this.group = new Group(); root.add(this.group); const T = this.theme, own = (x) => (this.trash.push(x), x), sets = Object.keys(gltf).filter((f) => f.startsWith("environment/")), geo = (n) => AssetManager.geometry(gltf[sets.find((f) => gltf[f].scene.getObjectByName(n))], n);
    const cv = document.createElement("canvas"); cv.width = 2; cv.height = 256; const c = cv.getContext("2d"), g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, T.sky[0]); g.addColorStop(0.55, T.sky[1]); g.addColorStop(1, T.sky[1]); c.fillStyle = g; c.fillRect(0, 0, 2, 256); const bg = own(new CanvasTexture(cv)); bg.colorSpace = SRGBColorSpace; root.background = bg; root.fog = new Fog(new Color(T.sky[1]), 40, 95);
    root.add(new HemisphereLight(T.light[0], T.light[1], 1.8)); this.sun = new DirectionalLight(0xfff0d2, 1.9); this.sun.position.set(18, 30, 12); this.sun.shadow.mapSize.set(1024, 1024); Object.assign(this.sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 80 }); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05; root.add(this.sun, this.sun.target);
    this.flat = own(new MeshLambertMaterial({ vertexColors: true })); this.mat = paletteMaterial(T.pal); this.markMat = paletteMaterial({ shirt: "#ff6f5e", accent: "#ff6f5e" }); const put = (m) => (this.group.add(m), own(m), m); this.big = track.length > 1500; this.tiles = new Tiles(this.big ? 130 : 0); this.rails = new Tiles(this.big ? 60 : 0);
    // Pagar mengikuti tepi; tiap potong 4 m.
    const fences = [], inCut = (p, m = 0.6) => { const c = track.nearCut(p.x, p.z); return !!c && !c.past && Math.abs(c.d) < c.limit + m; }, rail = (p, q) => { const len = Math.hypot(q.x - p.x, q.z - p.z); if (len < 1.2) return; fences.push({ x: p.x, y: track.height(p.x, p.z), z: p.z, a: Math.atan2(q.x - p.x, q.z - p.z) + Math.PI, tilt: Math.atan2(track.height(q.x, q.z) - track.height(p.x, p.z), len) }); };
    for (const side of [1, -1]) for (let s = 0; s < track.length; s += 4) { if (track.gapAt(s) || track.gapAt(s + 4) || track.gapAt(s + 2)) continue; const p = track.at(s, side * track.limit), q = track.at(s + 4, side * track.limit); if (!inCut(p) && !inCut(q)) rail(p, q); }
    for (const c of track.cuts) for (const side of [1, -1]) { const at = (i) => { const o = c.pts[Math.min(c.pts.length - 1, i)]; return { x: o.x + Math.cos(o.a) * side * c.limit, z: o.z - Math.sin(o.a) * side * c.limit }; }, every = Math.max(1, Math.round(4 / (c.len / c.pts.length))); for (let i = 0; i < c.pts.length - every; i += every) { const p = at(i), q = at(i + every); if (Math.abs(track.nearMain(p.x, p.z).d) > track.limit && Math.abs(track.nearMain(q.x, q.z).d) > track.limit) rail(p, q); } }
    // Corong menuju putaran 360 derajat.
    for (const l of track.loops ?? []) for (const [from, to] of [[-track.limit, 0.7], [track.limit, 4.5]]) for (let i = 0; i < 4; i++) { const at = (k) => track.at(l.s - 18 + k * 4.4, from + (to - from) * (k / 4)); rail(at(i), at(i + 1)); }
    for (const list of this.rails.split(fences)) this.rails.watch(put(instances(geo("pagar"), this.markMat, list)), list[0].x, list[0].z);
    const gap = track.length / gates; this.gates = Array.from({ length: gates }, (_, i) => track.at(i * gap)); this.mid = track.format === "sprint" ? this.gates.slice(1, gates - 1) : this.gates.slice(1); this.arch = put(instances(geo("gapura"), this.markMat, this.mid, { dynamic: true })); this.start = put(instances(geo("gapura_mulai"), this.markMat, [this.gates[0], ...this.gates.slice(1 + this.mid.length)]));
    // Papan panah di luar tikungan tajam.
    const signs = []; for (let s = 0, last = -99; s < track.length; s += 3) { const k = track.at(s).k; if (Math.abs(k) > 0.038 && s - last > 16) { last = s; const side = k > 0 ? -1 : 1, p = track.at(s + 5, side * (track.half + 2.4)); signs.push({ x: p.x, y: track.height(p.x, p.z), z: p.z, a: p.a, turn: k > 0 ? 1 : -1 }); } }
    this.signs = put(instances(geo("panah"), this.markMat, signs)); signs.forEach((q, i) => setInstance(this.signs, i, { ...q, a: q.a + (q.turn > 0 ? Math.PI : 0) })); this.signs.material = own(this.markMat.clone()); this.signs.material.side = DoubleSide;
    for (const r of track.ramps) { const G = own(new BoxGeometry(r.hx * 2, r.hy * 2, r.hz * 2)), p = G.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && p.getZ(i) > 0) p.setY(i, p.getY(i) + r.rise); G.computeVertexNormals(); const m = new Mesh(G, (this.rampMat ??= own(new MeshLambertMaterial({ color: new Color(T.ramp) })))); m.position.set(r.x, r.y, r.z); m.rotation.y = r.a; m.receiveShadow = true; this.group.add(m); }
    this.pads(own); this.plant(geo, put); this.stunts(own);
    this.clouds = put(instances(geo("awan"), this.mat, Array.from({ length: 12 }, (_, i) => ({ x: (track.box.x0 + track.box.x1) / 2 + Math.cos(i * 0.9) * (70 + (i % 3) * 26), y: 30 + (i % 4) * 5, z: (track.box.z0 + track.box.z1) / 2 + Math.sin(i * 0.9) * (70 + (i % 3) * 26), s: 2 + (i % 3) * 0.8, a: i }))));
    this.quality(spec);
  }
  /** Putaran 360 derajat dan sungai di dasar jurang. */
  stunts(own) {
    const { track, group } = this; if (!track.loops?.length && !track.gaps?.length) return; const c = new Color();
    for (const g of track.gaps) { const p = track.at((g.s0 + g.s1) / 2), G = own(new PlaneGeometry((track.limit + 15) * 2, g.s1 - g.s0 + 5)); G.rotateX(-Math.PI / 2); const m = new Mesh(G, (this.water ??= own(new MeshBasicMaterial({ color: 0x37a6ee })))); m.position.set(p.x, p.y - g.deep + 1.6, p.z); m.rotation.y = p.a; group.add(m); }
    if (!track.loops.length) return; const N = 44, W = 2.05, pos = [], col = [], quad = (a, b, d, e, hex) => { c.set(hex); for (const v of [a, b, d, a, d, e]) { pos.push(v.x, v.y, v.z); c.toArray(col, col.length); } };
    for (const l of track.loops) {
      const at = (i, u, up = 0.03) => { const th = (i / N) * Math.PI * 2, q = track.loopPoint(l, th, u); return { x: q.x - Math.sin(l.a) * Math.sin(th) * up, y: q.y + Math.cos(th) * up, z: q.z - Math.cos(l.a) * Math.sin(th) * up }; };
      for (let i = 0; i < N; i++) { for (const [u0, u1, hex, h] of [[-W, -W + 0.3, "#ffd23f"], [-W + 0.3, -0.12, "#ff7f24"], [-0.12, 0.12, i % 4 < 2 ? "#ffffff" : "#ff7f24"], [0.12, W - 0.3, "#ff7f24"], [W - 0.3, W, "#ffd23f"]]) quad(at(i, u0, h), at(i, u1, h), at(i + 1, u1, h), at(i + 1, u0, h), hex); for (const s of [-W, W]) quad(at(i, s, -0.12), at(i, s, 0.42), at(i + 1, s, 0.42), at(i + 1, s, -0.12), (i >> 1) % 2 ? "#2f7df6" : "#4f97ff"); quad(at(i, -W, -0.12), at(i, W, -0.12), at(i + 1, W, -0.12), at(i + 1, -W, -0.12), "#e0631a"); }
      const T = 9.5, S = Math.sin(l.a), C = Math.cos(l.a), box = (f, d, y, w, h, z) => { const m = new Mesh(own(new BoxGeometry(w, h, z)), (this.frameMat ??= own(new MeshLambertMaterial({ color: 0x2f7df6 })))); m.position.set(l.x + S * f + C * d, l.y + y, l.z + C * f - S * d); m.rotation.y = l.a; group.add(m); }; for (const d of [6.1, -6.1]) box(0, d, T / 2 - 0.3, 0.42, T, 0.42); box(0, 0, T - 0.1, 12.6, 0.46, 0.5);
    }
    const G = own(new BufferGeometry()); G.setAttribute("position", new Float32BufferAttribute(pos, 3)); G.setAttribute("color", new Float32BufferAttribute(col, 3)); G.computeVertexNormals(); const m = new Mesh(G, own(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }))); group.add(m);
  }
  /** Pemacu: papan panah yang bergerak di atas jalan. */
  pads(own) {
    const cv = document.createElement("canvas"); cv.width = cv.height = 64; const c = cv.getContext("2d"); c.fillStyle = "#2fd3e6"; c.fillRect(0, 0, 64, 64); c.strokeStyle = "#fff"; c.lineWidth = 11; for (const y of [-6, 26, 58]) { c.beginPath(); c.moveTo(8, y + 22); c.lineTo(32, y); c.lineTo(56, y + 22); c.stroke(); }
    this.padMap = own(new CanvasTexture(cv)); this.padMap.colorSpace = SRGBColorSpace; this.padMap.wrapS = this.padMap.wrapT = RepeatWrapping; this.padMap.repeat.set(1, 1.6); const G = own(new PlaneGeometry(3.2, 5.2)); G.rotateX(-Math.PI / 2); G.rotateY(Math.PI);
    const items = this.track.boosts.map((b) => ({ x: b.x, y: b.y + 0.09, z: b.z, a: b.a, tilt: -Math.atan2(this.track.at(b.s + 2).y - this.track.at(b.s - 2).y, 4) })); const m = own(instances(G, own(new MeshBasicMaterial({ map: this.padMap, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), items)); this.group.add(m);
  }
  plant(geo, put) {
    const { track } = this, inCut = (p, m) => { const c = track.nearCut(p.x, p.z); return !!c && Math.abs(c.d) < c.limit + m; }, rnd = mulberry32(777), used = [], more = this.big ? Math.min(7, track.length / 1300) : 1, cells = new Map(), cell = (x, z) => `${Math.floor(x / 4)}:${Math.floor(z / 4)}`, taken = (p) => { const i = Math.floor(p.x / 4), j = Math.floor(p.z / 4); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const u of cells.get(`${i + a}:${j + b}`) ?? []) if (Math.hypot(u.x - p.x, u.z - p.z) < 3) return true; return false; }; this.plants = [];
    for (const [kind, n0] of this.theme.plants) { const n = Math.round(n0 * more); const items = []; for (let i = 0, t = 0; i < n && t < n * 30; t++) { const s = rnd() * track.length, side = rnd() < 0.5 ? 1 : -1, d = side * (track.limit + 2.5 + rnd() ** 1.5 * 26), p = track.at(s, d), q = track.near(p.x, p.z); const nd = track.nearMain(p.x, p.z).d; if (Math.abs(nd) < track.limit + 2 || (track.clear && nd < 0 && nd > -track.clear) || inCut(p, 2) || taken(p)) continue; const it = { x: p.x, y: track.height(p.x, p.z), z: p.z, a: rnd() * 6.283, s: ({ pohon: 1.25, cemara: 1.35, kaktus: 1.1, permen: 1.3, batu: 1.4, jamur: 2.2, semak: 1.3, bunga: 1.6, palem: 1.5, payung: 1.3, boneka_salju: 1.2 }[kind] ?? 1) * ((this.theme.big?.[kind] ?? 1) > 1 ? 0.6 + rnd() * 0.6 : 1) * (this.theme.big?.[kind] ? this.theme.big[kind] / 2.2 : 1) * (0.8 + rnd() * 0.5) }; used.push(it); const k = cell(it.x, it.z); cells.set(k, [...(cells.get(k) ?? []), it]); items.push(it); i++; } for (const list of this.tiles.split(items)) this.plants.push(this.tiles.watch(put(instances(geo(kind), this.mat, list, { cast: true })), list[0].x, list[0].z)); }
    this.used = used;
  }
  /** Menghitung ulang jalan dan tanah sesuai tingkat grafis. */
  quality(q) {
    const { track, theme: T } = this, L = track.limit, h = track.half, c = new Color(), step = this.big || q.density < 0.6 ? 2 : 1, N = Math.floor(track.n / step), off = [-(L + 7), -(L + 6), -L, -(h + 0.7), -h, -0.13, 0.13, h, h + 0.7, L, L + 6, L + 7];
    const normal = (x, z) => { const e = 0.6, nx = track.height(x - e, z) - track.height(x + e, z), nz = track.height(x, z - e) - track.height(x, z + e), l = Math.hypot(nx, 2 * e, nz); return [nx / l, (2 * e) / l, nz / l]; };
    const rows = Array.from({ length: N }, (_, i) => off.map((d, k) => { const p = track.at(i * step * track.step, d), road = k > 2 && k < 9 && !track.gapAt(i * step * track.step), y = (road ? p.y : track.height(p.x, p.z)) + (k === 0 || k === 11 ? -1.8 : 0.02); return { p: [p.x, y, p.z], n: normal(p.x, p.z) }; }));
    const pos = [], nor = [], col = [], put = (v) => { pos.push(...v.p); nor.push(...v.n); c.toArray(col, col.length); };
    const cliff = track.gaps?.length ? (i) => track.gapAt(i * step * track.step) || track.gapAt((i + 1) * step * track.step) : () => false, paint = (k, i) => (cliff(i) ? ((k + i) % 2 ? "#a8704d" : "#955f40") : k < 3 || k > 7 ? T.ground[(i >> 2) % 2] : k === 3 || k === 7 ? T.curb[(i * step >> 1) % 2] : k === 5 ? ((i * step >> 2) % 2 ? T.road : "#ffffff") : T.road);
    for (let i = 0; i < N; i++) for (let k = 0; k < off.length - 1; k++) { const a = rows[i], b = rows[(i + 1) % N]; c.set(paint(k, i)); put(a[k]); put(b[k]); put(b[k + 1]); put(a[k]); put(b[k + 1]); put(a[k + 1]); }
    // Jalan pintas: jalur tanah di antara dua ruas jalan.
    for (const q2 of track.cuts) { const H = q2.half, off2 = [-(H + 5), -(H + 0.5), -H, H, H + 0.5, H + 5], R2 = q2.pts.map((o) => off2.map((d) => { const x = o.x + Math.cos(o.a) * d, z = o.z - Math.sin(o.a) * d; return { p: [x, track.height(x, z) + (Math.abs(d) > H + 1 ? 0.015 : 0.05), z], n: normal(x, z), m: Math.abs(track.nearMain(x, z).d) }; })); for (let i = 0; i < R2.length - 1; i++) for (let k = 0; k < 5; k++) { const a = R2[i], b = R2[i + 1]; if (Math.min(a[k].m, a[k + 1].m, b[k].m, b[k + 1].m) < h + 0.75) continue; c.set(k === 2 ? T.dirt ?? "#d9a978" : k === 1 || k === 3 ? "#ffffff" : T.ground[(i >> 3) % 2]); put(a[k]); put(b[k]); put(b[k + 1]); put(a[k]); put(b[k + 1]); put(a[k + 1]); } }
    this.group.add(...this.tiles.build(pos, nor, col, this.flat, "jalan"));
    const { x0, x1, z0, z1 } = track.box, cell = q.terrain < 60 ? 5.5 : q.terrain < 80 ? 4.5 : 3.6, w = Math.ceil((x1 - x0) / cell), d = Math.ceil((z1 - z0) / cell), V = [], P = [], M = [], K = [];
    for (let j = 0; j <= d; j++) for (let i = 0; i <= w; i++) { const x = x0 + i * cell, z = z0 + j * cell, near = Math.min(Math.abs(track.nearMain(x, z).d), track.cuts.length && track.nearCut(x, z) && !track.nearCut(x, z).past ? Math.abs(track.nearCut(x, z).d) + L - track.cuts[0].half : 99), edge = Math.min(i, j, w - i, d - j) === 0; V.push({ p: [x, track.height(x, z) - (near < L + 5.4 ? 1.6 : 0) - (edge ? 6 : 0), z], n: normal(x, z) }); }
    const put2 = (v) => { P.push(...v.p); M.push(...v.n); c.toArray(K, K.length); };
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const a = V[j * (w + 1) + i], b = V[j * (w + 1) + i + 1], e = V[(j + 1) * (w + 1) + i], f = V[(j + 1) * (w + 1) + i + 1]; c.set(T.ground[(i + j) % 2]); put2(a); put2(e); put2(b); put2(b); put2(e); put2(f); }
    this.group.add(...this.tiles.build(P, M, K, this.flat, "tanah")); this.far = q.far;
    this.root.fog.near = q.far * 0.45; this.root.fog.far = q.far; this.sun.castShadow = q.shadows; for (const p of this.plants) { p.userData.all ??= p.count; p.count = Math.round(p.userData.all * q.density); } this.root.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
  }
  /** next = nomor gapura berikutnya, dibuat berdenyut supaya mudah dikenali. */
  frame(time, dt, next, p) {
    this.padMap.offset.y -= dt * 1.6; this.mid.forEach((g, i) => setInstance(this.arch, i, { ...g, s: i + 1 === next ? 1 + Math.sin(time * 5) * 0.03 : 0.96 })); this.arch.instanceMatrix.needsUpdate = true; if (this.big && p && (this.beat = (this.beat ?? 0) + 1) % 10 === 1) { this.tiles.cull(p.x, p.z, this.far); this.rails.cull(p.x, p.z, this.far * 0.62); }
    if (this.sun.castShadow) { this.sun.position.set(p.x + 9, p.y + 22, p.z + 7); this.sun.target.position.set(p.x, p.y, p.z); }
  }
  destroy() { for (const t of this.trash) t.dispose?.(); this.tiles.drop(); this.rails.drop(); disposeMaterial(this.mat); disposeMaterial(this.markMat); }
}
