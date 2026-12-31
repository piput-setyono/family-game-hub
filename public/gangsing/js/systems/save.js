// Simpanan Dunia Gangsing (murni): rakitan, kemenangan, dan kemajuan. Kunci di HP selalu berawalan "dg.".
import { SLOT_IDS, START_KIT, cleanKit } from "../data/parts.js";
import { LEVELS } from "./ai.js";
import { CUPS, bestCup, cleanGrowth, evoOf, has } from "./growth.js";
/** Naik setiap angka komponen atau aturan tanding berubah: dua HP dengan versi berbeda tidak boleh berduel. */
export const RULES = 5;
const count = (v) => (Number.isInteger(v) && v > 0 ? Math.min(v, 99999) : 0);
export function cleanSave(raw) {
  const g = cleanGrowth(raw), kit = cleanKit(raw?.kit); for (const k of SLOT_IDS) if (!has(g, k, kit[k])) kit[k] = START_KIT[k];
  return { v: 2, ...g, kit, win: Object.fromEntries(Object.keys(LEVELS).map((k) => [k, count(raw?.win?.[k])])), lose: count(raw?.lose), seen: raw?.seen === true, solo: raw?.solo === true, duel: { w: count(raw?.duel?.w), l: count(raw?.duel?.l) }, at: Number.isInteger(raw?.at) && raw.at > 0 ? raw.at : 0 };
}
export const placeOf = (pid) => (pid ? `dg.simpan.${pid}` : "dg.simpan");
export function openSave(box = globalThis.localStorage, pid = null) { try { return cleanSave(JSON.parse(box.getItem(placeOf(pid)))); } catch { return cleanSave(null); } }
export function keepSave(s, box = globalThis.localStorage, pid = null) { try { box.setItem(placeOf(pid), JSON.stringify(s)); return true; } catch { return false; } }
/** Kartu yang terlihat pemain lain: bilah|inti|kaki|peluncur|menang|evolusi|versi aturan|piala|roh. */
export const packCard = (s) => [s.kit.blade, s.kit.core, s.kit.foot, s.kit.launcher, s.duel.w, evoOf(s, s.kit.blade), RULES, bestCup(s) ?? "", s.kit.soul].join("|");
/** Kartu pemain lain; isi yang tidak dikenal diganti bawaan. */
export function readCard(text) { const [blade, core, foot, launcher, w, evo, v, cup, soul] = String(text ?? "").split("|"); return launcher ? { kit: cleanKit({ blade, soul, core, foot, launcher }), w: count(Number(w)), evo: Math.min(3, count(Number(evo))), same: Number(v) === RULES, cup: Object.hasOwn(CUPS, cup ?? "") ? cup : null } : null; }
