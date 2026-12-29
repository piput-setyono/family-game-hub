// Perasaan, kebiasaan merawat, dan sifat evolusi (murni). Waktu bermain (detik) dihitung pemanggil dan tidak disimpan.
import { ACCIDENT, LOVE_TIME, MOOD_BAD, MOOD_BOND, MOOD_GAP, MOOD_LOVE, MOODS, TRIGGER, WISH } from "../data/mood.js";
import { FOODS } from "../data/care.js";
import { TRAITS, WAY_USUAL } from "../data/traits.js";
import { careNow, isFavorite } from "./care.js";
import { addExp, expFrom } from "./monster.js";

const num = (v, max) => Math.max(0, Math.min(max, Math.round((Number(v) || 0) * 100) / 100)), WAYS = Object.keys(WAY_USUAL);
export const dayOf = (now) => Math.floor((now + 7 * 3600000) / 86400000);
export const cleanFeel = (f) => ({ k: Object.hasOwn(MOODS, f?.k ?? "") ? f.k : null, since: num(f?.since, 4e12), eat: num(f?.eat, 99), act: num(f?.act, 999), next: num(f?.next, 4e12), love: num(f?.love, 4e12), gift: num(f?.gift, 1e6), po: f?.po && Number.isFinite(f.po.x) && Number.isFinite(f.po.z) && Math.hypot(f.po.x, f.po.z) < 31 ? { x: Math.round(f.po.x * 10) / 10, z: Math.round(f.po.z * 10) / 10 } : null });
export const cleanWay = (w) => Object.fromEntries(WAYS.map((k) => [k, num(w?.[k], 9999)]));
export const feelOf = (m) => m.fe ?? cleanFeel(null);
export const did = (m, way, n = 1) => { const w = cleanWay(m.way); return { ...m, way: { ...w, [way]: num(w[way] + n, 9999) } }; };
const put = (m, fe) => ({ ...m, fe: { ...feelOf(m), ...fe } });
/** Makan menambah isi perut; latihan dan pertarungan menambah jenuh. */
export const ate = (m) => put(did(m, "makan"), { eat: feelOf(m).eat + 1 });
export const worked = (m, load) => put(did(m, "latih", load / 3), { act: feelOf(m).act + load });
export const feeling = (m, now) => { const f = feelOf(m); return f.k ? { id: f.k, ...MOODS[f.k] } : f.love > now ? { id: "sayang", icon: "💖", name: "merasa disayang" } : null; };
/** Pengali status di pertarungan. */
export const moodFactor = (m, now) => { const f = feelOf(m); return f.k && MOODS[f.k].bad ? MOOD_BAD : f.love > now ? MOOD_LOVE : 1; };
/** Diperiksa saat bermain. play = { up, low } detik bermain sejak tidur terakhir, dan detik dalam keadaan kotor atau lelah. Hasil: { m, event: "mulai" | "kecelakaan" | null }. */
export function checkMood(m, now, play) {
  const f = feelOf(m); if (f.k === "mules" && now - f.since > ACCIDENT) { const c = careNow(m, now); return { m: { ...put(m, { k: null, eat: 0, next: now + MOOD_GAP }), care: { ...c, c: Math.max(Math.min(c.c, 20), c.c - 15) } }, event: "kecelakaan" }; }
  if (f.k || now < f.next) return { m, event: null }; const k = f.eat >= TRIGGER.eat ? "mules" : play.low >= TRIGGER.low ? "sakit" : play.up >= TRIGGER.up ? "kantuk" : f.act >= TRIGGER.act ? "bosan" : null; return k ? { m: put(m, { k, since: now }), event: "mulai" } : { m, event: null };
}
export const isLow = (m, now) => { const c = careNow(m, now); return c.c < TRIGGER.need || c.e < TRIGGER.need; };
/** Lama tidak bertemu: hanya kangen, tanpa pengaruh buruk. */
export const missed = (m, last, now) => (last && now - last >= TRIGGER.away && !feelOf(m).k ? put(m, { k: "kangen", since: now }) : m);
/** Kebutuhan dipenuhi sebelum terasa: hitungannya kembali dari nol. */
export const relieve = (m, k) => put(m, { mules: { eat: 0 }, bosan: { act: 0 } }[k] ?? {});
/** Menolong: bond naik, dan hewannya merasa disayang selama sepuluh menit. null = bukan perasaan itu. */
export function soothe(m, k, now) {
  if (feelOf(m).k !== k) return null; const c = careNow(m, now), care = k === "sakit" ? { ...c, c: Math.max(c.c, 60), e: Math.max(c.e, 60) } : c; return { ...did(put(relieve(m, k), { k: null, next: now + MOOD_GAP, love: now + LOVE_TIME }), "sayang"), care, bond: Math.min(100, m.bond + MOOD_BOND) };
}
export const setPoop = (m, po) => put(m, { po });
/** Hadiah kecil sekali sehari: buah yang dibawakan hewan utama. */
export function gift(save, now, rnd = Math.random) { const day = dayOf(now); if (feelOf(save.main).gift >= day) return null; const food = Object.keys(FOODS)[Math.floor(rnd() * 3)]; return { food, save: { ...save, main: put(save.main, { gift: day }), inv: { ...save.inv, [food]: Math.min(20, (save.inv[food] ?? 0) + 1) } } }; }

// ---- Teman hutan ----
/** kind = "elus" atau id makanan. wish = permintaan yang sedang ditunjukkan. small = boleh mendapat bond kecil di luar permintaan. */
export function befriend(save, slot, kind, wish, small = true) {
  const m = save.forest[slot]; if (!m || m.st === "egg") return null; const food = kind !== "elus"; if (food && !(save.inv[kind] > 0)) return null; const match = kind === wish, add = match ? WISH.bond : small || food ? WISH.small + (food && isFavorite(m, kind) ? 1 : 0) : 0, r = food ? addExp(m, expFrom(m.lv) * 0.5) : { m, ups: 0 };
  return { add, match, ups: r.ups, save: { ...save, inv: food ? { ...save.inv, [kind]: save.inv[kind] - 1 } : save.inv, main: did(save.main, "sayang", 0.25), forest: { ...save.forest, [slot]: { ...r.m, bond: Math.min(100, Math.round((m.bond + add) * 100) / 100) } } } };
}

// ---- Sifat evolusi ----
/** Sifat yang akan muncul bila berevolusi sekarang, dari kebiasaan yang paling menonjol. */
export function traitNow(m) { const w = cleanWay(m.way); return Object.keys(TRAITS).reduce((a, b) => (w[TRAITS[b].way] / WAY_USUAL[TRAITS[b].way] > w[TRAITS[a].way] / WAY_USUAL[TRAITS[a].way] ? b : a), "penyayang"); }
export const cleanTraits = (tr, stage) => Array.from({ length: stage }, (_, i) => (Object.hasOwn(TRAITS, tr?.[i] ?? "") ? tr[i] : "penyayang"));
export const traitCount = (m, id) => (m.tr ?? []).filter((t) => t === id).length;
