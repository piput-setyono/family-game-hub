// Dunia Lompat 3D: petualangan dari samping dengan koin, kotak kejutan, dan makhluk yang bisa diinjak (murni).
import { mulberry32 } from "./track.js";
import { courseRules } from "./runner.js";

export const HOP = { HP: 3, SAFE: 2, POWER_S: 12, BOX_Y: 2.55, STOMP: 8.4 };
const WORLDS = {
  padang: { seed: 12, foes: 0.55, sky: ["#4fb0f3", "#cdeeff"], list: ["darat", "pipa", "tangga", "melayang", "darat", "geser", "pipa", "darat"] },
  gua:    { seed: 34, foes: 0.8, sky: ["#2b2350", "#6a5aa8"], list: ["darat", "melayang", "pipa", "geser", "tangga", "darat", "melayang", "pipa", "geser", "darat"] },
  istana: { seed: 56, foes: 1, sky: ["#ff9a76", "#ffe3c2"], list: ["darat", "geser", "palu", "melayang", "tangga", "pipa", "geser", "palu", "melayang", "pipa", "tangga", "darat"] },
};
/** z = arah maju (ke kanan layar), x = kedalaman yang sempit. */
export function buildWorld(level) {
  const W = WORLDS[level] ?? WORLDS.padang, r = mulberry32(W.seed), boxes = [], hazards = [], cps = [], path = [], coins = [], foes = [], gifts = []; let z = -3, y = 0, hue = 0;
  const pad = (top, cz, hz, extra = {}) => { const b = { x: 0, y: top - 0.6, z: cz, hx: 1.7, hy: 0.6, hz, kind: `c${hue++ % 5}`, ...extra }; boxes.push(b); if (!extra.wall) path.push(b); return b; }, coinRow = (cy, z0, n, arc = 0) => { for (let i = 0; i < n; i++) coins.push({ x: 0, y: cy + arc * Math.sin((Math.PI * (i + 0.5)) / n), z: z0 + i * 1.1 }); };
  const foe = (y0, z0, z1) => { if (r() < W.foes) foes.push({ i: foes.length, type: r() < 0.24 ? "landak" : r() < 0.4 ? "lompat" : "puding", y: y0, z0, z1, w: 0.8 + r() * 0.5, ph: r() * 6 }); }, gift = (cy, cz) => { const g = { i: gifts.length, type: ["koin", "sepatu", "koin", "perisai", "hati"][gifts.length % 5], x: 0, y: cy + HOP.BOX_Y, z: cz }; gifts.push(g); boxes.push({ x: 0, y: g.y, z: cz, hx: 0.62, hy: 0.45, hz: 0.62, kind: "gift", wall: true, gift: g.i }); };
  const save = (hz = 2.4) => { z += hz; pad(y, z, hz, { kind: "save" }); cps.push({ x: 0, y, z: z - 0.4 }); z += hz; };
  const make = {
    darat() { const hz = 6 + r() * 2; z += hz; pad(y, z, hz); gift(y, z - 1); if (r() < 0.6) gift(y, z + 1.6); coinRow(y + 0.8, z - hz + 1.5, 3); foe(y, z - hz + 4, z + hz - 1); z += hz + 1.9; },
    pipa() { const hz = 7.5; z += hz; pad(y, z, hz); for (const [o, h] of [[-3, 0.55], [2.6, 0.75]]) { boxes.push({ x: 0, y: y + h - 0.02, z: z + o, hx: 0.85, hy: h, hz: 0.75, kind: "pipe", wall: true, pipe: true }); coinRow(y + h * 2 + 0.9, z + o - 0.5, 2); } foe(y, z - 1.8, z + 1.4); foe(y, z + 4, z + hz - 0.8); z += hz + 1.9; },
    tangga() { for (let i = 0; i < 4; i++) { z += 1.7; y += 0.75; pad(y, z, 1.7); coinRow(y + 0.8, z - 0.5, 2); z += 1.7; } z += 2; y -= 1.6; },
    melayang() { for (let i = 0; i < 4; i++) { z += 1.45 + 0.7; const up = i % 2 ? 0.8 : 0; pad(y + up, z, 1.45, { hx: 1.3 }); if (i % 2) coinRow(y + up + 0.8, z - 0.6, 2); else foe(y, z - 0.9, z + 0.9); z += 1.45; } z += 1.9; },
    geser() { for (let i = 0; i < 2; i++) { z += 1.15 + 1.9; const ph = r() * 6; pad(y, z, 1.9, { hx: 1.4, kind: "mover", move: i ? (t) => ({ y: 0.4 * Math.sin(t * 1.1 + ph) }) : (t) => ({ z: 0.5 * Math.sin(t * 0.9 + ph) }) }); coinRow(y + 1.6, z - 0.6, 2); z += 1.9; } z += 1.3; },
    palu() { z += 5.5; pad(y, z, 5.5); hazards.push({ type: "palu", x: 0, y: y + 5, z, w: 1.5, ph: r() * 3, amp: 0.95, len: 4.1, r: 0.72 }); coinRow(y + 0.8, z + 1.8, 3); z += 5.5 + 1.8; },
  };
  save(3.6); for (const k of W.list) { z += 0.2; make[k](); save(); } const end = z - 2.4; cps.pop(); return { boxes, hazards, cps, path, coins, foes, gifts, sky: W.sky, finish: end, length: end, goal: { x: 0, y, z: end } };
}
/** Letak makhluk pada detik t; sama di semua HP. */
export function foeAt(f, t) { const span = Math.max(0.6, f.z1 - f.z0), u = ((t * f.w) / span + f.ph) % 2, k = u < 1 ? u : 2 - u; return { x: 0, y: f.y + (f.type === "lompat" ? Math.abs(Math.sin(t * 2.6 + f.ph)) * 1.1 : 0), z: f.z0 + span * k, a: u < 1 ? 0 : Math.PI }; }
/** Bersentuhan: "injak" bila datang dari atas, "kena" bila tidak, atau null. */
export function meet(b, f, p) { if (Math.abs(b.z - p.z) > 0.72 || Math.abs(b.x - p.x) > 0.95 || b.y > p.y + 1.05 || b.y + 1.4 < p.y) return null; return f.type !== "landak" && b.vy < 0.5 && b.y > p.y + 0.3 ? "injak" : "kena"; }
/** Kepala membentur kotak kejutan dari bawah. */
export const bonk = (b, g, dt) => b.vy > 0 && Math.abs(b.x - g.x) < 0.95 && Math.abs(b.z - g.z) < 0.85 && b.y + 1.5 <= g.y - 0.45 + 0.08 && b.y + 1.5 + b.vy * dt >= g.y - 0.47;
const base = courseRules(buildWorld);
export const hopRules = {
  ...base,
  /** Mode tim: semua menang bersama bila semuanya sampai. */
  results: (room) => { const rows = base.results(room).map((r) => ({ ...r, coins: room.live.scores[r.uid]?.coins ?? 0, foes: room.live.scores[r.uid]?.foes ?? 0 })); if (room.options.mode !== "tim") return rows; const all = rows.every((r) => r.ms), sum = rows.reduce((n, r) => n + r.coins, 0); return rows.map((r) => ({ ...r, rank: 1, co: all ? "menang" : "belum", score: all ? Math.min(100, 60 + sum) : Math.round(r.gates * 0.4) })); },
};
