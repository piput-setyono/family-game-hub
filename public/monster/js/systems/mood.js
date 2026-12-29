// Perasaan, kebiasaan merawat, dan sifat evolusi (murni). Waktu bermain (detik) dihitung pemanggil dan tidak disimpan.
import { ACCIDENT, HEART, HEARTS, LOVE_TIME, MISSES, MOOD_BOND, MOOD_GAP, MOODS, POOPS, TRIGGER, WISH } from "../data/mood.js";
import { FOODS } from "../data/care.js";
import { TRAITS, WAY_USUAL } from "../data/traits.js";
import { careNow, isFavorite } from "./care.js";
import { addExp, expFrom } from "./monster.js";

const num = (v, max) => Math.max(0, Math.min(max, Math.round((Number(v) || 0) * 100) / 100)), WAYS = Object.keys(WAY_USUAL);
export const dayOf = (now) => Math.floor((now + 7 * 3600000) / 86400000);
/** Kotoran di pulau, paling banyak tiga. w = 1 berarti sembarangan (bukan di toilet). Bentuk lama hanya satu titik. */
const cleanPoop = (po) => { const list = (Array.isArray(po) ? po : po ? [po] : []).filter((p) => Number.isFinite(p?.x) && Number.isFinite(p?.z) && Math.hypot(p.x, p.z) < 31).slice(-POOPS).map((p) => ({ x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10, ...(p.w ? { w: 1 } : {}) })); return list.length ? list : null; };
export const cleanFeel = (f) => ({ mo: Number.isFinite(f?.mo) ? Math.max(HEART.floor, num(f.mo, 100)) : HEART.start, st: Math.floor(num(f?.st, 99)), ms: Math.floor(num(f?.ms, MISSES - 1)), k: Object.hasOwn(MOODS, f?.k ?? "") ? f.k : null, since: num(f?.since, 4e12), eat: num(f?.eat, 99), act: num(f?.act, 999), next: num(f?.next, 4e12), love: num(f?.love, 4e12), gift: num(f?.gift, 1e6), po: cleanPoop(f?.po) });
export const cleanWay = (w) => Object.fromEntries(WAYS.map((k) => [k, num(w?.[k], 9999)]));
export const feelOf = (m) => m.fe ?? cleanFeel(null);
export const did = (m, way, n = 1) => { const w = cleanWay(m.way); return { ...m, way: { ...w, [way]: num(w[way] + n, 9999) } }; };
const put = (m, fe) => ({ ...m, fe: { ...feelOf(m), ...fe } });
/** Makan menambah isi perut; latihan dan pertarungan menambah jenuh. */
export const ate = (m) => put(did(m, "makan"), { eat: feelOf(m).eat + 1 });
export const worked = (m, load) => put(did(m, "latih", load / 3), { act: feelOf(m).act + load });
// ---- Hati ----
export const heartOf = (m) => feelOf(m).mo ?? HEART.start;
export const levelOf = (mo, st = 0) => HEARTS.find((h) => mo >= h.min && st >= (h.streak ?? 0));
export const heartLevel = (m) => levelOf(heartOf(m), feelOf(m).st ?? 0);
/** Seberapa jengkel: 0 baik-baik saja, 1 murung, 2 kesal, 3 jengkel. */
export const sulk = (m) => Math.max(0, HEARTS.indexOf(heartLevel(m)) - 2);
export function touchHeart(m, n) { return put(m, { mo: Math.max(HEART.floor, num(heartOf(m) + n, 100)) }); }
/** Satu kali terlambat dilayani. Catatan ketiga menurunkan hati tepat satu tingkat, lalu hitungannya mulai lagi. */
export function miss(m) {
  const n = (feelOf(m).ms ?? 0) + 1; if (n < MISSES) return put(m, { ms: n }); const i = HEARTS.indexOf(heartLevel(m)), next = HEARTS[Math.min(HEARTS.length - 1, i + 1)], top = HEARTS[i].min;
  return put(m, { ms: 0, st: 0, mo: next.min === top ? heartOf(m) : Math.max(HEART.floor, Math.round((next.min + top) / 2)) });
}
/** Adakah yang sedang dibiarkan: permintaan, kotoran sembarangan, lapar, atau kotor. Mulas dihitung sendiri saat ia tidak tahan lagi. */
export function waiting(m, now) { const f = feelOf(m), c = careNow(m, now); return !!((f.k && f.k !== "mules" && MOODS[f.k].bad) || f.po?.some((p) => p.w) || c.h < TRIGGER.need || c.c < TRIGGER.need); }
/** Hati dari satu perawatan. Saat sedang murung, perhatian tetap berarti walau kebutuhannya sudah penuh. */
export const cheered = (m, kind, useful, part = 1) => touchHeart(m, { feed: HEART.feed, play: HEART.play, bath: HEART.bath, rest: HEART.sleep, pet: HEART.pet }[kind] * part * (useful ? 1 : heartOf(m) >= 60 ? 0 : kind === "pet" ? 0.2 : 0.5));
export const feeling = (m, now) => { const f = feelOf(m), h = heartLevel(m); return f.k ? { id: f.k, ...MOODS[f.k] } : sulk(m) ? h : f.love > now ? { id: "sayang", icon: "💖", name: "merasa disayang" } : null; };
/** Pengali status di pertarungan, menurut hatinya. */
export const moodFactor = (m) => heartLevel(m).f;
/** Diperiksa saat bermain. play = { up, low } detik bermain sejak tidur terakhir, dan detik dalam keadaan kotor atau lelah. Hasil: { m, event: "mulai" | "kecelakaan" | null }. */
export function checkMood(m, now, play) {
  const f = feelOf(m); if (f.k === "mules" && now - f.since > ACCIDENT) { const c = careNow(m, now); return { m: { ...put(miss(m), { k: null, eat: 0, next: now + MOOD_GAP, love: 0 }), care: { ...c, c: Math.max(Math.min(c.c, 20), c.c - 15) } }, event: "kecelakaan" }; }
  if (f.k || now < f.next) return { m, event: null }; const k = f.eat >= TRIGGER.eat ? "mules" : play.low >= TRIGGER.low ? "sakit" : play.up >= TRIGGER.up ? "kantuk" : f.act >= TRIGGER.act ? "bosan" : null; return k ? { m: put(m, { k, since: now }), event: "mulai" } : { m, event: null };
}
export const isLow = (m, now) => { const c = careNow(m, now); return c.c < TRIGGER.need || c.e < TRIGGER.need; };
/** Lama tidak bertemu: hanya kangen. Hatinya tidak turun, kecuali bonusnya yang kembali ke biasa. */
export const missed = (m, last, now) => (last && now - last >= TRIGGER.away && !feelOf(m).k ? put(m, { k: "kangen", since: now, mo: Math.min(heartOf(m), HEART.start) }) : m);
/** Kebutuhan dipenuhi sebelum terasa: hitungannya kembali dari nol. */
export const relieve = (m, k) => put(m, { mules: { eat: 0 }, bosan: { act: 0 } }[k] ?? {});
/** Menolong: bond naik, dan hatinya membaik. null = bukan perasaan itu. */
export function soothe(m, k, now) {
  if (feelOf(m).k !== k) return null; const c = careNow(m, now), care = k === "sakit" ? { ...c, c: Math.max(c.c, 60), e: Math.max(c.e, 60) } : c; return { ...did(put(relieve(m, k), { k: null, next: now + MOOD_GAP, love: now + LOVE_TIME, mo: num(heartOf(m) + HEART.help, 100), st: Math.min(99, (feelOf(m).st ?? 0) + 1), ms: Math.max(0, (feelOf(m).ms ?? 0) - 1) }), "sayang"), care, bond: Math.min(100, m.bond + MOOD_BOND) };
}
export const addPoop = (m, p) => put(m, { po: cleanPoop([...(feelOf(m).po ?? []), p]) });
/** Membersihkan satu kotoran. Yang sembarangan mengembalikan sebagian hatinya. */
export function cleanUp(m, i = 0) { const list = feelOf(m).po ?? [], p = list[i]; if (!p) return m; const rest = list.filter((_, k) => k !== i); return put(p.w ? touchHeart(m, HEART.clean) : m, { po: rest.length ? rest : null }); }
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
/** Sifat terkuat: yang paling sering didapat; bila seri, yang terakhir. */
export const strongest = (tr) => (tr?.length ? tr.reduce((a, b) => (tr.filter((t) => t === b).length >= tr.filter((t) => t === a).length ? b : a)) : null);
