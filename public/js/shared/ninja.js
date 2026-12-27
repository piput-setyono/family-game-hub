// Ninja Warrior 3D: tiga babak rintangan (anak tangga miring, balok gelinding, palang gantung, dinding lengkung). Murni.
import { mulberry32 } from "./track.js";
import { courseRules } from "./runner.js";

const STAGES = {
  babak1: { seed: 5, w: 1.25, speed: 0.75, list: ["tangga", "gantung", "balok", "trampolin", "gantung", "dinding"] },
  babak2: { seed: 17, w: 1, speed: 1, list: ["tangga", "palu", "balok", "trampolin", "gantung", "batang", "dinding"] },
  babak3: { seed: 29, w: 0.85, speed: 1.25, list: ["balok", "tangga", "gantung", "palu", "trampolin", "tiang", "batang", "gantung", "dinding", "dinding"] },
};
/** hangs: palang gantung { x, y, z0, z1 }; box.roll: balok yang menggelindingkan pemain ke samping. */
export function buildNinja(level) {
  const L = STAGES[level] ?? STAGES.babak1, r = mulberry32(L.seed), boxes = [], hazards = [], hangs = [], cps = [], path = []; let z = -3, y = 0, hue = 0; const pad = (x, top, cz, hx, hz, extra = {}) => { const b = { x, y: top - 0.4, z: cz, hx, hy: 0.4, hz, kind: `c${hue++ % 5}`, ...extra }; boxes.push(b); path.push(b); return b; };
  const save = (hz = 2.6) => { z += hz; pad(0, y, z, 3, hz, { kind: "save" }); cps.push({ x: 0, y, z: z - 0.4 }); z += hz; };
  const make = {
    tangga() { for (let i = 0; i < 5; i++) { z += 1.3 + 1.5; pad(i % 2 ? 1 : -1, y + 0.2, z, 1.25, 1.5); z += 1.5; } z += 1.3; },
    balok() { z += 1.2; for (let i = 0; i < 2; i++) { z += 3.4; pad(0, y, z, 0.75 * L.w, 3.4, { kind: "log", roll: (i % 2 ? -1 : 1) * 1.1 * L.speed, move: () => ({ x: 0 }) }); z += 3.4; if (!i) z += 1.4; } z += 1.2; },
    gantung() { const long = 7 + 2 * L.speed; hangs.push({ x: 0, y: y + 2.75, z0: z + 0.7, z1: z + long + 0.6 }); z += long + 1.6; },
    trampolin() { z += 1.6 + 1.5; pad(0, y - 0.15, z, 1.6, 1.5, { bounce: 11, kind: "spring" }); z += 1.5 + 2.8 + 1.9; pad(0, y - 0.15, z, 1.6, 1.9, { bounce: 11, kind: "spring" }); z += 1.9 + 1.7; y += 0.9; },
    tiang() { let x = 0; for (let i = 0; i < 5; i++) { z += 2.3 + 1; x = Math.max(-1.8, Math.min(1.8, x + (r() < 0.5 ? -1 : 1) * 1.1)); pad(x, y + 0.15 * i, z, 0.85, 1); z += 1; } y += 0.6; z += 2.2; },
    palu() { z += 6; pad(0, y, z, 1.8, 6); for (let i = 0; i < 2; i++) hazards.push({ type: "palu", x: 0, y: y + 5, z: z - 2.4 + i * 4.8, w: 1.5 * L.speed, ph: i * 1.9, amp: 0.95, len: 4.1, r: 0.72 }); z += 6; },
    batang() { z += 5; pad(0, y, z, 5, 5); hazards.push({ type: "batang", x: 0, y: y + 0.42, z, w: 1.1 * L.speed, ph: 1, half: 4.8 }); z += 5; },
    dinding() { z += 2.2; pad(0, y, z, 2.6, 2.2, { rise: 2.1, kind: "ramp" }); z += 2.2; y += 3.3; },
  };
  save(4); for (const k of L.list) { make[k](); save(); } const end = z - 2.6; cps.pop(); return { boxes, hazards, hangs, cps, path, finish: end, length: end, goal: { x: 0, y, z: end } };
}
/** Bergelantungan: pegang palang saat melayang di bawahnya; Lompat untuk melepas. Mengembalikan true bila sedang bergantung. */
export function stepHang(b, inp, hangs, dt) {
  b.letGo = Math.max(0, (b.letGo ?? 0) - dt); if (!b.hang) { if (b.onGround || b.letGo) return false; const h = hangs.find((q) => Math.abs(b.x - q.x) < 1.2 && b.z > q.z0 - 0.3 && b.z < q.z1 && b.y + 1.75 > q.y - 0.75 && b.y + 1.75 < q.y + 0.9 && b.vy < 5); if (!h) return false; b.hang = h; b.vx = b.vz = b.vy = 0; b.ev.push("grab"); }
  const h = b.hang; b.y += (h.y - 1.75 - b.y) * Math.min(1, dt * 14); b.x += (h.x - b.x) * Math.min(1, dt * 8); b.vz = Math.max(-2.2, Math.min(3.6, inp.z * 3.6)); b.vx = b.vy = 0; b.z = Math.max(h.z0 - 0.2, b.z + b.vz * dt); b.v = Math.abs(b.vz); b.a = 0; b.onGround = false;
  if (inp.jump || b.z >= h.z1) { b.hang = null; b.letGo = 0.6; b.vy = 5.6; b.vz = Math.max(b.vz, 3.6) + 1.4; b.ev.push("jump"); return false; } return true;
}
export const ninjaRules = courseRules(buildNinja);
