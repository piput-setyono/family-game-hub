// Fisika arcade sederhana, murni (tanpa Three.js) dan berjalan pada langkah tetap 1/60 detik.
// Dunia: fungsi tinggi tanah + kotak (boleh berputar, bergerak, atau miring) + tiang bulat.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (v, t, s) => (v < t ? Math.min(t, v + s) : Math.max(t, v - s));
export const GRAVITY = 24, STEP_UP = 0.35;

export class ArcadeWorld {
  /** boxes: { x, y, z, hx, hy, hz, a?, rise?, move?(t) -> {x?,y?,z?}, bounce? }; y = tengah kotak. rise = kenaikan sisi depan (+z lokal) untuk papan miring. */
  constructor({ height = () => 0, boxes = [], posts = [], radius = Infinity }) { this.height = height; this.radius = radius; this.posts = posts; this.t = 0; this.boxes = boxes.map((b) => ({ a: 0, rise: 0, dx: 0, dy: 0, dz: 0, home: { x: b.x, y: b.y, z: b.z }, ...b, sin: Math.sin(b.a ?? 0), cos: Math.cos(b.a ?? 0) })); }
  step(dt) { this.setTime(this.t + dt); }
  /** Waktu mutlak: di multiplayer diisi waktu server agar rintangan sama di semua HP. */
  setTime(t) { this.t = t; for (const b of this.boxes) if (b.move) { const m = b.move(t), x = b.home.x + (m.x ?? 0), y = b.home.y + (m.y ?? 0), z = b.home.z + (m.z ?? 0); b.dx = x - b.x; b.dy = y - b.y; b.dz = z - b.z; b.x = x; b.y = y; b.z = z; } }
  local(b, x, z) { const dx = x - b.x, dz = z - b.z; return { u: dx * b.cos - dz * b.sin, w: dx * b.sin + dz * b.cos }; }
  top(b, w) { return b.y + b.hy + b.rise * clamp((w / b.hz + 1) / 2, 0, 1); }
  /** Permukaan tertinggi yang bisa dipijak dari ketinggian y. */
  ground(x, z, y = Infinity) {
    let best = this.height(x, z), box = null;
    for (const b of this.boxes) { const { u, w } = this.local(b, x, z); if (Math.abs(u) > b.hx || Math.abs(w) > b.hz) continue; const t = this.top(b, w); if (t <= y + STEP_UP && t > best) { best = t; box = b; } }
    return { y: best, box };
  }
  /** Mendorong benda bulat keluar dari dinding. Mengembalikan arah tabrakan atau null. */
  push(p, r, tall = 1.5) {
    let hit = null; const out = (nx, nz, d) => { p.x += nx * d; p.z += nz * d; hit = { nx, nz }; };
    for (const b of this.boxes) {
      const { u, w } = this.local(b, p.x, p.z); if (Math.abs(u) > b.hx + r || Math.abs(w) > b.hz + r) continue;
      if (p.y + STEP_UP >= this.top(b, w) || p.y + tall <= b.y - b.hy) continue;
      const cu = clamp(u, -b.hx, b.hx), cw = clamp(w, -b.hz, b.hz); let nu = u - cu, nw = w - cw, d = Math.hypot(nu, nw);
      if (d > r) continue;
      if (d > 1e-6) { nu /= d; nw /= d; d = r - d; } else if (b.hx - Math.abs(u) < b.hz - Math.abs(w)) { nu = Math.sign(u) || 1; nw = 0; d = b.hx - Math.abs(u) + r; } else { nu = 0; nw = Math.sign(w) || 1; d = b.hz - Math.abs(w) + r; }
      out(nu * b.cos + nw * b.sin, -nu * b.sin + nw * b.cos, d);
    }
    for (const c of this.posts) { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + r; if (d < m && p.y < (c.top ?? 3) + c.y) { const k = d || 1; out(dx / k || 1, dz / k, m - d); } }
    const l = Math.hypot(p.x, p.z); if (l > this.radius) out(-p.x / l, -p.z / l, l - this.radius);
    return hit;
  }
}

// ---- Karakter berjalan ---------------------------------------------------------
export const RUNNER = { speed: 6.2, accel: 34, air: 15, jump: 8.6, radius: 0.34, slide: 0.62, slideSpeed: 9.2, coyote: 0.1, buffer: 0.14 };
export const newRunner = (x = 0, z = 0, a = 0, y = 0) => ({ kind: "runner", x, y, z, a, vx: 0, vy: 0, vz: 0, v: 0, onGround: true, slide: 0, coyote: 0, buffer: 0, ev: [] });
/** inp: { x, z } arah di dunia (panjang 0..1), jump, slide. b.ev berisi kejadian untuk suara dan efek. */
export function stepRunner(b, inp, world, dt, k = RUNNER) {
  b.ev.length = 0; b.buffer = inp.jump ? k.buffer : Math.max(0, b.buffer - dt); b.coyote = b.onGround ? k.coyote : Math.max(0, b.coyote - dt);
  if (b.box && b.onGround) { b.x += b.box.dx; b.z += b.box.dz; b.y += b.box.dy; } // terbawa papan bergerak
  if (b.buffer && b.coyote) { b.vy = k.jump; b.onGround = false; b.buffer = b.coyote = 0; b.slide = 0; b.ev.push("jump"); }
  const len = Math.hypot(inp.x, inp.z);
  if (inp.slide && b.onGround && !b.slide && b.v > 1.5) { b.slide = k.slide; const s = Math.hypot(b.vx, b.vz) || 1; b.vx *= k.slideSpeed / s; b.vz *= k.slideSpeed / s; b.ev.push("slide"); }
  if (b.slide) b.slide = Math.max(0, b.slide - dt);
  const acc = (b.slide ? 5 : b.onGround ? k.accel : k.air) * dt; b.vx = toward(b.vx, inp.x * k.speed, acc * (0.35 + 0.65 * Math.min(1, Math.abs(inp.x * k.speed - b.vx) / 3))); b.vz = toward(b.vz, inp.z * k.speed, acc * (0.35 + 0.65 * Math.min(1, Math.abs(inp.z * k.speed - b.vz) / 3)));
  if (len > 0.1 && !b.slide) b.a = wrapAngle(b.a + wrapAngle(Math.atan2(inp.x, inp.z) - b.a) * (1 - Math.exp(-14 * dt)));
  b.x += b.vx * dt; b.z += b.vz * dt; const h = world.push(b, k.radius, b.slide ? 0.7 : 1.5); if (h) { const d = b.vx * h.nx + b.vz * h.nz; if (d < 0) { b.vx -= h.nx * d; b.vz -= h.nz * d; } }
  settle(b, world, dt, 9.4); b.v = Math.hypot(b.vx, b.vz); return b;
}
/** Gravitasi, mendarat, dan menempel ke lereng; dipakai karakter dan kendaraan. */
function settle(b, world, dt, spring) {
  const was = b.onGround, g = world.ground(b.x, b.z, b.y); b.vy -= GRAVITY * dt; b.y += b.vy * dt;
  if (b.y <= g.y || (was && b.vy <= 0 && b.y - g.y < 0.22)) {
    if (g.box?.bounce) { b.y = g.y; b.vy = g.box.bounce; b.onGround = false; b.box = null; b.ev.push("spring"); return g; }
    if (!was && b.vy < -4) b.ev.push("land"); b.y = g.y; b.vy = 0; b.onGround = true; b.box = g.box?.move ? g.box : null;
  } else { b.onGround = false; b.box = null; }
  return g;
}

// ---- Kendaraan darat (motor, kart) ----------------------------------------------
export const VEHICLE = { top: 19, accel: 11, brake: 26, reverse: 5, drag: 0.45, turn: 2.5, grip: 7.5, radius: 0.62 };
export const newVehicle = (x = 0, z = 0, a = 0, y = 0) => ({ kind: "vehicle", x, y, z, a, vx: 0, vy: 0, vz: 0, v: 0, onGround: true, lean: 0, pitch: 0, steer: 0, ev: [] });
/** inp: { steer -1..1 (kanan positif), gas, brake, boost }. */
export function stepVehicle(b, inp, world, dt, k = VEHICLE) {
  b.ev.length = 0; b.steer = toward(b.steer, inp.steer, dt * 6);
  let fx = Math.sin(b.a), fz = Math.cos(b.a), v = b.vx * fx + b.vz * fz, side = b.vx * fz - b.vz * fx;
  if (b.onGround) {
    const top = k.top * (inp.boost ? k.boost ?? 1.35 : 1);
    if (inp.brake) v = v > 0.3 ? Math.max(0, v - k.brake * dt) : Math.max(-k.reverse, v - k.accel * 0.6 * dt); else if (inp.gas) v += (inp.boost ? 2 : 1) * k.accel * dt * clamp(1.15 - v / top, -1, 1); else v -= v * k.drag * dt + Math.sign(v) * Math.min(Math.abs(v), 1.2 * dt);
    side *= Math.exp(-k.grip * dt);
  }
  // Berbelok butuh laju, dan sedikit lebih lambat saat kencang supaya mudah dikendalikan anak.
  const rate = k.turn * clamp(Math.abs(v) / 4, 0, 1) * (1 - 0.38 * clamp(Math.abs(v) / k.top, 0, 1)) * (b.onGround ? 1 : 0.35); b.a = wrapAngle(b.a - b.steer * rate * Math.sign(v || 1) * dt);
  fx = Math.sin(b.a); fz = Math.cos(b.a); b.vx = fx * v + fz * side; b.vz = fz * v - fx * side; b.x += b.vx * dt; b.z += b.vz * dt;
  const h = world.push(b, k.radius, 1.2); if (h) { const d = b.vx * h.nx + b.vz * h.nz; if (d < 0) { b.vx -= h.nx * d * 1.35; b.vz -= h.nz * d * 1.35; if (d < -3) b.ev.push("hit"); } }
  const y0 = b.y, was = b.onGround; settle(b, world, dt);
  if (was && b.onGround) b.climb = (b.climb ?? 0) + ((b.y - y0) / dt - (b.climb ?? 0)) * Math.min(1, dt * 14); // laju menanjak
  else if (was && !b.onGround && !b.ev.includes("spring") && (b.climb ?? 0) > 1) { b.vy = b.climb; b.y += b.vy * dt; b.climb = 0; b.ev.push("jump"); } // terlempar dari ujung papan miring
  const nose = b.onGround ? world.ground(b.x + fx * 0.6, b.z + fz * 0.6, b.y + 0.3).y - world.ground(b.x - fx * 0.6, b.z - fz * 0.6, b.y + 0.3).y : clamp(b.vy * 0.06, -0.5, 0.5);
  b.pitch += (-Math.atan2(nose, 1.2) - b.pitch) * Math.min(1, dt * 10); b.lean += (b.steer * clamp(Math.abs(v) / 14, 0, 1) * 0.55 - b.lean) * Math.min(1, dt * 8); b.v = v; return b;
}

// ---- Pesawat ---------------------------------------------------------------------
export const FLYER = { cruise: 13, slow: 9, boost: 21, turn: 1.55, climb: 7, ceiling: 34, floor: 1.6 };
export const newFlyer = (x = 0, z = 0, a = 0, y = 12) => ({ kind: "flyer", x, y, z, a, vx: 0, vy: 0, vz: 0, v: 13, bank: 0, pitch: 0, ev: [] });
/** inp: { x kanan-kiri, y naik-turun, boost, brake }. Selalu maju; tidak bisa jatuh. */
export function stepFlyer(b, inp, world, dt, k = FLYER) {
  b.ev.length = 0; b.v = toward(b.v, inp.boost ? k.boost : inp.brake ? k.slow : k.cruise, dt * 12);
  let turn = inp.x; const l = Math.hypot(b.x, b.z);
  if (l > world.radius * 1.25) { const home = wrapAngle(Math.atan2(-b.x, -b.z) - b.a); turn = clamp(-home * 1.6, -1, 1); } // batas dunia: berbelok pulang sendiri
  b.bank += (turn - b.bank) * Math.min(1, dt * 4.5); b.a = wrapAngle(b.a - b.bank * k.turn * dt);
  let climb = inp.y * k.climb; const low = world.ground(b.x + Math.sin(b.a) * 5, b.z + Math.cos(b.a) * 5).y, floor = Math.max(low, world.ground(b.x, b.z).y, 0) + k.floor;
  if (b.y < floor + 1.5) climb = Math.max(climb, (floor + 1.5 - b.y) * 6); if (b.y > k.ceiling - 3) climb = Math.min(climb, (k.ceiling - b.y) * 2);
  b.vy += (climb - b.vy) * Math.min(1, dt * 4); b.pitch += (-Math.atan2(b.vy, b.v) - b.pitch) * Math.min(1, dt * 6);
  b.vx = Math.sin(b.a) * b.v; b.vz = Math.cos(b.a) * b.v; b.x += b.vx * dt; b.z += b.vz * dt; b.y = Math.max(floor - 0.6, b.y + b.vy * dt); return b;
}
