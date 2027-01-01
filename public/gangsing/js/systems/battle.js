// Aturan bertanding Dunia Gangsing (murni): langkah tetap 30 per detik, hanya memakai + - * / dan akar, jadi hasilnya sama di semua HP bila masukannya sama.
import { CORES, FEET, LAUNCHERS, power } from "../data/parts.js";
import { Rival } from "./ai.js";

export const RULE = {
  HZ: 30, R: 3, RAD: 0.42, TIME: 60, WINS: 2, SAFE: 8, PUSH_CD: 4, SKILL_CD: 5, COST: { naga: 25, serigala: 25, elang: 25, kura: 60, kumbang: 75, feniks: 60 }, STEER: 2.3, QUICK: 5, REEL: 0.35, STUN: 0.22, WAIT: 0.4, MAX: 100, GAIN: 2.4, HIT_GAIN: 4, COOL: 0.12, calm: 0.55, glow: 0.45, tire: 0.8, mend: 14, late: 0, frost: 0.5, crack: 0.33, firm: 0.95, grip: 0.95, own: 0.1, both: 0.18,
  curve: 0.2, drain: 1.585, hit: 0.7307, knock: 2.4395, pull: 1.6, burst: 2.0424, wall: 3.6875, chill: 0.35, shell: 0.33, heal: 3.5367, wob: 0,
};
export const FORCE = { naga: 1.94, serigala: 1.03, elang: 1.943, kura: 0.783, kumbang: 4.382, feniks: 0.56 };
/** Jurus Pamungkas: kekuatan tiap keluarga. Sekali tiap ronde. HOLD = lama adegannya dalam langkah; selama itu semua gangsing berhenti. */
export const ULTRA = { cost: 100, HOLD: 54, naga: 1.655, serigala: 1.563, elang: 1.357, kura: 0.917, kumbang: 3.027, feniks: 0.95 };
/** Kemampuan keluarga Inti dan Kaki (bagian, 0,1 = 10%). */
export const GIFT = { berat: 0.052, imbang: 0.03, stabil: 0.063, balas: 0.107, serang: 0.038, tahan: 0.027, awet: 0.033, luwes: 0.882 };
/** Evolusi Roh: tiap tingkat menambah kekuatan jurus sebesar STEP; sejak tingkat 2 jurusnya punya akibat tambahan. */
export const GROW = { STEP: 0.02, burn: 1.5, scorch: 0.1, slow: 0.15, gust: 1.5, ghost: 0.15 };
/** Manfaat kecil tiap Roh. */
export const PERK = { naga: 0.03, serigala: 0.12, elang: 0.15, kura: 0.03, kumbang: 0.15, feniks: 0.03 };
export const HOW = { terlempar: "Terlempar", terlepas: "Terlepas", habis: "Habis Putaran", waktu: "Waktu Habis" };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), DT = 1 / RULE.HZ, len = (x, z) => Math.sqrt(x * x + z * z) || 1e-6;
/** Acak berbenih; bilangan bulat saja supaya sama di semua mesin. */
export class Dice { constructor(seed) { this.s = seed | 0; } roll() { const s = (this.s = (this.s + 0x6d2b79f5) | 0); let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; } }
export function rng(seed) { let s = seed | 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gifts = (c, f, r) => { const on = (k) => (c === k || f === k ? GIFT[k] : 0), P = (k) => (r === k ? PERK[k] : 0); return { guard: (1 - on("berat")) * (1 - on("imbang")) * (1 - on("tahan")) * (1 - P("kura")), thrift: (1 - on("stabil")) * (1 - on("imbang")) * (1 - on("awet")) * (1 - P("feniks")), might: (1 + on("serang")) * (1 + P("naga")), soul: (1 + on("luwes")) * (1 + P("kumbang")), firm: 1 + P("serigala"), rest: 1 - P("elang") }; };
/** Angka tanding dari rakitan. more = tambahan level (paling banyak 0,02), rank = evolusi Roh 0..3. Selisih diperhalus pangkat 0,35. */
export function spec(kit, more = 0, rank = 0) {
  const p = power(kit), m = 1 + clamp(more, 0, 0.02), g = (v) => Math.round(75 * Math.pow((v * m) / 75, RULE.curve) * 1000) / 1000;
  return { kit, fam: kit.soul, rank, style: FEET[kit.foot].kind, core: CORES[kit.core].kind, foot: FEET[kit.foot].kind, launcher: LAUNCHERS[kit.launcher], ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, g(v)])), ...gifts(CORES[kit.core].kind, FEET[kit.foot].kind, kit.soul) };
}
/** Mutu ketukan 0..1 dari letak jarum (0..1, tengah = 0,5). Alat yang mudah punya bagian hijau lebih lebar. */
export const greenOf = (l) => 0.07 + (l.ease - 60) * 0.0022;
export function quality(at, l) { const off = Math.abs(at - 0.5), g = greenOf(l); return off <= g ? 1 : clamp(1 - (off - g) / (0.5 - g) * 1.15, 0, 1); }

/** Arah analog dibulatkan ke seperempat, supaya sama di semua HP dan ringkas dikirim. */
const quarter = (v) => Math.round(clamp(Number.isFinite(v) ? v : 0, -1, 1) * 4) / 4;
export const stick = (ask) => [quarter(ask?.x), quarter(ask?.z)];
/** Arah kursi ke-i dari n (bulat empat angka, supaya sama di semua mesin). */
export const seatAt = (i, n) => { const a = (2 * Math.PI * i) / n, r = (v) => Math.round(v * 1e4) / 1e4 + 0; return [r(Math.cos(a)), r(Math.sin(a))]; };
/** Mangkuk melebar bila gangsingnya banyak. */
export const sizeOf = (n) => (n <= 2 ? 1 : n <= 4 ? 1.15 : 1.35);
/** Satu ronde. sides: [{ spec, aim -1..1, q 0..1, team, bot }], 2 sampai 8 gangsing. team bawaan = nomor kursi (semua saling lawan); bot = tingkat komputer yang memainkannya.
 *  Tiap langkah: step([{ push, skill, ult, x, z }, …]) dengan x, z = arah analog; kejadian ada di ev. */
export class Round {
  constructor(sides, seed = 1) {
    const dice = (this.dice = new Dice(seed)), r = () => dice.roll(), n = sides.length, paired = new Set(sides.map((s, i) => s.team ?? i)).size < n; this.size = sizeOf(n); this.R = RULE.R * this.size; this.t = 0; this.n = 0; this.held = 0; this.freeze = 0; this.over = null; this.ev = []; this.cool = new Array(n * n).fill(0); this.gone = [];
    this.bots = sides.map((s, i) => (s.bot ? new Rival(s.bot, (seed + i * 2654435) | 0) : null));
    this.tops = sides.map(({ spec: q, team, ...s }, i) => {
      const go = this.bots[i]?.launch() ?? {}, aim = s.aim ?? go.aim ?? 0, tap = s.q ?? go.q ?? 0.6, l = q.launcher, [cx, cz] = seatAt(i, n), far = 2.1 * this.size, pow = clamp(0.68 + 0.32 * tap + (l.power - 78) * 0.0004 + (r() - 0.5) * (1 - l.steady / 100) * 0.12, 0.6, 1.08), off = aim * 1.1 + (r() - 0.5) * (1.3 - l.aim / 100) * 0.8, w = 1.6 + off;
      return { i, q, team: team ?? i, out: null, x: cx * far, z: cz * far, vx: -cx * 1.2 - cz * w, vz: -cz * 1.2 + cx * w, spin: 100 * pow, full: 100 * pow, en: 0, push: 1 + r(), cd: 0, lock: 100 * (0.5 + q.bal / 160) * q.firm, dir: i % 2 && (n === 2 || paired) ? -1 : 1, shield: 0, dash: 0, slow: 0, ghost: 0, heal: 0, burn: 0, healed: 0, warm: 1, reel: 0, askP: 0, askS: 0, askU: 0, shoves: 0, boost: 0, pierce: false, hot: false, hits: 0, used: 0, ults: 0 };
    }); for (const u of this.tops) u.lockFull = u.lock;
  }
  /** Salinan lepas, untuk menghitung ulang saat kabar lawan terlambat. */
  clone() { const c = Object.create(Round.prototype); Object.assign(c, this); c.tops = this.tops.map((u) => ({ ...u })); c.dice = Object.assign(new Dice(0), this.dice); c.cool = [...this.cool]; c.gone = [...this.gone]; c.bots = this.bots.map((b) => b && b.clone()); c.ev = []; return c; }
  on(i) { return !this.over && !this.tops[i].out; }
  canPush(i) { return this.on(i) && this.tops[i].push <= 0; }
  canSkill(i) { const u = this.tops[i]; return this.on(i) && u.en >= RULE.COST[u.q.fam] && u.cd <= 0; }
  canUlt(i) { const u = this.tops[i]; return this.on(i) && !u.ults && u.en >= ULTRA.cost && u.cd <= 0; }
  /** Lawan terdekat yang masih berputar. */
  foe(i) { const u = this.tops[i]; let best = null, far = 1e9; const n = this.tops.length; for (let k = 1; k < n; k++) { const o = this.tops[(i + k) % n]; if (o.out || o.team === u.team) continue; const d = (o.x - u.x) * (o.x - u.x) + (o.z - u.z) * (o.z - u.z); if (d < far - 0.01) { far = d; best = o; } } return best; }
  gap(i = 0) { const a = this.tops[i], b = this.foe(i); return b ? len(b.x - a.x, b.z - a.z) : 9; }
  step(input = []) {
    this.ev = []; if (this.over) return this.ev; const T = this.tops, K = RULE;
    const asks = T.map((u, i) => (u.out ? {} : this.bots[i] ? this.freeze ? {} : this.bots[i].think(this, i) : input[i] ?? {})); for (const u of T) { const a = asks[u.i]; if (a.push) u.askP = K.WAIT + DT; if (a.skill) u.askS = K.WAIT + DT; if (a.ult) u.askU = K.WAIT + DT; } // ketukan yang sedikit terlalu cepat tetap berlaku
    if (this.freeze > 0) { this.freeze--; this.held++; this.n++; return this.ev; }
    const foes = T.map((u) => (u.out ? null : this.foe(u.i)));
    for (const u of T) {
      const o = foes[u.i]; if (u.out || !o) continue;
      const q = u.q, dx = o.x - u.x, dz = o.z - u.z, d = len(dx, dz), rr = len(u.x, u.z), live = clamp(u.spin / 60, 0.35, 1), ask = asks[u.i];
      u.spin -= DT * K.drain * (80 / q.spin) * (1 + (0.12 * q.speed) / 75) * q.thrift * (u.slow > 0 ? 1 + K.chill : 1);
      if (u.burn > 0) u.spin -= DT * GROW.scorch;
      if (u.heal > 0) { const up = Math.min(u.full - u.spin, ((DT * K.heal * u.warm * FORCE.feniks * (1 + GROW.STEP * q.rank) * q.spirit) / 80) * (1 + K.late * (1 - u.spin / u.full)) * (u.slow > 0 ? K.frost : 1)); if (up > 0) { u.spin += up; u.healed += up; } u.lock = Math.min(u.lockFull, u.lock + DT * K.mend * u.warm); }
      const sp = (1.3 + q.speed / 42) * live * (u.slow > 0 ? 0.75 : 1), seek = 0.25 + q.chase / 160, ux = (dx / d) * seek + (-u.z / rr) * u.dir * (1 - seek) * 1.1, uz = (dz / d) * seek + (u.x / rr) * u.dir * (1 - seek) * 1.1;
      // Analog: arah pemain mengambil alih gerak otomatis dan langsung terasa; sesaat setelah terbentur kendalinya melemah.
      const [sx, sz] = stick(ask), mag = len(sx, sz) > 0.05 ? Math.min(1, len(sx, sz)) : 0, hold = mag * (u.reel > 0 ? K.REEL : 1) * (u.slow > 0 ? 0.6 : 1); let tx = ux * sp, tz = uz * sp;
      if (hold) { let wx = sx / Math.max(1, len(sx, sz)), wz = sz / Math.max(1, len(sx, sz)); const out = (wx * u.x + wz * u.z) / rr; if (rr > this.R - 0.7 && out > 0) { wx -= (u.x / rr) * out; wz -= (u.z / rr) * out; } const v = (K.STEER + q.chase / 75) * (0.55 + 0.45 * live); tx = tx * (1 - 0.85 * hold) + wx * v * hold; tz = tz * (1 - 0.85 * hold) + wz * v * hold; }
      const grip = 1.5 + K.QUICK * hold, pull = (K.pull / this.size) * (1 - 0.6 * hold); u.vx += ((tx - u.vx) * grip - u.x * pull) * DT; u.vz += ((tz - u.vz) * grip - u.z * pull) * DT; u.en = clamp(u.en + DT * K.GAIN * q.soul, 0, K.MAX);
      for (const k of ["push", "cd", "shield", "dash", "slow", "ghost", "heal", "burn", "reel", "askP", "askS", "askU"]) u[k] -= DT;
      if (u.askP > 0 && u.push <= 0) { u.askP = 0; u.shoves++; u.push = K.PUSH_CD * q.rest; const p = 2.2 + q.speed / 60; let nx = dx / d, nz = dz / d; if (mag > 0.4) { nx = nx * 0.5 + sx; nz = nz * 0.5 + sz; const l = len(nx, nz); nx /= l; nz /= l; } u.vx += nx * p; u.vz += nz * p; u.dash = 0.5; this.ev.push({ k: "dorong", i: u.i }); }
      if (u.askU > 0 && !u.ults && u.en >= ULTRA.cost && u.cd <= 0) { u.askU = u.askS = 0; u.en -= ULTRA.cost; u.cd = K.SKILL_CD; u.ults++; this.ultra(u, o, dx / d, dz / d, (q.spirit / 80) * ULTRA[q.fam] * (1 + GROW.STEP * q.rank)); this.freeze = ULTRA.HOLD; this.ev.push({ k: "pamungkas", i: u.i, to: o.i, fam: q.fam }); }
      if (u.askS > 0 && u.en >= K.COST[q.fam] && u.cd <= 0) { u.askS = 0; u.en -= K.COST[q.fam]; u.cd = K.SKILL_CD; u.used++; this.skill(u, o, dx / d, dz / d, (q.spirit / 80) * FORCE[q.fam] * (1 + GROW.STEP * q.rank)); this.ev.push({ k: "jurus", i: u.i, to: o.i, fam: q.fam }); }
    }
    if ((this.n - this.held) % 12 === 0) for (const u of T) if (!u.out) { u.vx += (this.dice.roll() - 0.5) * K.wob; u.vz += (this.dice.roll() - 0.5) * K.wob; } // goyangan kecil, supaya dua gangsing tidak terjebak pola yang sama
    for (const u of T) if (!u.out) { u.x += u.vx * DT; u.z += u.vz * DT; }
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) if (!T[i].out && !T[j].out) this.clash(T[i], T[j]);
    this.rim(); this.n++; this.t = (this.n - this.held) * DT; if (!this.over && this.t >= K.TIME) this.late(); return this.ev;
  }
  skill(u, o, nx, nz, z) {
    const go = (v, dash, boost) => { u.vx += nx * v; u.vz += nz * v; u.dash = dash; u.boost = 1 + boost * z; };
    ({ naga: () => go(4.2, 0.7, 0.75), serigala: () => { go(3.8, 0.7, 0.7); o.slow = 2.2 * z; }, elang: () => { go(5, 0.6, 0.55); u.pierce = true; }, kura: () => { u.shield = 3.2 * z; }, kumbang: () => { u.ghost = 1.5 * z; go(2.5, 1.6, 0.5); }, feniks: () => { u.heal = 2; u.healed = 0; u.warm = 1; for (let i = 1; i < u.used; i++) u.warm *= RULE.tire; } }) /* pemulihan berikutnya makin kecil */[u.q.fam](); if (u.q.rank >= 2) this.grown(u, o);
  }
  /** Akibat tambahan jurus sejak Roh berevolusi ke tingkat Hebat. */
  grown(u, o) {
    const G = GROW; ({ naga: () => { u.hot = true; }, serigala: () => { o.slow += G.slow; }, elang: () => { u.push = 0; }, kumbang: () => { u.ghost += G.ghost; }, feniks: () => { u.slow = u.burn = 0; },
      kura: () => { for (const e of this.tops) if (!e.out && e.team !== u.team) { const x = e.x - u.x, z = e.z - u.z, d = len(x, z), f = Math.max(0, 1 - d / 2); e.vx += (x / d) * G.gust * f; e.vz += (z / d) * G.gust * f; } } })[u.q.fam]();
  }
  /** Jurus Pamungkas: jurus keluarga yang sama, tetapi jauh lebih besar. Tidak menjamin kemenangan. */
  ultra(u, o, nx, nz, z) {
    const go = (v, dash, boost) => { u.vx = nx * v; u.vz = nz * v; u.dash = dash; u.boost = 1 + boost * z; }, foes = this.tops.filter((e) => !e.out && e.team !== u.team);
    ({
      naga: () => go(6.4, 1.2, 1.1), elang: () => { go(7.4, 1, 0.95); u.pierce = true; }, serigala: () => { for (const e of foes) e.slow = 3.6 * z; go(5.4, 1.1, 0.9); }, kumbang: () => { u.ghost = 2.4 * z; go(4.4, 2, 0.8); },
      kura: () => { u.shield = 4.6 * z; for (const e of foes) { const x = e.x - u.x, w = e.z - u.z, d = len(x, w), f = Math.max(0, 1 - d / (this.R * 1.6)); e.vx += (x / d) * 5 * f; e.vz += (w / d) * 5 * f; e.spin -= 5.5 * z * f; e.reel = RULE.STUN * 3; } }, feniks: () => { u.heal = 2.6; u.healed = 0; u.warm = 1.3 * ULTRA.feniks; for (const e of this.tops) if (!e.out && e.team === u.team && e !== u) { e.spin = Math.min(e.full, e.spin + 5); } },
    })[u.q.fam]();
  }
  clash(p, o) {
    const K = RULE, key = p.i * this.tops.length + o.i, dx = o.x - p.x, dz = o.z - p.z, d = len(dx, dz); this.cool[key] -= DT; if (d >= K.RAD * 2) return;
    const nx = dx / d, nz = dz / d, ov = (K.RAD * 2 - d) / 2; p.x -= nx * ov; p.z -= nz * ov; o.x += nx * ov; o.z += nz * ov; const va = p.vx * nx + p.vz * nz, vb = -(o.vx * nx + o.vz * nz), rel = va + vb; if (rel <= 0 || this.cool[key] > 0) return; this.cool[key] = RULE.COOL; const T = [p, o];
    if (p.team === o.team) { p.vx -= nx * rel * 0.6; p.vz -= nz * rel * 0.6; o.vx += nx * rel * 0.6; o.vz += nz * rel * 0.6; return; } // teman satu tim hanya memantul
    const blow = [va, vb].map((v, i) => { const u = T[i]; return { f: (0.55 + Math.max(0, v) * RULE.own + rel * RULE.both) * (u.q.atk / 75) * (0.5 + u.spin / 200) * (u.boost && u.dash > 0 ? u.boost : 1) * (u.dash > 0 ? 1.12 : 1), power: u.q.might, pierce: u.pierce && u.dash > 0, boost: u.boost > 0 && u.dash > 0, hot: u.hot && u.dash > 0 }; }), kick = [], lost = [];
    for (let i = 0; i < 2; i++) {
      const u = T[i], f = T[1 - i], e = blow[1 - i], q = u.q; let g = e.f * (75 / (q.def * (e.pierce ? 0.88 : 1))) * q.guard * e.power; if (u.shield > 0) g *= e.boost ? K.crack : K.shell; if (u.ghost > 0) g *= 0.7; if (u.heal > 0 && e.boost) g *= K.glow;
      u.spin -= g * K.hit; lost.push(g * K.hit); u.lock -= g * K.burst * (0.6 + 0.4 * (75 / q.bal)); u.en = clamp(u.en + K.HIT_GAIN, 0, K.MAX); u.hits++; if (e.hot) u.burn = GROW.burn; if (q.core === "balas") f.spin -= g * K.hit * GIFT.balas;
      const kb = g * K.knock * (75 / (q.weight * 0.5 + q.bal * 0.5)) * (q.core === "imbang" ? RULE.firm : 1) * (q.foot === "tahan" ? RULE.grip : 1) * (u.shield > 0 ? 0.5 : u.heal > 0 ? K.calm : 1), s = i ? 1 : -1; kick.push([s * nx * kb, s * nz * kb]);
    }
    T.forEach((u, i) => { u.reel = K.STUN; u.vx = u.vx * 0.35 + kick[i][0]; u.vz = u.vz * 0.35 + kick[i][1]; if (u.dash > 0) { u.dash = 0; u.boost = 0; u.pierce = u.hot = false; } }); this.ev.push({ k: "bentur", a: p.i, b: o.i, lost, jurus: blow.map((e) => e.boost), x: (p.x + o.x) / 2, z: (p.z + o.z) / 2, f: blow[0].f + blow[1].f, by: blow[0].f > blow[1].f ? 0 : 1 });
  }
  /** Keluar arena, terlepas, atau habis putaran. Ronde selesai saat tinggal satu tim. */
  rim() {
    const K = RULE, W = this.R, fell = []; for (const u of this.tops) {
      if (u.out) continue; const rr = len(u.x, u.z); let how = null; if (rr > W) { const v = (u.vx * u.x + u.vz * u.z) / rr; if (v >= (this.t < K.SAFE ? 6 : K.wall)) how = "terlempar"; else { u.x *= W / rr; u.z *= W / rr; const nx = u.x / W, nz = u.z / W; u.vx -= nx * v * 1.6; u.vz -= nz * v * 1.6; if (v > 0.8) this.ev.push({ k: "pinggir", i: u.i, x: u.x, z: u.z, f: v }); } }
      how ??= u.lock <= 0 ? "terlepas" : u.spin <= 0 ? "habis" : null; if (how) fell.push([u, how]);
    }
    if (!fell.length) return; const left = new Set(this.tops.filter((u) => !u.out && !fell.some(([f]) => f === u)).map((u) => u.team)); let last = null; fell.sort((a, b) => a[0].spin - b[0].spin || b[0].i - a[0].i); if (!left.size) { last = fell.at(-1)[0]; left.add(last.team); } // semua jatuh bersamaan: putaran terbanyak menang
    const [win] = left; for (const [u, how] of fell) if (u !== last) this.drop(u, how); if (left.size === 1) this.finish(win, (fell.find(([u]) => u.team !== win) ?? fell[0])[1]);
  }
  drop(u, how) { u.out = how; this.gone.push(u.i); this.ev.push({ k: "gugur", i: u.i, how }); }
  /** Waktu habis: tim dengan sisa putaran terbanyak menang. */
  late() { const sum = {}; for (const u of this.tops) if (!u.out) sum[u.team] = (sum[u.team] ?? 0) + u.spin; const win = Number(Object.keys(sum).sort((a, b) => sum[b] - sum[a] || a - b)[0]); for (const u of [...this.tops].filter((u) => !u.out && u.team !== win).sort((a, b) => a.spin - b.spin)) this.drop(u, "waktu"); this.finish(win, "waktu"); }
  /** Urutan akhir, dari yang bertahan paling lama. */
  get ranks() { return [...this.tops.filter((u) => !u.out).sort((a, b) => b.spin - a.spin).map((u) => u.i), ...[...this.gone].reverse()]; }
  finish(win, how) { this.over = { win, how, t: this.t }; this.ev.push({ k: "selesai", win, how }); }
}
