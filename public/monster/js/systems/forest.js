// Monster liar, penangkapan, koleksi, dan pelepasan (murni). Kemunculan dihitung dari jam, jadi sama di semua perangkat.
import { mulberry32 } from "../../../js/shared/track.js";
import { SLOTS } from "../data/balance.js";
import { CRYSTAL } from "../data/growth.js";
import { SHARD } from "../data/battle.js";
import { FOOD_MAX, FOODS } from "../data/care.js";
import { BUBBLE, CATCH, FREED_MAX, HABITATS, LOOT_EVERY, LOOT_SPOTS, MAX_WILD_LEVEL, SPOTS, WILD_EVERY } from "../data/forest.js";
import { FOREST_IDS, SPECIES } from "../data/species.js";
import { newId, newMonster } from "./monster.js";

const turnOf = (state, now, every) => { const s = Math.floor(now / every); return { s, mask: state?.s === s ? state.m : 0 }; };
const dice = (s, i, salt) => { const r = mulberry32(((s % 1e6) * 101 + i * 7919 + salt) >>> 0); r(); return r; };
/** Monster liar yang masih ada: [{ i, x, z, home, m, freed }]. Monster yang pernah dilepas kadang muncul lagi di titik pertama tempat hidupnya. */
export function wildNow(save, now) {
  const { s, mask } = turnOf(save.prog.wild, now, WILD_EVERY), f = save.freed.length && s % 2 ? s % save.freed.length : -1, back = save.freed[f], list = [];
  SPOTS.forEach(([h, x, z], i) => {
    if (mask & (1 << i)) return; const r = dice(s, i, 17), odd = i % 3 === 2 && r() < 0.6, sp = odd ? FOREST_IDS[Math.floor(r() * FOREST_IDS.length)] : HABITATS[h].sp, lv = Math.max(1, Math.min(MAX_WILD_LEVEL, save.main.lv - 1 + Math.floor(r() * 3))), m = newMonster(sp, { level: lv, rnd: r }), again = back && i % 3 === 0 && HABITATS[h].sp === back.sp; delete m.st;
    list.push({ i, x, z, home: HABITATS[h], m: again ? { ...m, name: back.name, lv: back.lv } : m, freed: again ? f : -1 });
  });
  return { s, mask, list };
}
/** Titik ini kosong sampai giliran berikutnya. */
export const wildGone = (save, i, now) => { const { s, mask } = turnOf(save.prog.wild, now, WILD_EVERY); return { ...save, prog: { ...save.prog, wild: { s, m: mask | (1 << i) } } }; };

// ---- Barang di tanah ----
export function lootNow(state, now) { const { s, mask } = turnOf(state, now, LOOT_EVERY), foods = Object.keys(FOODS); return { s, mask, list: LOOT_SPOTS.map(([x, z], i) => { const r = dice(s, i, 91)(); return { i, x, z, item: i < 2 || r < 0.4 ? BUBBLE.id : r < 0.52 ? SHARD.id : r < 0.68 ? CRYSTAL.id : foods[Math.floor(r * 97) % foods.length] }; }).filter((q) => !(mask & (1 << q.i))) }; }
export const itemOf = (id) => (id === BUBBLE.id ? BUBBLE : id === CRYSTAL.id ? CRYSTAL : id === SHARD.id ? { ...SHARD, color: "#ffd23f", max: 9999 } : { ...FOODS[id], id, max: FOOD_MAX });
export const addItem = (save, id, n = 1) => ({ ...save, inv: { ...save.inv, [id]: Math.max(0, Math.min(itemOf(id).max, (save.inv[id] ?? 0) + n)) } });
export function takeLoot(save, q, now) { const { s, mask } = lootNow(save.prog.loot, now), next = addItem(save, q.item); return { ...next, prog: { ...next.prog, loot: { s, m: mask | (1 << q.i) } } }; }

// ---- Menangkap ----
export const freeSlot = (save) => Array.from({ length: SLOTS }, (_, i) => `s${i}`).find((k) => !save.forest[k]) ?? null;
/** hp = sisa HP lawan 0-1, food = berapa kali diberi makanan kesukaan, fails = kegagalan sebelumnya. */
export function catchChance(m, hp, { food = 0, fails = 0 } = {}) { const p = CATCH.base[SPECIES[m.sp].rarity] * (1.3 - hp) + Math.min(CATCH.foodMax, food) * CATCH.food + fails * CATCH.fail; return Math.max(CATCH.min, Math.min(CATCH.max, p)); }
/** Monster masuk ke slot kosong pertama. null = koleksi penuh. */
export function keep(save, w, now, rnd = Math.random) {
  const slot = freeSlot(save); if (!slot || SPECIES[w.m.sp].category !== "forest") return null; const gone = wildGone(save, w.i, now), m = { ...w.m, id: newId(rnd), exp: 0, at: Math.floor(now), st: "owned" };
  return { slot, save: { ...gone, forest: Object.fromEntries(Object.entries({ ...save.forest, [slot]: m }).sort(([a], [b]) => a.slice(1) - b.slice(1))), freed: save.freed.filter((_, i) => i !== w.freed), prog: { ...gone.prog, got: save.prog.got + 1 } } };
}
/** Hanya monster yang tidak sedang bertugas yang boleh dilepas. null = ditolak. */
export function release(save, slot) { const m = save.forest[slot]; if (m?.st !== "owned") return null; const forest = { ...save.forest }; delete forest[slot]; return { ...save, forest, freed: SPECIES[m.sp].bred || m.b ? save.freed : [{ sp: m.sp, name: m.name, lv: m.lv }, ...save.freed].slice(0, FREED_MAX) }; }
