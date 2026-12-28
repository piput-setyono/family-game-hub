// Gerak monster di pulau (tanpa Three.js): mengikuti pemain, menuju titik latihan, atau berjalan-jalan di sekitar rumahnya.
import { newRunner, stepRunner, wrapAngle } from "../../../js/core/arcade-physics.js";

export class Follower {
  constructor(x, z, a, world) { this.b = newRunner(x, z, a); this.b.y = world.ground(x, z).y; this.w = world; this.prev = { ...this.b }; this.idle = 2; this.mood = "idle"; }
  /** Menuju (x, z), melambat saat dekat. gap = jarak berhenti; jauh sekali = langsung pindah ke dekat sasaran. */
  toward(x, z, dt, { gap = 0.25, speed = 1, face = null, warp = 13 } = {}) {
    const b = this.b, dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz); this.prev = { x: b.x, y: b.y, z: b.z, a: b.a };
    if (d > warp) { b.x = x; b.z = z; b.y = this.w.ground(x, z).y; b.vx = b.vz = b.vy = 0; this.prev = { x: b.x, y: b.y, z: b.z, a: b.a }; return true; }
    const k = d < gap ? 0 : Math.min(speed, 0.18 + (d - gap) * 0.42), stuck = k > 0.3 && b.v < 0.5 && b.onGround ? (this.jam = (this.jam ?? 0) + dt) : (this.jam = 0); if (stuck > 0.7) this.jam = 0;
    stepRunner(b, { x: d ? (dx / d) * k : 0, z: d ? (dz / d) * k : 0, jump: stuck > 0.7, slide: false }, this.w, dt); if (!k && face !== null) b.a = wrapAngle(b.a + wrapAngle(face - b.a) * (1 - Math.exp(-9 * dt))); return !k;
  }
  /** Berjalan-jalan pelan: pindah tempat, diam, makan rumput, atau tidur. */
  wander(home, r, dt, rnd = Math.random) {
    if (this.goal && this.toward(this.goal.x, this.goal.z, dt, { gap: 0.3, speed: 0.32, warp: 40 })) { this.goal = null; this.idle = 2 + rnd() * 5; const k = rnd(); this.mood = k < 0.25 ? "eat" : k < 0.38 ? "sleep" : "idle"; if (this.mood === "sleep") this.idle += 6; }
    if (this.goal) { this.trip += dt; if (this.trip > 9) this.goal = null; return; } this.toward(this.b.x, this.b.z, dt); if ((this.idle -= dt) > 0) return; const a = rnd() * 6.283, q = 1.2 + rnd() * (r - 1.2); this.goal = { x: home.x + Math.sin(a) * q, z: home.z + Math.cos(a) * q }; this.trip = 0; this.mood = "idle";
  }
}
