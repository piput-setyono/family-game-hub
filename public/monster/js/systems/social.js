// Data yang dikirim ke pemain lain dan catatan bermain bersama (murni). Semua yang diterima dari luar diperiksa dulu.
import { mulberry32 } from "../../../js/shared/track.js";
import { MAX_LEVEL } from "../data/balance.js";
import { FOOD_MAX, FOODS } from "../data/care.js";
import { SHARD } from "../data/battle.js";
import { FRIENDS, HATS, LOGS, PVP, STARS } from "../data/social.js";
import { SPECIES } from "../data/species.js";
import { TRAITS } from "../data/traits.js";
import { cleanStage } from "./growth.js";
import { dayOf, strongest } from "./mood.js";

const int = (v, a, b) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : a; }, plain = (s) => [...String(s ?? "").replace(/[\u0000-\u001f<>|~]/g, "").trim()].slice(0, 14).join("");
// ---- Catatan di simpanan ----
export const emptySocial = () => ({ fr: [], du: { w: 0, l: 0, d: 0, day: 0, n: 0, log: [] }, hat: null, star: { w: 0, day: 0, n: 0 } });
export const hatsOf = (so) => Object.keys(HATS).filter((k) => (so?.du?.w ?? 0) >= HATS[k].wins);
export const isPid = (p) => typeof p === "string" && /^[A-Za-z0-9_-]{10,40}$/.test(p);
export function cleanSocial(raw) {
  const d = raw?.du, seen = new Set(), so = { fr: (Array.isArray(raw?.fr) ? raw.fr : []).filter((f) => isPid(f?.p) && plain(f.n) && !seen.has(f.p) && seen.add(f.p)).slice(0, FRIENDS).map((f) => ({ p: f.p, n: plain(f.n) })),
    du: { w: int(d?.w, 0, 99999), l: int(d?.l, 0, 99999), d: int(d?.d, 0, 99999), day: int(d?.day, 0, 1e6), n: int(d?.n, 0, 99), log: (Array.isArray(d?.log) ? d.log : []).filter((g) => plain(g?.n) && Object.hasOwn(SPECIES, g.s ?? "") && ["w", "l", "d"].includes(g.r)).slice(0, LOGS).map((g) => ({ n: plain(g.n), s: g.s, r: g.r, t: int(g.t, 0, 4e12) })) },
    hat: null, star: { w: int(raw?.star?.w, 0, 1e9), day: int(raw?.star?.day, 0, 1e6), n: int(raw?.star?.n, 0, 99) } };
  if (hatsOf(so).includes(raw?.hat)) so.hat = raw.hat; return so;
}
export const isFriend = (save, pid) => !!save.so?.fr.some((f) => f.p === pid);
/** null = daftar penuh, bukan akun tersimpan, atau sudah berteman. */
export function addFriend(save, pid, name) { if (!isPid(pid) || !plain(name) || isFriend(save, pid) || save.so.fr.length >= FRIENDS) return null; return { ...save, so: { ...save.so, fr: [...save.so.fr, { p: pid, n: plain(name) }] } }; }
export const dropFriend = (save, pid) => ({ ...save, so: { ...save.so, fr: save.so.fr.filter((f) => f.p !== pid) } });
export const wearHat = (save, hat) => ({ ...save, so: { ...save.so, hat: hatsOf(save.so).includes(hat) && save.so.hat !== hat ? hat : null } });
const treats = (inv, n, rnd) => { const items = []; for (let i = 0; i < n; i++) { const k = Object.keys(FOODS)[Math.floor(rnd() * 3)]; inv[k] = Math.min(FOOD_MAX, (inv[k] ?? 0) + 1); items.push([FOODS[k], 1]); } return items; };
/** Hasil tanding: "w" menang, "l" kalah, "d" seri. Hadiahnya makanan, paling banyak 3 kali sehari; kalah pun dapat. */
export function duelDone(save, { result, name, sp, now, rnd = Math.random }) {
  const day = dayOf(now), old = save.so.du, n = old.day === day ? old.n : 0, prize = n < PVP.daily, inv = { ...save.inv }, items = prize ? treats(inv, result === "w" ? 2 : 1, rnd) : [], before = hatsOf(save.so);
  const du = { ...old, [result]: old[result] + 1, day, n: n + (prize ? 1 : 0), log: [{ n: plain(name) || "Teman", s: sp, r: result, t: Math.floor(now) }, ...old.log].slice(0, LOGS) }, so = { ...save.so, du }, hats = hatsOf(so).filter((k) => !before.includes(k)); if (hats.length && !so.hat) so.hat = hats.at(-1); return { save: { ...save, inv, so }, items, prize, hats };
}
// ---- Bintang Jatuh ----
export const starTurn = (now) => Math.floor(now / STARS.every);
/** Letak bintang satu giliran; sama di semua HP karena benihnya nomor giliran. free(x, z) = boleh ditempati. */
export function starSpots(turn, free) { const rnd = mulberry32((turn * 7919) >>> 0), out = []; for (let i = 0; i < 4000 && out.length < STARS.count; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 31, x = Math.round(Math.sin(a) * r * 10) / 10, z = Math.round(Math.cos(a) * r * 10) / 10; if (free(x, z) && out.every((q) => Math.hypot(q.x - x, q.z - z) > 6)) out.push({ i: out.length, x, z }); } return out; }
/** Semua bintang terkumpul: hadiah untuk setiap pemain yang ada di sana. null = sudah diambil atau jatah hari ini habis. */
export function starPrize(save, turn, now, rnd = Math.random) { const day = dayOf(now), s = save.so.star, n = s.day === day ? s.n : 0; if (s.w === turn || n >= STARS.daily) return null; const inv = { ...save.inv }, items = [...treats(inv, 1, rnd), [SHARD, 1]]; inv[SHARD.id] = Math.min(9999, (inv[SHARD.id] ?? 0) + 1); return { save: { ...save, inv, so: { ...save.so, star: { w: turn, day, n: n + 1 } } }, items }; }

// ---- Teks yang dikirim ----
export const packMain = (m, hat = null) => [m.sp, m.stage ?? 0, m.g ?? "m", strongest(m.tr) ?? "", m.lv, hat ?? "", plain(m.name)].join("|");
export function readMain(text) {
  const [sp, stage, g, trait, lv, hat, name] = String(text ?? "").slice(0, 120).split("|"); if (!Object.hasOwn(SPECIES, sp) || SPECIES[sp].category !== "main") return null; const level = int(lv, 1, MAX_LEVEL.main), at = cleanStage(int(stage, 0, 2), level);
  return { id: "m_222222", sp, stage: at, g: g === "f" ? "f" : "m", tr: at && Object.hasOwn(TRAITS, trait) ? [trait] : [], lv: level, hat: Object.hasOwn(HATS, hat) ? hat : null, name: plain(name) || SPECIES[sp].stages[at], sk: {} };
}
/** Isi pulau yang boleh dilihat orang lain: hewan utama dan paling banyak lima teman hutan. Tidak ada data pribadi. */
export const packIsland = (save) => [packMain(save.main, save.so?.hat), ...Object.values(save.forest).filter((m) => m.st !== "egg").slice(0, 5).map((m) => [m.sp, m.lv, plain(m.name)].join("|"))].join("~");
export function readIsland(text) {
  const [first, ...rest] = String(text ?? "").slice(0, 900).split("~"), main = readMain(first); if (!main) return null;
  return { main, forest: rest.slice(0, 5).map((t, i) => { const [sp, lv, name] = t.split("|"); return Object.hasOwn(SPECIES, sp) && SPECIES[sp].category === "forest" ? { id: `m_33333${i + 2}`, sp, lv: int(lv, 1, MAX_LEVEL.forest), name: plain(name) || SPECIES[sp].name, st: "owned", bond: 0, sk: {} } : null; }).filter(Boolean) };
}
const r2 = (n) => Math.round(n * 100) / 100;
export const packPos = (b, f, t) => [Math.floor(t).toString(36), r2(b.x), r2(b.y), r2(b.z), r2(b.a), r2(b.v), f].join("|");
export function readPos(text) { const q = String(text ?? "").split("|"), t = parseInt(q[0], 36), [x, y, z, a, v, f] = q.slice(1).map(Number); return q.length === 7 && [t, x, y, z, a, v, f].every(Number.isFinite) && Math.abs(x) < 60 && Math.abs(z) < 60 && Math.abs(y) < 40 ? { t, x, y, z, a, v: Math.max(-20, Math.min(20, v)), f } : null; }
