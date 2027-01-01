// Simpanan Dunia Gangsing (murni): rakitan, kemenangan, dan kemajuan. Kunci di HP selalu berawalan "dg.".
import { SLOTS, SLOT_IDS, START_KIT, cleanKit } from "../data/parts.js";
import { LEVELS, randomKit } from "./ai.js";
import { Round, rng, spec } from "./battle.js";
import { NET, sumOf } from "./netplay.js";
import { CUPS, bestCup, bonus, cleanGrowth, has, styleOfSave } from "./growth.js";
import { packHias, readHias } from "../data/hias.js";
/** Naik setiap angka komponen atau aturan tanding berubah: dua HP dengan versi berbeda tidak boleh berduel. */
export const RULES = 9;
let mark = null;
/** Tanda versi yang dihitung dari aturan yang benar-benar berjalan: berkas lama yang tersisa di simpanan browser langsung ketahuan. */
export function sign() { if (mark) return mark; let h = NET.V; const r = rng(77), add = (v) => { h = (Math.imul(h, 31) + Math.round(v * 1e4)) | 0; }; for (const k of SLOT_IDS) for (const id of Object.keys(SLOTS[k].list)) for (const v of Object.values(spec({ ...START_KIT, [k]: id }))) if (typeof v === "number") add(v); for (let i = 0; i < 3; i++) { const R = new Round([randomKit(r), randomKit(r)].map((kit) => ({ spec: spec(kit, 0, i ? 3 : 0), bot: "ahli" })), 50 + i); while (!R.over) R.step(); add(sumOf(R) / 1e4); add(R.n); } return (mark = `${RULES}${(h >>> 0).toString(36)}`); }
const digit = (t, i) => { const n = Number(String(t ?? "")[i]); return n >= 1 && n <= 3 ? n : 0; };
const count = (v) => (Number.isInteger(v) && v > 0 ? Math.min(v, 99999) : 0);
export function cleanSave(raw) {
  const g = cleanGrowth(raw), kit = cleanKit(raw?.kit); for (const k of SLOT_IDS) if (!has(g, k, kit[k])) kit[k] = START_KIT[k];
  return { v: 3, ...g, kit, win: Object.fromEntries(Object.keys(LEVELS).map((k) => [k, count(raw?.win?.[k])])), lose: count(raw?.lose), seen: raw?.seen === true, solo: raw?.solo === true, duel: { w: count(raw?.duel?.w), l: count(raw?.duel?.l) }, at: Number.isInteger(raw?.at) && raw.at > 0 ? raw.at : 0 };
}
export const placeOf = (pid) => (pid ? `dg.simpan.${pid}` : "dg.simpan");
export function openSave(box = globalThis.localStorage, pid = null) { try { return cleanSave(JSON.parse(box.getItem(placeOf(pid)))); } catch { return cleanSave(null); } }
export function keepSave(s, box = globalThis.localStorage, pid = null) { try { box.setItem(placeOf(pid), JSON.stringify(s)); return true; } catch { return false; } }
/** Kartu yang terlihat pemain lain: bilah|inti|kaki|peluncur|menang|evolusi|versi aturan|piala|roh|tambahan kekuatan (per seribu, 0-20)|jejak,menang,bingkai. Bagian evolusi = dua angka: tampilan Bilah lalu tingkat Roh. */
export const packCard = (s) => [s.kit.blade, s.kit.core, s.kit.foot, s.kit.launcher, s.duel.w, `${styleOfSave(s).form}${styleOfSave(s).rank}`, sign(), bestCup(s) ?? "", s.kit.soul, Math.round(bonus(s, s.kit) * 1000), packHias(s)].join("|");
/** Kartu pemain lain; isi yang tidak dikenal diganti bawaan. */
export function readCard(text) { const [blade, core, foot, launcher, w, evo, v, cup, soul, up, hias] = String(text ?? "").split("|"); return launcher ? { kit: cleanKit({ blade, soul, core, foot, launcher }), w: count(Number(w)), more: Math.min(20, count(Number(up))) / 1000, evo: { form: digit(evo, 0), rank: digit(evo, 1), ...readHias(hias) }, same: v === sign(), cup: Object.hasOwn(CUPS, cup ?? "") ? cup : null } : null; }
