// Pertarungan waktu nyata (murni): satu Hewan Utama, paling banyak dua pendamping otomatis, dan satu monster liar.
// Waktu dalam detik; posisi x, z di arena bundar. step() mengembalikan kejadian untuk digambar dan disuarakan.
import { ARENA, COUNTER_POWER, DODGE, FX, FX_MAX, FOE_HP, HEAL_AT, HP_SCALE, LUNGE, REACH, SUPPORT_EVERY, SUPPORT_MAX, WILD, WILD_ATTACK, WILD_ELEMENT, WILD_MID, WILD_REST } from "../data/battle.js";
import { FUSE_BONUS } from "../data/growth.js";
import { fuseOf } from "./growth.js";
import { PAL_BOND } from "../data/mood.js";
import { TRAIT_POWER } from "../data/traits.js";
import { traitCount } from "./mood.js";
import { TIRED } from "../data/forest.js";
import { ENERGY_REGEN, STAT_GROWTH } from "../data/balance.js";
import { damage, elementFactor, skillsOf, speciesOf, statsOf } from "./monster.js";

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Lawan liar: HP dan pertahanannya didekatkan ke rata-rata, supaya spesies penjaga tidak membuat pertarungan setara mustahil dimenangkan. */
const wildStats = (m) => { const st = statsOf(m), b = speciesOf(m).base, near = (v, mid) => (v + 2 * mid) / (3 * v); return { ...st, hp: st.hp * near(b.hp, WILD_MID.hp), defense: Math.round(st.defense * near(b.defense, WILD_MID.defense)) }; };
function unit(m, side, x, z, hp = 1) { const st = side === "foe" ? wildStats(m) : statsOf(m), max = Math.round(st.hp * (side === "foe" ? FOE_HP * hp : HP_SCALE)); return { m, side, st, skills: skillsOf(m), elements: speciesOf(m).elements, max, hp: max, energy: st.energy, x, z, a: side === "foe" ? Math.PI : 0, v: 0, ready: {}, fx: {}, cast: null, dash: 0, safe: 0, slide: null }; }
export class Battle {
  constructor({ main, blood = 1, supports = [], foe, hard = { hp: 1, attack: 1 }, gentle = false, mood = 1, rnd = Math.random }) {
    this.rnd = rnd; this.gentle = gentle; this.t = 0; this.over = null; this.main = unit(main, "main", 0, -4); const n = (id) => traitCount(main, id) * TRAIT_POWER[id], st = this.main.st; this.main.st = { ...st, attack: Math.round(st.attack * (1 + n("pemberani")) * mood), defense: Math.round(st.defense * (1 + n("anggun")) * mood), speed: st.speed * (1 + n("ceria") / 2) }; this.main.max = this.main.hp = Math.round(this.main.max * (1 + n("tangguh"))); this.main.hp = Math.max(1, Math.round(this.main.max * blood)); this.pace = 1 + n("tenang"); this.dodgeCd = (DODGE.cd * (speciesOf(main).dodge ?? 1)) / (1 + n("ceria")); this.foe = unit(foe, "foe", 0, 4, hard.hp); this.foe.st = { ...this.foe.st, attack: Math.round(WILD_ATTACK * hard.attack * (1 + STAT_GROWTH * (foe.lv - 1))) };
    this.supports = supports.slice(0, SUPPORT_MAX).map((m, i) => { const u = unit(m, "support", i ? 1.8 : -1.8, -5); return Object.assign(u, { think: 1 + i * 0.25, st: { ...u.st, attack: Math.round(u.st.attack * (1 + FUSE_BONUS * fuseOf(main).s) * (1 + n("penyayang")) * (1 + (PAL_BOND * (m.bond ?? 0)) / 100)) } }); }); this.rest = 1.8; this.move = null; this.dealt = 0; this.taken = 0;
  }
  has(u, k) { return (u.fx[k]?.until ?? 0) > this.t; }
  effects(u) { return Object.keys(u.fx).filter((k) => this.has(u, k)); }
  /** Paling banyak dua efek sekaligus; efek ketiga mengganti yang paling cepat habis. */
  effect(u, [k, power], from) { const now = this.effects(u); if (!now.includes(k) && now.length >= FX_MAX) delete u.fx[now.sort((a, b) => u.fx[a].until - u.fx[b].until)[0]]; u.fx[k] = { until: this.t + FX[k].time, power, tick: this.t + 1, attack: from.st.attack }; }
  hurt(u, n, ev, extra = {}) { const k = 1 - Math.max(this.has(u, "shield") ? u.fx.shield.power : 0, this.has(u, "counter") ? u.fx.counter.power : 0), d = Math.min(Math.max(1, Math.round(n * k)), this.gentle && extra.quiet && u.side === "foe" ? u.hp - 1 : Infinity); if (d < 1) return; u.hp = Math.max(0, u.hp - d); if (u.side === "foe") this.dealt += d; else this.taken += d; ev.push({ type: "hit", on: u, n: d, blocked: k < 1, ...extra }); if (!u.hp && !this.over) { this.over = u.side === "foe" ? "menang" : "kalah"; ev.push({ type: "over", result: this.over }); } if (this.gentle && !this.tired && u.side === "foe" && u.hp && u.hp / u.max <= TIRED) { this.tired = true; this.soothe(3); ev.push({ type: "tired" }); } }
  /** Lawan menjadi tenang sebentar: karena lelah, atau karena diberi makanan kesukaan. */
  soothe(time = 2.5) { this.move = null; this.rest = Math.max(this.rest, this.t + time); }
  /** Perisai Balas: serangan yang ditahan memantul menjadi kilat ke lawan. */
  counter(u, ev) { if (this.over || !this.has(u, "counter")) return; const f = this.foe; this.hurt(f, damage(COUNTER_POWER * u.fx.counter.power, u.fx.counter.attack, f.st.defense, elementFactor("electric", f.elements)), ev, { quiet: true, counter: true }); }
  heal(u, n, ev) { const d = Math.min(u.max - u.hp, Math.round(n)); if (d > 0) { u.hp += d; ev.push({ type: "heal", on: u, n: d }); } }

  // ---- Perintah pemain ----
  wait(id) { return Math.max(0, (this.main.ready[id] ?? 0) - this.t); }
  why(id, u = this.main) { const s = u.skills.find((x) => x.id === id); return !s ? "tidak ada" : !s.open ? "terkunci" : this.over || u.cast || u.dash > 0 || (u.ready[id] ?? 0) > this.t ? "tunggu" : u.energy < s.energy ? "energi" : null; }
  use(id, u = this.main) {
    if (this.why(id, u)) return null; const s = u.skills.find((x) => x.id === id), strike = s.kind === "hit" || s.kind === "area", d = dist(u, this.foe); u.energy -= s.energy; u.ready[id] = this.t + s.cd / (this.has(u, "haste") ? 1 + u.fx.haste.power : 1); u.cast = { s, at: this.t + s.at, end: this.t + s.at + 0.16 }; if (strike) u.a = Math.atan2(this.foe.x - u.x, this.foe.z - u.z);
    const gap = d - (s.kind === "area" ? 2.2 : 1.5); if (strike && gap > 0) u.slide = { v: Math.min(gap, LUNGE) / s.at, until: this.t + s.at }; return s;
  }
  dodge(x, z) { const u = this.main; if (this.over || (u.ready.dodge ?? 0) > this.t) return false; const l = Math.hypot(x, z), a = l > 0.2 ? Math.atan2(x, z) : u.a + Math.PI; u.cast = u.slide = null; u.dash = DODGE.time; u.dir = a; u.safe = DODGE.safe; u.ready.dodge = this.t + this.dodgeCd; return true; }

  step(dt, input = { x: 0, z: 0 }) {
    const ev = []; if (this.over) return ev; this.t += dt; for (const u of [this.main, this.foe, ...this.supports]) this.body(u, dt, ev);
    this.steer(this.main, input, dt); if (!this.over) this.wild(dt, ev); for (const u of this.supports) if (!this.over) this.support(u, dt, ev); return ev;
  }
  body(u, dt, ev) {
    u.energy = Math.min(u.st.energy, u.energy + ENERGY_REGEN * (u === this.main ? this.pace : 1) * dt); u.safe = Math.max(0, u.safe - dt);
    for (const k of ["burn", "regen"]) if (this.has(u, k) && u.fx[k].tick <= this.t) { u.fx[k].tick += 1; const n = u.fx[k].power * u.fx[k].attack; if (k === "burn") this.hurt(u, n, ev, { quiet: true }); else this.heal(u, n * 0.8, ev); if (this.over) return; }
    if (u.cast && u.cast.s && this.t >= u.cast.at && !u.cast.done) { u.cast.done = true; this.land(u, u.cast.s, ev); } if (u.cast && this.t >= u.cast.end) u.cast = null;
  }
  /** Skill mengenai sasarannya. */
  land(u, s, ev) {
    if (s.kind === "hit" || s.kind === "area") { if (dist(u, this.foe) > REACH[s.kind]) { ev.push({ type: "miss", by: u, s }); return; } const boost = this.has(u, "boost") ? 1 + u.fx.boost.power : 1; this.hurt(this.foe, damage(s.power * boost, u.st.attack, this.foe.st.defense, elementFactor(s.element, this.foe.elements)), ev, { by: u, s }); if (s.fx && !this.over) this.effect(this.foe, s.fx, u); return; }
    const to = u.side === "support" ? this.main : u; if (s.kind === "heal") this.heal(to, s.power * u.st.attack * 2, ev); if (s.fx) for (const v of s.kind === "buff" && (u === this.main || s.fx[0] === "haste") ? [this.main, ...this.supports] : [to]) this.effect(v, s.fx, u); ev.push({ type: "cast", by: u, on: to, s });
  }
  speed(u) { return (u.side === "foe" ? 2.7 : 4.3) + u.st.speed * 0.06; }
  steer(u, { x, z }, dt) {
    let vx = 0, vz = 0; const slow = (this.has(u, "slow") ? 0.55 : 1) * (this.has(u, "haste") ? 1 + u.fx.haste.power / 2 : 1); if (u.dash > 0) { u.dash -= dt; vx = Math.sin(u.dir) * DODGE.speed; vz = Math.cos(u.dir) * DODGE.speed; }
    else if (u.slide && this.t < u.slide.until) { vx = Math.sin(u.a) * u.slide.v; vz = Math.cos(u.a) * u.slide.v; } else { u.slide = null; const l = Math.hypot(x, z), k = this.speed(u) * slow * (u.cast ? 0.25 : 1) / Math.max(1, l); vx = x * k; vz = z * k; if (l > 0.1 && !u.cast) u.a = wrap(u.a + wrap(Math.atan2(x, z) - u.a) * (1 - Math.exp(-14 * dt))); }
    this.walk(u, vx, vz, dt);
  }
  walk(u, vx, vz, dt) { u.x += vx * dt; u.z += vz * dt; const r = Math.hypot(u.x, u.z); if (r > ARENA) { u.x *= ARENA / r; u.z *= ARENA / r; } const f = this.foe; if (u !== f) { const d = dist(u, f) || 0.01; if (d < 1.05) { u.x = f.x + ((u.x - f.x) / d) * 1.05; u.z = f.z + ((u.z - f.z) / d) * 1.05; } } u.v = Math.hypot(vx, vz); }

  // ---- Monster liar: mendekat, memberi tanda, menyerang, lalu lengah sebentar ----
  wild(dt, ev) {
    const f = this.foe, m = this.main, d = dist(f, m), face = Math.atan2(m.x - f.x, m.z - f.z);
    if (this.move) { const w = this.move; f.v = 0; if (this.t < w.at) { if (w.kind === "bite" && this.t > w.at - 0.28) { const k = Math.min(1, dt / Math.max(dt, w.at - this.t)), gap = Math.hypot(w.x - f.x, w.z - f.z); if (gap > 0.9) { f.x += (w.x - f.x) * k * (1 - 0.9 / gap); f.z += (w.z - f.z) * k * (1 - 0.9 / gap); } } return; }
      const inside = Math.hypot(m.x - w.x, m.z - w.z) <= w.radius; if (inside && m.safe <= 0) this.hurt(m, damage(w.power, f.st.attack, m.st.defense, elementFactor(f.elements[0], m.elements) ** WILD_ELEMENT), ev, { by: f }), this.counter(m, ev); else ev.push({ type: "dodged", by: f, near: Math.hypot(m.x - w.x, m.z - w.z) < w.radius + 1.6 }); ev.push({ type: "slam", x: w.x, z: w.z, radius: w.radius }); this.move = null; this.rest = this.t + WILD_REST[0] + this.rnd() * (WILD_REST[1] - WILD_REST[0]) + (this.tired ? 1.2 : 0); return; }
    f.a = wrap(f.a + wrap(face - f.a) * (1 - Math.exp(-7 * dt))); const slow = this.has(f, "slow") ? 0.55 : 1;
    if (this.t >= this.rest && d < 5.2) { const kind = d > 3.2 || this.rnd() < 0.32 ? "pound" : "bite", w = WILD[kind]; this.move = { kind, ...w, x: m.x, z: m.z, from: this.t, at: this.t + w.windup / slow ** 0.5 }; ev.push({ type: "windup", move: this.move }); return; }
    if (d > 1.9) this.walk(f, Math.sin(face) * this.speed(f) * slow, Math.cos(face) * this.speed(f) * slow, dt); else f.v = 0;
  }
  // ---- Pendamping: aturan sederhana menurut perannya, diperiksa setiap setengah detik ----
  support(u, dt, ev) {
    const m = this.main, i = this.supports.indexOf(u), a = Math.atan2(this.foe.x - m.x, this.foe.z - m.z) + (i ? 2.2 : -2.2), tx = m.x + Math.sin(a) * 2, tz = m.z + Math.cos(a) * 2, d = Math.hypot(tx - u.x, tz - u.z), k = d < 0.4 || u.cast ? 0 : Math.min(1, d / 2); this.steer(u, { x: d ? ((tx - u.x) / d) * k : 0, z: d ? ((tz - u.z) / d) * k : 0 }, dt); if (!k) u.a = wrap(u.a + wrap(Math.atan2(this.foe.x - u.x, this.foe.z - u.z) - u.a) * (1 - Math.exp(-8 * dt)));
    if (this.t < u.think) return; u.think = this.t + SUPPORT_EVERY; const s = this.decide(u); if (s && this.use(s.id, u)) ev.push({ type: "help", by: u, s });
  }
  decide(u) {
    const can = u.skills.filter((s) => !this.why(s.id, u) && !(this.tired && (s.kind === "hit" || s.kind === "area"))), // lawan yang lelah tidak diserang lagi, supaya bisa ditangkap
      of = (kind) => can.find((s) => s.kind === kind), m = this.main; if (m.hp / m.max < HEAL_AT && of("heal")) return of("heal"); if (this.move && of("guard") && !this.has(m, "shield") && !this.has(m, "counter")) return of("guard"); if (of("buff") && !this.has(m, of("buff").fx[0]) && u.energy >= 70) return of("buff"); return of("hit") ?? of("area") ?? null;
  }
}
