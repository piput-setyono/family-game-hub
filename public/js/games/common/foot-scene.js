// Dasar adegan berjalan kaki: langit, cahaya, kotak rintangan, gerak karakter, dan dorongan.
import { BoxGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, Fog, HemisphereLight, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, RingGeometry, SRGBColorSpace } from "../../../vendor/three.js";
import { Actor, FLAG } from "../../core/actor.js";
import { newRunner, stepRunner, wrapAngle } from "../../core/arcade-physics.js";
import { setInstance } from "../../core/scenery.js";
import { MatchScene } from "./match-scene.js";

const COLORS = { c0: "#ff8f6b", c1: "#ffd166", c2: "#5fd4a8", c3: "#7fa8ff", c4: "#d79bff", mover: "#5fd4e8", spring: "#ff6fa8", gate: "#8a66e0", save: "#fff3d6", ramp: "#ffb45e", gift: "#8a66e0", pipe: "#3ecf7a", log: "#b0784a", t0: "#7fc8ff", t1: "#ffd98a", t2: "#b9e8a0", warn: "#ff5a4d" };
/** Kotak biasa, atau papan miring bila `rise` diisi (sisi depan lebih tinggi atau rendah). */
function slab(b) { const g = new BoxGeometry(b.hx * 2, b.hy * 2, b.hz * 2); if (b.rise) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) p.setY(i, p.getY(i) + b.rise); g.computeVertexNormals(); } return g; }
export class FootScene extends MatchScene {
  sky(top, low, near, far) {
    const cv = document.createElement("canvas"); cv.width = 2; cv.height = 256; const c = cv.getContext("2d"), g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, top); g.addColorStop(0.7, low); g.addColorStop(1, low); c.fillStyle = g; c.fillRect(0, 0, 2, 256); const t = this.own(new CanvasTexture(cv)); t.colorSpace = SRGBColorSpace; this.root.background = t; this.root.fog = new Fog(new Color(low), near, far);
    this.sun = new DirectionalLight(0xfff0d2, 1.9); this.sun.position.set(9, 22, -7); this.sun.shadow.mapSize.set(1024, 1024); Object.assign(this.sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 }); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.04; this.root.add(new HemisphereLight(0xf4f8ff, 0xc3cbe6, 1.85), this.sun, this.sun.target);
  }
  buildBoxes(boxes) { this.boxMat = {}; if (boxes.some((b) => b.falls)) this.boxMat.warn = this.own(new MeshLambertMaterial({ color: new Color(COLORS.warn) })); this.boxes = boxes.map((b) => { const m = new Mesh(this.own(slab(b)), (this.boxMat[b.kind] ??= this.own(new MeshLambertMaterial({ color: new Color(COLORS[b.kind] ?? "#ffffff") })))); m.position.set(b.x, b.y, b.z); m.receiveShadow = m.castShadow = true; this.root.add(m); return m; }); }
  /** Ubin yang akan jatuh memerah dulu supaya anak sempat pindah. */
  drawBoxes() { this.boxes.forEach((m, i) => { const w = this.world.boxes[i]; if (w.move) { m.position.set(w.x, w.y, w.z); m.visible = w.y > -30; } if (w.falls) m.material = this.boxMat[w.falls - this.world.t < 1.8 ? "warn" : w.kind]; }); }
  /** Cincin warna di kaki: membedakan pemain dan tim dari jauh. */
  setupFeet() { const g = this.own(new RingGeometry(0.42, 0.58, 24)); g.rotateX(-Math.PI / 2); this.feet = this.add(new InstancedMesh(g, this.own(new MeshBasicMaterial({ side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })), 8)); this.feet.frustumCulled = false; this.tint = new Color(); }
  drawFeet(list) { list.slice(0, 8).forEach(({ p, color }, i) => { const g = this.world.ground(p.x, p.z, p.y + 0.1).y, ok = g > -20; setInstance(this.feet, i, { x: p.x, y: ok ? g + 0.05 : -60, z: p.z, s: 1, sy: 1 }); this.feet.setColorAt(i, this.tint.set(color)); }); this.feet.count = Math.min(8, list.length); this.feet.instanceMatrix.needsUpdate = true; if (this.feet.instanceColor) this.feet.instanceColor.needsUpdate = true; }
  makeBody(info) { return new Actor(this.charGltf, info); }
  place(p) { this.b = newRunner(p.x, p.z, p.a, p.y); this.prev = { ...this.b }; this.stun = 0; }
  knock(v, stun) { const b = this.b; b.vx = v.vx; b.vy = v.vy; b.vz = v.vz; b.onGround = false; b.box = null; b.slide = 0; this.stun = stun; this.e.audio.play("hit", { gap: 200 }); this.e.cameras.shake(0.22); this.sparks.burst(b.x, b.y + 0.8, b.z, 10); }
  /** Gerak satu langkah; arah joystick mengikuti kamera. */
  walk(dt, speed = 1) {
    const { input, cameras, audio } = this.e, b = this.b, mv = input.move(), w = this.stun > 0 || !this.running || this.finished ? { x: 0, z: 0 } : cameras.toWorld(mv.x, mv.y); this.stun = Math.max(0, this.stun - dt);
    const jump = input.take("jump"), slide = input.take("slide"); if (this.stun > 0) { const vx = b.vx, vz = b.vz; stepRunner(b, { x: 0, z: 0 }, this.world, dt); if (!b.onGround) { b.vx = vx * 0.995; b.vz = vz * 0.995; } } else stepRunner(b, { x: w.x * speed, z: w.z * speed, jump: jump && this.running && !this.finished, slide: slide && this.running && !this.finished }, this.world, dt);
    for (const o of this.live()) { const dx = b.x - o.s.x, dz = b.z - o.s.z, d = Math.hypot(dx, dz); if (d < 0.72 && d > 0.01 && Math.abs(b.y - o.s.y) < 1.3) { const m = (0.72 - d) * 0.5; b.x += (dx / d) * m; b.z += (dz / d) * m; } }
    for (const ev of b.ev) { audio.play(ev); if (ev === "land" || ev === "spring") this.sparks.burst(b.x, b.y + 0.1, b.z, 6, ["#ffffff", "#ffe9b8"], 1.6); }
  }
  myFlags() { const b = this.b; return (this.finished ? FLAG.DONE : 0) | (b.slide ? FLAG.SLIDE : 0) | (!b.onGround ? FLAG.AIR : 0) | (this.stun > 0 ? FLAG.STUN : 0); }
  pose(alpha) { const p = this.prev, b = this.b, L = (k) => p[k] + (b[k] - p[k]) * alpha; return { x: L("x"), y: L("y"), z: L("z"), a: p.a + wrapAngle(b.a - p.a) * alpha, v: b.v, f: this.myFlags() }; }
  light(p) { if (this.sun.castShadow) { this.sun.position.set(p.x + 9, p.y + 22, p.z - 7); this.sun.target.position.set(p.x, p.y, p.z); } }
  quality(q) { this.e.cameras.resize(this.e.renderer.width, this.e.renderer.height, 260); this.sun.castShadow = q.shadows; this.shadowsAll(q.shadows); this.root.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
}
