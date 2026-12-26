// Gerak dan tabrakan first-person (murni, tanpa Three.js/DOM).
import { CELL, MAZE, doorOpen } from "../../shared/maze.js";

export const WALL = 0.14; // setengah tebal dinding
const R = MAZE.RADIUS + WALL;

/** Dinding/pintu tertutup di sisi d sel c? */
export function blocked(maze, c, d, doors, now) {
  if (!maze.open[c][d]) return true;
  const door = maze.doorAt(c, d);
  return !!door && !doorOpen(door, doors?.[door.id], now);
}

export function collide(maze, p, doors, now) {
  for (let pass = 0; pass < 2; pass++) {
    const c = maze.cellAt(p.x, p.z), x0 = (c % maze.n) * CELL, z0 = Math.floor(c / maze.n) * CELL, b = [0, 1, 2, 3].map((d) => blocked(maze, c, d, doors, now));
    if (b[0]) p.x = Math.min(p.x, x0 + CELL - R); if (b[2]) p.x = Math.max(p.x, x0 + R);
    if (b[1]) p.z = Math.min(p.z, z0 + CELL - R); if (b[3]) p.z = Math.max(p.z, z0 + R);
    for (const [ix, iz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { // tiang sudut
      const dx = p.x - (x0 + ix * CELL), dz = p.z - (z0 + iz * CELL), d = Math.hypot(dx, dz);
      if (d < R + 0.04) { const k = (R + 0.04) / (d || 1); p.x = x0 + ix * CELL + (d ? dx * k : R); p.z = z0 + iz * CELL + (d ? dz * k : R); }
    }
  }
}

/** input: { f: maju -1..1, s: samping -1..1, run }, fx: efek aktif. p: { x, z, a, stamina, tired } */
export function stepWalker(maze, p, input, fx, doors, now, dt, others = []) {
  let f = input.f, s = input.s; const len = Math.hypot(f, s); if (len > 1) { f /= len; s /= len; }
  if (fx.reverse) { f = -f; s = -s; }
  const moving = len > 0.1 && !fx.stuck, run = input.run && moving && !p.tired;
  p.stamina = Math.max(0, Math.min(1, p.stamina + (run ? -dt / 5 : dt / 4))); if (p.stamina === 0) p.tired = true; if (p.stamina > 0.3) p.tired = false;
  const speed = fx.stuck ? 0 : (run ? MAZE.RUN : MAZE.WALK) * (fx.speed ? MAZE.BOOST : 1) * (fx.slow ? 0.5 : 1);
  const tx = (Math.cos(p.a) * f - Math.sin(p.a) * s) * speed, tz = (Math.sin(p.a) * f + Math.cos(p.a) * s) * speed, k = 1 - Math.exp(-12 * dt);
  p.vx = (p.vx ?? 0) + (tx - (p.vx ?? 0)) * k; p.vz = (p.vz ?? 0) + (tz - (p.vz ?? 0)) * k;
  const steps = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vz) * dt / 0.15));
  for (let i = 0; i < steps; i++) { p.x += (p.vx * dt) / steps; p.z += (p.vz * dt) / steps; collide(maze, p, doors, now); }
  // Pemain lain mendorong perlahan ke samping: tidak saling menembus, tetapi lorong juga tidak bisa diblokir.
  for (const o of others) { const dx = p.x - o.x, dz = p.z - o.y, d = Math.hypot(dx, dz); if (d < 0.95) { const k = Math.min(0.95 - d, 2.2 * dt) / (d || 1); p.x += (d ? dx : 1) * k; p.z += dz * k; collide(maze, p, doors, now); } }
  p.run = run; p.moving = moving;
}
