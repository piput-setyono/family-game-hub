// Dunia 3D Maze Room dengan Three.js. Tekstur, cahaya obor, dan karakter dibuat prosedural.
import * as T from "../../../vendor/three.js";
import { CELL, ITEMS, doorOpen } from "../../shared/maze.js";
import { mulberry32 } from "../../shared/track.js";
import { driver } from "../../game/kart-art.js";
import { WALL } from "./physics.js";

export const H = 2.75, EYE = 1.5;
export const COLORS = [0xff6f5e, 0x4f9cff, 0xffd23f, 0x3ecf7a, 0xc58bff, 0xff8fc0, 0x2fd3e6, 0xffffff];

// ---- Tekstur: peta tinggi -> warna + normal, supaya batu terlihat timbul ----
function stoneTexture(kind) {
  const N = 256, h = new Float32Array(N * N), tone = new Float32Array(N * N), rnd = mulberry32(kind === "wall" ? 11 : 23), rows = kind === "wall" ? 6 : 4;
  const noise = (() => { const g = Array.from({ length: 1024 }, rnd); return (x, y, f) => { const X = x * f / N, Y = y * f / N, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, at = (a, b) => g[(((b % f) + f) % f * 31 + ((a % f) + f) % f) & 1023], s = (t) => t * t * (3 - 2 * t); return at(i, j) * (1 - s(u)) * (1 - s(v)) + at(i + 1, j) * s(u) * (1 - s(v)) + at(i, j + 1) * (1 - s(u)) * s(v) + at(i + 1, j + 1) * s(u) * s(v); }; })();
  const shades = Array.from({ length: 64 }, rnd);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const r = Math.floor((y / N) * rows), bw = kind === "wall" ? N / 3 : N / 4, off = kind === "wall" ? (r % 2) * bw * 0.5 : 0, bx = (x + off) % N, col = Math.floor(bx / bw), rh = N / rows;
    const ex = Math.min(bx % bw, bw - (bx % bw)), ey = Math.min(y % rh, rh - (y % rh)), wob = (noise(x, y, 16) - 0.5) * 3, e = Math.min(ex, ey) + wob;
    const edge = Math.max(0, Math.min(1, (e - 1.2) / 5)), n = noise(x, y, 8) * 0.5 + noise(x, y, 32) * 0.5;
    h[y * N + x] = edge * (0.8 + n * 0.45); tone[y * N + x] = (0.24 + edge * 0.6) * (0.74 + shades[(r * 7 + col * 13) & 63] * 0.4) * (0.78 + n * 0.45);
  }
  const make = (fn) => { const c = Object.assign(document.createElement("canvas"), { width: N, height: N }), x = c.getContext("2d"), im = x.createImageData(N, N); for (let i = 0; i < N * N; i++) { const [r, g, b] = fn(i); im.data.set([r, g, b, 255], i * 4); } x.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; };
  const tint = kind === "wall" ? [206, 178, 200] : [186, 172, 178];
  const map = make((i) => tint.map((c) => Math.min(255, c * tone[i]))); map.colorSpace = T.SRGBColorSpace;
  const normal = make((i) => { const x = i % N, y = (i / N) | 0, dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x], l = Math.hypot(dx * 1.7, dy * 1.7, 1); return [128 - (dx * 1.7 / l) * 127, 128 + (dy * 1.7 / l) * 127, 128 + 127 / l]; });
  return { map, normalMap: normal };
}
function glow(color) { const c = Object.assign(document.createElement("canvas"), { width: 64, height: 64 }), x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "#fff"); g.addColorStop(0.25, color); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
function iconTexture(icon, color) { const c = Object.assign(document.createElement("canvas"), { width: 128, height: 128 }), x = c.getContext("2d"); x.beginPath(); x.arc(64, 64, 56, 0, 7); x.fillStyle = `#${color.toString(16).padStart(6, "0")}`; x.fill(); x.lineWidth = 8; x.strokeStyle = "#fff"; x.stroke(); x.font = "62px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(icon, 64, 70); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
function nameTexture(name, color) { const c = Object.assign(document.createElement("canvas"), { width: 512, height: 112 }), x = c.getContext("2d"); x.font = "900 60px Nunito, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineWidth = 16; x.lineJoin = "round"; x.strokeStyle = "#0d1b4c"; x.strokeText(name, 256, 58); x.fillStyle = `#${color.toString(16).padStart(6, "0")}`; x.fillText(name, 256, 58); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }

// Pengumpul geometri: ribuan sisi dinding menjadi satu mesh (satu draw call).
class Builder {
  constructor() { this.p = []; this.n = []; this.uv = []; this.l = []; this.i = []; }
  quad(o, u, v, normal, [su, sv], uv, light) { // o + u*s + v*t, dibagi su x sv supaya cahaya obor halus
    const base = this.p.length / 3;
    for (let b = 0; b <= sv; b++) for (let a = 0; a <= su; a++) { const s = a / su, t = b / sv, q = [0, 1, 2].map((k) => o[k] + u[k] * s + v[k] * t); this.p.push(...q); this.n.push(...normal); this.uv.push(uv[0] + uv[2] * s, uv[1] + uv[3] * t); this.l.push(...light(q)); }
    for (let b = 0; b < sv; b++) for (let a = 0; a < su; a++) { const i = base + b * (su + 1) + a, j = i + su + 1; this.i.push(i, i + 1, j + 1, i, j + 1, j); }
  }
  mesh(mat) { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(this.n, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2)); g.setAttribute("aLight", new T.Float32BufferAttribute(this.l, 3)); g.setIndex(this.i); return new T.Mesh(g, mat); }
}
/** Material batu yang menambahkan cahaya obor yang sudah dihitung per titik. */
function litStone(tex) {
  const m = new T.MeshStandardMaterial({ ...tex, roughness: 0.92, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aLight; varying vec3 vL;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvL = aLight;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vL;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vL;");
  };
  return m;
}

export class MazeWorld {
  constructor(canvas, maze, { quality = 2 } = {}) {
    this.maze = maze; this.canvas = canvas; this.quality = quality; this.time = 0;
    this.renderer = new T.WebGLRenderer({ canvas, antialias: quality > 1, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = quality > 0; this.renderer.shadowMap.type = T.PCFShadowMap;
    this.scene = new T.Scene(); this.scene.background = new T.Color(0x0a0720); this.scene.fog = new T.FogExp2(0x140d33, 0.05);
    this.camera = new T.PerspectiveCamera(72, 1, 0.05, 90);
    this.scene.add(new T.HemisphereLight(0x8f86d8, 0x3a2440, 0.62));
    this.lamp = new T.PointLight(0xffc98a, 9, 11, 1.7); this.scene.add(this.lamp);
    this.spot = new T.SpotLight(0xffd9a8, 34, 17, 0.62, 0.75, 1.5); this.spot.castShadow = quality > 0; this.spot.shadow.mapSize.set(quality > 1 ? 1024 : 512, quality > 1 ? 1024 : 512); this.spot.shadow.bias = -0.002; this.spot.shadow.normalBias = 0.03; this.scene.add(this.spot, this.spot.target);
    this.sight = maze.level.sight; this.fogNow = this.sight;
    this.placeTorches(); this.buildStone(); this.buildDoors(); this.buildItems(); this.buildExit();
    this.players = {}; this.sparks = []; this.placed = {};
    this.resize();
  }
  placeTorches() {
    const { maze } = this, rnd = mulberry32(maze.exit * 97 + maze.n); this.torches = [];
    for (let c = 0; c < maze.n * maze.n; c++) {
      if (c !== 0 && c !== maze.exit && rnd() > 0.2) continue;
      const d = [3, 2, 1, 0].find((k) => !maze.open[c][k]); if (d === undefined) continue;
      const p = maze.center(c), k = CELL / 2 - WALL - 0.12, dx = [1, 0, -1, 0][d], dz = [0, 1, 0, -1][d]; this.torches.push({ x: p.x + dx * k, z: p.z + dz * k, y: 1.72, reach: maze.distances(c).map((v) => v <= 2) });
    }
  }
  buildStone() {
    const { maze } = this, n = maze.n, walls = new Builder(), floor = new Builder(), ceil = new Builder(), L = n * CELL;
    // Cahaya obor hanya menerangi sel yang terhubung lewat lorong, jadi tidak tembus dinding.
    const lit = (cell) => { const near = this.torches.filter((t) => t.reach[cell]); return (q) => { let s = 0; for (const t of near) { const d2 = (q[0] - t.x) ** 2 + (q[1] - t.y) ** 2 + (q[2] - t.z) ** 2; s += 1 / (0.75 + d2 * 0.62); } s = Math.min(1.25, s); return [s * 1.0, s * 0.62, s * 0.3]; }; };
    const top = H, e = WALL, W = [3, 4], uvw = (len) => [0, 0, len / 1.6, H / 1.6];
    for (let c = 0; c < n * n; c++) {
      const x = (c % n) * CELL, z = Math.floor(c / n) * CELL, l = lit(c);
      floor.quad([x, 0, z + CELL], [CELL, 0, 0], [0, 0, -CELL], [0, 1, 0], [4, 4], [x / 2, z / 2, CELL / 2, CELL / 2], l);
      ceil.quad([x, top, z], [CELL, 0, 0], [0, 0, CELL], [0, -1, 0], [3, 3], [x / 2, z / 2, CELL / 2, CELL / 2], l);
      const solid = (d) => !maze.open[c][d], secret = (d) => maze.doorAt(c, d)?.type === "secret";
      const side = (d) => solid(d) && !secret(d);
      if (side(0)) walls.quad([x + CELL - e, 0, z], [0, 0, CELL], [0, top, 0], [-1, 0, 0], W, uvw(CELL), l);
      if (side(2)) walls.quad([x + e, 0, z + CELL], [0, 0, -CELL], [0, top, 0], [1, 0, 0], W, uvw(CELL), l);
      if (side(1)) walls.quad([x + CELL, 0, z + CELL - e], [-CELL, 0, 0], [0, top, 0], [0, 0, -1], W, uvw(CELL), l);
      if (side(3)) walls.quad([x, 0, z + e], [CELL, 0, 0], [0, top, 0], [0, 0, 1], W, uvw(CELL), l);
    }
    // Tiang di setiap persimpangan dinding
    const s = WALL + 0.05;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const x = i * CELL, z = j * CELL, cells = [[i, j, 1], [i - 1, j, -1]].filter(([a]) => a >= 0 && a < n), l = lit(Math.min(n - 1, j) * n + Math.min(n - 1, cells[0]?.[0] ?? 0));
      const f = (o, u, nrm) => walls.quad(o, u, [0, top, 0], nrm, [1, 3], [0, 0, 0.24, H / 1.6], l);
      f([x - s, 0, z + s], [2 * s, 0, 0], [0, 0, 1]); f([x + s, 0, z - s], [-2 * s, 0, 0], [0, 0, -1]); f([x + s, 0, z + s], [0, 0, -2 * s], [1, 0, 0]); f([x - s, 0, z - s], [0, 0, 2 * s], [-1, 0, 0]);
    }
    const tw = stoneTexture("wall"), tf = stoneTexture("floor");
    this.wallMat = litStone(tw); const fm = litStone(tf), cm = litStone(tf); cm.color.set(0x8f7fb0);
    const w = walls.mesh(this.wallMat), g = floor.mesh(fm), r = ceil.mesh(cm); w.castShadow = w.receiveShadow = g.receiveShadow = true; this.scene.add(w, g, r);
    // Obor: tangkai + nyala
    const flame = new T.SpriteMaterial({ map: glow("rgba(255,170,60,.95)"), blending: T.AdditiveBlending, depthWrite: false, fog: true }), stick = new T.CylinderGeometry(0.045, 0.03, 0.42, 6), wood = new T.MeshLambertMaterial({ color: 0x6b3f2a, emissive: 0x3a1c0c });
    this.flames = this.torches.map((t) => { const m = new T.Mesh(stick, wood); m.position.set(t.x, t.y - 0.25, t.z); const f = new T.Sprite(flame); f.position.set(t.x, t.y + 0.06, t.z); this.scene.add(m, f); return f; });
    void L;
  }
  buildDoors() {
    this.doors = {};
    const wood = new T.MeshStandardMaterial({ color: 0x9a5f38, roughness: 0.8 }), iron = new T.MeshStandardMaterial({ color: 0x555b75, roughness: 0.5, metalness: 0.6 }), gold = new T.MeshStandardMaterial({ color: 0xffc53d, roughness: 0.35, metalness: 0.5, emissive: 0x6b4300 });
    for (const d of Object.values(this.maze.doors)) {
      const g = new T.Group(), w = CELL - 0.3, add = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
      if (d.type === "secret") { // tampak seperti dinding biasa, dengan celah tipis bercahaya sebagai petunjuk
        const b = new Builder(), dark = () => [0.06, 0.05, 0.09];
        for (const s of [1, -1]) b.quad([(-s * w) / 2, 0, s * WALL], [s * w, 0, 0], [0, H, 0], [0, 0, s], [1, 1], [0, 0, CELL / 1.6, H / 1.6], dark);
        const m = b.mesh(this.wallMat); m.castShadow = true; g.add(m);
        const slit = new T.MeshBasicMaterial({ color: 0x8f7bff, transparent: true, opacity: 0.5 }); for (const s of [1, -1]) { const q = new T.Mesh(new T.BoxGeometry(0.02, H * 0.9, WALL * 2 + 0.03), slit); q.position.set((s * w) / 2, H / 2, 0); g.add(q); }
      } else {
        for (let i = 0; i < 4; i++) add(new T.BoxGeometry(w / 4 - 0.03, H - 0.25, 0.14), wood, -w / 2 + (i + 0.5) * (w / 4), (H - 0.25) / 2, 0);
        for (const y of [0.55, 1.9]) add(new T.BoxGeometry(w, 0.16, 0.2), d.type === "locked" ? gold : iron, 0, y, 0);
        if (d.type === "locked") { for (const s of [1, -1]) { add(new T.BoxGeometry(0.42, 0.36, 0.08), gold, 0, 1.2, s * 0.14); const ring = add(new T.TorusGeometry(0.14, 0.04, 6, 14), gold, 0, 1.42, s * 0.14); ring.castShadow = false; } }
        else for (const s of [1, -1]) add(new T.SphereGeometry(0.08, 8, 6), gold, w / 2 - 0.3, 1.2, s * 0.13);
        const lintel = new T.Mesh(new T.BoxGeometry(CELL, 0.3, 0.34), wood); lintel.position.set(d.x, H - 0.12, d.z); if (d.dir === 0) lintel.rotation.y = Math.PI / 2; this.scene.add(lintel);
      }
      const chain = new T.Mesh(new T.TorusGeometry(0.4, 0.07, 6, 18), new T.MeshBasicMaterial({ color: 0xff5d73 })); chain.position.set(0, 1.3, 0); chain.scale.z = 4; chain.visible = false; g.add(chain);
      g.position.set(d.x, 0, d.z); if (d.dir === 0) g.rotation.y = Math.PI / 2; this.scene.add(g); this.doors[d.id] = { d, g, chain, k: 0 };
    }
  }
  buildItems() {
    this.items = {}; const gem = new T.OctahedronGeometry(0.2, 0), shadow = new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.4, depthWrite: false }), disc = new T.CircleGeometry(0.26, 14), icons = {}, halo = {};
    const gemMat = [0x5fe0f2, 0xff8fc0, 0xb99cff].map((c) => new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.1, flatShading: true }));
    let k = 0;
    for (const [id, it] of Object.entries(this.maze.items)) {
      const g = new T.Group(), spec = ITEMS[it.kind]; let body;
      if (it.kind === "crystal") { body = new T.Mesh(gem, gemMat[k++ % 3]); body.scale.y = 1.55; }
      else if (it.kind === "chest") {
        body = new T.Group(); const wood = new T.MeshStandardMaterial({ color: 0xa5602f, roughness: 0.7 }), gold = new T.MeshStandardMaterial({ color: 0xffc53d, emissive: 0x7a4e00, roughness: 0.35, metalness: 0.4 });
        const p = (geo, m, x, y, z) => { const q = new T.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = true; body.add(q); }; p(new T.BoxGeometry(0.95, 0.45, 0.6), wood, 0, 0.24, 0); const lid = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 0.95, 12, 1, false, 0, Math.PI), wood); lid.rotation.z = Math.PI / 2; lid.position.y = 0.46; body.add(lid); for (const x of [-0.36, 0.36]) p(new T.BoxGeometry(0.09, 0.5, 0.64), gold, x, 0.26, 0); p(new T.BoxGeometry(0.18, 0.2, 0.1), gold, 0, 0.42, 0.31); body.rotation.y = [1.571, 0, -1.571, 3.142][this.maze.open[it.cell].indexOf(true)];
      } else { icons[it.kind] ??= new T.SpriteMaterial({ map: iconTexture(spec.icon, spec.color), fog: true }); body = new T.Sprite(icons[it.kind]); body.scale.setScalar(0.52); }
      const key = spec.color; halo[key] ??= new T.SpriteMaterial({ map: glow(`#${key.toString(16).padStart(6, "0")}`), blending: T.AdditiveBlending, depthWrite: false, opacity: 0.5 });
      const h = new T.Sprite(halo[key]); h.scale.setScalar(it.kind === "chest" ? 2 : 1.15); h.position.y = it.kind === "chest" ? 0.5 : 0.85;
      const sh = new T.Mesh(disc, shadow); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02; g.add(sh, h, body); g.position.set(it.x, 0, it.z); this.scene.add(g); this.items[id] = { it, g, body, phase: (it.x * 7 + it.z) % 6, on: true };
    }
    // Jebakan: lempeng berduri di lantai
    const plate = new T.CylinderGeometry(0.46, 0.5, 0.05, 14), spike = new T.CylinderGeometry(0, 0.06, 0.2, 5); this.trapMat = new T.MeshStandardMaterial({ color: 0x5a3550, roughness: 0.6 }); this.spikeMat = new T.MeshStandardMaterial({ color: 0xc9d2ee, roughness: 0.3, metalness: 0.6, emissive: 0x33203a });
    this.makeTrap = (x, z, color) => { const g = new T.Group(), m = new T.Mesh(plate, color ? new T.MeshBasicMaterial({ color }) : this.trapMat); m.position.y = 0.025; g.add(m); for (let i = 0; i < 7; i++) { const s = new T.Mesh(spike, this.spikeMat), a = (i / 6) * 6.283; s.position.set(i === 6 ? 0 : Math.cos(a) * 0.28, 0.14, i === 6 ? 0 : Math.sin(a) * 0.28); g.add(s); } g.position.set(x, 0, z); this.scene.add(g); return g; };
    for (const t of Object.values(this.maze.traps)) this.makeTrap(t.x, t.z);
  }
  buildExit() {
    const p = this.maze.exitPoint, g = new T.Group(), teal = new T.MeshBasicMaterial({ color: 0x5dffc0, transparent: true, opacity: 0.55, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false });
    this.portal = new T.Mesh(new T.CylinderGeometry(0.85, 0.85, H, 24, 1, true), teal); this.portal.position.y = H / 2; g.add(this.portal);
    for (let i = 0; i < 3; i++) { const r = new T.Mesh(new T.TorusGeometry(0.85, 0.035, 6, 32), new T.MeshBasicMaterial({ color: 0xbaffea })); r.rotation.x = Math.PI / 2; r.userData.k = i / 3; g.add(r); } this.rings = g.children.slice(1);
    const l = new T.PointLight(0x5dffc0, 16, 9, 1.6); l.position.y = 1.4; g.add(l); const s = new T.Sprite(new T.SpriteMaterial({ map: nameTexture("KELUAR", 0x8dffd8), depthWrite: false })); s.scale.set(2, 0.44, 1); s.position.y = 2.3; g.add(s); g.position.set(p.x, 0, p.z); this.scene.add(g);
  }
  addPlayer(id, char, name, slot, team) {
    const color = team === null || team === undefined ? COLORS[slot % 8] : [COLORS[0], COLORS[1]][team], g = new T.Group(), P = [], N = [], C = [], I = [], base = new T.SphereGeometry(1, 12, 9), col = new T.Color(), k = 1 / 34;
    driver(char).forEach((b, i) => { const pos = base.attributes.position, off = P.length / 3; col.set(i === 0 ? color : b.color); for (let j = 0; j < pos.count; j++) { P.push(b.x * k + pos.getX(j) * b.r * k, (b.z - 6) * k + pos.getY(j) * b.r * k, b.y * k + pos.getZ(j) * b.r * k); N.push(pos.getX(j), pos.getY(j), pos.getZ(j)); C.push(col.r, col.g, col.b); } for (const v of base.index.array) I.push(off + v); });
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(P, 3)); geo.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); geo.setAttribute("color", new T.Float32BufferAttribute(C, 3)); geo.setIndex(I);
    const body = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, emissive: 0x2a2030 })); body.castShadow = true; body.scale.setScalar(1.12); g.add(body);
    const ring = new T.Mesh(new T.RingGeometry(0.36, 0.46, 24), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
    const tag = new T.Sprite(new T.SpriteMaterial({ map: nameTexture(name, color), depthWrite: false })); tag.scale.set(1.9, 0.42, 1); tag.position.y = 2.05; g.add(tag); this.scene.add(g);
    const bubble = new T.Mesh(new T.SphereGeometry(0.85, 16, 12), new T.MeshBasicMaterial({ color: 0x4f8cff, transparent: true, opacity: 0.25, depthWrite: false })); bubble.position.y = 0.9; bubble.visible = false; g.add(bubble);
    return (this.players[id] = { g, body, bubble, walk: 0, color });
  }
  movePlayer(id, s, { shield, stuck, online }, dt) { const p = this.players[id]; if (!p) return; const moved = Math.hypot(s.x - p.g.position.x, s.y - p.g.position.z) / Math.max(dt, 0.001); p.walk += Math.min(moved, 8) * dt * 3.4; p.g.position.set(s.x, 0, s.y); p.g.rotation.y = -s.a; p.body.position.y = Math.abs(Math.sin(p.walk)) * 0.09; p.body.rotation.x = Math.sin(p.walk) * 0.07 + (stuck ? Math.sin(this.time * 24) * 0.12 : 0); p.bubble.visible = shield; p.body.visible = online; }
  removePlayer(id) { const p = this.players[id]; if (p) { this.scene.remove(p.g); delete this.players[id]; } }
  setPlaced(traps, mine) { for (const [id, t] of Object.entries(traps)) if (t && mine(t) && !this.placed[id]) this.placed[id] = this.makeTrap(t.x, t.z, 0xff5d73); for (const id of Object.keys(this.placed)) if (!traps[id]) { this.scene.remove(this.placed[id]); delete this.placed[id]; } }
  burst(x, z, color, y = 0.9) { const n = 16, g = new T.BufferGeometry(), v = []; g.setAttribute("position", new T.Float32BufferAttribute(Array.from({ length: n }, () => [x, y, z]).flat(), 3)); for (let i = 0; i < n; i++) v.push((Math.random() - 0.5) * 3.4, Math.random() * 3, (Math.random() - 0.5) * 3.4); const p = new T.Mesh(); void p; const s = Array.from({ length: n }, () => { const q = new T.Sprite(new T.SpriteMaterial({ color, blending: T.AdditiveBlending, depthWrite: false, map: (this.dot ??= glow("#ffffff")) })); q.position.set(x, y, z); q.scale.setScalar(0.22); this.scene.add(q); return q; }); this.sparks.push({ s, v, t: 0 }); }
  hideItem(id, on) { const i = this.items[id]; if (i && i.on === on) { i.on = !on; i.g.visible = !on; } }

  render(me, { doors, now, dt, sight, others }) {
    this.time += dt; const t = this.time, c = this.camera;
    for (const { d, g, chain, k } of Object.values(this.doors)) { const o = this.doors[d.id], open = doorOpen(d, doors?.[d.id], now); o.k = k + ((open ? 1 : 0) - k) * Math.min(1, dt * 5); g.position.y = -o.k * (H - 0.12); chain.visible = !open && (doors?.[d.id]?.lock ?? 0) > now; g.visible = o.k < 0.985; }
    for (const i of Object.values(this.items)) if (i.on && i.it.kind !== "chest") { i.body.position.y = 0.85 + Math.sin(t * 2 + i.phase) * 0.09; i.body.rotation.y = t * 1.6 + i.phase; }
    this.flames.forEach((f, i) => { const s = 0.62 + Math.sin(t * 11 + i * 2.1) * 0.06 + Math.sin(t * 23 + i) * 0.04; f.scale.set(s, s * 1.35, 1); });
    this.portal.rotation.y = t; this.rings.forEach((r) => { r.position.y = ((r.userData.k + t * 0.3) % 1) * H; });
    this.sparks = this.sparks.filter((p) => { p.t += dt; p.s.forEach((q, i) => { q.position.x += p.v[i * 3] * dt; q.position.y += (p.v[i * 3 + 1] - p.t * 6) * dt; q.position.z += p.v[i * 3 + 2] * dt; q.scale.setScalar(Math.max(0.001, 0.22 * (1 - p.t / 0.7))); }); if (p.t < 0.7) return true; p.s.forEach((q) => { this.scene.remove(q); q.material.dispose(); }); return false; });
    this.fogNow += (sight - this.fogNow) * Math.min(1, dt * 2.5); this.scene.fog.density = 1.55 / this.fogNow;
    const bob = Math.sin(me.walk ?? 0) * 0.045, dir = { x: Math.cos(me.a) * Math.cos(me.pitch), y: Math.sin(me.pitch), z: Math.sin(me.a) * Math.cos(me.pitch) };
    c.position.set(me.x, (me.eye ?? EYE) + bob, me.z); c.lookAt(me.x + dir.x, c.position.y + dir.y, me.z + dir.z);
    const flick = 1 + Math.sin(t * 9) * 0.05 + Math.sin(t * 17) * 0.03; this.lamp.position.set(me.x - dir.z * 0.3, 1.7, me.z + dir.x * 0.3); this.lamp.intensity = 9 * flick; this.spot.intensity = 34 * flick;
    this.spot.position.set(me.x - dir.z * 0.42 - dir.x * 0.1, 1.95, me.z + dir.x * 0.42 - dir.z * 0.1); this.spot.target.position.set(me.x + dir.x * 5, 1 + dir.y * 5, me.z + dir.z * 5); void others;
    this.renderer.render(this.scene, c); this.adapt(dt);
  }
  /** HP lambat: turunkan bayangan lalu resolusi secara otomatis. */
  adapt(dt) { this.avg = (this.avg ?? 1 / 45) * 0.97 + dt * 0.03; this.held = (this.held ?? 0) + dt; if (this.held > 3 && this.avg > 1 / 32 && this.quality > -2) { this.quality--; this.held = 0; if (this.quality <= 0) this.spot.castShadow = false; this.resize(); } }
  resize() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight, r = Math.min(devicePixelRatio || 1, [0.7, 1, 1.25, 1.6, 2][this.quality + 2]); this.renderer.setPixelRatio(r); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  destroy() { this.scene.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.normalMap?.dispose(); m.dispose(); } }); this.renderer.dispose(); }
}
