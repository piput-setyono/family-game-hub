// Aturan bertanding Dunia Gangsing (murni): langkah tetap 30 per detik, hanya memakai + - * / dan akar, jadi hasilnya sama di semua HP bila masukannya sama.
import { BLADES, CORES, FEET, LAUNCHERS, power } from "../data/parts.js";

export const RULE = {
  HZ: 30, R: 3, RAD: 0.42, TIME: 60, WINS: 2, SAFE: 8, PUSH_CD: 4, SKILL_CD: 5, COST: { naga: 30, serigala: 30, elang: 30, kura: 30, kumbang: 30, feniks: 70 }, STEER: 2.3, QUICK: 5, REEL: 0.35, STUN: 0.22, WAIT: 0.4, MAX: 100, GAIN: 2.4, HIT_GAIN: 4, COOL: 0.12, calm: 0.75, glow: 0.2, late: 0, frost: 0.05, crack: 0.33, firm: 0.95, grip: 0.95, own: 0.1, both: 0.18,
  curve: 0.2, drain: 1.585, hit: 0.7307, knock: 2.4395, pull: 1.6, burst: 2.0424, wall: 3.6875, chill: 0.35, shell: 0.33, heal: 3.5367, wob: 0,
};
export const FORCE = { naga: 2.04, serigala: 1.004, elang: 1.825, kura: 0.716, kumbang: 1.757, feniks: 0.75 };
/** Kemampuan keluarga Inti dan Kaki (bagian, 0,1 = 10%). */
export const GIFT = { berat: 0.052, imbang: 0.03, stabil: 0.063, balas: 0.107, serang: 0.038, tahan: 0.027, awet: 0.033, luwes: 0.882 };
export const HOW = { terlempar: "Terlempar", terlepas: "Terlepas", habis: "Habis Putaran", waktu: "Waktu Habis" };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), DT = 1 / RULE.HZ, len = (x, z) => Math.sqrt(x * x + z * z) || 1e-6;
/** Acak berbenih; bilangan bulat saja supaya sama di semua mesin. */
class Dice { constructor(seed) { this.s = seed | 0; } roll() { const s = (this.s = (this.s + 0x6d2b79f5) | 0); let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; } }
export function rng(seed) { let s = seed | 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gifts = (c, f) => { const G = GIFT, on = (k) => (c === k || f === k ? G[k] : 0); return { guard: (1 - on("berat")) * (1 - on("imbang")) * (1 - on("tahan")), thrift: (1 - on("stabil")) * (1 - on("imbang")) * (1 - on("awet")), might: 1 + on("serang"), soul: 1 + on("luwes") }; };
/** Angka tanding dari rakitan. more = tambahan level dan evolusi (paling banyak 0,05). Selisih diperhalus pangkat 0,35. */
export function spec(kit, more = 0) {
  const p = power(kit), m = 1 + clamp(more, 0, 0.05), g = (v) => Math.round(75 * Math.pow((v * m) / 75, RULE.curve) * 1000) / 1000;
  return { kit, fam: BLADES[kit.blade].fam, core: CORES[kit.core].kind, foot: FEET[kit.foot].kind, launcher: LAUNCHERS[kit.launcher], ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, g(v)])), ...gifts(CORES[kit.core].kind, FEET[kit.foot].kind) };
}
/** Mutu ketukan 0..1 dari letak jarum (0..1, tengah = 0,5). Alat yang mudah punya bagian hijau lebih lebar. */
export const greenOf = (l) => 0.07 + (l.ease - 60) * 0.0022;
export function quality(at, l) { const off = Math.abs(at - 0.5), g = greenOf(l); return off <= g ? 1 : clamp(1 - (off - g) / (0.5 - g) * 1.15, 0, 1); }

/** Arah analog dibulatkan ke seperempat, supaya sama di semua HP dan ringkas dikirim. */
const quarter = (v) => Math.round(clamp(Number.isFinite(v) ? v : 0, -1, 1) * 4) / 4;
export const stick = (ask) => [quarter(ask?.x), quarter(ask?.z)];
/** Satu ronde. sides: [{ spec, aim -1..1, q 0..1 }]. Tiap langkah: step([{ push, skill, x, z }, …]) dengan x, z = arah analog; kejadian ada di ev. */
export class Round {
  constructor(sides, seed = 1) {
    const dice = (this.dice = new Dice(seed)), r = () => dice.roll(); this.t = 0; this.n = 0; this.over = null; this.ev = []; this.cool = 0;
    this.tops = sides.map(({ spec: q, aim = 0, q: tap = 0.6 }, i) => {
      const l = q.launcher, s = i ? -1 : 1, pow = clamp(0.68 + 0.32 * tap + (l.power - 78) * 0.0004 + (r() - 0.5) * (1 - l.steady / 100) * 0.12, 0.6, 1.08), off = aim * 1.1 + (r() - 0.5) * (1.3 - l.aim / 100) * 0.8;
      return { i, q, x: s * 2.1, z: 0, vx: -s * 1.2, vz: s * (1.6 + off), spin: 100 * pow, full: 100 * pow, en: 0, push: 1 + r(), cd: 0, lock: 100 * (0.5 + q.bal / 160), dir: s, shield: 0, dash: 0, slow: 0, ghost: 0, heal: 0, healed: 0, reel: 0, askP: 0, askS: 0, shoves: 0, boost: 0, pierce: false, hits: 0, used: 0 };
    }); for (const u of this.tops) u.lockFull = u.lock;
  }
  /** Salinan lepas, untuk menghitung ulang saat kabar lawan terlambat. */
  clone() { const c = Object.create(Round.prototype); Object.assign(c, this); c.tops = this.tops.map((u) => ({ ...u })); c.dice = Object.assign(new Dice(0), this.dice); c.ev = []; return c; }
  canPush(i) { const u = this.tops[i]; return !this.over && u.push <= 0; }
  canSkill(i) { const u = this.tops[i]; return !this.over && u.en >= RULE.COST[u.q.fam] && u.cd <= 0; }
  gap() { const [a, b] = this.tops; return len(b.x - a.x, b.z - a.z); }
  step(input = []) {
    this.ev = []; if (this.over) return this.ev; const T = this.tops, K = RULE;
    for (const u of T) {
      const o = T[1 - u.i], q = u.q, dx = o.x - u.x, dz = o.z - u.z, d = len(dx, dz), rr = len(u.x, u.z), live = clamp(u.spin / 60, 0.35, 1), ask = input[u.i] ?? {};
      u.spin -= DT * K.drain * (80 / q.spin) * (1 + (0.12 * q.speed) / 75) * q.thrift * (u.slow > 0 ? 1 + K.chill : 1);
      if (u.heal > 0) { const up = Math.min(u.full - u.spin, ((DT * K.heal * FORCE.feniks * q.spirit) / 80) * (1 + K.late * (1 - u.spin / u.full)) * (u.slow > 0 ? K.frost : 1)); if (up > 0) { u.spin += up; u.healed += up; } }
      const sp = (1.3 + q.speed / 42) * live * (u.slow > 0 ? 0.75 : 1), seek = 0.25 + q.chase / 160, ux = (dx / d) * seek + (-u.z / rr) * u.dir * (1 - seek) * 1.1, uz = (dz / d) * seek + (u.x / rr) * u.dir * (1 - seek) * 1.1;
      // Analog: arah pemain mengambil alih gerak otomatis dan langsung terasa; sesaat setelah terbentur kendalinya melemah.
      const [sx, sz] = stick(ask), mag = len(sx, sz) > 0.05 ? Math.min(1, len(sx, sz)) : 0, hold = mag * (u.reel > 0 ? K.REEL : 1) * (u.slow > 0 ? 0.6 : 1); let tx = ux * sp, tz = uz * sp;
      if (hold) { let wx = sx / Math.max(1, len(sx, sz)), wz = sz / Math.max(1, len(sx, sz)); const out = (wx * u.x + wz * u.z) / rr; if (rr > 2.3 && out > 0) { wx -= (u.x / rr) * out; wz -= (u.z / rr) * out; } const v = (K.STEER + q.chase / 75) * (0.55 + 0.45 * live); tx = tx * (1 - 0.85 * hold) + wx * v * hold; tz = tz * (1 - 0.85 * hold) + wz * v * hold; }
      const grip = 1.5 + K.QUICK * hold, pull = K.pull * (1 - 0.6 * hold); u.vx += ((tx - u.vx) * grip - u.x * pull) * DT; u.vz += ((tz - u.vz) * grip - u.z * pull) * DT; u.en = clamp(u.en + DT * K.GAIN * q.soul, 0, K.MAX);
      for (const k of ["push", "cd", "shield", "dash", "slow", "ghost", "heal", "reel", "askP", "askS"]) u[k] -= DT;
      if (ask.push) u.askP = K.WAIT; if (ask.skill) u.askS = K.WAIT; // ketukan yang sedikit terlalu cepat tetap berlaku
      if (u.askP > 0 && u.push <= 0) { u.askP = 0; u.shoves++; u.push = K.PUSH_CD; const p = 2.2 + q.speed / 60; let nx = dx / d, nz = dz / d; if (mag > 0.4) { nx = nx * 0.5 + sx; nz = nz * 0.5 + sz; const l = len(nx, nz); nx /= l; nz /= l; } u.vx += nx * p; u.vz += nz * p; u.dash = 0.5; this.ev.push({ k: "dorong", i: u.i }); }
      if (u.askS > 0 && u.en >= K.COST[q.fam] && u.cd <= 0) { u.askS = 0; u.en -= K.COST[q.fam]; u.cd = K.SKILL_CD; u.used++; this.skill(u, o, dx / d, dz / d, (q.spirit / 80) * FORCE[q.fam]); this.ev.push({ k: "jurus", i: u.i, fam: q.fam }); }
    }
    if (this.n % 12 === 0) for (const u of T) { u.vx += (this.dice.roll() - 0.5) * K.wob; u.vz += (this.dice.roll() - 0.5) * K.wob; } // goyangan kecil, supaya dua gangsing tidak terjebak pola yang sama
    for (const u of T) { u.x += u.vx * DT; u.z += u.vz * DT; }
    this.clash(); this.rim(); this.n++; this.t = this.n * DT; if (!this.over && this.t >= K.TIME) this.finish(T[0].spin >= T[1].spin ? 0 : 1, "waktu"); return this.ev;
  }
  skill(u, o, nx, nz, z) {
    const go = (v, dash, boost) => { u.vx += nx * v; u.vz += nz * v; u.dash = dash; u.boost = 1 + boost * z; };
    ({ naga: () => go(4.2, 0.7, 0.75), serigala: () => { go(3, 0.6, 0.25); o.slow = 2.6 * z; }, elang: () => { go(5, 0.6, 0.55); u.pierce = true; }, kura: () => { u.shield = 3.2 * z; }, kumbang: () => { u.ghost = 1.5 * z; go(2.5, 1.6, 0.5); }, feniks: () => { u.heal = 2; u.healed = 0; } })[u.q.fam]();
  }
  clash() {
    const T = this.tops, [p, o] = T, K = RULE, dx = o.x - p.x, dz = o.z - p.z, d = len(dx, dz); this.cool -= DT; if (d >= K.RAD * 2) return;
    const nx = dx / d, nz = dz / d, ov = (K.RAD * 2 - d) / 2; p.x -= nx * ov; p.z -= nz * ov; o.x += nx * ov; o.z += nz * ov; const va = p.vx * nx + p.vz * nz, vb = -(o.vx * nx + o.vz * nz), rel = va + vb; if (rel <= 0 || this.cool > 0) return; this.cool = RULE.COOL;
    const blow = [va, vb].map((v, i) => { const u = T[i]; return { f: (0.55 + Math.max(0, v) * RULE.own + rel * RULE.both) * (u.q.atk / 75) * (0.5 + u.spin / 200) * (u.boost && u.dash > 0 ? u.boost : 1) * (u.dash > 0 ? 1.12 : 1), power: u.q.might, pierce: u.pierce && u.dash > 0, boost: u.boost > 0 && u.dash > 0 }; }), kick = [], lost = [];
    for (let i = 0; i < 2; i++) {
      const u = T[i], f = T[1 - i], e = blow[1 - i], q = u.q; let g = e.f * (75 / (q.def * (e.pierce ? 0.88 : 1))) * q.guard * e.power; if (u.shield > 0) g *= e.boost ? K.crack : K.shell; if (u.ghost > 0) g *= 0.55; if (u.heal > 0 && e.boost) g *= K.glow;
      u.spin -= g * K.hit; lost.push(g * K.hit); u.lock -= g * K.burst * (0.6 + 0.4 * (75 / q.bal)); u.en = clamp(u.en + K.HIT_GAIN, 0, K.MAX); u.hits++; if (q.core === "balas") f.spin -= g * K.hit * GIFT.balas;
      const kb = g * K.knock * (75 / (q.weight * 0.5 + q.bal * 0.5)) * (q.core === "imbang" ? RULE.firm : 1) * (q.foot === "tahan" ? RULE.grip : 1) * (u.shield > 0 ? 0.5 : u.heal > 0 ? K.calm : 1), s = i ? 1 : -1; kick.push([s * nx * kb, s * nz * kb]);
    }
    T.forEach((u, i) => { u.reel = K.STUN; u.vx = u.vx * 0.35 + kick[i][0]; u.vz = u.vz * 0.35 + kick[i][1]; if (u.dash > 0) { u.dash = 0; u.boost = 0; u.pierce = false; } }); this.ev.push({ k: "bentur", lost, jurus: blow.map((e) => e.boost), x: (p.x + o.x) / 2, z: (p.z + o.z) / 2, f: blow[0].f + blow[1].f, by: blow[0].f > blow[1].f ? 0 : 1 });
  }
  rim() {
    const K = RULE, out = this.tops.map((u) => {
      const rr = len(u.x, u.z); if (rr > K.R) { const v = (u.vx * u.x + u.vz * u.z) / rr; if (v >= (this.t < K.SAFE ? 6 : K.wall)) return "terlempar"; u.x *= K.R / rr; u.z *= K.R / rr; const nx = u.x / K.R, nz = u.z / K.R; u.vx -= nx * v * 1.6; u.vz -= nz * v * 1.6; if (v > 0.8) this.ev.push({ k: "pinggir", i: u.i, x: u.x, z: u.z, f: v }); }
      return u.lock <= 0 ? "terlepas" : u.spin <= 0 ? "habis" : null;
    });
    if (out[0] && out[1]) this.finish(this.tops[0].spin >= this.tops[1].spin ? 0 : 1, this.tops[0].spin >= this.tops[1].spin ? out[1] : out[0]); else if (out[0] || out[1]) this.finish(out[0] ? 1 : 0, out[0] ?? out[1]);
  }
  finish(win, how) { this.over = { win, how, t: this.t }; this.ev.push({ k: "selesai", win, how }); }
}
