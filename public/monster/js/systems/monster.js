// Monster milik pemain: bentuk data, statistik, level, dan skill. Statistik selalu dihitung; yang disimpan hanya status lahir anak breeding (kolom b).
import { START } from "../data/care.js";
import { FUSE_BONUS, STAGE_NAMES } from "../data/growth.js";
import { fuseOf } from "./growth.js";
import { BIRTH, BIRTH_LEVEL, BIRTH_LUCK, RECIPES, STAR_LEVEL } from "../data/breed.js";
import { ELEMENT_LOSE, ELEMENT_WIN, MAX_LEVEL, SKILL_TIERS, STAGE_BONUS, STAT_GROWTH, TIER_POWER } from "../data/balance.js";
import { PERSONALITIES, RING } from "../data/elements.js";
import { SKILLS } from "../data/skills.js";
import { SPECIES } from "../data/species.js";

const ABC = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const newId = (rnd = Math.random) => `m_${Array.from({ length: 6 }, () => ABC[Math.floor(rnd() * ABC.length)]).join("")}`;
export const speciesOf = (m) => SPECIES[m.sp];
export function newMonster(sp, { name, gender, now = 0, level = 1, rnd = Math.random } = {}) {
  const s = SPECIES[sp], per = Object.keys(PERSONALITIES)[Math.floor(rnd() * 6)], m = { id: newId(rnd), sp, name: name || s.name, lv: level, exp: 0, per, bond: 0, sk: Object.fromEntries(s.skills.map(([k]) => [k, 1])), at: now };
  return s.category === "main" ? { ...m, g: gender === "f" ? "f" : "m", stage: 0, ev: 0, tr: [], fu: { a: 0, d: 0, s: 0 }, care: { h: START, j: START, e: START, c: START, p: 100, at: now }, pet: 0 } : { ...m, st: "owned" };
}
export const maxLevel = (m) => MAX_LEVEL[speciesOf(m).category];
/** EXP dari mengalahkan lawan, dan EXP yang dibutuhkan untuk naik dari level L. */
export const expFrom = (L) => 15 + 5 * L;
/** Lima level pertama setelah berevolusi naik dua kali lebih cepat. */
export const expNeed = (m, L = m.lv) => Math.round(expFrom(L) * (2 + (speciesOf(m).category === "main" ? 0.06 : 0.1) * L) * (m.stage && L - (m.ev ?? 0) <= 5 ? 0.5 : 1));
/** Level yang ditampilkan: Hewan Utama mulai lagi dari 1 di setiap tahap. Hitungan sebenarnya (lv) terus berjalan, jadi status tidak pernah turun. */
export const shownLevel = (m, L = m.lv) => L - (m.ev ?? 0);
export const levelText = (m) => `${m.stage ? `${STAGE_NAMES[m.stage]} ` : ""}Lv ${shownLevel(m)}`;
/** Mengembalikan monster baru; `ups` = banyaknya kenaikan level, `opened` = skill yang baru terbuka. */
export function addExp(m, amount) {
  const top = maxLevel(m), from = m.lv; let { lv, exp } = m; exp += Math.max(0, Math.round(amount)); while (lv < top && exp >= expNeed(m, lv)) { exp -= expNeed(m, lv); lv++; } if (lv >= top) exp = 0;
  return { m: { ...m, lv, exp }, ups: lv - from, opened: speciesOf(m).skills.filter(([, at]) => at > from && at <= lv).map(([k]) => k) };
}
const STATS = ["hp", "attack", "defense", "speed", "energy"];
/** Spesies kedua induk dari seekor anak: sesuai resep, atau dua yang sejenis. */
const parentsOf = (sp) => (SPECIES[sp].bred ? Object.keys(RECIPES).find((k) => RECIPES[k] === sp).split("+") : [sp, sp]);
/** Batas status lahir; paling rendah pun tetap di atas kedua induknya. */
function birthRange(sp, k) { const [p, q] = parentsOf(sp).map((x) => SPECIES[x].base[k]), over = Math.max(p, q) + 1; return [Math.max(over, Math.ceil((p + q) * BIRTH[0])), Math.max(over, Math.floor((p + q) * BIRTH[1]))]; }
/** Bintang bayi menurut rata-rata level kedua induk, 1 sampai 3. */
export const starsFor = (parents) => STAR_LEVEL.filter((n) => parents >= n).length;
/** Status level 1 untuk anak yang baru lahir. parents = rata-rata level induk. Status andalan spesiesnya selalu setinggi mungkin; energi tetap, supaya bayi tidak unggul dua kali. */
export function birthStats(sp, parents = 1, rnd = Math.random) {
  const part = Math.max(0, Math.min(1, (parents - 1) / (BIRTH_LEVEL - 1))) * (1 - BIRTH_LUCK), at = (k) => { const [lo, hi] = birthRange(sp, k); return k === SPECIES[sp].talent ? hi : Math.round(lo + (hi - lo) * (part + rnd() * BIRTH_LUCK)); };
  return { ...Object.fromEntries(STATS.map((k) => [k, k === "energy" ? SPECIES[sp].base.energy : at(k)])), q: starsFor(parents) };
}
/** Status lahir dari simpanan, dipaksa ke dalam batasnya. Bayi dari aturan lama (tanpa q) tetap utuh; bintangnya dihitung dari statusnya. */
export function cleanBirth(sp, b) {
  const out = Object.fromEntries(STATS.map((k) => { const [lo, hi] = birthRange(sp, k), min = k === "energy" ? SPECIES[sp].base.energy : lo; return [k, Number.isFinite(b[k]) ? Math.max(min, Math.min(hi, Math.round(b[k]))) : min]; })), [lo, hi] = birthRange(sp, "hp");
  return { ...out, q: [1, 2, 3].includes(b.q) ? b.q : 1 + Math.min(2, Math.floor((3 * (out.hp - lo)) / (hi - lo + 1))) };
}
export function statsOf(m) { const k = (1 + STAT_GROWTH * (m.lv - 1)) * (STAGE_BONUS[m.stage ?? 0] ?? 1), b = m.b ?? speciesOf(m).base, f = fuseOf(m), up = (n) => 1 + FUSE_BONUS * n; return { hp: Math.round(b.hp * k * up(f.d)), attack: Math.round(b.attack * k * up(f.a)), defense: Math.round(b.defense * k * up(f.d)), speed: b.speed, energy: b.energy }; }
/** Skill dengan tingkat dan status terbuka, urut seperti di katalog. */
export const skillsOf = (m) => speciesOf(m).skills.map(([id, at]) => { const tier = Math.max(1, Math.min(SKILL_TIERS, m.sk?.[id] ?? 1)); return { id, ...SKILLS[id], tier, power: SKILLS[id].power * (1 + TIER_POWER * (tier - 1)), at: SKILLS[id].at, level: at, open: m.lv >= at }; });
export function elementFactor(element, targets) { return targets.reduce((k, t) => { const i = RING.indexOf(element), j = RING.indexOf(t), n = RING.length; return k * (j === (i + 1) % n ? ELEMENT_WIN : i === (j + 1) % n ? ELEMENT_LOSE : 1); }, 1); }
/** Tanda untuk pemain: "unggul", "lemah", atau null bila biasa saja. */
export const matchup = (element, targets) => { const f = elementFactor(element, targets); return f > 1 ? "unggul" : f < 1 ? "lemah" : null; };
/** Elemen yang dikalahkan dan yang mengalahkan seekor hewan. */
export const strongTo = (elements) => RING.filter((t) => elements.some((e) => elementFactor(e, [t]) > 1)), weakTo = (elements) => RING.filter((e) => elementFactor(e, elements) > 1);
export const damage = (power, attack, defense, factor = 1) => Math.max(1, Math.round((power * attack * attack * factor) / (attack + defense)));
export const stageName = (m) => speciesOf(m).stages?.[m.stage ?? 0] ?? speciesOf(m).name;
