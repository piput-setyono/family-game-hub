// Ninja Warrior 3D: lomba tiga babak dengan palang gantung, balok gelinding, dan dinding lengkung.
import { CylinderGeometry, Mesh, MeshLambertMaterial } from "../../../vendor/three.js";
import { newRunner } from "../../core/arcade-physics.js";
import { FLAG } from "../../core/actor.js";
import { buildNinja, stepHang } from "../../shared/ninja.js";
import { RaceMode, RunnerScene, preload as base } from "../runner/session.js";

class NinjaScene extends RunnerScene {
  extraLoad() {
    const metal = this.own(new MeshLambertMaterial({ color: 0x3f4a86 })), bar = this.own(new MeshLambertMaterial({ color: 0xffd23f })), rung = this.own(new CylinderGeometry(0.06, 0.06, 1.9, 8)); rung.rotateZ(Math.PI / 2); const put = (g, m, x, y, z) => { const o = new Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; this.root.add(o); };
    for (const h of this.course.hangs) { const len = h.z1 - h.z0 + 0.8, rail = this.own(new CylinderGeometry(0.07, 0.07, len, 8)); rail.rotateX(Math.PI / 2); for (const s of [1, -1]) { put(rail, metal, h.x + s * 0.95, h.y, (h.z0 + h.z1) / 2); for (const z of [h.z0 - 0.4, h.z1 + 0.4]) put(this.own(new CylinderGeometry(0.09, 0.11, 6, 8)), metal, h.x + s * 0.95, h.y - 3, z); } for (let z = h.z0; z <= h.z1; z += 0.75) put(rung, bar, h.x, h.y, z); }
  }
  place(p) { super.place(p); this.b = newRunner(p.x, p.z, p.a, p.y); }
  walk(dt) {
    const { input, cameras, audio } = this.e, b = this.b, live = this.running && !this.finished && this.stun <= 0; if (live) { const mv = input.move(), w = cameras.toWorld(mv.x, mv.y), jump = b.hang && input.take("jump"); b.ev.length = 0; if (stepHang(b, { z: w.z, jump }, this.course.hangs, dt)) { for (const e of b.ev) if (e === "grab") { audio.play("tap"); this.p.onEvent("Pegang kuat! Maju terus", 1100); } input.take("slide"); return; } } else b.hang = null;
    super.walk(dt); if (b.onGround && b.box?.roll && live) b.x += b.box.roll * dt;
  }
  myFlags() { return super.myFlags() | (this.b.hang ? FLAG.POWER : 0); }
  extraFrame(dt) { this.boxes.forEach((m, i) => { const q = this.world.boxes[i]; if (q.roll) m.rotation.z = Math.sin(this.time * 2.2) * 0.05 - q.roll * 0.03; }); void dt; }
}
export const preload = base;
export class GameSession extends RaceMode { constructor(room) { super(room, { Scene: NinjaScene, build: buildNinja, hint: "Lompat ke palang untuk bergelantungan, lalu dorong joystick ke depan!" }); } }
