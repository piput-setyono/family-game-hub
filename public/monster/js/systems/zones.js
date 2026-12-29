// Penjaga dan barang di empat tempat selain Hutan Hijau (murni). Dihitung dari jam, jadi sama di semua perangkat.
import { mulberry32 } from "../../../js/shared/track.js";
import { FOODS } from "../data/care.js";
import { CRYSTAL } from "../data/growth.js";
import { SHARD } from "../data/battle.js";
import { LOOT_EVERY } from "../data/forest.js";
import { SPECIES } from "../data/species.js";
import { GUARD, OTHER_IDS, ZONES } from "../data/zones.js";
import { addItem, lootNow, takeLoot, wildGone, wildNow } from "./forest.js";
import { cleanStage } from "./growth.js";
import { newMonster } from "./monster.js";

export const zoneOpen = (save, id) => save.main.lv >= ZONES[id].need;
const at = (now, every) => Math.floor(now / every), state = (save, id) => save.prog.z?.[id] ?? { g: 0, gm: 0, l: 0, lm: 0 }, put = (save, id, v) => ({ ...save, prog: { ...save.prog, z: { ...save.prog.z, [id]: { ...state(save, id), ...v } } } });
const dice = (s, i, salt) => { const r = mulberry32(((s % 1e6) * 97 + i * 6151 + salt) >>> 0); r(); return r; };
/** Simpanan giliran tiap tempat, dibersihkan. */
export function cleanZones(raw) { const out = {}, n = (v, hi) => (Number.isFinite(v) ? Math.max(0, Math.min(hi, Math.floor(v))) : 0); for (const id of OTHER_IDS) { const q = raw?.[id]; if (q && typeof q === "object") out[id] = { g: n(q.g, 1e8), gm: n(q.gm, 255), l: n(q.l, 1e8), lm: n(q.lm, 255) }; } return out; }

/** Yang menunggu di suatu tempat: [{ i, x, z, home, m, freed, guard }]. guard = "fair" atau "great"; kosong di Hutan Hijau. */
export function foesNow(save, id, now) {
  if (id === "hutan") return wildNow(save, now); const z = ZONES[id], s = at(now, GUARD.every), st = state(save, id), mask = st.g === s ? st.gm : 0, top = Math.floor(dice(s, 99, z.seed)() * z.SPOTS.length), list = [];
  z.SPOTS.forEach(([h, x, y], i) => { if (mask & (1 << i)) return; const r = dice(s, i, z.seed), guard = i === top ? "great" : "fair", sp = z.HABITATS[h].sp, lv = Math.max(1, Math.min(100, save.main.lv + (guard === "great" ? GUARD.great.diff : Math.floor(r() * 3) - 1))), stage = cleanStage(2, lv), m = newMonster(sp, { level: lv, rnd: r }); for (const k of ["st", "g", "fu", "tr", "ev"]) delete m[k]; list.push({ i, x, z: y, home: z.HABITATS[h], freed: -1, guard, m: { ...m, stage, name: `${SPECIES[sp].stages[stage]} ${guard === "great" ? "Agung" : "Penjaga"}` } }); }); return { s: `${id}${s}`, mask, list };
}
export function foeGone(save, id, i, now) { if (id === "hutan") return wildGone(save, i, now); const s = at(now, GUARD.every), st = state(save, id); return put(save, id, { g: s, gm: (st.g === s ? st.gm : 0) | (1 << i) }); }

/** Barang di tanah: lebih banyak bahan daripada di hutan, tanpa gelembung. */
export function goodsNow(save, id, now) {
  if (id === "hutan") return lootNow(save.prog.loot, now); const z = ZONES[id], s = at(now, LOOT_EVERY), st = state(save, id), mask = st.l === s ? st.lm : 0, foods = Object.keys(FOODS);
  return { s, mask, list: z.LOOT_SPOTS.map(([x, y], i) => { const r = dice(s, i, z.seed + 5)(); return { i, x, z: y, item: r < 0.45 ? SHARD.id : r < 0.68 ? CRYSTAL.id : foods[Math.floor(r * 97) % foods.length] }; }).filter((q) => !(mask & (1 << q.i))) };
}
export function takeGoods(save, id, q, now) { if (id === "hutan") return takeLoot(save, q, now); const { s, mask } = goodsNow(save, id, now); return put(addItem(save, q.item), id, { l: s, lm: mask | (1 << q.i) }); }
