// Monster milik pemain: bentuk data, statistik, level, dan skill. Statistik selalu dihitung, tidak pernah disimpan.
import { START } from "../data/care.js";
import { ELEMENT_LOSE, ELEMENT_WIN, MAX_LEVEL, SKILL_TIERS, STAGE_BONUS, STAT_GROWTH, TIER_POWER } from "../data/balance.js";
import { PERSONALITIES, RING } from "../data/elements.js";
import { SKILLS } from "../data/skills.js";
import { SPECIES } from "../data/species.js";

const ABC = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const newId = (rnd = Math.random) => `m_${Array.from({ length: 6 }, () => ABC[Math.floor(rnd() * ABC.length)]).join("")}`;
export const speciesOf = (m) => SPECIES[m.sp];
export function newMonster(sp, { name, gender, now = 0, level = 1, rnd = Math.random } = {}) {
  const s = SPECIES[sp], per = Object.keys(PERSONALITIES)[Math.floor(rnd() * 6)], m = { id: newId(rnd), sp, name: name || s.nick || s.name, lv: level, exp: 0, per, bond: 0, sk: Object.fromEntries(s.skills.map(([k]) => [k, 1])), at: now };
  return s.category === "main" ? { ...m, g: gender === "f" ? "f" : "m", stage: 0, care: { h: START, j: START, e: START, c: START, at: now }, pet: 0 } : { ...m, st: "owned" };
}
export const maxLevel = (m) => MAX_LEVEL[speciesOf(m).category];
/** EXP dari mengalahkan lawan, dan EXP yang dibutuhkan untuk naik dari level L. */
export const expFrom = (L) => 15 + 5 * L;
export const expNeed = (m, L = m.lv) => Math.round(expFrom(L) * (2 + (speciesOf(m).category === "main" ? 0.06 : 0.1) * L));
/** Mengembalikan monster baru; `ups` = banyaknya kenaikan level, `opened` = skill yang baru terbuka. */
export function addExp(m, amount) {
  const top = maxLevel(m), from = m.lv; let { lv, exp } = m; exp += Math.max(0, Math.round(amount)); while (lv < top && exp >= expNeed(m, lv)) { exp -= expNeed(m, lv); lv++; } if (lv >= top) exp = 0;
  return { m: { ...m, lv, exp }, ups: lv - from, opened: speciesOf(m).skills.filter(([, at]) => at > from && at <= lv).map(([k]) => k) };
}
export function statsOf(m) { const k = (1 + STAT_GROWTH * (m.lv - 1)) * (STAGE_BONUS[m.stage ?? 0] ?? 1), b = speciesOf(m).base; return { hp: Math.round(b.hp * k), attack: Math.round(b.attack * k), defense: Math.round(b.defense * k), speed: b.speed, energy: b.energy }; }
/** Skill dengan tingkat dan status terbuka, urut seperti di katalog. */
export const skillsOf = (m) => speciesOf(m).skills.map(([id, at]) => { const tier = Math.max(1, Math.min(SKILL_TIERS, m.sk?.[id] ?? 1)); return { id, ...SKILLS[id], tier, power: SKILLS[id].power * (1 + TIER_POWER * (tier - 1)), at: SKILLS[id].at, level: at, open: m.lv >= at }; });
export function elementFactor(element, targets) { return targets.reduce((k, t) => { const i = RING.indexOf(element), j = RING.indexOf(t), n = RING.length; return k * (j === (i + 1) % n ? ELEMENT_WIN : i === (j + 1) % n ? ELEMENT_LOSE : 1); }, 1); }
export const damage = (power, attack, defense, factor = 1) => Math.max(1, Math.round((power * attack * attack * factor) / (attack + defense)));
export const stageName = (m) => speciesOf(m).stages?.[m.stage ?? 0] ?? speciesOf(m).name;
