// Gerak monster di pulau (tanpa Three.js): mengikuti pemain, menuju titik latihan, atau berjalan-jalan di sekitar rumahnya.
import { newRunner, stepRunner, wrapAngle } from "../../../js/core/arcade-physics.js";

/** Jalur lurus yang tidak menabrak rumah, pohon, atau batu. */
export function clearPath(posts, ax, az, bx, bz, room = 0.5) { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1; return posts.every((p) => { const k = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / l)); return Math.hypot(ax + dx * k - p.x, az + dz * k - p.z) > p.r + room; }); }
export class Follower {
  constructor(x, z, a, world) { this.b = newRunner(x, z, a); this.b.y = world.ground(x, z).y; this.w = world; this.prev = { ...this.b }; this.idle = 2; this.mood = "idle"; }
  /** Menuju (x, z), melambat saat dekat. gap = jarak berhenti; jauh sekali = langsung pindah ke dekat sasaran. */
  toward(x, z, dt, { gap = 0.25, speed = 1, face = null, warp = 13 } = {}) {
    const b = this.b, dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz); this.prev = { x: b.x, y: b.y, z: b.z, a: b.a };
    if (d > warp) { b.x = x; b.z = z; b.y = this.w.ground(x, z).y; b.vx = b.vz = b.vy = 0; this.prev = { x: b.x, y: b.y, z: b.z, a: b.a }; return true; }
    const k = d < gap ? 0 : Math.min(speed, 0.18 + (d - gap) * 0.42), stuck = k > 0.3 && b.v < 0.5 && b.onGround ? (this.jam = (this.jam ?? 0) + dt) : (this.jam = 0); if (stuck > 0.7) this.jam = 0;
    stepRunner(b, { x: d ? (dx / d) * k : 0, z: d ? (dz / d) * k : 0, jump: stuck > 0.7, slide: false }, this.w, dt); if (!k && face !== null) b.a = wrapAngle(b.a + wrapAngle(face - b.a) * (1 - Math.exp(-9 * dt))); return !k;
  }
  /** Berkeliaran ke seluruh pulau: jalan santai, kadang berlari kecil, lalu berhenti sebentar. ok(x, z) = boleh berhenti di sana. */
  roam(far, dt, rnd = Math.random, naps = true, ok = () => true) {
    if (this.goal && this.toward(this.goal.x, this.goal.z, dt, { gap: 0.35, speed: this.goal.pace, warp: 90 })) { this.goal = null; this.idle = 1.2 + rnd() * 3.6; const k = rnd(); this.mood = k < 0.3 ? "eat" : naps && k < 0.38 ? "sleep" : "idle"; if (this.mood === "sleep") this.idle += 6; }
    if (this.goal) { this.trip += dt; if (this.trip > 12) this.goal = null; return; } this.toward(this.b.x, this.b.z, dt); if ((this.idle -= dt) > 0) return; this.mood = "idle";
    for (let i = 0; i < 14; i++) { const a = rnd() * 6.283, q = 3 + rnd() * 8, x = this.b.x + Math.sin(a) * q, z = this.b.z + Math.cos(a) * q; if (Math.hypot(x, z) > far || !ok(x, z) || !clearPath(this.w.posts, this.b.x, this.b.z, x, z)) continue; this.goal = { x, z, pace: rnd() < 0.25 ? 0.62 : 0.34 }; this.trip = 0; return; }
    const r = Math.hypot(this.b.x, this.b.z) || 1; this.goal = { x: this.b.x - (this.b.x / r) * 3, z: this.b.z - (this.b.z / r) * 3, pace: 0.34 }; this.trip = 8; // terjepit: mundur ke arah alun-alun
  }
  /** Berjalan-jalan pelan: pindah tempat, diam, makan rumput, atau tidur. */
  wander(home, r, dt, rnd = Math.random) {
    if (this.goal && this.toward(this.goal.x, this.goal.z, dt, { gap: 0.3, speed: 0.32, warp: 40 })) { this.goal = null; this.idle = 2 + rnd() * 5; const k = rnd(); this.mood = k < 0.25 ? "eat" : k < 0.38 ? "sleep" : "idle"; if (this.mood === "sleep") this.idle += 6; }
    if (this.goal) { this.trip += dt; if (this.trip > 9) this.goal = null; return; } this.toward(this.b.x, this.b.z, dt); if ((this.idle -= dt) > 0) return; const a = rnd() * 6.283, q = 1.2 + rnd() * (r - 1.2); this.goal = { x: home.x + Math.sin(a) * q, z: home.z + Math.cos(a) * q }; this.trip = 0; this.mood = "idle";
  }
}
