// Jalan Raya 3D: menyalip di jalan empat jalur dua arah. Mode Lomba dan Kejar jarak.
import { isBot } from "../../shared/bots.js";
import { BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, Float32BufferAttribute, Fog, Group, HemisphereLight, Mesh, MeshLambertMaterial, SRGBColorSpace } from "../../../vendor/three.js";
import { $, mmss } from "../../ui/dom.js";
import { AssetManager } from "../../core/asset-manager.js";
import { CHARACTER_FILE } from "../../core/character.js";
import { disposeMaterial, paletteMaterial } from "../../core/palette.js";
import { Rider } from "../../core/rider.js";
import { instances, setInstance } from "../../core/scenery.js";
import { MatchScene } from "../common/match-scene.js";
import { ArcadeSession } from "../common/arcade-session.js";
import { Session3D, colorOf, preloadFiles } from "../common/session3d.js";
import { RIDES, rideOf } from "../../shared/rides.js";
import { KINDS, LANES, ROAD, bump, carSpec, carsAt, drive, itemsAt, lateMs, newCar, pack, roadStart, touching, unpack } from "../../shared/traffic.js";
import { mulberry32 } from "../../shared/track.js";
import { clockText } from "../../shared/naga.js";

const FILES = [CHARACTER_FILE, RIDES.traffic.file, "environment/jalan.glb", "environment/taman.glb", "environment/lintasan.glb", "environment/kart.glb"], AHEAD = 118, BEHIND = 24, CELL = 14;
const PLACES = {
  desa:  { sky: ["#57b8f5", "#c4ecff"], ground: ["#7fd67a", "#74cc70"], road: "#6f7694", plants: [["cemara", 3], ["pohon", 3], ["semak", 2], ["rumah", 1], ["jerami", 1], ["bunga", 2]], pal: {} },
  gurun: { sky: ["#4fb4ee", "#ffe3b8"], ground: ["#f3cd87", "#ecc07a"], road: "#84716f", plants: [["kaktus", 5], ["batu", 3], ["semak", 1], ["rumah", 1]], pal: { leaf: "#5cb87a", leaf2: "#8bbf62", stone: "#d59a6a", shirt: "#f7e2bd" } },
  salju: { sky: ["#7fb7ee", "#eef8ff"], ground: ["#f3f8ff", "#e2ecfa"], road: "#7787ab", plants: [["cemara", 6], ["boneka_salju", 1], ["batu", 1], ["rumah", 1]], pal: { leaf: "#dcebf7", leaf2: "#8fc3c9", stone: "#f3f8ff" } },
};
const LAYOUT = { tilt: "steer", buttons: [
  { id: "left", label: "Kiri", icon: "◀", keys: ["ArrowLeft", "KeyA"], side: "left", big: true }, { id: "brake", label: "Rem", icon: "✋", keys: ["ArrowDown", "KeyS", "Space"], side: "left" },
  { id: "turbo", label: "Turbo", icon: "🚀", keys: ["ArrowUp", "KeyW", "ShiftLeft"] }, { id: "right", label: "Kanan", icon: "▶", keys: ["ArrowRight", "KeyD"], big: true }] };
const VIEWS = { atas: { text: "Kamera: atas", spec: { dist: 13, high: 17.5, look: 0, move: 15, fov: 50, yaw: 0 }, ahead: 6 }, belakang: { text: "Kamera: belakang", spec: { dist: 15.5, high: 7, look: 0.4, move: 15, fov: 52, yaw: 0 }, ahead: 7.5 } };

class RoadScene extends MatchScene {
  async load(progress) {
    const g = await this.e.assets.loadAll(FILES, progress), T = (this.T = PLACES[this.p.place] ?? PLACES.desa), files = FILES.slice(2), geo = (n) => AssetManager.geometry(g[files.find((f) => g[f].scene.getObjectByName(n))], n); this.kit = { vehicle: g[FILES[1]], character: g[FILES[0]], seat: -0.5, wheel: 0.33 };
    const cv = document.createElement("canvas"); cv.width = 2; cv.height = 256; const c = cv.getContext("2d"), gr = c.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, T.sky[0]); gr.addColorStop(0.6, T.sky[1]); c.fillStyle = gr; c.fillRect(0, 0, 2, 256); const bg = this.own(new CanvasTexture(cv)); bg.colorSpace = SRGBColorSpace; this.root.background = bg; this.root.fog = new Fog(new Color(T.sky[1]), 62, 114);
    this.sun = new DirectionalLight(0xfff0d2, 1.9); this.sun.shadow.mapSize.set(1024, 1024); Object.assign(this.sun.shadow.camera, { left: -26, right: 26, top: 30, bottom: -30, near: 1, far: 90 }); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05; this.root.add(new HemisphereLight(0xf4f8ff, 0xb9cfae, 1.8), this.sun, this.sun.target);
    const pal = (o, gl) => { const m = paletteMaterial(o, { glossy: gl }); this.own({ destroy: () => disposeMaterial(m) }); return m; }, plant = pal({ shirt: "#c8483f", ...T.pal }), mark = pal({ shirt: "#ff6f5e", accent: "#ff6f5e" });
    this.ground(T); this.fleet = KINDS.map((k) => { const m = this.add(instances(geo(k.model), pal({ shirt: k.color, accent: "#ffffff", pink: "#ff3b30" }, true), Array.from({ length: 14 }, () => ({ x: 0, y: -50, z: 0 })), { dynamic: true, cast: true })); m.frustumCulled = false; return m; });
    this.plants = Object.fromEntries(T.plants.map(([n]) => { const m = this.add(instances(geo(n), plant, Array.from({ length: n === "bunga" ? 60 : 30 }, () => ({ x: 0, y: -50, z: 0 })), { dynamic: true, cast: n !== "bunga" })); m.frustumCulled = false; return [n, m]; })); this.fence = this.add(instances(geo("pagar_kayu"), plant, Array.from({ length: 72 }, () => ({ x: 0, y: -50, z: 0 })), { dynamic: true })); this.fence.frustumCulled = false;
    const coin = this.own(new CylinderGeometry(0.62, 0.62, 0.16, 20)); coin.rotateX(Math.PI / 2); const one = (G, M, n) => { const m = this.add(instances(G, M, Array.from({ length: n }, () => ({ x: 0, y: -50, z: 0 })), { dynamic: true })); m.frustumCulled = false; return m; }; this.goods = { koin: one(coin, this.own(new MeshLambertMaterial({ color: 0xffc93c, emissive: 0x6b4300 })), 40), turbo: one(geo("bintang"), pal({ gold: "#2fd3e6" }), 10), hati: one(this.heart(), this.own(new MeshLambertMaterial({ color: 0xff4d6d, emissive: 0x5a0d1c })), 6) };
    this.add(instances(geo("gapura_mulai"), mark, [{ x: 0, y: 0, z: 8, s: 1.35 }, ...(this.p.length ? [{ x: 0, y: 0, z: this.p.length, s: 1.35 }] : [])])).frustumCulled = false;
    this.setupFx(60); this.setupBubbles(2.1, 0xffffff); this.me = new Rider(this.kit, { ...this.p, part: rideOf("traffic", this.p.ride).part, tag: false }); this.root.add(this.me.root); this.place(this.p.start); this.coins = 0; this.turbo = 1; this.boost = this.safe = this.spin = 0; this.taken = new Set(); this.pull = 1;
    this.quality(this.e.perf.spec); this.e.input.setLayout(LAYOUT); this.e.cameras.set("orbit", { dist: 6.4, high: 2.6, look: 0.9 }); this.intro = true; this.scenery(); this.draw(0);
  }
  heart() { const n = 22, ring = (k, z) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2; return [0.05 * k * 16 * Math.sin(t) ** 3, 0.05 * k * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)), z]; }), rows = [ring(0.02, 0.34), ring(0.75, 0.26), ring(1, 0), ring(0.75, -0.26), ring(0.02, -0.34)], pos = [], G = this.own(new BufferGeometry()); for (let r = 0; r < 4; r++) for (let i = 0; i < n; i++) { const a = rows[r][i], b = rows[r][(i + 1) % n], c = rows[r + 1][(i + 1) % n], d = rows[r + 1][i]; pos.push(...a, ...c, ...b, ...a, ...d, ...c); } G.setAttribute("position", new Float32BufferAttribute(pos, 3)); G.computeVertexNormals(); return G; }
  /** Tanah, aspal, dan garis: satu geometri yang digeser per 24 m mengikuti pemain, sehingga jalan tak pernah habis. */
  ground(T) {
    const pos = [], col = [], nor = [], C = new Color(), quad = (x0, x1, z0, z1, y, hex) => { C.set(hex); for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) { pos.push(x, y, z); nor.push(0, 1, 0); col.push(C.r, C.g, C.b); } }, Z0 = -72, Z1 = 168, H = ROAD.HALF;
    for (let z = Z0; z < Z1; z += 12) quad(-95, 95, z, z + 12, -0.12, T.ground[(z / 12) & 1]); quad(-H - 1.5, H + 1.5, Z0, Z1, -0.05, "#cdbf9f"); quad(-H - 0.5, H + 0.5, Z0, Z1, 0, T.road); for (let z = Z0; z < Z1; z += 3) for (const s of [1, -1]) quad(s > 0 ? H + 0.5 : -H - 0.85, s > 0 ? H + 0.85 : -H - 0.5, z, z + 3, 0.03, (z / 3) & 1 ? "#ffffff" : "#ff6f5e");
    for (const s of [1, -1]) { quad(s * H - 0.08, s * H + 0.08, Z0, Z1, 0.03, "#ffffff"); quad(s * 0.2 - 0.09, s * 0.2 + 0.09, Z0, Z1, 0.03, "#ffc93c"); for (let z = Z0; z < Z1; z += 8) quad(s * ROAD.LANE - 0.1, s * ROAD.LANE + 0.1, z, z + 4, 0.03, "#ffffff"); }
    // Panah arah di tiap jalur: orang tua dan anak langsung tahu jalur mana yang berlawanan.
    for (let z = Z0; z < Z1; z += 48) LANES.forEach((x, i) => { const d = i < 2 ? 1 : -1, y = 0.035, cz = z + 14; quad(x - 0.13, x + 0.13, Math.min(cz, cz + d * 2), Math.max(cz, cz + d * 2), y, "#ffffff"); C.set("#ffffff"); const tri = [[x - 0.55, cz + d * 1.9], [x, cz + d * 3.3], [x + 0.55, cz + d * 1.9]]; if (d < 0) tri.reverse(); for (const [px, pz] of tri) { pos.push(px, y, pz); nor.push(0, 1, 0); col.push(C.r, C.g, C.b); } });
    const G = this.own(new BufferGeometry()); G.setAttribute("position", new Float32BufferAttribute(pos, 3)); G.setAttribute("normal", new Float32BufferAttribute(nor, 3)); G.setAttribute("color", new Float32BufferAttribute(col, 3)); this.land = new Mesh(G, this.own(new MeshLambertMaterial({ vertexColors: true }))); this.land.receiveShadow = true; this.land.frustumCulled = false; this.road = new Group(); this.road.add(this.land); this.root.add(this.road); this.world = { ground: () => ({ y: 0 }) };
  }
  /** Pohon, rumah, dan pagar per petak; hanya disusun ulang saat pemain masuk petak baru. */
  scenery() {
    const cell = Math.floor(this.b.z / CELL); if (cell === this.cell) return; this.cell = cell; this.road.position.z = Math.floor(this.b.z / 48) * 48; const n = {}, list = this.T.plants.flatMap(([k, w]) => Array(w).fill(k)), set = (mesh, key, o) => { const i = (n[key] = (n[key] ?? -1) + 1); if (i < mesh.instanceMatrix.count) setInstance(mesh, i, o); };
    for (let q = cell - 2; q <= cell + Math.ceil(AHEAD / CELL); q++) for (const s of [1, -1]) { const r = mulberry32(this.p.seed + q * 977 + s * 31 + 40000); for (let k = 0; k < 4; k++) { const what = list[Math.floor(r() * list.length)], x = s * (k === 0 ? 11 + r() * 2 : 13 + k * 5 + r() * 5), z = q * CELL + r() * CELL, big = what === "rumah"; if (big && k !== 1) continue; set(this.plants[what], what, { x: big ? s * 16 : x, y: -0.12, z, a: big ? -s * Math.PI / 2 : r() * 6, s: big ? 1.15 : (["cemara", "pohon", "kaktus"].includes(what) ? 1.5 : 1.1) + r() * 0.5 }); } if (q % 5) for (let f = 0; f < CELL / 4 - 0.5; f++) set(this.fence, "pagar", { x: s * 9.6, y: -0.12, z: q * CELL + 2 + f * 4.6, s: 1 }); }
    for (const [k, m] of [...Object.entries(this.plants), ["pagar", this.fence]]) { m.count = Math.min(m.instanceMatrix.count, (n[k] ?? -1) + 1); m.instanceMatrix.needsUpdate = true; }
  }
  makeBody(info) { return new Rider(this.kit, info); }
  place(p) { this.b = newCar(p.x, p.z); this.prev = { ...this.b }; }
  restore(pos, live) { this.place({ x: Math.max(1.7, pos.x), z: Math.max(pos.z, live.far ?? 0) }); this.safe = 3; this.b.v = 0; }
  setView(id) { this.look = VIEWS[id]; if (!this.intro) this.e.cameras.set("iso", this.look.spec); }
  begin() { if (!this.intro) return; this.intro = false; this.e.cameras.set("iso", (this.look ??= VIEWS.atas).spec); this.e.audio.engine(true); }
  quality(q) { this.e.cameras.resize(this.e.renderer.width, this.e.renderer.height, 200); this.sun.castShadow = q.shadows; this.shadowsAll(q.shadows); this.root.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
  step(dt) {
    const { input, audio, cameras } = this.e, b = this.b, t = this.p.clock(), go = this.running && !this.finished; this.prev = { ...b }; this.time += dt; this.safe = Math.max(0, this.safe - dt); this.boost = Math.max(0, this.boost - dt); this.spin = Math.max(0, this.spin - dt * 0.9);
    if (input.take("turbo") && go && this.turbo > 0 && !this.boost) { this.turbo--; this.boost = ROAD.TURBO_S; audio.play("boost"); }
    const S = carSpec(this.p.ride, this.p.level, b.z, !this.p.length), steer = input.steer(); S.cruise *= this.pull; S.turbo *= this.pull; this.steer = go ? steer : 0; drive(b, { steer: this.steer, brake: input.held("brake"), turbo: this.boost > 0, go }, S, dt);
    for (const o of this.live()) { const dx = b.x - o.s.x, dz = b.z - o.s.z; if (Math.abs(dx) < 1.55 && Math.abs(dz) < 3) { b.x += (Math.sign(dx) || (this.p.slot % 2 ? 1 : -1)) * Math.min(0.05, 1.55 - Math.abs(dx)); audio.play("tap", { gap: 500 }); } }
    if (!go) return; this.near = carsAt(this.p.seed, this.p.level, b.z - 9, b.z + 9, t); const hit = this.near.find((c) => touching(b, c)); if (hit && this.safe > 0) this.safe = Math.max(this.safe, 0.35);
    else if (hit) { bump(b, hit); this.safe = ROAD.SAFE; this.spin = 1; this.boost = 0; audio.play("hit"); cameras.shake(0.5); this.sparks.burst(b.x, 1, b.z + 1, 22); this.p.onHit(); if (this.finished) return; }
    for (const i of itemsAt(this.p.seed, b.z - 2, b.z + 2.2, !this.p.length)) { if (this.taken.has(i.id) || Math.abs(i.x - b.x) > 1.45 || Math.abs(i.z - b.z) > 1.9) continue; this.taken.add(i.id); this.take(i); }
    if (this.p.length && b.z >= this.p.length) this.p.onFinish();
  }
  take(i) {
    const { audio } = this.e; this.sparks.burst(i.x, 1, i.z, i.type === "koin" ? 6 : 18); if (i.type === "koin") { audio.play("coin", { gap: 30 }); if (++this.coins % ROAD.COINS === 0) this.charge(); } else { audio.play("gem"); if (i.type === "turbo") this.charge(); } this.p.onItem(i.type);
  }
  charge() { this.turbo = Math.min(ROAD.MAX_TURBO, this.turbo + 1); this.p.onEvent("🚀 +1 Turbo", 900); }
  draw(z) {
    const t = this.p.clock(), cars = carsAt(this.p.seed, this.p.level, z - BEHIND, z + AHEAD, t), n = KINDS.map(() => 0); this.cars = cars; for (const c of cars) if (n[c.kind] < 14) setInstance(this.fleet[c.kind], n[c.kind]++, { x: c.x, y: Math.abs(Math.sin(t * 7 + c.base)) * 0.025, z: c.z, a: c.own ? 0 : Math.PI, s: 1 }); this.fleet.forEach((m, i) => { m.count = n[i]; m.instanceMatrix.needsUpdate = true; });
    const k = { koin: 0, turbo: 0, hati: 0 }; for (const i of itemsAt(this.p.seed, z - BEHIND, z + 95, !this.p.length)) { const m = this.goods[i.type]; if (!this.taken.has(i.id) && k[i.type] < m.instanceMatrix.count) setInstance(m, k[i.type]++, { x: i.x, y: 0.95 + Math.sin(this.time * 3 + i.z) * 0.1, z: i.z, a: this.time * 2.4 + i.z * 0.2, s: i.type === "turbo" ? 2 : 1.25 }); } for (const [id, m] of Object.entries(this.goods)) { m.count = k[id]; m.instanceMatrix.needsUpdate = true; }
  }
  frame(alpha, dt) {
    const p = this.prev, b = this.b, L = (k) => p[k] + (b[k] - p[k]) * alpha, me = { x: L("x"), y: 0, z: L("z"), a: L("a"), v: b.v, pitch: 0, lean: b.sx * 0.012, steer: -b.sx / 8 }, { audio, cameras, input } = this.e, gone = this.p.length ? false : this.finished; this.me.cheer(this.finished && !gone && b.v < 6); this.me.place({ ...me, a: me.a + this.spin * this.spin * Math.PI * 2 }, dt); this.me.root.visible = !gone && !(this.safe > 0 && Math.sin(this.time * 26) < -0.35); audio.setEngine(b.v * 13 + (this.boost ? 60 : 0), this.running && !this.finished); this.p.onFrame?.(dt);
    // Yang sudah kehabisan nyawa menonton pemain terdepan.
    const lead = gone ? this.live().filter((o) => !(o.s.f & 1)).sort((x, y) => y.s.z - x.s.z)[0]?.s : null, see = lead ?? me; if (gone) this.b.z = see.z; this.scenery(); this.draw(see.z); if (gone) this.b.z = b.z;
    this.blobs.begin(); if (!gone) this.shadeAt(me, 1.25); this.drawOthers(dt, (s) => this.shadeAt(s, 1.25), 2, 4); if (gone) for (const o of this.live()) if (o.s.f & 1) o.rider.root.visible = false; if (!this.sun.castShadow) for (const c of this.cars) this.blobs.add(c.x, 0, c.z, KINDS[c.kind].len * 0.36); this.blobs.end(); this.drawBubbles(!gone && this.safe > 0 ? [me] : []);
    const lit = `${this.turbo}${this.boost > 0}`; if (lit !== this.litWas) { this.litWas = lit; input.setButton("turbo", { label: `Turbo ${this.turbo}`, lit: this.turbo > 0 && !this.boost }); } if (this.boost && Math.random() < dt * 40) this.sparks.burst(me.x, 0.4, me.z - 1.8, 1, ["#ffd23f", "#ff6f5e"], 1.4);
    this.sparks.update(dt); this.sun.position.set(see.x + 14, 34, see.z - 6); this.sun.target.position.set(see.x, 0, see.z + 8); cameras.update(this.intro ? me : { x: see.x * 0.55, y: 0, z: see.z + this.look.ahead, a: 0, v: 0 }, dt);
  }
}
export const preload = () => preloadFiles(FILES);

const KEY = "fk.view", saved = () => { try { const v = localStorage.getItem(KEY); return Object.hasOwn(VIEWS, v ?? "") ? v : "atas"; } catch { return "atas"; } };
/** Bagian yang sama untuk kedua mode: lipatan posisi, tombol kamera, dan laju. */
const Road = (Base) => class extends Base {
  setup() { this.seen = saved(); const btn = $("r3Assist"); btn.hidden = false; $("r3Dash").hidden = false; btn.textContent = VIEWS[this.seen].text; btn.onclick = () => { this.seen = this.seen === "atas" ? "belakang" : "atas"; try { localStorage.setItem(KEY, this.seen); } catch { /* penyimpanan diblokir */ } btn.textContent = VIEWS[this.seen].text; this.scene?.setView(this.seen); this.engine?.audio.play("tap"); }; }
  onPositions(all) { super.onPositions(Object.fromEntries(Object.entries(all).map(([id, p]) => [id, unpack(p)]))); }
  wire(b) { return pack(b); }
  otherInfo(p, sc) { return { ...super.otherInfo(p, sc), part: rideOf("traffic", p.ride).part }; }
  base() { return { place: this.opt.place, level: this.opt.level, seed: this.race.seed, start: roadStart(this.mine?.slot ?? 0) }; }
  speed() { $("r3Speed").textContent = this.scene ? Math.round(this.scene.b.v * 4) : 0; }
  farOf(id, v) { const me = id === this.uid, z = me ? (this.outAt ? 0 : this.scene?.b.z) : this.scene?.others.get(id)?.s?.z; return Math.max(0, v.far ?? 0, z ?? 0); }
};
class RaceMode extends Road(Session3D) {
  constructor(room) { super(room); this.setup(); this.labels("Posisi", "Sisa"); this.begin(); }
  sceneSpec() { return { Scene: RoadScene, params: { ...this.base(), length: this.opt.length, onHit: () => {}, onItem: (t) => { if (t === "koin") this.coins = (this.coins ?? 0) + 1; }, onFinish: () => { this.fin = Math.round(this.now()); this.scene.finished = true; this.engine.audio.play("finish"); const n = Object.entries(this.live.scores).filter(([id, s]) => id !== this.uid && s.fin && s.fin < this.fin).length + 1; this.msg(`Finis ke-${n}!`, 3200, true); this.scene.sparks.burst(this.scene.b.x, 1.5, this.scene.b.z, 40, undefined, 5); this.report({ fin: this.fin, far: this.opt.length, coins: this.coins ?? 0 }); } } }; }
  hint() { return "Mobil jalan sendiri. Hindari kendaraan lain!"; }
  ready(s, live) { s.setView(this.seen); this.coins ??= live.coins ?? 0; if (live.fin) { this.fin = live.fin; s.finished = true; } }
  hud(now) {
    const { players } = this.room.data, s = this.scene, list = Object.entries(this.live.scores ?? {}).filter(([id]) => players[id]).map(([id, v]) => { const me = id === this.uid; return { id, me, name: players[id].name, color: colorOf(v), fin: me ? this.fin ?? v.fin : v.fin, far: this.farOf(id, v) }; }).sort((a, b) => (a.fin ?? Infinity) - (b.fin ?? Infinity) || b.far - a.far), i = list.findIndex((r) => r.me), mine = list[i]; if (!mine) return;
    if (s?.running && !this.fin && performance.now() - (this.sentAt ?? 0) > 1500) { this.sentAt = performance.now(); this.report({ far: Math.round(s.b.z), coins: this.coins ?? 0 }); }
    const first = list.find((r) => r.fin && !isBot(r.id)), late = first && !this.fin ? Math.ceil((Math.min(this.race.endAt, first.fin + lateMs(this.opt.length)) - now) / 1000) : null, lead = Math.max(0, ...list.filter((r) => !r.fin).map((r) => r.far)); if (s) s.pull = 1 + 0.09 * Math.max(0, Math.min(1, (lead - mine.far - 30) / 90)); // yang tertinggal sedikit lebih cepat
    $("r3Place").textContent = `${i + 1}/${list.length}`; $("r3Lap").textContent = `${Math.max(0, Math.round(this.opt.length - mine.far))} m`; this.speed(); this.time(late !== null ? `Sisa ${mmss(Math.max(0, late) * 1000)}` : clockText(Math.max(0, (this.fin ?? now) - this.race.startAt)), late !== null); this.board(list.map((r) => ({ ...r, note: r.fin ? "🏁" : `${Math.min(99, Math.round((100 * r.far) / this.opt.length))}%` })));
  }
}
class ChaseMode extends Road(ArcadeSession) {
  constructor(room) { super(room); this.setup(); this.labels("Skor", "Nyawa"); this.begin(); }
  sceneSpec() {
    return { Scene: RoadScene, params: { ...this.base(), length: 0, onItem: (t) => { if (t === "koin") this.score({ score: 10, coins: 1 }); else if (t === "hati") { if ((this.sum?.hp ?? ROAD.HP) < ROAD.HP) this.score({ hp: 1 }); else this.score({ score: 50 }); this.msg("❤️ Hati!", 900); } }, onHit: () => { this.score({ hp: -1 }); const left = this.sum.hp; if (left > 0) this.msg(left === 1 ? "Awas, sisa 1 nyawa!" : `Sisa ${left} nyawa`, 1300); else this.eliminate("Nyawa habis!"); } } };
  }
  hint() { return "Sejauh mungkin dengan 3 nyawa! Hindari kendaraan lain."; }
  ready(s, live) { super.ready(s, live); s.setView(this.seen); }
  /** Tiap meter bernilai satu poin. */
  extraFrame() { const s = this.scene; if (!s.running || s.finished) return; const far = Math.floor(s.b.z), was = this.sum?.far ?? this.mine?.far ?? 0; if (far > was) this.score({ far: far - was, score: far - was }); }
  stat(me) { $("r3Lap").textContent = "❤️".repeat(me?.hp ?? 0) || "–"; this.speed(); }
}
export const GameSession = function (room) { return room.data.options.mode === "lomba" ? new RaceMode(room) : new ChaseMode(room); };
