// Lawan komputer (murni, tanpa layanan AI): menekan tombol yang sama dengan pemain. Tingkat mengubah ketepatan dan keputusannya, tidak pernah angka gangsingnya.
import { SLOTS, SLOT_IDS } from "../data/parts.js";
import { Dice } from "./battle.js";

/** tap: mutu ketukan · push, skill: peluang bertindak tiap detik · wise: peluang memilih saat yang tepat · steer: kuat analognya · ult: peluang menabung untuk Pamungkas */
export const LEVELS = {
  mudah:  { name: "Mudah", icon: "🌱", tap: 0.3, push: 0.35, skill: 0.25, wise: 0, steer: 0, ult: 0.15 },
  sedang: { name: "Sedang", icon: "🌟", tap: 0.6, push: 1.1, skill: 0.8, wise: 0.35, steer: 0.35, ult: 0.3 },
  sulit:  { name: "Sulit", icon: "🔥", tap: 0.82, push: 2.6, skill: 1.8, wise: 0.75, steer: 0.7, ult: 0.4 },
  ahli:   { name: "Ahli", icon: "👑", tap: 0.96, push: 6, skill: 5, wise: 1, steer: 1, ult: 0.5 },
};

export class Rival {
  constructor(level, seed) { this.L = LEVELS[level] ?? LEVELS.mudah; this.d = new Dice(seed ^ 0x5bd1e995); this.save = false; }
  r() { return this.d.roll(); }
  clone() { const c = Object.assign(Object.create(Rival.prototype), this); c.d = Object.assign(new Dice(0), this.d); return c; }
  launch() { const q = { aim: (this.r() - 0.5) * 1.6, q: Math.max(0, Math.min(1, this.L.tap + (this.r() - 0.5) * 0.35)) }; this.save = this.r() < this.L.ult; return q; }
  /** Masukan untuk satu langkah. Yang menabung untuk Pamungkas menahan jurusnya sampai Tenaga Roh penuh. */
  think(round, i) {
    const L = this.L, r = () => this.r(), u = round.tops[i], o = round.foe ? round.foe(i) : round.tops[1 - i], out = { push: false, skill: false, ult: false }, wise = r() < L.wise; if (!o) return out; const d = Math.sqrt((o.x - u.x) * (o.x - u.x) + (o.z - u.z) * (o.z - u.z)) || 1e-6, calm = u.q.fam === "feniks";
    const G = L.steer < 1 ? u.q.style : "juara", sway = 0.6 * (1 - L.steer); if (round.canPush(i) && d < (G === "serang" ? 2.05 : G === "tahan" ? 1.75 : 1.9) && r() < L.push / 30) out.push = !(wise && (o.shield > 0 || u.dash > 0));
    if (round.canUlt(i) && r() < (L.skill + 0.4) / 30) out.ult = !wise || (u.q.fam === "feniks" ? u.spin < u.full - 12 : u.q.fam === "kura" ? d < 1.8 : d < 2.6 && o.shield <= 0);
    if (!out.ult && round.canSkill(i) && !(this.save && !u.ults && u.spin > 26) && r() < L.skill / 30) { const f = u.q.fam; out.skill = !wise ? (f === "feniks" ? u.spin < u.full - 9 || u.lock < u.lockFull * 0.6 : d < 2.2) : f === "kura" ? o.dash > 0 || d < 1.2 : f === "feniks" ? u.spin < u.full - 10 || u.lock < u.lockFull * 0.5 : d < 1.9 && o.shield <= 0 && !out.push; }
    if (L.steer) { // analog: menjauhi pinggir, mengelak dari jurus, atau mendekat saat siap menyerang
      const dx = (o.x - u.x) / d, dz = (o.z - u.z) / d, r2 = u.x * u.x + u.z * u.z, W = (round.R ?? 3) - 0.76; let x = 0, z = 0; if (r2 > W * W) { x = -u.x / (W + 0.76); z = -u.z / (W + 0.76); } else if (o.dash > 0 && o.boost > 0) { x = -dz; z = dx; } else if (round.canPush(i) || (round.canSkill(i) && !calm)) { x = dx; z = dz; } else if (u.spin < o.spin - 8) { x = -dx; z = -dz; }
      // Gaya: Galak terus mengejar, Bertahan kembali ke tengah, Sabar menjaga jarak, Cerdik mengitari lawan. Ahli bermain tanpa gaya: selalu memilih yang terbaik.
      else if (G === "serang" && d > 1.5) { x = dx * sway; z = dz * sway; } else if (G === "tahan") { x = (-u.x / 3) * sway; z = (-u.z / 3) * sway; } else if (G === "awet" && d < 1.7) { x = -dx * sway; z = -dz * sway; } else if (G === "luwes" && d > 1.3 && d < 2.6) { x = -dz * sway; z = dx * sway; } out.x = x * L.steer; out.z = z * L.steer; }
    return out;
  }
}
/** Rakitan acak untuk lawan. */
export function randomKit(r) { return Object.fromEntries(SLOT_IDS.map((k) => { const ids = Object.keys(SLOTS[k].list); return [k, ids[Math.floor(r() * ids.length)]]; })); }
