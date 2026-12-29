// Bentuk simpanan pemain: membuat, memeriksa, dan mengubahnya menjadi teks. Data yang rusak dibuang, angka dibatasi.
import { mulberry32 } from "../../../js/shared/track.js";
import { SLOTS, SKILL_TIERS } from "../data/balance.js";
import { PERSONALITIES } from "../data/elements.js";
import { FOOD_MAX, FOODS } from "../data/care.js";
import { cleanFeel, cleanTraits, cleanWay, dayOf } from "./mood.js";
import { CRYSTAL, STAGE_NEED } from "../data/growth.js";
import { cleanFuse, cleanStage } from "./growth.js";
import { BUBBLE, FREED_MAX } from "../data/forest.js";
import { cleanZones } from "./zones.js";
import { SPECIES } from "../data/species.js";
import { cleanCare } from "./care.js";
import { cleanSocial, emptySocial } from "./social.js";
import { maxLevel, newMonster, birthStats, cleanBirth, levelText } from "./monster.js";

export const VERSION = 1, LIMIT = 6000;
export const emptySave = () => ({ v: VERSION, rev: 0, at: 0, main: null, forest: {}, inv: { apel: 2, beri: 2, mangga: 1, [BUBBLE.id]: BUBBLE.start, [CRYSTAL.id]: CRYSTAL.start }, freed: [], so: emptySocial(), prog: { ko: 0, win: 0, lose: 0, got: 0, dex: 0, dream: 0, re: 0, wild: { s: 0, m: 0 }, loot: { s: 0, m: 0 }, fruit: { s: 0, m: 0 }, z: {} } });
/** Awal permainan: satu Hewan Utama pilihan pemain dan seekor Kiwora sebagai teman pertama. */
export function startSave({ sp, name, gender, now, rnd = Math.random }) { return { ...emptySave(), at: now, main: { ...newMonster(sp, { name, gender, now, rnd }), way: cleanWay(null), fe: { ...cleanFeel(null), gift: dayOf(now) } }, forest: { s0: newMonster("leaf_bunny", { name: "Kiko", now, rnd }) } }; }

const int = (v, a, b) => (Number.isFinite(v) ? Math.max(a, Math.min(b, Math.floor(v))) : a), text = (v, d) => { const s = typeof v === "string" ? [...v.replace(/[\u0000-\u001f<>]/g, "").trim()].slice(0, 14).join("") : ""; return s || d; };
/** Giliran kemunculan: nomor giliran dan tempat yang sudah kosong. */
const turn = (t) => ({ s: int(t?.s, 0, 1e8), m: int(t?.m, 0, 65535) });
/** Anak yang menetas sebelum ada status lahir mendapatkannya sekarang; undiannya dari id, jadi hasilnya sama di setiap perangkat. */
const oldBirth = (id) => mulberry32([...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7));
/** Nama bawaan spesies sebelum menjadi unggas; nama pemberian pemain tidak diubah. */
const OLD_NAMES = new Set(["Leaf Bunny", "Aqua Turtle", "Volt Chick", "Moss Shell", "Volt Bunny", "Storm Shell"]);
function cleanMonster(m, category) {
  const s = Object.hasOwn(SPECIES, m?.sp ?? "") ? SPECIES[m.sp] : null; if (s?.category !== category) return null;
  const o = { id: /^m_[A-Z0-9]{6}$/.test(m.id) ? m.id : "m_222222", sp: m.sp, name: OLD_NAMES.has(m.name) ? s.name : text(m.name, s.name), lv: int(m.lv, 1, maxLevel(m)), exp: int(m.exp, 0, 1e6), per: Object.hasOwn(PERSONALITIES, m.per ?? "") ? m.per : "friendly", bond: Number.isFinite(m.bond) ? Math.max(0, Math.min(100, Math.round(m.bond * 100) / 100)) : 0, sk: Object.fromEntries(s.skills.map(([k]) => [k, int(m.sk?.[k], 1, SKILL_TIERS)])), at: int(m.at, 0, 4e12) };
  return category === "main" ? { ...o, g: m.g === "f" ? "f" : "m", stage: cleanStage(m.stage, o.lv), ev: cleanStage(m.stage, o.lv) ? int(m.ev, STAGE_NEED[cleanStage(m.stage, o.lv)].lv - 1, o.lv - 1) : 0, tr: cleanTraits(m.tr, cleanStage(m.stage, o.lv)), way: cleanWay(m.way), fe: cleanFeel(m.fe), fu: cleanFuse(m.fu), care: cleanCare(m.care, int(m.at, 0, 4e12)), pet: int(m.pet, 0, 4e12) } : { ...o, st: ["owned", "support", "breeding", "egg"].includes(m.st) && (m.st !== "egg" || s.bred || m.b) ? m.st : "owned", ...(m.b && typeof m.b === "object" ? { b: cleanBirth(m.sp, m.b) } : s.bred ? { b: birthStats(m.sp, 10, oldBirth(o.id)) } : {}) };
}
/** null = bukan simpanan yang bisa dipakai. */
export function cleanSave(raw) {
  if (!raw || typeof raw !== "object" || raw.v > VERSION) return null; const main = cleanMonster(raw.main, "main"); if (!main) return null; const forest = {};
  for (let i = 0; i < SLOTS; i++) { const m = cleanMonster(raw.forest?.[`s${i}`], "forest"); if (m) forest[`s${i}`] = m; }
  const eggs = Object.keys(forest).filter((k) => forest[k].st === "egg"); for (const k of eggs.slice(1)) delete forest[k]; if (!eggs.length) for (const m of Object.values(forest)) if (m.st === "breeding") m.st = "owned"; // induk tanpa telur tidak boleh tersangkut
  return { v: VERSION, rev: int(raw.rev, 0, 1e9), at: int(raw.at, 0, 4e12), main, forest, so: cleanSocial(raw.so), inv: Object.fromEntries(Object.entries({ [BUBBLE.id]: BUBBLE.start, [CRYSTAL.id]: CRYSTAL.start, ...raw.inv }).filter(([k]) => /^[a-z_]{2,24}$/.test(k)).slice(0, 40).map(([k, n]) => [k, int(n, 0, Object.hasOwn(FOODS, k) ? FOOD_MAX : k === BUBBLE.id ? BUBBLE.max : k === CRYSTAL.id ? CRYSTAL.max : 9999)])), freed: (Array.isArray(raw.freed) ? raw.freed : []).filter((f) => Object.hasOwn(SPECIES, f?.sp ?? "") && SPECIES[f.sp].category === "forest").slice(0, FREED_MAX).map((f) => ({ sp: f.sp, name: text(f.name, SPECIES[f.sp].name), lv: int(f.lv, 1, 50) })), prog: { ko: int(raw.prog?.ko, 0, 1e7), win: int(raw.prog?.win, 0, 1e7), lose: int(raw.prog?.lose, 0, 1e7), got: int(raw.prog?.got, 0, 1e7), dex: int(raw.prog?.dex, 0, 255), dream: int(raw.prog?.dream, 0, 255), re: int(raw.prog?.re, 0, 1), wild: turn(raw.prog?.wild), loot: turn(raw.prog?.loot), fruit: turn(raw.prog?.fruit), z: cleanZones(raw.prog?.z) } };
}
export const encode = (s) => JSON.stringify(s);
export function decode(t) { try { return cleanSave(JSON.parse(t)); } catch { return null; } }
/** Kalimat pendek untuk memilih di antara dua simpanan. */
export const summary = (s) => `${s.main.name}, ${levelText(s.main)}, ${Object.keys(s.forest).length} teman`;

/** Memilih simpanan saat game dibuka. Hasil: { use: "local"|"server"|"none"|"ask", push }. */
export function choose(local, server) {
  if (!local) return { use: server ? "server" : "none", push: false }; if (!server) return { use: "local", push: true };
  if (!local.dirty) return { use: "server", push: false }; return local.base === server.rev ? { use: "local", push: true } : { use: "ask", push: false };
}
