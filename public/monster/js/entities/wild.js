// Perilaku monster liar (tanpa Three.js): berjalan-jalan, makan, tidur, memperhatikan pemain, dan lari bila dikejar.
import { SHY } from "../data/forest.js";
import { Follower } from "./follower.js";

export class Wild extends Follower {
  constructor(w, world) { super(w.x, w.z, Math.atan2(-w.x, -w.z), world); this.spot = w; this.shy = SHY[w.m.sp] ?? 0; this.idle = 1 + (w.i % 4); this.away = 0; }
  /** p = { x, z, v } pemain; near = sedang didekati untuk disapa. */
  live(p, near, dt) {
    const b = this.b, dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz) || 1, home = this.spot;
    if (this.away > 0) { this.away -= dt; this.mood = "idle"; this.toward(this.run.x, this.run.z, dt, { gap: 0.4, speed: 0.92, warp: 60 }); if (this.away <= 0) { this.goal = null; this.idle = 6; } return; }
    if (this.shy > 0 && d < 5.4 && p.v > 4.2) { this.shy--; this.away = 1.5; const back = Math.hypot(b.x - home.x, b.z - home.z) > 7, k = back ? [home.x - b.x, home.z - b.z] : [dx, dz], l = Math.hypot(...k) || 1; this.run = { x: b.x + (k[0] / l) * 6.5, z: b.z + (k[1] / l) * 6.5 }; this.scared = true; return; }
    if (near) { this.goal = null; this.mood = "idle"; this.toward(b.x, b.z, dt, { face: Math.atan2(-dx, -dz) }); this.idle = Math.max(this.idle, 1); return; }
    this.wander(home, 3.4, dt);
  }
}
