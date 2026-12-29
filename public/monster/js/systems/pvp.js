// Tanding Persahabatan (murni). Tiap HP menghitung hewannya sendiri: kena atau berhasil menghindar diputuskan di HP yang diserang.
import { HP_SCALE, REACH } from "../data/battle.js";
import { PVP } from "../data/social.js";
import { SKILLS } from "../data/skills.js";
import { Battle } from "./battle.js";
import { damage, elementFactor, newMonster, statsOf } from "./monster.js";

/** Hewan tanding: jenis, bentuk, dan namanya tetap; level, skill, dan statistik disamakan. */
export const fighter = (m) => ({ ...newMonster(m.sp, { level: PVP.level, name: m.name, gender: m.g, rnd: () => 0 }), stage: m.stage ?? 0, tr: [], id: m.id, hat: m.hat ?? null });
const even = (u) => { const st = statsOf({ ...u.m, stage: 0, tr: [], fu: undefined }), k = PVP.even[u.m.sp] ?? 1; u.st = { ...st, hp: st.hp * k, attack: Math.round(st.attack * Math.sqrt(k)) }; u.max = u.hp = Math.round(u.st.hp * HP_SCALE * PVP.hp); u.energy = u.st.energy; };
const KEYS = { b: "burn", l: "slow", s: "shield", r: "regen", o: "boost" }, r2 = (n) => Math.round(n * 100) / 100;

export class PvpBattle extends Battle {
  /** first = penantang, berdiri di sisi yang berlawanan dari penerima. */
  constructor({ me, foe, first, rnd }) {
    super({ main: fighter(me), foe: fighter(foe), ...(rnd ? { rnd } : {}) }); even(this.main); even(this.foe); const z = first ? -4 : 4; Object.assign(this.main, { x: 0, z, a: first ? 0 : Math.PI }); Object.assign(this.foe, { x: 0, z: -z, a: first ? Math.PI : 0 }); this.seq = 0; this.seen = 0; this.last = null; this.left = PVP.time;
  }
  use(id, u = this.main) { const s = super.use(id, u); if (s && u === this.main) { this.seq++; this.last = { id, boost: this.has(u, "boost") ? 1 + u.fx.boost.power : 1 }; } return s; }
  /** Keadaan yang dikirim ke lawan: posisi, HP, efek, dan skill terakhir. */
  pack(t) { const u = this.main; return [Math.floor(t).toString(36), r2(u.x), r2(u.z), r2(u.a), r2(u.v), u.hp, Object.keys(KEYS).filter((k) => this.has(u, KEYS[k])).join(""), this.seq, this.last?.id ?? "", r2(this.last?.boost ?? 1)].join("|"); }
  static read(text) { const q = String(text ?? "").split("|"), n = (i) => Number(q[i]), t = parseInt(q[0], 36); if (q.length !== 10 || ![t, n(1), n(2), n(3), n(4), n(5), n(7), n(9)].every(Number.isFinite)) return null; return { t, x: Math.max(-12, Math.min(12, n(1))), y: 0, z: Math.max(-12, Math.min(12, n(2))), a: n(3), v: n(4), f: 0, hp: n(5), fx: q[6], seq: n(7), id: q[8], boost: Math.max(1, Math.min(1.6, n(9))) }; }
  /** Kabar terbaru dari lawan. lag = umur kabar dalam detik; serangan yang lambat sampai diberi waktu lebih singkat, tetapi selalu masih bisa dihindari. */
  receive(p, lag = 0) {
    const f = this.foe; if (this.over) return; const hp = Math.max(0, Math.min(f.max, Math.round(p.hp))); this.news = { hp }; for (const [k, name] of Object.entries(KEYS)) if (p.fx.includes(k)) f.fx[name] = { until: this.t + 0.8, power: 0, tick: Infinity, attack: 0 }; else delete f.fx[name];
    if (p.seq > this.seen) { this.seen = p.seq; const s = f.skills.find((x) => x.id === p.id && Object.hasOwn(SKILLS, x.id)); if (s && s.open) { const at = this.t + Math.max(0.2, s.at - lag * 0.5); f.cast = { s, at, end: at + 0.16, boost: p.boost }; this.calls = [...(this.calls ?? []), s]; } }
  }
  /** Posisi lawan yang sudah dihaluskan. */
  place(p) { const f = this.foe; if (p) Object.assign(f, { x: p.x, z: p.z, a: p.a, v: Math.abs(p.v) }); }
  wild(dt, ev) {
    const f = this.foe; for (const s of this.calls?.splice(0) ?? []) ev.push({ type: "swing", by: f, s });
    if (this.news) { const { hp } = this.news, n = f.hp - hp; this.news = null; f.hp = hp; if (n > 0) { this.dealt += n; ev.push({ type: "hit", on: f, n, by: this.main, s: SKILLS[this.last?.id] ? { ...SKILLS[this.last.id] } : undefined, quiet: n < 25 }); } else if (n < 0) ev.push({ type: "heal", on: f, n: -n }); }
    if (!this.over && !f.hp) this.finish("menang", ev); if (!this.over) this.left = Math.max(0, this.left - dt);
  }
  land(u, s, ev) {
    const m = this.main, f = this.foe, strike = s.kind === "hit" || s.kind === "area"; if (u === m) { if (!strike) super.land(u, s, ev); return; } if (!strike) { ev.push({ type: "cast", by: f, on: f, s }); return; }
    const d = Math.hypot(m.x - f.x, m.z - f.z); if (m.safe > 0 || d > REACH[s.kind] + PVP.reach) { ev.push({ type: "dodged", by: f, near: d < REACH[s.kind] + 2 }); return; }
    this.hurt(m, damage(s.power * (u.cast?.boost ?? 1), f.st.attack, m.st.defense, elementFactor(s.element, m.elements) ** PVP.element), ev, { by: f, s }); if (s.fx && !this.over) this.effect(m, s.fx, f);
  }
  finish(result, ev = null) { if (this.over) return; this.over = result; ev?.push({ type: "over", result }); }
  /** Waktu habis: sisa HP terbanyak menang; selisih tipis berarti seri. */
  verdict() { const d = this.main.hp / this.main.max - this.foe.hp / this.foe.max; return Math.abs(d) < 0.03 ? "seri" : d > 0 ? "menang" : "kalah"; }
}
