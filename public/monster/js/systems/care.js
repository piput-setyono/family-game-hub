// Aturan perawatan (murni). Nilai yang tersimpan hanya diperbarui saat ada aktivitas; di antaranya dihitung dari selisih waktu.
import { ACTS, BLOOD, CARE_EXP, FAVORITE, FLOOR, FOODS, FRUIT_EVERY, FRUIT_SPOTS, HEALTH_BONUS, KO_COST, NEEDS, OFFLINE_HOURS, PET_EVERY, START, USEFUL } from "../data/care.js";
import { SPECIES } from "../data/species.js";
import { expFrom } from "./monster.js";

const KEYS = Object.keys(NEEDS), clamp = (v) => Math.max(0, Math.min(100, v)), round = (v) => Math.round(v * 10) / 10;
export const newCare = (now) => ({ h: START, j: START, e: START, c: START, p: 100, at: now });
export function cleanCare(raw, now = 0) { const at = Number.isFinite(raw?.at) ? raw.at : now; return { ...Object.fromEntries(KEYS.map((k) => [k, Number.isFinite(raw?.[k]) ? round(clamp(raw[k])) : START])), p: Number.isFinite(raw?.p) ? round(clamp(raw.p)) : 100, at }; }
/** Kebutuhan saat ini. Jam HP yang mundur dianggap tidak ada waktu berlalu. */
export function careNow(m, now) { const c = m.care ?? newCare(now), hours = Math.min(OFFLINE_HOURS, Math.max(0, (now - c.at) / 3600000)); return { ...Object.fromEntries(KEYS.map((k) => [k, round(c[k] <= FLOOR ? c[k] : Math.max(FLOOR, c[k] - NEEDS[k].drop * hours))])), p: Math.min(100, Math.round(((c.p ?? 100) + BLOOD.hour * hours) * 100) / 100), at: now }; }
/** Sesudah bertarung: part = sisa darah (0-1). */
export function wound(m, part, now) { return { ...m, care: { ...careNow(m, now), p: Math.max(BLOOD.least, Math.min(100, Math.round(part * 100))) } }; }
/** Bagian darah saat mulai bertarung (0-1). */
export const bloodFor = (m, now) => Math.max(BLOOD.start, careNow(m, now).p) / 100;
export const healthOf = (c) => Math.round(KEYS.reduce((n, k) => n + c[k], 0) / KEYS.length);
export const expBonus = (c) => HEALTH_BONUS.find(([min]) => healthOf(c) >= min)[1];
/** Kebutuhan yang paling mendesak, atau null bila semuanya cukup. */
export function wants(c) { const k = KEYS.reduce((a, b) => (c[b] < c[a] ? b : a)); return c[k] < 50 ? k : null; }
export const isFavorite = (m, food) => SPECIES[m.sp].favorite === food;
/** Hasil: { m, add, bond, exp }. part = bagian yang diselesaikan (0-1). Aktivitas saat kebutuhan sudah penuh tetap boleh, tetapi tidak menambah bond dan EXP. */
export function care(m, kind, now, { food = null, part = 1 } = {}) {
  const a = ACTS[kind], c = careNow(m, now), fav = food && isFavorite(m, food), useful = c[a.need] < USEFUL && (kind !== "pet" || now - (m.pet ?? 0) >= PET_EVERY), before = c[a.need]; c[a.need] = round(clamp(before + a.add * part + (fav ? FAVORITE.add : 0))); const p0 = c.p; c.p = clamp(c.p + (a.blood ?? 0));
  for (const [k, n] of Object.entries(a.cost ?? {})) c[k] = round(Math.max(Math.min(c[k], FLOOR), c[k] - n)); const add = round(c[a.need] - before), bond = useful ? Math.round(a.bond * part * 100) / 100 + (fav ? FAVORITE.bond : 0) : 0;
  return { m: { ...m, care: c, bond: Math.min(100, Math.round((m.bond + bond) * 100) / 100), ...(kind === "pet" && useful ? { pet: now } : {}) }, add, blood: Math.round(c.p - p0), bond, fav: !!fav, exp: useful && kind !== "pet" ? Math.max(1, Math.round((expFrom(m.lv) * CARE_EXP * add) / 100)) : 0 };
}
/** Latihan membuat sedikit lapar, lelah, dan kotor. */
export function tire(m, now, times = 1) { const c = careNow(m, now); for (const [k, n] of Object.entries(KO_COST)) c[k] = round(Math.max(Math.min(c[k], FLOOR), c[k] - n * times)); return { ...m, care: c }; }

// ---- Buah di pulau ----
const FOOD_IDS = Object.keys(FOODS);
/** Buah yang masih ada sekarang: [{ i, food, x, z }]. mask = buah yang sudah dipetik pada giliran ini. */
export function fruitsNow(state, now) { const s = Math.floor(now / FRUIT_EVERY), mask = state?.s === s ? state.m : 0; return { s, mask, list: FRUIT_SPOTS.map(([x, z], i) => ({ i, x, z, food: FOOD_IDS[(((s * 31 + i * 17) ^ (s >> 2)) >>> 0) % FOOD_IDS.length] })).filter((f) => !(mask & (1 << f.i))) }; }
export const pickFruit = (state, i, now) => { const { s, mask } = fruitsNow(state, now); return { s, m: mask | (1 << i) }; };
