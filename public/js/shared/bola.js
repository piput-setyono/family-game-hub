// Sepak bola dan basket mini: terbangnya bola, operan, tembakan, dan pemain komputer (murni).
// Bola adalah satu catatan { n, at, posisi, kecepatan, own }. Selama bebas, geraknya dihitung sama di semua HP dari catatan itu.
import { mulberry32 } from "./track.js";

export const BALL_G = 13;
export const COURT = {
  bola: { L: 17, W: 10.5, r: 0.24, bounce: 0.55, roll: 0.75, field: 2, shoot: 11.5, kick: 16.5, own: 0.62 },
  basket: { L: 14, W: 8, r: 0.24, bounce: 0.74, roll: 0.35, field: 3, shoot: 7.6, kick: 0, own: 0.5, HOOP: 12.1, RIM: 2.9, THREE: 6.4 },
};
export const GOAL = { W: 2.42, H: 2.1 }, HOLD = 700, AFTER = 2300;
export const LEVEL = { mudah: { v: 4.1, steal: 1.25, keeper: 2.7, aim: 1.5, hoop: 0.42, think: 0.55 }, sedang: { v: 4.9, steal: 0.8, keeper: 3.7, aim: 1.05, hoop: 0.56, think: 0.35 }, sulit: { v: 5.6, steal: 0.5, keeper: 4.8, aim: 0.7, hoop: 0.7, think: 0.2 }, ahli: { v: 6.1, steal: 0.36, keeper: 5.6, aim: 0.5, hoop: 0.8, think: 0.13 } };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r2 = (n) => Math.round(n * 1000) / 1000, D = 1 / 60;
/** Tim 0 menyerang ke +x, tim 1 ke -x. */
export const dirOf = (team) => (team ? -1 : 1);
export const goalX = (sport, team) => dirOf(team) * (sport === "basket" ? COURT.basket.HOOP : COURT.bola.L);
export const newBall = (at, sa = 0, sb = 0, n = 0) => ({ n, at, x: 0, y: 0.24, z: 0, vx: 0, vy: 0, vz: 0, own: null, k: "mulai", sa, sb, by: null, team: -1 });

export class Ball {
  constructor(sport) { this.sport = sport; this.C = COURT[sport]; }
  set(S) { this.S = S; this.p = { x: S.x, y: S.y, z: S.z, vx: S.vx, vy: S.vy, vz: S.vz }; this.k = 0; this.goal = null; this.ev = []; return this; }
  /** Maju sampai waktu `now` (ms). holder: posisi pembawa bola atau null. */
  at(now, holder) {
    const S = this.S, p = this.p; if (S.own) { if (holder) { p.x = holder.x + Math.sin(holder.a) * this.C.own; p.z = holder.z + Math.cos(holder.a) * this.C.own; const run = Math.min(1, (holder.v ?? 0) / 2); p.y = this.sport === "basket" ? (holder.y ?? 0) + 0.24 + Math.abs(Math.sin((now / 1000) * 7.5)) * (0.45 + 0.3 * run) : (holder.y ?? 0) + 0.24; } return p; }
    const end = Math.floor(Math.max(0, now - S.at) / (1000 * D)); let left = 1500; while (this.k < end && left--) { this.k++; this.step(); } return p;
  }
  step() {
    const p = this.p, C = this.C; if (this.goal) { p.vx *= 0.9; p.vz *= 0.9; p.vy -= BALL_G * D; p.x += p.vx * D; p.z += p.vz * D; p.y += p.vy * D; if (this.sport === "bola") { const m = C.L + 0.95 - Math.max(0, p.y - 0.3) * 0.25; if (Math.abs(p.x) > m) { p.x = Math.sign(p.x) * m; p.vx *= -0.15; } if (Math.abs(p.z) > GOAL.W - 0.2) { p.z = Math.sign(p.z) * (GOAL.W - 0.2); p.vz *= -0.3; } } if (p.y < C.r) { p.y = C.r; p.vy = Math.abs(p.vy) * 0.4; } return; }
    const y0 = p.y; if (p.y > C.r + 0.01 || p.vy > 0) p.vy -= BALL_G * D; p.x += p.vx * D; p.y += p.vy * D; p.z += p.vz * D;
    if (p.y < C.r) { p.y = C.r; if (p.vy < -1.6) { p.vy = -p.vy * C.bounce; p.vx *= 0.86; p.vz *= 0.86; this.ev.push("pantul"); } else p.vy = 0; } if (p.y <= C.r + 0.02) { const k = 1 - C.roll * D; p.vx *= k; p.vz *= k; }
    const s = Math.sign(p.x) || 1;
    if (this.sport === "bola") { if (Math.abs(p.x) > C.L) { if (Math.abs(p.z) < GOAL.W && p.y < GOAL.H) { this.goal = { team: s > 0 ? 0 : 1, at: this.S.at + this.k * D * 1000, pts: 1 }; this.ev.push("gol"); return; } p.x = s * C.L; p.vx *= -0.62; this.ev.push("dinding"); } }
    else {
      const hx = s * C.HOOP, d = Math.hypot(p.x - hx, p.z); if (y0 > C.RIM && p.y <= C.RIM && p.vy < 0) { if (d < 0.36) { this.goal = { team: s > 0 ? 0 : 1, at: this.S.at + this.k * D * 1000, pts: this.S.pts ?? 2 }; p.vx = p.vz = 0; p.x = hx; p.z = 0; p.vy = -3; this.ev.push("gol"); return; } if (d < 1.05) { const nx = (p.x - hx) / (d || 1), nz = p.z / (d || 1); p.y = C.RIM; p.vy = 3.4; p.vx = nx * 2.6 - s * 1.1; p.vz = nz * 2.6; this.ev.push("ring"); } }
      if (Math.abs(p.x) > C.HOOP + 0.75 && Math.abs(p.z) < 1 && p.y > 2.7 && p.y < 4.1 && p.vx * s > 0) { p.x = s * (C.HOOP + 0.75); p.vx *= -0.5; this.ev.push("dinding"); } if (Math.abs(p.x) > C.L) { p.x = s * C.L; p.vx *= -0.6; this.ev.push("dinding"); }
    }
    if (Math.abs(p.z) > C.W) { p.z = Math.sign(p.z) * C.W; p.vz *= -0.62; this.ev.push("dinding"); }
  }
  /** Angka saat ini, termasuk gol yang belum dicatat. */
  score() { const g = this.goal; return [this.S.sa + (g?.team === 0 ? g.pts : 0), this.S.sb + (g?.team === 1 ? g.pts : 0)]; }
}
// ---- Aksi: masing-masing menghasilkan catatan bola berikutnya ---------------------
const next = (S, now, p, o) => ({ n: S.n + 1, at: Math.round(now), x: r2(p.x), y: r2(Math.max(0.24, p.y)), z: r2(p.z), vx: 0, vy: 0, vz: 0, own: null, k: "bebas", sa: S.sa, sb: S.sb, by: S.by, team: S.team, ...o });
export const grab = (S, now, p, id, team) => next(S, now, p, { own: id, by: id, team, k: "bawa" });
const fly = (v) => ({ vx: r2(v.x), vy: r2(v.y), vz: r2(v.z) });
/** Bola sampai ke titik `to` setelah T detik. */
const lob = (p, to, T) => ({ x: (to.x - p.x) / T, y: (to.y - p.y) / T + (BALL_G * T) / 2, z: (to.z - p.z) / T });
/** Tendang ke gawang; arah hadap menentukan sudut gawang yang dituju. err: simpangan (m). */
export function shootGoal(S, now, p, me, id, team, err = 0) {
  const gx = goalX("bola", team), dx = gx - p.x, fx = Math.sin(me.a), fz = Math.cos(me.a), off = Math.abs(Math.atan2(fx * -p.z - fz * dx, fx * dx + fz * -p.z)); let tx = p.x + fx * 12, tz = p.z + fz * 12, aim = false; if (off < 1.25) { aim = true; tx = gx; tz = clamp(fx * dir0(dx) > 0.15 ? p.z + (fz / fx) * dx : 0, -1.95, 1.95) + err; } const d = Math.hypot(tx - p.x, tz - p.z) || 1, v = COURT.bola.kick * (aim ? 1 : 0.8), T = d / v;
  return next(S, now, p, { ...fly({ x: ((tx - p.x) / d) * v, z: ((tz - p.z) / d) * v, y: Math.min(6, 0.6 + (BALL_G * T) / 2 + 0.25 / Math.max(0.2, T)) }), by: id, team, k: "tendang" });
}
const dir0 = (v) => Math.sign(v) || 1;
/** Peluang masuk: makin dekat makin mudah; dijaga lawan atau sambil lari jadi lebih sulit. */
export const hoopChance = (d, guarded, v = 0, skill = 1) => clamp((1.02 - Math.max(0, d - 1.5) * 0.075) * skill - (guarded ? 0.2 : 0) - (v > 4 ? 0.08 : 0), 0.05, 0.97);
export function shootHoop(S, now, p, id, team, hit, r = Math.random) {
  const x = goalX("basket", team), d = Math.hypot(x - p.x, p.z), T = 0.78 + d * 0.05, from = { x: p.x, y: 1.75, z: p.z }, a = r() * 6.28, m = hit ? 0 : 0.55 + r() * 0.35; return next(S, now, from, { ...fly(lob(from, { x: x + Math.cos(a) * m, y: COURT.basket.RIM - 0.02, z: Math.sin(a) * m }, T)), by: id, team, pts: d > COURT.basket.THREE ? 3 : 2, k: "tendang" });
}
/** Teman terbaik untuk dioper: searah hadap dan tidak terlalu jauh. mates: [{ id, x, z, a, v }]. */
export function bestMate(p, me, mates) { let best = null, top = -1e9; for (const m of mates) { const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz); if (d < 1.5) continue; const s = ((dx * Math.sin(me.a) + dz * Math.cos(me.a)) / d) * 6 - d * 0.22; if (s > top) { top = s; best = m; } } return best; }
export function passTo(S, now, p, m, id, team, sport) {
  const d0 = Math.hypot(m.x - p.x, m.z - p.z), T = sport === "basket" ? 0.32 + d0 * 0.045 : 0.38 + d0 * 0.055, to = { x: clamp(m.x + Math.sin(m.a) * m.v * T * 0.8, -COURT[sport].L + 0.6, COURT[sport].L - 0.6), y: sport === "basket" ? 1.1 : 0.3, z: clamp(m.z + Math.cos(m.a) * m.v * T * 0.8, -COURT[sport].W + 0.5, COURT[sport].W - 0.5) }, from = { ...p, y: sport === "basket" ? 1.2 : 0.3 }; return next(S, now, from, { ...fly(lob(from, to, T)), by: id, team, k: "oper" });
}
export const restart = (ball, now) => { const [sa, sb] = ball.score(); return { ...newBall(Math.round(now), sa, sb, ball.S.n + 1), ...(ball.goal ? { to: 1 - ball.goal.team } : {}) }; };
/** Apakah pemain ini boleh mengambil bola sekarang? */
/** Setelah gol, bola dua detik pertama milik tim yang kebobolan. */
export function canGrab(ball, now, me, id, team, reach = 0.95) { const { S, p } = ball; if (S.own || ball.goal || (S.to !== undefined && S.to !== team && now - S.at < 2000) || now - S.at < (S.by === id ? 420 : S.k === "mulai" ? 0 : 130)) return false; const y = p.y - (me.y ?? 0); return y < (ball.sport === "basket" ? 2.1 : 1.35) && Math.hypot(p.x - me.x, p.z - me.z) < reach; }
export const canSteal = (ball, now, me, team, owner, reach = 1.05) => !!ball.S.own && ball.S.team !== team && now - ball.S.at > HOLD && !!owner && Math.hypot(owner.x - me.x, owner.z - me.z) < reach;

// ---- Regu: pemain sungguhan + pemain komputer pelengkap ---------------------------
export function squads(scores, options, sport) {
  const C = COURT[sport], teams = [[], []]; for (const [id, s] of Object.entries(scores).sort((a, b) => a[1].slot - b[1].slot)) teams[s.team].push({ id, team: s.team, human: true }); const need = Math.max(C.field, teams[0].length, teams[1].length), all = []; let k = 0;
  teams.forEach((list, team) => { if (sport === "bola") all.push({ id: `b${k++}`, team, role: "kiper" }); list.forEach((p, i) => all.push({ ...p, lane: i })); const size = options.lawan === "komputer" && team === 1 ? Math.min(4, need) : need; for (let i = list.length; i < size; i++) all.push({ id: `b${k++}`, team, role: "lapangan", lane: i }); }); return all;
}
export function spawn(sport, q) { const C = COURT[sport], s = -dirOf(q.team); return { x: q.role === "kiper" ? s * (C.L - 0.7) : s * (3.2 + (q.lane % 2) * 3), z: q.role === "kiper" ? 0 : [0, -4.2, 4.2, 2][q.lane % 4] * (sport === "basket" ? 0.8 : 1), y: 0, a: s > 0 ? -Math.PI / 2 : Math.PI / 2, v: 0 }; }

/** Otak semua pemain komputer; hanya berjalan di satu HP. */
export class Brain {
  constructor(sport, level, squad, seed = 1) { this.sport = sport; this.C = COURT[sport]; this.L = LEVEL[level]; this.squad = squad; this.r = mulberry32(seed); this.bots = squad.filter((q) => !q.human).map((q) => ({ ...q, ...spawn(sport, q), y: 0, vx: 0, vz: 0, think: 0, touch: 0 })); }
  /** people: Map id -> { x, z, a, v, team } pemain sungguhan. Mengembalikan catatan bola baru atau null. */
  step(dt, now, ball, people) {
    const all = new Map(people); for (const b of this.bots) all.set(b.id, b); const S = ball.S, p = ball.p, owner = S.own ? all.get(S.own) : null, C = this.C; let act = null; const order = this.r() < 0.5 ? this.bots : [...this.bots].reverse(); const near = (team, x, z, ok = () => true) => { let best = null, d = 1e9; for (const [id, q] of all) { if (q.team !== team || q.role === "kiper" || !ok(q)) continue; const e = Math.hypot(q.x - x, q.z - z); if (e < d) { d = e; best = id; } } return { id: best, d }; };
    const px = clamp(p.x + p.vx * 0.35, -C.L, C.L), pz = clamp(p.z + p.vz * 0.35, -C.W, C.W), chase = [0, 1].map((t) => { let best = null, d = 1e9; for (const b of this.bots) if (b.team === t && b.role !== "kiper") { const e = Math.hypot(b.x - px, b.z - pz); if (e < d) { d = e; best = b; } } return best; });
    for (const b of order) {
      const s = dirOf(b.team), gx = goalX(this.sport, b.team), mine = -s * C.L; let tx = b.x, tz = b.z, speed = this.L.v; b.think -= dt; const foe = near(1 - b.team, b.x, b.z);
      if (b.role === "kiper") {
        speed = this.L.keeper; tx = mine + s * 0.8; const danger = !S.own && p.vx * s < -4 && now - S.at > 200; tz = clamp(danger ? p.z + p.vz * Math.max(0, (tx - p.x) / (p.vx || 1)) : p.z * 0.35, -1.9, 1.9);
        if (S.own === b.id) { b.hold = (b.hold ?? 0) + dt; tz = 0; b.a = s > 0 ? Math.PI / 2 : -Math.PI / 2; if (b.hold > 0.9 && !act) { b.hold = 0; const m = bestMate(b, b, [...all].filter(([id, q]) => q.team === b.team && id !== b.id).map(([id, q]) => ({ id, ...q }))); if (m) act = passTo(S, now, p, m, b.id, b.team, this.sport); } } else b.hold = 0;
      } else if (S.own === b.id) {
        const d = Math.hypot(gx - b.x, b.z); tx = gx - s * (this.sport === "basket" ? 1.2 : 3); tz = this.sport === "basket" ? b.lane * 0.6 - 0.6 : (b.wing ??= (this.r() - 0.5) * 8) * Math.min(1, d / 14); if (foe.d < 2.4 && foe.id) { const q = all.get(foe.id); if ((q.x - b.x) * s > -0.3) tz += Math.sign(b.z - q.z || this.r() - 0.5) * 3.2; } speed *= 0.86;
        if (b.think <= 0 && now - S.at > 500 && !act) {
          b.think = this.L.think * (0.7 + this.r() * 0.6); const mates = [...all].filter(([id, q]) => q.team === b.team && id !== b.id && q.role !== "kiper").map(([id, q]) => ({ id, ...q })), m = bestMate(b, b, mates.filter((q) => (q.x - b.x) * s > -3));
          if (d < C.shoot && (foe.d < 1.8 || this.r() < 0.45)) { b.a = Math.atan2(gx - b.x, -b.z); if (this.sport === "bola") { const z = (this.r() < 0.5 ? -1 : 1) * 1.7; b.a = Math.atan2(gx - p.x, z - p.z); act = shootGoal(S, now, p, b, b.id, b.team, (this.r() - 0.5) * 2 * this.L.aim); } else { act = shootHoop(S, now, b, b.id, b.team, this.r() < hoopChance(d, foe.d < 1.3, 0, this.L.hoop), this.r); b.jump = 0.5; } b.wing = undefined; }
          else if (m && (foe.d < 1.7 ? this.r() < 0.55 : this.r() < 0.07)) { act = passTo(S, now, p, m, b.id, b.team, this.sport); b.wing = undefined; }
        }
      } else if (S.own && S.team === b.team) { tx = clamp(p.x + s * (4 + (b.lane % 2) * 2), -C.L + 2, C.L - 2); tz = [0, -1, 1, 0.4][b.lane % 4] * C.W * 0.55 * (p.z > 0 === b.lane % 2 > 0 ? 1 : 0.8); }
      else if (chase[b.team] === b) { if (owner) { tx = owner.x + Math.sin(owner.a) * 0.4; tz = owner.z + Math.cos(owner.a) * 0.4; } else { tx = px; tz = pz; } }
      else if (S.own) { const q = near(1 - b.team, b.x, b.z, (o) => o !== owner); const o = q.id ? all.get(q.id) : p; tx = (o.x * 2 + mine) / 3; tz = o.z * 0.75; } else { tx = clamp((p.x + (b.lane % 2 ? mine : 0)) / (b.lane % 2 ? 2 : 1.4), -C.L + 1, C.L - 1); tz = [0, -1, 1, 0.4][b.lane % 4] * C.W * 0.4; }
      if (b.tired > 0.7) speed *= 0.5; const dx = tx - b.x, dz = tz - b.z, l = Math.hypot(dx, dz), v = Math.min(speed, l * 5), k = Math.min(1, dt * 7); b.vx += ((l > 0.05 ? (dx / l) * v : 0) - b.vx) * k; b.vz += ((l > 0.05 ? (dz / l) * v : 0) - b.vz) * k; b.x = clamp(b.x + b.vx * dt, -C.L + 0.3, C.L - 0.3); b.z = clamp(b.z + b.vz * dt, -C.W + 0.3, C.W - 0.3); b.v = Math.hypot(b.vx, b.vz); if (b.v > 0.5 && !(b.role === "kiper")) b.a = Math.atan2(b.vx, b.vz); else if (b.role === "kiper" && S.own !== b.id) b.a = s > 0 ? Math.PI / 2 : -Math.PI / 2; b.jump = Math.max(0, (b.jump ?? 0) - dt); b.y = b.jump > 0 ? Math.sin((b.jump / 0.5) * Math.PI) * 0.6 : 0;
      for (const [, q] of all) if (q !== b) { const ex = b.x - q.x, ez = b.z - q.z, e = Math.hypot(ex, ez); if (e < 0.7 && e > 0.01) { b.x += (ex / e) * (0.7 - e) * 0.4; b.z += (ez / e) * (0.7 - e) * 0.4; } }
      if (act) continue; if (canGrab(ball, now, b, b.id, b.team, b.role === "kiper" ? 1.0 : 0.85)) { act = grab(S, now, p, b.id, b.team); b.think = this.L.think; } if (this.was === b.id && S.own && S.team !== b.team) b.tired = 1.3; b.tired = Math.max(0, (b.tired ?? 0) - dt); const hold = !b.tired && canSteal(ball, now, b, b.team, owner, 1); b.touch = hold ? b.touch + dt : 0; if (hold && b.touch > this.L.steal && owner.role !== "kiper") { b.touch = 0; act = grab(S, now, p, b.id, b.team); }
    }
    this.was = S.own; return act;
  }
}
