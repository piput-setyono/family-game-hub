// Bola Hamster 3D: bola menggelinding dengan momentum, saling menubruk, lomba lintasan, dan sumo. Murni.
import { mulberry32 } from "./track.js";
import { courseRules } from "./runner.js";

export const BALL = { R: 0.75, ACC: 15, MAX: 10.5, DASH: 15, DASH_CD: 2.6, ROLL: 0.55, G: 22, JUMP: 7.2 };
const LEVELS = {
  mudah:  { seed: 8, w: 1.5, speed: 0.7, list: ["turunan", "tiang", "sempit", "tanjakan", "geser", "turunan"] },
  sedang: { seed: 19, w: 1.15, speed: 1, list: ["tiang", "turunan", "sempit", "palu", "tanjakan", "geser", "batang", "turunan"] },
  sulit:  { seed: 41, w: 0.95, speed: 1.3, list: ["sempit", "turunan", "palu", "geser", "tanjakan", "batang", "tiang", "sempit", "geser", "turunan"] },
  ahli:   { seed: 67, w: 0.85, speed: 1.5, list: ["sempit", "palu", "turunan", "geser", "batang", "tanjakan", "tiang", "palu", "sempit", "turunan", "geser", "batang"] },
};
export function buildRoll(level) {
  const L = LEVELS[level] ?? LEVELS.mudah, r = mulberry32(L.seed), boxes = [], posts = [], hazards = [], cps = [], path = []; let z = -3, y = 0, hue = 0; const pad = (x, top, cz, hx, hz, extra = {}) => { const b = { x, y: top - 0.4, z: cz, hx, hy: 0.4, hz, kind: `c${hue++ % 5}`, ...extra }; boxes.push(b); path.push(b); return b; };
  const save = (hz = 3) => { z += hz; pad(0, y, z, 3.4, hz, { kind: "save" }); for (const s of [1, -1]) boxes.push({ x: s * 3.55, y: y + 0.25, z, hx: 0.15, hy: 0.65, hz, kind: "gate", wall: true }); cps.push({ x: 0, y, z: z - 0.6 }); z += hz; };
  const make = {
    turunan() { z += 7; pad(0, y, z, 2.6 * L.w, 7, { rise: -2.6, kind: "ramp" }); z += 7; y -= 2.6; }, tanjakan() { z += 5; pad(0, y, z, 2.4 * L.w, 5, { rise: 1.6, kind: "ramp" }); z += 5; y += 1.6; },
    tiang() { z += 9; pad(0, y, z, 3.2, 9); for (let i = 0; i < 5; i++) posts.push({ x: (i % 2 ? 1 : -1) * (0.5 + r() * 1.5), z: z - 6.4 + i * 3.2, y, r: 0.5, top: 1.5 }); z += 9; },
    sempit() { const w = 1.05 * L.w; for (let i = 0; i < 3; i++) { const x = i === 1 ? 1.5 : 0; z += 3.4; pad(x, y, z, w, 3.45); z += 3.4; if (i < 2) pad(0.75, y, z, w + 0.75, w); } },
    geser() { for (let i = 0; i < 2; i++) { z += 0.55 + 2.4; const ph = r() * 6; pad(0, y, z, 2.1 * L.w, 2.4, { move: (t) => ({ x: 1.7 * Math.sin(t * 0.8 * L.speed + ph) }), kind: "mover" }); z += 2.4; } z += 0.55; },
    palu() { z += 7; pad(0, y, z, 2.3 * L.w, 7); for (let i = 0; i < 2; i++) hazards.push({ type: "palu", x: 0, y: y + 5, z: z - 3 + i * 6, w: 1.4 * L.speed, ph: i * 1.7, amp: 0.95, len: 4.1, r: 0.72 }); z += 7; },
    batang() { z += 5.6; pad(0, y, z, 5.6, 5.6); hazards.push({ type: "batang", x: 0, y: y + 0.6, z, w: 0.95 * L.speed, ph: 1, half: 5.2 }); z += 5.6; },
  };
  save(4); for (const k of L.list) { make[k](); save(); } const end = z - 3; cps.pop(); return { boxes, posts, hazards, cps, path, finish: end, length: end, goal: { x: 0, y, z: end } };
}
/** Arena sumo: lingkaran yang menyusut, dengan bantalan pantul. */
export const sumoRadius = (t) => 11 - Math.min(6, Math.max(0, t - 8) * 0.085);
export const buildSumo = () => ({ boxes: [], posts: [0, 1, 2].map((i) => ({ x: Math.cos(i * 2.094) * 3.2, z: Math.sin(i * 2.094) * 3.2, y: 0, r: 0.6, top: 1.3 })), hazards: [{ type: "batang", x: 0, y: 0.6, z: 0, w: 0.4, up: 0.008, ph: 0, half: 10.5, soft: true }], height: (x, z, t) => (Math.hypot(x, z) < sumoRadius(t) ? 0 : -60), disc: sumoRadius });
export const newBall = (x = 0, z = 0, a = 0, y = 0) => ({ x, y, z, a, vx: 0, vy: 0, vz: 0, v: 0, onGround: true, slide: 0, cd: 0, ev: [] });
/** inp: { x, z } arah dunia, jump, dash. Bola punya momentum: sulit berhenti, mudah terpental. */
export function stepBall(b, inp, world, dt) {
  b.ev.length = 0; b.cd = Math.max(0, b.cd - dt); if (b.box && b.onGround) { b.x += b.box.dx; b.z += b.box.dz; b.y += b.box.dy; } const l = Math.hypot(inp.x, inp.z), grip = b.onGround ? 1 : 0.35;
  if (inp.dash && !b.cd) { const a = l > 0.2 ? Math.atan2(inp.x, inp.z) : b.a; b.vx = Math.sin(a) * BALL.DASH; b.vz = Math.cos(a) * BALL.DASH; b.cd = BALL.DASH_CD; b.dash = 0.45; b.ev.push("dash"); } b.dash = Math.max(0, (b.dash ?? 0) - dt); if (inp.jump && b.onGround) { b.vy = BALL.JUMP; b.onGround = false; b.box = null; b.ev.push("jump"); }
  const s0 = Math.hypot(b.vx, b.vz); b.vx += inp.x * BALL.ACC * grip * dt; b.vz += inp.z * BALL.ACC * grip * dt; const s1 = Math.hypot(b.vx, b.vz), cap = Math.max(BALL.MAX, s0); if (s1 > cap) { b.vx *= cap / s1; b.vz *= cap / s1; } const drag = 1 - (l > 0.1 ? 0.25 : BALL.ROLL * 2.2) * dt * grip - (s1 > BALL.MAX ? 1.4 * dt : 0); b.vx *= drag; b.vz *= drag;
  b.x += b.vx * dt; b.z += b.vz * dt; const h = world.push(b, BALL.R, 1.4); if (h) { const d = b.vx * h.nx + b.vz * h.nz; if (d < 0) { b.vx -= h.nx * d * 1.75; b.vz -= h.nz * d * 1.75; if (d < -2) b.ev.push("bump"); } }
  const was = b.onGround, g = world.ground(b.x, b.z, b.y); b.vy -= BALL.G * dt; b.y += b.vy * dt; if (b.y <= g.y || (was && b.vy <= 0 && b.y - g.y < 0.25)) { if (!was && b.vy < -4) b.ev.push("land"); b.y = g.y; b.vy = !was && b.vy < -7 ? -b.vy * 0.3 : 0; b.onGround = b.vy === 0; b.box = g.box?.move ? g.box : null; if (g.box?.rise) { const k = (-BALL.G * 0.7 * g.box.rise) / (2 * g.box.hz); b.vx += g.box.sin * k * dt; b.vz += g.box.cos * k * dt; } } else { b.onGround = false; b.box = null; }
  b.v = Math.hypot(b.vx, b.vz); if (b.v > 0.4) b.a = Math.atan2(b.vx, b.vz); return b;
}
/** Tubrukan dengan bola lain o = { x, y, z, a, v }: tiap HP menghitung pantulan bolanya sendiri, dan penyeruduk mengabarkan dorongan (x, z) untuk lawannya. */
export function clash(b, o) {
  const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz), R = BALL.R * 2; if (d >= R || d < 0.001 || Math.abs(b.y - o.y) > 1.3) return null; const nx = dx / d, nz = dz / d, mine = -(b.vx * nx + b.vz * nz), rel = (b.vx - Math.sin(o.a) * o.v) * nx + (b.vz - Math.cos(o.a) * o.v) * nz; b.x += nx * (R - d) * 0.5; b.z += nz * (R - d) * 0.5; if (rel >= 0) return null; const k = -rel * 1.12 + 0.8; b.vx += nx * k; b.vz += nz * k; return { hit: -rel, x: -nx * mine * 1.12, z: -nz * mine * 1.12, mine };
}
export const hamsterRules = courseRules(buildRoll);
