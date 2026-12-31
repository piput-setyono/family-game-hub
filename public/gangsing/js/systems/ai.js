// Lawan komputer (murni, tanpa layanan AI): menekan tombol yang sama dengan pemain. Tingkat mengubah ketepatan dan keputusannya, tidak pernah angka gangsingnya.
import { SLOTS, SLOT_IDS } from "../data/parts.js";
import { rng } from "./battle.js";

/** tap: mutu ketukan · push, skill: peluang bertindak tiap detik · wise: peluang memilih saat yang tepat · steer: kuat analognya */
export const LEVELS = {
  mudah:  { name: "Mudah", icon: "🌱", tap: 0.3, push: 0.35, skill: 0.25, wise: 0, steer: 0 },
  sedang: { name: "Sedang", icon: "🌟", tap: 0.6, push: 1.1, skill: 0.8, wise: 0.35, steer: 0.35 },
  sulit:  { name: "Sulit", icon: "🔥", tap: 0.82, push: 2.6, skill: 1.8, wise: 0.75, steer: 0.7 },
  ahli:   { name: "Ahli", icon: "👑", tap: 0.96, push: 6, skill: 5, wise: 1, steer: 1 },
};
export class Rival {
  constructor(level, seed) { this.L = LEVELS[level] ?? LEVELS.mudah; this.r = rng(seed ^ 0x5bd1e995); }
  launch() { const r = this.r; return { aim: (r() - 0.5) * 1.6, q: Math.max(0, Math.min(1, this.L.tap + (r() - 0.5) * 0.35)) }; }
  /** Masukan untuk satu langkah. */
  think(round, i) {
    const L = this.L, r = this.r, u = round.tops[i], o = round.tops[1 - i], d = round.gap(), out = { push: false, skill: false }, wise = r() < L.wise;
    if (round.canPush(i) && d < 1.9 && r() < L.push / 30) out.push = !(wise && (o.shield > 0 || u.dash > 0));
    if (round.canSkill(i) && r() < L.skill / 30) { const f = u.q.fam; out.skill = !wise ? d < 2.2 : f === "kura" ? o.dash > 0 || d < 1.2 : f === "feniks" ? u.spin < u.full - 10 : d < 1.9 && o.shield <= 0 && !out.push; }
    if (L.steer) { // analog: menjauhi pinggir, mengelak dari jurus, atau mendekat saat siap menyerang
      const dx = (o.x - u.x) / d, dz = (o.z - u.z) / d, r2 = u.x * u.x + u.z * u.z; let x = 0, z = 0; if (r2 > 5) { x = -u.x / 3; z = -u.z / 3; } else if (o.dash > 0 && o.boost > 0) { x = -dz; z = dx; } else if (round.canPush(i) || (round.canSkill(i) && u.q.fam !== "feniks")) { x = dx; z = dz; } else if (u.spin < o.spin - 8) { x = -dx; z = -dz; } out.x = x * L.steer; out.z = z * L.steer; }
    return out;
  }
}
/** Rakitan acak untuk lawan. */
export function randomKit(r) { return Object.fromEntries(SLOT_IDS.map((k) => { const ids = Object.keys(SLOTS[k].list); return [k, ids[Math.floor(r() * ids.length)]]; })); }
