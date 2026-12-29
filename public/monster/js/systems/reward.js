// Lawan liar, pendamping, hasil pertarungan, dan peningkatan skill (murni).
import { SKILL_TIERS } from "../data/balance.js";
import { LEVELS, LOSE_EXP, SHARD, SUPPORT_EXP, SUPPORT_MAX, TIER_COST } from "../data/battle.js";
import { FOOD_MAX, FOODS } from "../data/care.js";
import { SPECIES } from "../data/species.js";
import { LOAD } from "../data/mood.js";
import { worked } from "./mood.js";
import { CRYSTAL } from "../data/growth.js";
import { cleanStage } from "./growth.js";
import { BUBBLE } from "../data/forest.js";
import { careNow, expBonus, tire } from "./care.js";
import { addExp, elementFactor, expFrom, maxLevel, newMonster, skillsOf } from "./monster.js";

/** Lawan liar: spesies mana pun yang ada, tanpa gender dan nama sendiri. Lawan menantang tidak memakai elemen yang unggul. */
export function wildFoe(main, level, rnd = Math.random) { const main1 = SPECIES[main.sp].elements[0], ids = Object.keys(SPECIES).filter((k) => !SPECIES[k].bred).filter((k) => level !== "sulit" || elementFactor(SPECIES[k].elements[0], [main1]) <= 1), sp = ids[Math.floor(rnd() * ids.length)], m = newMonster(sp, { rnd }), lv = Math.max(1, main.lv + LEVELS[level].diff); delete m.g; delete m.st; delete m.fu; delete m.tr; delete m.ev; const s = SPECIES[sp], stage = s.stages ? cleanStage(2, lv) : undefined; return { ...m, ...(s.stages ? { stage } : {}), name: `${s.stages?.[stage] ?? s.name} Liar`, lv: Math.min(maxLevel(m), lv) }; }
/** Lawan Setara dan Menantang ikut menguat sedikit di setiap tahap evolusi, supaya tetap seru; lawan Mudah tidak. */
export function hardFor(main, level) { const h = LEVELS[level], k = level === "mudah" ? 1 : 1 + 0.1 * (main.stage ?? 0); return { ...h, hp: h.hp * k, attack: h.attack * k }; }
export const supportsOf = (save) => Object.entries(save.forest).filter(([, m]) => m.st === "support").slice(0, SUPPORT_MAX);
/** Memasang atau melepas pendamping. null = tidak bisa (slot penuh, atau sedang breeding). */
export function toggleSupport(save, slot) { const m = save.forest[slot]; if (!m || !["owned", "support"].includes(m.st)) return null; if (m.st === "owned" && supportsOf(save).length >= SUPPORT_MAX) return null; return { ...save, forest: { ...save.forest, [slot]: { ...m, st: m.st === "owned" ? "support" : "owned" } } }; }
/** Kalah tidak pernah mengurangi EXP atau barang; tetap dapat sedikit EXP. */
export function reward(save, { won, foe, level, now, loot = won, rnd = Math.random }) {
  const bonus = expBonus(careNow(save.main, now)), exp = Math.round(expFrom(foe.lv) * (won ? 1 : LOSE_EXP) * bonus), up = addExp(worked(tire(save.main, now, 3), LOAD.battle), exp), forest = { ...save.forest }, helpers = supportsOf(save).map(([slot, m]) => { const r = addExp(m, exp * SUPPORT_EXP); forest[slot] = r.m; return { slot, name: m.name, exp: Math.round(exp * SUPPORT_EXP), ups: r.ups, lv: r.m.lv }; });
  const inv = { ...save.inv }, items = []; if (loot) { const food = Object.keys(FOODS)[Math.floor(rnd() * 3)], n = LEVELS[level]?.shards ?? 1; inv[SHARD.id] = Math.min(9999, (inv[SHARD.id] ?? 0) + n); inv[food] = Math.min(FOOD_MAX, (inv[food] ?? 0) + 1); inv[BUBBLE.id] = Math.min(BUBBLE.max, (inv[BUBBLE.id] ?? 0) + 1); items.push([SHARD, n], [FOODS[food], 1], [BUBBLE, 1]); const c = LEVELS[level]?.crystals ?? 1; if (c) { inv[CRYSTAL.id] = Math.min(CRYSTAL.max, (inv[CRYSTAL.id] ?? 0) + c); items.push([CRYSTAL, c]); } }
  return { save: { ...save, main: up.m, forest, inv, prog: { ...save.prog, win: save.prog.win + (won && loot ? 1 : 0), lose: save.prog.lose + (won ? 0 : 1) } }, exp, ups: up.ups, opened: up.opened, helpers, items };
}
/** Biaya menaikkan tingkat skill, atau null bila sudah maksimal atau masih terkunci. */
export function upgradeCost(m, id) { const s = skillsOf(m).find((x) => x.id === id); return !s?.open || s.tier >= SKILL_TIERS ? null : TIER_COST[s.tier]; }
export function upgrade(save, slot, id) { const m = slot === "main" ? save.main : save.forest[slot]; if (!m || m.st === "egg") return null; const cost = upgradeCost(m, id), have = save.inv[SHARD.id] ?? 0; if (cost === null || have < cost) return null; const next = { ...m, sk: { ...m.sk, [id]: (m.sk[id] ?? 1) + 1 } }; return { ...save, inv: { ...save.inv, [SHARD.id]: have - cost }, ...(slot === "main" ? { main: next } : { forest: { ...save.forest, [slot]: next } }) }; }
