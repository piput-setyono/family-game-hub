// Latihan melawan boneka: energi, waktu tunggu skill, kerusakan, dan EXP. Waktu dalam detik, dikirim dari luar.
import { ENERGY_REGEN, STAT_GROWTH, TRAINING } from "../data/balance.js";
import { damage, elementFactor, expFrom, skillsOf, statsOf } from "./monster.js";

export class Training {
  constructor(monster) { this.t = 0; this.ready = {}; this.hits = []; this.set(monster); this.energy = this.stats.energy; this.reset(); }
  set(monster) { this.m = monster; this.stats = statsOf(monster); this.skills = skillsOf(monster); }
  reset() { this.k = 1 + STAT_GROWTH * (this.m.lv - 1); this.max = this.hp = Math.round(TRAINING.hp * this.k); this.back = 0; }
  wait(id) { return Math.max(0, (this.ready[id] ?? 0) - this.t); }
  /** null = bisa dipakai; selain itu alasannya. */
  why(id) { const s = this.skills.find((x) => x.id === id); return !s ? "tidak ada" : !s.open ? "terkunci" : this.back ? "istirahat" : this.wait(id) || this.busy > this.t ? "tunggu" : this.energy < s.energy ? "energi" : null; }
  use(id) { if (this.why(id)) return null; const s = this.skills.find((x) => x.id === id); this.energy -= s.energy; this.ready[id] = this.t + s.cd; this.busy = this.t + 0.6; this.hits.push({ at: this.t + s.at, s }); return s; }
  /** Kejadian pada langkah ini: { hit, skill } atau { ko, exp }. */
  step(dt) {
    this.t += dt; this.energy = Math.min(this.stats.energy, this.energy + ENERGY_REGEN * dt); const ev = []; if (this.back && this.t >= this.back) { this.reset(); ev.push({ up: true }); }
    while (this.hits.length && this.hits[0].at <= this.t) { const { s } = this.hits.shift(); if (this.back) continue; if (s.kind !== "hit" && s.kind !== "area") { ev.push({ guard: true, skill: s }); continue; } const n = damage(s.power, this.stats.attack, TRAINING.defense * this.k, elementFactor(s.element, [])); this.hp = Math.max(0, this.hp - n); ev.push({ hit: n, skill: s }); if (!this.hp) { this.back = this.t + TRAINING.rest; ev.push({ ko: true, exp: Math.round(expFrom(this.m.lv) * TRAINING.exp) }); } }
    return ev;
  }
}
