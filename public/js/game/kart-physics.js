// Fisika kart murni (tanpa Phaser/DOM) supaya bisa diuji di Node.
import { PHYSICS, CHARACTERS } from "../shared/config.js";
import { TRACK_HALF, MUD, BOOST_PADS, SOLIDS, LAKE, WORLD, distToTrack } from "../shared/track.js";

export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const R = PHYSICS.KART_RADIUS;

export function createKart({ x, y, a }, char) {
  return { x, y, a, vx: 0, vy: 0, char, boost: 0, charge: 0, drifting: false, padLock: 0, offroad: false, speed: 0 };
}

/**
 * input: { steer: -1..1, target: sudut|null (joystick), gas, brake, drift }
 * others: [{x, y}] kart pemain lain. Mengembalikan daftar kejadian untuk efek & suara.
 */
export function stepKart(k, input, dt, others = []) {
  const c = CHARACTERS[k.char], ev = [];
  const on = distToTrack(k.x, k.y).d <= TRACK_HALF + 14;
  const mud = MUD.some((m) => Math.hypot(m.x - k.x, m.y - k.y) < m.r + 6);
  k.offroad = !on;
  let f = k.vx * Math.cos(k.a) + k.vy * Math.sin(k.a), l = -k.vx * Math.sin(k.a) + k.vy * Math.cos(k.a);

  const gas = input.gas || input.drift;
  let steer = input.steer || 0;
  if (input.target !== null && input.target !== undefined) steer = clamp(wrap(input.target - k.a) * 2.6, -1, 1);

  k.boost = Math.max(0, k.boost - dt); k.padLock = Math.max(0, k.padLock - dt);
  const boosting = k.boost > 0;
  const max = PHYSICS.BASE_SPEED * c.speed * (boosting ? PHYSICS.BOOST_FACTOR : mud ? 0.42 : on ? 1 : 0.62);
  if (input.brake) f = f > 0 ? Math.max(0, f - 640 * dt) : Math.max(-130, f - 260 * dt);
  else if (gas || boosting) f = f > max ? Math.max(max, f - (mud ? 900 : 420) * dt) : Math.min(max, f + (boosting ? 1100 : 330 * c.accel) * dt);
  else f *= Math.exp(-1.1 * dt);

  // Drift: ban belakang licin, belok lebih tajam, mengisi mini-turbo.
  const drifting = !!input.drift && f > 150 && Math.abs(steer) > 0.2;
  if (drifting) k.charge = Math.min(1.6, k.charge + dt * (0.55 + Math.abs(steer) * 0.6));
  else if (k.charge > 0) {
    if (!input.drift || f < 100) {
      const level = k.charge > 1.25 ? 2 : k.charge > 0.55 ? 1 : 0;
      if (level) { k.boost = Math.max(k.boost, level === 2 ? 1.2 : 0.65); ev.push({ type: "turbo", level }); }
      k.charge = 0;
    }
  }
  k.drifting = drifting;

  const grip = clamp(Math.abs(f) / 110, gas && !input.brake ? 0.4 : 0, 1);
  const turn = steer * 2.75 * c.turn * grip * (drifting ? 1.3 : 1) * (f < -5 ? -1 : 1) * dt;
  k.a = wrap(k.a + turn);
  // Kecepatan dipertahankan di arah lama, lalu gaya samping diredam oleh ban.
  const vx = f * Math.cos(k.a - turn) - l * Math.sin(k.a - turn), vy = f * Math.sin(k.a - turn) + l * Math.cos(k.a - turn);
  f = vx * Math.cos(k.a) + vy * Math.sin(k.a); l = (-vx * Math.sin(k.a) + vy * Math.cos(k.a)) * Math.exp(-(drifting ? 2.8 : 11) * dt);
  k.vx = f * Math.cos(k.a) - l * Math.sin(k.a); k.vy = f * Math.sin(k.a) + l * Math.cos(k.a);
  k.x += k.vx * dt; k.y += k.vy * dt;

  const push = (nx, ny, depth, bounce, type) => {
    k.x += nx * depth; k.y += ny * depth;
    const vn = k.vx * nx + k.vy * ny;
    if (vn < 0) { k.vx -= (1 + bounce) * vn * nx; k.vy -= (1 + bounce) * vn * ny; if (vn < -70) ev.push({ type, force: -vn }); }
  };
  for (const s of SOLIDS) {
    const dx = k.x - s.x, dy = k.y - s.y, d = Math.hypot(dx, dy), min = s.r + R * 0.8;
    if (d < min) {
      const nx = dx / (d || 1), ny = dy / (d || 1), n = ev.length;
      push(nx, ny, min - d, s.kind === "mushroom" ? 0.75 : 0.3, s.kind === "mushroom" ? "bounce" : "hit");
      // Benturan dari depan membelokkan kart ke samping supaya anak tidak tersangkut di rintangan yang sama.
      if (ev.length > n) {
        const side = Math.sin(k.a) * nx - Math.cos(k.a) * ny > 0 ? -1 : 1;
        k.a = wrap(k.a + side * 0.4); k.vx += -Math.sin(k.a) * side * 130; k.vy += Math.cos(k.a) * side * 130;
      }
    }
  }
  for (const o of others) {
    const dx = k.x - o.x, dy = k.y - o.y, d = Math.hypot(dx, dy), min = R * 1.9;
    if (d < min) push(d ? dx / d : 1, d ? dy / d : 0, (min - d) * 0.5, 0.35, "kart");
  }
  { // danau
    const rx = LAKE.rx + 34, ry = LAKE.ry + 34, ex = (k.x - LAKE.x) / rx, ey = (k.y - LAKE.y) / ry, q = Math.hypot(ex, ey);
    if (q < 1) { const gx = ex / rx, gy = ey / ry, g = Math.hypot(gx, gy) || 1; push(q ? gx / g : 0, q ? gy / g : 1, Math.min(14, (1 - q) * Math.min(rx, ry)), 0.3, "splash"); }
  }
  { // tepi pulau
    const ex = (k.x - WORLD.CX) / (WORLD.RX - 26), ey = (k.y - WORLD.CY) / (WORLD.RY - 26), q = ex ** 4 + ey ** 4;
    if (q > 1) { const gx = ex ** 3 / WORLD.RX, gy = ey ** 3 / WORLD.RY, g = Math.hypot(gx, gy), s = 1 - q ** -0.25; push(-gx / g, -gy / g, Math.min(20, s * Math.hypot(k.x - WORLD.CX, k.y - WORLD.CY)), 0.3, "hit"); }
  }
  if (!k.padLock && BOOST_PADS.some((b) => Math.hypot(b.x - k.x, b.y - k.y) < b.r)) { k.boost = Math.max(k.boost, 1.1); k.padLock = 0.8; ev.push({ type: "pad" }); }

  const v = Math.hypot(k.vx, k.vy), cap = PHYSICS.MAX_SPEED - 10;
  if (v > cap) { k.vx *= cap / v; k.vy *= cap / v; }
  k.speed = k.vx * Math.cos(k.a) + k.vy * Math.sin(k.a);
  return ev;
}
