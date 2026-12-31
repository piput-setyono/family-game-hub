// Rekaman bayangan: posisi delapan kali sedetik, dan pelatih yang dihitung di HP bila belum ada rekaman.
import { ArcadeWorld } from "../../core/arcade-physics.js";
import { mulberry32 } from "../../shared/track.js";
import { goalOf, newCar, rakitTrack, stepCar, trackId } from "../../shared/rakit.js";
import { botKit, newMind, think } from "../../shared/rakit-ai.js";

export const HZ = 8; const r1 = (n) => Math.round(n * 10) / 10, r2 = (n) => Math.round(n * 100) / 100;
export class Recorder { constructor() { this.p = []; } add(t, b) { while (this.p.length / 4 <= t * HZ) this.p.push(r1(b.x), r1(b.y), r1(b.z), r2(b.a)); } }
/** Posisi bayangan pada detik t, atau null bila rekamannya habis. */
export function ghostAt(g, t) {
  const q = Math.max(0, t) * HZ, i = Math.floor(q), n = g.p.length / 4; if (i >= n - 1) return null; const k = q - i, A = i * 4, B = A + 4, at = (o) => g.p[A + o] + (g.p[B + o] - g.p[A + o]) * k, turn = g.p[B + 3] - g.p[A + 3];
  return { x: at(0), y: at(1), z: at(2), a: g.p[A + 3] + Math.atan2(Math.sin(turn), Math.cos(turn)) * k, v: Math.hypot(g.p[B] - g.p[A], g.p[B + 2] - g.p[A + 2]) * HZ, f: 0 };
}
/** Pelatih: pembalap komputer yang menjalankan lintasan ini lebih dulu, dengan fisika yang sama. */
export function coach(options, level = "sedang", seed = 21) {
  const T = rakitTrack(trackId(options)), goal = goalOf(options), world = new ArcadeWorld({ height: (x, z) => T.height(x, z), boxes: T.ramps }), kit = botKit(T, level, seed, 1), c = newCar(T, 1, kit), m = newMind(level, mulberry32(seed)), rec = new Recorder(); let t = 0;
  while (t < 1500) { rec.add(t, c.b); t += 1 / 60; const { gate } = stepCar(c, think(c, m, T, [], 1 / 60, t), T, world, 1 / 60, [], t); if (gate?.n >= goal) return { p: rec.p, ms: Math.round(t * 1000), kit, coach: true }; } return null;
}
