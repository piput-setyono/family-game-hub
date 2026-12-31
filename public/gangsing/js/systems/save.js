// Kartu yang terlihat pemain lain ditulis ringkas: bilah|inti|kaki|peluncur|menang.
// Simpanan Dunia Gangsing di HP (murni): rakitan dan catatan kemenangan. Kunci selalu berawalan "dg.".
import { cleanKit } from "../data/parts.js";
import { LEVELS } from "./ai.js";
const count = (v) => (Number.isInteger(v) && v > 0 ? Math.min(v, 99999) : 0);
export function cleanSave(raw) { return { v: 1, kit: cleanKit(raw?.kit), win: Object.fromEntries(Object.keys(LEVELS).map((k) => [k, count(raw?.win?.[k])])), lose: count(raw?.lose), seen: raw?.seen === true, solo: raw?.solo === true, duel: { w: count(raw?.duel?.w), l: count(raw?.duel?.l) } }; }
export function openSave(box = globalThis.localStorage) { try { return cleanSave(JSON.parse(box.getItem("dg.simpan"))); } catch { return cleanSave(null); } }
export function keepSave(s, box = globalThis.localStorage) { try { box.setItem("dg.simpan", JSON.stringify(s)); return true; } catch { return false; } }
export const packCard = (s) => [s.kit.blade, s.kit.core, s.kit.foot, s.kit.launcher, s.duel.w].join("|");
/** Kartu pemain lain; isi yang tidak dikenal diganti bawaan. */
export function readCard(text) { const [blade, core, foot, launcher, w] = String(text ?? "").split("|"); return launcher ? { kit: cleanKit({ blade, core, foot, launcher }), w: count(Number(w)) } : null; }
