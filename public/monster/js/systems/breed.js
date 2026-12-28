// Aturan breeding (murni). Telur menempati satu slot koleksi sejak awal, jadi koleksi tidak mungkin lebih dari sepuluh saat menetas.
import { BREED_TIME, RECIPES } from "../data/breed.js";
import { BRED_IDS } from "../data/species.js";
import { freeSlot } from "./forest.js";
import { birthStats, newMonster } from "./monster.js";

const base = (sp) => Object.keys(RECIPES).some((k) => k.split("+").includes(sp));
/** Spesies anak: dua induk sejenis menghasilkan jenis yang sama, dua yang berbeda mengikuti resep. */
export const recipeOf = (a, b) => (a === b ? (base(a) ? a : null) : RECIPES[[a, b].sort().join("+")] ?? null);
/** Hanya Hewan Hutan dari alam liar yang bisa menjadi induk. Anak (kolom b) tidak, supaya status tidak berlipat di setiap generasi. */
export const canParent = (m) => base(m.sp) && !m.b;
/** Telur di sarang: [slot, m], atau null. */
export const eggOf = (save) => Object.entries(save.forest).find(([, m]) => m.st === "egg") ?? null;
/** Monster yang sudah ada wujudnya (tanpa telur). */
export const pals = (save) => Object.fromEntries(Object.entries(save.forest).filter(([, m]) => m.st !== "egg"));
/** Sisa waktu dalam milidetik; jam yang kacau tidak pernah membuat pemain menunggu lebih dari satu kali waktu breeding. */
export const eggLeft = (m, now) => Math.max(0, Math.min(BREED_TIME, m.at + BREED_TIME - now));
/** Alasan belum bisa membuat telur, atau null. */
export function whyNot(save, a, b) {
  const p = save.forest[a], q = save.forest[b]; if (eggOf(save)) return "telur"; if (!freeSlot(save)) return "penuh"; if (!p || !q || a === b) return "kurang"; if (p.st !== "owned" || q.st !== "owned") return "sibuk"; return canParent(p) && canParent(q) && recipeOf(p.sp, q.sp) ? null : "resep";
}
/** Mulai: kedua induk berjaga di sarang dan telur menempati slot kosong. now = jam server. */
export function lay(save, a, b, now, rnd = Math.random) {
  if (whyNot(save, a, b)) return null; const p = save.forest[a], q = save.forest[b], slot = freeSlot(save), sp = recipeOf(p.sp, q.sp), egg = { ...newMonster(sp, { now: Math.floor(now), rnd }), st: "egg", b: birthStats(sp, (p.lv + q.lv) / 2, rnd) };
  const forest = { ...save.forest, [a]: { ...p, st: "breeding" }, [b]: { ...q, st: "breeding" }, [slot]: egg }; return { slot, save: { ...save, forest: Object.fromEntries(Object.entries(forest).sort(([x], [y]) => x.slice(1) - y.slice(1))) } };
}
/** Menetas: null bila belum waktunya. Kedua induk kembali bebas. */
export function hatch(save, now) {
  const [slot, egg] = eggOf(save) ?? []; if (!egg || eggLeft(egg, now) > 0) return null; const i = BRED_IDS.indexOf(egg.sp), bit = i < 0 ? 0 : 1 << i, first = !!bit && !(save.prog.dex & bit);
  const forest = Object.fromEntries(Object.entries(save.forest).map(([k, m]) => [k, k === slot ? { ...m, st: "owned", lv: 1, exp: 0, at: Math.floor(now) } : m.st === "breeding" ? { ...m, st: "owned" } : m])); return { slot, first, save: { ...save, forest, prog: { ...save.prog, dex: save.prog.dex | bit } } };
}
/** Telur yang tercatat di masa depan (jam HP pernah salah) dihitung ulang dari sekarang. */
export function mendEgg(save, now) { const [slot, egg] = eggOf(save) ?? []; return egg && egg.at > now + 5000 ? { ...save, forest: { ...save.forest, [slot]: { ...egg, at: Math.floor(now) } } } : save; }
export const known = (save, sp) => !!(save.prog.dex & (1 << BRED_IDS.indexOf(sp)));
