// Taman 3D: satu adegan yang memakai seluruh fondasi (empat kamera, tiga jenis gerak, aset GLB, suara).
import { BoxGeometry, BufferGeometry, CanvasTexture, CircleGeometry, Color, DirectionalLight, Float32BufferAttribute, Fog, HemisphereLight, Mesh, MeshLambertMaterial, SRGBColorSpace, Scene } from "../../../vendor/three.js";
import { AssetManager } from "../../core/asset-manager.js";
import { CHARACTER_FILE, Character } from "../../core/character.js";
import { savedAvatar, unpackAvatar } from "../../core/avatar.js";
import { disposeMaterial, paletteMaterial } from "../../core/palette.js";
import { showType } from "../../core/rider.js";
import { BlobShadows, Sparks, instances, setInstance } from "../../core/scenery.js";
import { ArcadeWorld, newFlyer, newRunner, newVehicle, stepFlyer, stepRunner, stepVehicle, wrapAngle } from "../../core/arcade-physics.js";
import { prefs } from "../../core/prefs.js";
import { tilt } from "../../core/tilt.js";
import { raceLayout, steerKey } from "../common/race-layout.js";
import { ISLAND, PLAZA, ROAD, ROAD_HALF, STARTS, buildPark, height } from "./layout.js";

export const FILES = [CHARACTER_FILE, "vehicles/motor.glb", "aircraft/pesawat.glb", "environment/taman.glb"];
const JUMP = { id: "jump", label: "Lompat", icon: "⬆️", keys: ["Space"], big: true };
export const MODES = {
  jalan:   { name: "Jalan", icon: "🚶", camera: "follow", tip: "Kumpulkan bintang. Lompat dan meluncur!", layout: { stick: true, look: true, buttons: [{ id: "slide", label: "Luncur", icon: "🛝", keys: ["ShiftLeft", "KeyK"] }, JUMP] } },
  motor:   { name: "Motor", icon: "🏍️", camera: "chase", tip: "Ikuti jalan, lompati papan miring!", get layout() { const L = raceLayout("moto"); return { ...L, buttons: L.buttons.filter((b) => b.id !== "reset") }; } },
  pesawat: { name: "Pesawat", icon: "✈️", camera: "follow", over: { dist: 8.5, high: 2.4, look: 0.5, ahead: 5, turn: 4.5, fov: 62, speedFov: 0.35 }, tip: "Terbang melewati cincin emas!", layout: { tilt: "fly", stick: true, look: true, buttons: [{ id: "down", label: "Turun", icon: "⬇️", keys: ["KeyK"] }, { id: "up", label: "Naik", icon: "⬆️", keys: ["KeyI"] }, { id: "boost", label: "Kencang", icon: "🚀", keys: ["Space"], big: true }] } },
  arena:   { name: "Arena", icon: "⭐", camera: "iso", tip: "Kamera dari atas. Magnet menarik bintang di dekatmu.", layout: { stick: true, buttons: [{ id: "magnet", label: "Magnet", icon: "🧲", keys: ["KeyE", "KeyK"] }, JUMP] } },
  gaya:    { name: "Gaya", icon: "👕", camera: "orbit", tip: "Atur gaya karaktermu.", layout: {} },
};
const COLORS = { block: "#ff8f6b", block2: "#ffd166", plank: "#c98a5a", mover: "#5fd4e8", spring: "#ff7fb0", gate: "#a583f2", gate2: "#8a66e0", ramp: "#ffb03a" };

export class ParkScene {
  constructor(engine, { onChange = () => {} } = {}) { this.e = engine; this.onChange = onChange; this.root = new Scene(); this.trash = []; this.got = 0; this.ringNo = 0; this.time = 0; }
  own(...x) { this.trash.push(...x); return x[0]; }

  async load(progress) {
    const g = await this.e.assets.loadAll(FILES, progress), env = g[FILES[3]], geo = (n) => AssetManager.geometry(env, n), park = (this.park = buildPark());
    this.world = new ArcadeWorld({ height, boxes: park.boxes, posts: park.posts, radius: ISLAND });
    // Langit bergradasi + kabut warna cakrawala menyembunyikan batas pandang.
    const cv = document.createElement("canvas"); cv.width = 2; cv.height = 256; const c = cv.getContext("2d"), grd = c.createLinearGradient(0, 0, 0, 256); grd.addColorStop(0, "#57b8f5"); grd.addColorStop(0.55, "#c4ecff"); grd.addColorStop(1, "#c4ecff"); c.fillStyle = grd; c.fillRect(0, 0, 2, 256);
    const sky = this.own(new CanvasTexture(cv)); sky.colorSpace = SRGBColorSpace; this.root.background = sky; this.root.fog = new Fog(0xc4ecff, 40, 95);
    this.root.add(new HemisphereLight(0xf4f8ff, 0xa9cf9c, 1.75)); this.sun = new DirectionalLight(0xfff0d2, 1.9); this.sun.position.set(18, 30, 12); this.sun.shadow.mapSize.set(1024, 1024); Object.assign(this.sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 }); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.04; this.root.add(this.sun, this.sun.target);
    const flat = this.own(new MeshLambertMaterial({ vertexColors: true })), seaG = this.own(new CircleGeometry(260, 40)); seaG.rotateX(-Math.PI / 2);
    this.sea = new Mesh(seaG, this.own(new MeshLambertMaterial({ color: 0x45b9e6 }))); this.sea.position.y = -0.75; this.ground = new Mesh(this.terrain(), flat); this.ground.receiveShadow = true; this.root.add(this.sea, this.ground);

    this.mat = paletteMaterial(); const add = (m) => (this.root.add(m), this.own(m), m); this.plants = {};
    for (const kind of ["pohon", "cemara", "batu", "jamur", "semak", "bunga"]) this.plants[kind] = add(instances(geo(kind), this.mat, park.plants.filter((p) => p.kind === kind), { cast: kind === "pohon" || kind === "cemara" }));
    this.clouds = add(instances(geo("awan"), this.mat, Array.from({ length: 9 }, (_, i) => ({ x: Math.cos(i * 0.7) * (38 + (i % 3) * 12), y: 21 + (i % 4) * 3, z: Math.sin(i * 0.7) * (38 + (i % 3) * 12), s: 1.6 + (i % 3) * 0.6, a: i }))));
    this.stars = add(instances(geo("bintang"), this.mat, park.stars, { dynamic: true })); this.stars.frustumCulled = false; park.stars.forEach((s) => (s.back = 0));
    this.rings = add(instances(geo("cincin"), this.mat, park.rings, { dynamic: true })); this.rings.frustumCulled = false;
    this.boxes = this.world.boxes.map((b) => { const G = this.own(new BoxGeometry(b.hx * 2, b.hy * 2, b.hz * 2)), p = G.attributes.position; if (b.rise) { for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && p.getZ(i) > 0) p.setY(i, p.getY(i) + b.rise); G.computeVertexNormals(); } const m = new Mesh(G, (this.boxMat ??= {})[b.kind] ??= this.own(new MeshLambertMaterial({ color: new Color(COLORS[b.kind]) }))); m.position.set(b.x, b.y, b.z); m.rotation.y = b.a; m.castShadow = m.receiveShadow = true; this.root.add(m); return m; });

    // Bayangan pohon tetap; bayangan pemain ditulis ulang tiap bingkai setelahnya.
    this.blobs = this.own(new BlobShadows(96)); this.blobs.begin(); for (const p of park.plants) if (["pohon", "cemara", "batu"].includes(p.kind)) this.blobs.add(p.x, p.y, p.z, { pohon: 1.05, cemara: 0.9, batu: 0.65 }[p.kind] * p.s); for (const f of park.friends) this.blobs.add(f.x, f.y, f.z, 0.36); this.fixedBlobs = this.blobs.n; this.root.add(this.blobs.mesh);
    this.sparks = this.own(new Sparks()); this.root.add(this.sparks.mesh);

    this.me = new Character(g[FILES[0]], savedAvatar()); this.root.add(this.me.root);
    this.friends = park.friends.map((f, i) => { const ch = new Character(g[FILES[0]], unpackAvatar(f.avatar)); ch.root.position.set(f.x, f.y, f.z); ch.root.rotation.y = f.a; ch.mixer.setTime(i * 0.7); this.root.add(ch.root); return ch; });
    const ride = (file, colors) => { const mat = paletteMaterial(colors, { glossy: true }), o = AssetManager.copy(g[file], mat); o.rotation.order = "YXZ"; o.visible = false; this.root.add(o); return { o, mat, seat: o.getObjectByName("dudukan"), part: (n) => o.getObjectByName(n) }; };
    this.moto = ride(FILES[1], { shirt: "#ff5a4d", accent: "#ffd23f" }); showType(this.moto.o, "tipe_klasik"); this.plane = ride(FILES[2], { shirt: "#ff6f5e", accent: "#2fd3e6" });
    this.quality(this.e.perf.spec); this.setMode("jalan"); this.world.step(0);
  }
  /** Tanah melingkar: cincin sejajar jalan membuat tepinya rapi dengan sedikit segitiga. */
  terrain() {
    const R = [0, 3, 6, 9, PLAZA - 0.6, PLAZA, 14, 16.5, 19, 21.5, 24, ROAD - ROAD_HALF - 0.7, ROAD - ROAD_HALF, ROAD - 0.18, ROAD + 0.18, ROAD + ROAD_HALF, ROAD + ROAD_HALF + 0.7, 37, 39.5, 42, 44.5, 47, 50, 54], N = this.e.perf.spec.terrain, pos = [], nor = [], col = [], c = new Color();
    const put = (r, a) => { const x = Math.cos(a) * r, z = Math.sin(a) * r, e = 0.4; pos.push(x, height(x, z), z); let nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e); const l = Math.hypot(nx, 2 * e, nz); nor.push(nx / l, (2 * e) / l, nz / l); c.toArray(col, col.length); };
    const paint = (r, i) => { const chk = i % 2 === 0; if (r < PLAZA - 0.6) return (Math.floor(r / 3) + (i >> 2)) % 2 ? "#fbe3b4" : "#f4d193"; if (r < PLAZA) return "#ff9d7a"; if (Math.abs(r - ROAD) < 0.18) return i % 4 < 2 ? "#ffffff" : "#8d93b8"; if (Math.abs(r - ROAD) < ROAD_HALF) return "#8d93b8"; if (Math.abs(r - ROAD) < ROAD_HALF + 0.7) return chk ? "#ffffff" : "#ff6f5e"; if (r > 44.4) return chk ? "#ffe6ad" : "#ffdf9c"; return (i >> 1) % 2 ? "#86dc80" : "#7bd578"; };
    for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < N; i++) { const a = (i / N) * 2 * Math.PI, b = ((i + 1) / N) * 2 * Math.PI; c.set(paint((R[k] + R[k + 1]) / 2, i)); put(R[k], a); put(R[k + 1], b); put(R[k + 1], a); if (k) { put(R[k], a); put(R[k], b); put(R[k + 1], b); } }
    const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new Float32BufferAttribute(nor, 3)); g.setAttribute("color", new Float32BufferAttribute(col, 3)); this.groundGeo?.dispose(); return (this.groundGeo = g);
  }
  quality(q) {
    if (this.ground) this.ground.geometry = this.terrain();
    this.e.cameras.resize(this.e.renderer.width, this.e.renderer.height, q.far * 1.6); this.root.fog.near = q.far * 0.42; this.root.fog.far = q.far; this.sun.castShadow = q.shadows;
    for (const k of ["semak", "bunga"]) this.plants[k].count = Math.round(this.park.plants.filter((p) => p.kind === k).length * q.density);
    for (const ch of [this.me, ...this.friends]) ch.shadows(q.shadows); for (const r of [this.moto, this.plane]) r.o.traverse((o) => { if (o.isMesh) o.castShadow = q.shadows; });
    this.root.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); // bayangan nyala/mati mengubah shader
  }

  /** Cara menyetir diganti (tombol atau sensor gerak): susun ulang tombol motor. */
  relayout() { if (this.mode === "motor" && this.key !== steerKey()) { this.key = steerKey(); this.e.input.setLayout(MODES.motor.layout); } }
  setMode(id) {
    if (!this.heard) { this.heard = () => this.relayout(); tilt.listeners.add(this.heard); prefs.listeners.add(this.heard); } this.key = steerKey();
    const m = MODES[id], s = STARTS[id]; this.mode = id; this.e.input.setLayout(m.layout); this.e.cameras.set(m.camera, m.over);
    this.moto.o.visible = id === "motor"; this.plane.o.visible = id === "pesawat"; const host = id === "motor" ? this.moto.seat : id === "pesawat" ? this.plane.seat : this.root;
    host.add(this.me.root); this.me.root.position.set(0, id === "motor" ? -0.5 : id === "pesawat" ? -0.42 : 0, 0); this.me.root.rotation.set(0, 0, 0);
    this.b = id === "motor" ? newVehicle(s.x, s.z, s.a, height(s.x, s.z)) : id === "pesawat" ? newFlyer(s.x, s.z, s.a, s.y) : newRunner(s.x, s.z, s.a); this.prev = { ...this.b }; this.cheer = 0; this.magnet = 0;
    this.me.play(id === "motor" || id === "pesawat" ? "ride" : "idle", 0); this.e.audio.engine(id === "motor" || id === "pesawat"); this.onChange();
  }
  /** Keadaan ringkas pemain; bentuk yang sama akan dikirim 5-10x per detik di Tahap 2. */
  snapshot() { const { x, y, z, a, v } = this.b, r = (n) => Math.round(n * 100) / 100; return { m: this.mode, x: r(x), y: r(y), z: r(z), a: r(a), v: r(v) }; }

  step(dt) {
    const { input, cameras, audio } = this.e, b = this.b; this.prev = { x: b.x, y: b.y, z: b.z, a: b.a, pitch: b.pitch ?? 0, lean: b.lean ?? b.bank ?? 0 }; this.world.step(dt); this.time += dt;
    const mv = input.move();
    if (this.mode === "motor") stepVehicle(b, { steer: input.steer() + mv.x, gas: prefs.gas === "auto" ? !input.held("brake") && b.v < (Math.abs(input.steer() + mv.x) > 0.3 ? 8 : 12) : input.held("gas"), brake: input.held("brake") }, this.world, dt);
    else if (this.mode === "pesawat") stepFlyer(b, { x: mv.x, y: Math.max(-1, Math.min(1, mv.y + (input.held("up") ? 1 : 0) - (input.held("down") ? 1 : 0))), boost: input.held("boost") }, this.world, dt);
    else {
      const w = this.mode === "gaya" ? { x: 0, z: 0 } : cameras.toWorld(mv.x, mv.y); stepRunner(b, { x: w.x, z: w.z, jump: input.take("jump"), slide: input.take("slide") }, this.world, dt);
      if (input.take("magnet") && !this.magnet) { this.magnet = 1.2; audio.play("whoosh"); this.cheer = 0.6; } this.magnet = Math.max(0, this.magnet - dt);
    }
    for (const ev of b.ev) { audio.play(ev); if (ev === "hit") cameras.shake(0.25); if (ev === "land" || ev === "spring") this.sparks.burst(b.x, b.y + 0.1, b.z, 6, ["#ffffff", "#ffe9b8"], 1.6); }
    this.collect(dt);
  }
  collect(dt) {
    const b = this.b, reach = this.mode === "pesawat" ? 2 : 1.05, cy = b.y + (this.mode === "pesawat" ? 0 : 0.75);
    for (const s of this.park.stars) {
      if (s.back) { s.back = Math.max(0, s.back - dt); if (!s.back) { s.px = s.py = s.pz = undefined; } continue; }
      let dx = b.x - (s.px ?? s.x), dy = cy - (s.py ?? s.y), dz = b.z - (s.pz ?? s.z), d = Math.hypot(dx, dy, dz);
      if (this.magnet && d < 5.5) { const k = Math.min(1, (dt * 14) / d); s.px = (s.px ?? s.x) + dx * k; s.py = (s.py ?? s.y) + dy * k; s.pz = (s.pz ?? s.z) + dz * k; d *= 1 - k; }
      if (d < reach) { this.sparks.burst(s.px ?? s.x, s.py ?? s.y, s.pz ?? s.z); s.back = 12; this.got++; this.e.audio.play("coin"); this.onChange(); }
    }
    if (this.mode !== "pesawat") return; const r = this.park.rings[this.ringNo % this.park.rings.length];
    const dx = b.x - r.x, dz = b.z - r.z, along = dx * Math.sin(r.a) + dz * Math.cos(r.a), off = Math.hypot(dx * Math.cos(r.a) - dz * Math.sin(r.a), b.y - r.y);
    if (Math.abs(along) < 0.8 && off < 2.6) { this.ringNo++; this.sparks.burst(b.x, b.y, b.z, 22); this.e.audio.play("gem"); this.onChange(); }
  }
  frame(alpha, dt) {
    const p = this.prev, b = this.b, L = (k) => p[k] + ((b[k] ?? 0) - p[k]) * alpha, a = p.a + wrapAngle(b.a - p.a) * alpha, x = L("x"), y = L("y"), z = L("z"), { cameras, audio, input } = this.e;
    const ride = this.mode === "motor" ? this.moto : this.mode === "pesawat" ? this.plane : null, tilt = p.lean + ((b.lean ?? b.bank ?? 0) - p.lean) * alpha;
    if (ride) {
      ride.o.position.set(x, y, z); ride.o.rotation.set(L("pitch"), a, ride === this.plane ? tilt * 0.75 : tilt); this.me.play("ride"); audio.setEngine(Math.abs(b.v) * (ride === this.plane ? 16 : 14), input.held("gas") || input.held("boost"));
      if (ride === this.plane) ride.part("baling").rotation.z += dt * 26; else { ride.part("roda_depan").rotation.x += (b.v * dt) / 0.33; ride.part("roda_belakang").rotation.x += (b.v * dt) / 0.33; ride.part("setang").rotation.y = -b.steer * 0.34; }
      this.me.head.rotation.y = 0;
    } else { this.me.root.position.set(x, y, z); this.me.root.rotation.y = a; this.cheer = Math.max(0, this.cheer - dt); if (this.cheer && b.onGround && b.v < 0.6) this.me.play("cheer"); else this.me.pose(b); }
    this.me.update(dt); this.friends.forEach((f, i) => { f.play(Math.sin(this.time * 0.5 + i * 1.3) > 0.55 ? "cheer" : "idle"); f.update(dt); });
    this.boxes.forEach((m, i) => { const w = this.world.boxes[i]; if (w.move) m.position.set(w.x, w.y, w.z); });
    this.park.stars.forEach((s, i) => setInstance(this.stars, i, { x: s.px ?? s.x, y: (s.py ?? s.y) + Math.sin(this.time * 2.4 + i) * 0.09, z: s.pz ?? s.z, a: this.time * 2 + i, s: s.back ? 0 : 1 })); this.stars.instanceMatrix.needsUpdate = true;
    this.park.rings.forEach((r, i) => { const next = this.mode === "pesawat" && i === this.ringNo % this.park.rings.length; setInstance(this.rings, i, { ...r, s: next ? 1.12 + Math.sin(this.time * 5) * 0.08 : this.mode === "pesawat" ? 0.72 : 0.6 }); }); this.rings.instanceMatrix.needsUpdate = true;
    this.clouds.rotation.y += dt * 0.006;
    const g = this.world.ground(x, z, y + 0.1).y, up = Math.max(0, y - g); this.blobs.begin(this.fixedBlobs); if (up < 16) this.blobs.add(x, g, z, (ride === this.moto ? 0.62 : ride ? 1.1 : 0.38) * (1 - up / 20)); this.blobs.end();
    this.sparks.update(dt); cameras.drag(input.takeLook()); cameras.update({ x, y, z, a, v: b.v }, dt, height);
    if (this.sun.castShadow) { this.sun.position.set(x + 9, y + 22, z + 7); this.sun.target.position.set(x, y, z); }
  }
  destroy() { tilt.listeners.delete(this.heard); prefs.listeners.delete(this.heard); this.me?.destroy(); this.friends?.forEach((f) => f.destroy()); for (const t of this.trash) t.destroy ? t.destroy() : t.dispose?.(); this.groundGeo?.dispose(); for (const m of [this.mat, this.moto?.mat, this.plane?.mat]) if (m) disposeMaterial(m); this.root.clear(); }
}
