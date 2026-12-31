// Simpanan Dunia Gangsing di HP (murni): rakitan dan catatan kemenangan. Kunci selalu berawalan "dg.".
import { cleanKit } from "../data/parts.js";
import { LEVELS } from "./ai.js";
const count = (v) => (Number.isInteger(v) && v > 0 ? Math.min(v, 99999) : 0);
export function cleanSave(raw) { return { v: 1, kit: cleanKit(raw?.kit), win: Object.fromEntries(Object.keys(LEVELS).map((k) => [k, count(raw?.win?.[k])])), lose: count(raw?.lose), seen: raw?.seen === true }; }
export function openSave(box = globalThis.localStorage) { try { return cleanSave(JSON.parse(box.getItem("dg.simpan"))); } catch { return cleanSave(null); } }
export function keepSave(s, box = globalThis.localStorage) { try { box.setItem("dg.simpan", JSON.stringify(s)); return true; } catch { return false; } }
