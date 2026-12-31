// Taman Trik 3D: papan luncur, BMX, dan sepatu roda. Medan, gerak, dan nilai trik (murni).
import { mulberry32 } from "./track.js";
import { arcadeOver, arcadeResults } from "./sky.js";

export const PARK = { X: 21, Z: 14, R: 3.2, LIP: 2.7, G: 14, V: 9.2, GOLD_S: 14, STUN: 1.1, RAIL_V: 8 };
export const TRICKS = [null, { id: "putar", name: "Putar 360", s: 0.55, pts: 100 }, { id: "salto", name: "Salto", s: 0.72, pts: 160 }, { id: "gaya", name: "Gaya", s: 0.42, pts: 80 }];
/** Tanjakan: naik `up`, datar `flat`, turun `down`, setinggi `h`, selebar 2*w, searah a. */
const ramp = (x, z, a, w, up, flat, down, h, c = 0) => ({ x, z, a, w, up, flat, down, h, c, half: (up + flat + down) / 2, sin: Math.sin(a), cos: Math.cos(a) }), rail = (x1, z1, x2, z2, y) => { const l = Math.hypot(x2 - x1, z2 - z1); return { x1, z1, x2, z2, y, l, dx: (x2 - x1) / l, dz: (z2 - z1) / l }; }, Q = Math.PI / 2;
const PARKS = {
  kota: { colors: ["#c9d3e6", "#ff8f6b", "#5fd4a8", "#ffd166"], sky: ["#4fb0f3", "#d8f1ff"], ramps: [ramp(0, 0, Q, 2.6, 3, 3, 3, 1.5, 1), ramp(-11, 5.5, Q, 1.7, 2.6, 0.3, 2.6, 1.3, 2), ramp(11, -5.5, Q, 1.7, 2.6, 0.3, 2.6, 1.3, 2), ramp(-11, -6, 0, 1.8, 2.4, 0.3, 2.4, 1.2, 3), ramp(11, 6, 0, 1.8, 2.4, 0.3, 2.4, 1.2, 3)], rails: [rail(-5, 7.5, 3, 7.5, 0.75), rail(-3, -7.5, 5, -7.5, 0.75)] },
  pantai: { colors: ["#ffe2ad", "#2fc4d6", "#ff8fc0", "#fff3d6"], sky: ["#2fb4e8", "#fff0cf"], ramps: [ramp(-8, 0, 0, 2.2, 2.8, 2, 2.8, 1.5, 1), ramp(8, 0, 0, 2.2, 2.8, 2, 2.8, 1.5, 1), ramp(0, 7, Q, 1.6, 2.4, 0.3, 2.4, 1.2, 2), ramp(0, -7, Q, 1.6, 2.4, 0.3, 2.4, 1.2, 2), ramp(-15, 0, Q, 1.6, 2, 0.3, 2, 1, 3), ramp(15, 0, Q, 1.6, 2, 0.3, 2, 1, 3)], rails: [rail(-4.5, 0, 4.5, 0, 0.8), rail(-14, 8, -7, 8, 0.7), rail(7, -8, 14, -8, 0.7)] },
  bulan: { colors: ["#8d84c9", "#ffd23f", "#6fe0ff", "#ff8fc0"], sky: ["#171a4a", "#7a5cc4"], g: 0.72, ramps: [ramp(0, 5, Q, 2, 3, 2, 3, 1.6, 1), ramp(0, -5, Q, 2, 3, 2, 3, 1.6, 1), ramp(-10, 0, Q, 2.4, 2.8, 0.4, 2.8, 1.5, 2), ramp(10, 0, Q, 2.4, 2.8, 0.4, 2.8, 1.5, 2)], rails: [rail(-15, 7, -7, 7, 0.75), rail(7, -7, 15, -7, 0.75), rail(-4, 0, 4, 0, 0.8)] },
};
export const parkOf = (id) => PARKS[id] ?? PARKS.kota;
const profile = (q, s) => (s < q.up ? (s / q.up) * q.h : s < q.up + q.flat ? q.h : q.h * (1 - (s - q.up - q.flat) / q.down));
const lipY = PARK.R - Math.sqrt(PARK.R ** 2 - PARK.LIP ** 2), curve = (e) => (e <= 0 ? 0 : e >= PARK.LIP ? lipY : PARK.R - Math.sqrt(PARK.R ** 2 - e * e));
export const LIP_Y = lipY;
/** Tinggi medan. Tepi taman melengkung naik seperti mangkuk. */
export function groundAt(park, x, z) { let y = Math.max(curve(Math.abs(x) - PARK.X), curve(Math.abs(z) - PARK.Z)); for (const q of park.ramps) { const dx = x - q.x, dz = z - q.z, w = dx * q.cos - dz * q.sin, s = dx * q.sin + dz * q.cos + q.half; if (Math.abs(w) <= q.w && s >= 0 && s <= q.half * 2) y = Math.max(y, profile(q, s)); } return y; }
export const rampAt = (park, x, z) => park.ramps.findIndex((q) => { const dx = x - q.x, dz = z - q.z; return Math.abs(dx * q.cos - dz * q.sin) <= q.w + 0.3 && Math.abs(dx * q.sin + dz * q.cos) <= q.half + 0.5; });
/** Tanjakan emas: trik yang berangkat dari sini bernilai dua kali. Berpindah menurut waktu, sama di semua HP. */
export function goldAt(park, seed, t) { const k = Math.floor(Math.max(0, t) / PARK.GOLD_S), n = park.ramps.length; let i = Math.floor(mulberry32(seed + 17)() * n); for (let j = 1; j <= k; j++) i = (i + 1 + Math.floor(mulberry32(seed + j * 97)() * (n - 1))) % n; return { i, k, left: PARK.GOLD_S - (Math.max(0, t) - k * PARK.GOLD_S) }; }
export const newStunt = (p) => ({ x: p.x, y: p.y ?? 0, z: p.z, a: p.a ?? 0, v: 0, vy: 0, onGround: true, trick: 0, tt: 0, queue: 0, chain: [], pts: 0, stun: 0, grind: null, gt: 0, from: -1, ev: [] });
const turnTo = (a, t, s) => { const d = Math.atan2(Math.sin(t - a), Math.cos(t - a)); return a + Math.max(-s, Math.min(s, d)); };
/** Nilai satu trik: trik yang sama dalam satu lompatan bernilai separuh. */
export const worth = (k, chain) => Math.round(TRICKS[k].pts * (chain.includes(k) ? 0.5 : 1));
export const bank = (b, gold) => Math.round((b.pts * (1 + 0.5 * (new Set(b.chain).size - 1)) * (gold ? 2 : 1)) / 10) * 10;
/** Satu langkah. inp: { x, z } arah dunia 0..1, jump, trick (0..3); ride: { speed, air, spin }. */
export function stepStunt(b, inp, park, dt, ride = { speed: 1, air: 1, spin: 1 }, gold = -1) {
  const ev = (b.ev = []), G = PARK.G * (park.g ?? 1), len = Math.min(1, Math.hypot(inp.x, inp.z)), top = PARK.V * ride.speed; b.stun = Math.max(0, b.stun - dt); if (b.stun) { b.v *= 1 - 3 * dt; }
  if (b.grind) {
    const r = b.grind; b.gs += b.gd * PARK.RAIL_V * dt; b.gt += dt; b.x = r.x1 + r.dx * b.gs; b.z = r.z1 + r.dz * b.gs; b.y = r.y; b.v = PARK.RAIL_V; b.pts += 170 * dt; if (inp.trick && !b.trick) startTrick(b, inp.trick);
    if (b.gs < 0 || b.gs > r.l || inp.jump) { b.grind = null; b.onGround = false; b.vy = inp.jump ? 5.6 : 3.4; ev.push("jump"); } return b;
  }
  if (b.onGround) {
    if (!b.stun) { if (len > 0.15) { b.a = turnTo(b.a, Math.atan2(inp.x, inp.z), (2.2 + 2.6 * Math.min(1, 6 / (b.v + 1))) * dt); b.v += (top * Math.max(0.55, len) - b.v) * Math.min(1, dt * 1.5); } else b.v *= 1 - 0.55 * dt; }
    const y0 = b.y, step = b.v * dt; let nx = b.x + Math.sin(b.a) * step, nz = b.z + Math.cos(b.a) * step, h = groundAt(park, nx, nz);
    if (h - b.y > 0.3 + step * 1.6) { // menabrak sisi tegak tanjakan: menyusur dinding
      const hx = groundAt(park, nx, b.z), hz = groundAt(park, b.x, nz); if (hx - b.y < 0.3) nz = b.z; else if (hz - b.y < 0.3) nx = b.x; else { nx = b.x; nz = b.z; b.a += 2.4 * dt; } b.v *= 1 - 4 * dt; h = groundAt(park, nx, nz);
    }
    const ex = Math.abs(nx) - PARK.X, ez = Math.abs(nz) - PARK.Z, vy = step > 1e-4 ? ((h - y0) / dt) : 0;
    if (Math.max(ex, ez) >= PARK.LIP) { // bibir mangkuk: terlempar ke atas lalu kembali ke dalam
      const inX = ex >= ez; if (inX) { nx = Math.sign(nx) * (PARK.X + PARK.LIP - 0.05); b.a = Math.atan2(-Math.sign(nx) * 1, Math.cos(b.a) * 0.6); } else { nz = Math.sign(nz) * (PARK.Z + PARK.LIP - 0.05); b.a = Math.atan2(Math.sin(b.a) * 0.6, -Math.sign(nz)); }
      b.x = nx; b.z = nz; b.y = lipY; b.vy = (3.4 + b.v * 0.52) * ride.air; b.v = 1.9; launch(b, -2, ev); return b;
    }
    b.x = nx; b.z = nz; const fall = y0 + (b.up ?? 0) * dt - 0.5 * G * dt * dt;
    if (inp.jump && !b.stun) { b.y = Math.max(h, y0); b.vy = (4.9 + Math.max(0, b.up ?? 0) * 0.9) * ride.air; launch(b, rampAt(park, b.x, b.z), ev); }
    else if (h < fall - 0.012 && (b.up > 1.2 || y0 - h > 0.4)) { b.y = fall; b.vy = Math.max(0, b.up) * 1.45 * ride.air; launch(b, rampAt(park, b.x, b.z), ev); }
    else { b.y = h; b.up = Math.max(-9, Math.min(9, vy)); }
    return b;
  }
  // Di udara: arah hanya bisa dibelokkan sedikit
  b.vy -= G * dt; b.y += b.vy * dt; if (len > 0.15) b.a = turnTo(b.a, Math.atan2(inp.x, inp.z), 1.1 * dt); const L = PARK.LIP - 0.1; b.x = Math.max(-PARK.X - L, Math.min(PARK.X + L, b.x + Math.sin(b.a) * b.v * dt)); b.z = Math.max(-PARK.Z - L, Math.min(PARK.Z + L, b.z + Math.cos(b.a) * b.v * dt));
  if (inp.trick) { if (!b.trick) startTrick(b, inp.trick); else b.queue = inp.trick; }
  if (b.trick) { b.tt += dt * ride.spin; if (b.tt >= TRICKS[b.trick].s) { b.pts += worth(b.trick, b.chain); b.chain.push(b.trick); ev.push("trick"); b.trick = 0; if (b.queue) { startTrick(b, b.queue); b.queue = 0; } } }
  if (b.vy < 1.5) for (const r of park.rails) { const s = (b.x - r.x1) * r.dx + (b.z - r.z1) * r.dz, side = Math.abs((b.x - r.x1) * r.dz - (b.z - r.z1) * r.dx), along = Math.sin(b.a) * r.dx + Math.cos(b.a) * r.dz; if (s > 0 && s < r.l && side < 0.75 && Math.abs(along) > 0.5 && b.y < r.y + 0.3 && b.y > r.y - 0.45) { b.grind = r; b.gs = s; b.gd = Math.sign(along); b.a = Math.atan2(r.dx * b.gd, r.dz * b.gd); b.vy = 0; b.trick = 0; b.queue = 0; b.gt = 0; b.chain.push(4); ev.push("grind"); return b; } }
  const h = groundAt(park, b.x, b.z);
  if (b.y <= h) {
    b.y = h; b.onGround = true; b.up = 0; const left = b.trick ? TRICKS[b.trick].s - b.tt : 0; b.vy = 0;
    if (left > 0.2) { b.stun = PARK.STUN; b.v *= 0.35; ev.push("crash"); } else { if (b.trick) { b.pts += worth(b.trick, b.chain); b.chain.push(b.trick); } if (b.chain.length) { b.won = bank(b, b.from === gold && gold >= 0); b.gold = b.from === gold; ev.push("score"); } else ev.push("land"); b.v = Math.max(b.v, 4.5); }
    b.last = b.chain; b.trick = b.tt = b.queue = b.pts = 0; b.chain = [];
  }
  return b;
}
function startTrick(b, k) { b.trick = k; b.tt = 0; b.ev.push("start"); }
function launch(b, from, ev) { b.onGround = false; b.up = 0; b.trick = b.tt = b.queue = 0; b.from = from; b.pts = 0; b.chain = []; ev.push("jump"); }
const STARTS = [[-6, 11, 0.5], [6, -11, -0.5], [-17, 0, 0], [17, 0, 1], [-6, -11, 0.5], [6, 11, -0.5], [-17, -6, 0], [17, 6, 1]];
export const stuntStart = (slot) => { const [x, z, a] = STARTS[slot % STARTS.length]; return { x, y: 0, z, a: a * Math.PI }; };
export const stuntRules = {
  setup: (active, options) => { const scores = {}, p3 = {}; active.forEach(([id], slot) => { scores[id] = { score: 0, slot, ...(options.mode === "tim" ? { team: slot % 2 } : {}) }; p3[id] = stuntStart(slot); }); return { scores, p3, lasts: options.minutes * 60000 }; },
  over: (room, now, active) => arcadeOver(room, now, active, false), results: (room) => arcadeResults(room, { pick: (s) => ({ best: s.best ?? 0, tricks: s.tricks ?? 0 }) }),
};
