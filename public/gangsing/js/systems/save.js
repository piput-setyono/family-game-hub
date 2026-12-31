// Simpanan Dunia Gangsing (murni): rakitan, kemenangan, dan kemajuan. Kunci di HP selalu berawalan "dg.".
import { SLOTS, SLOT_IDS, START_KIT, cleanKit } from "../data/parts.js";
import { LEVELS, randomKit } from "./ai.js";
import { Round, rng, spec } from "./battle.js";
import { NET, sumOf } from "./netplay.js";
import { CUPS, bestCup, bonus, cleanGrowth, evoOf, has } from "./growth.js";
/** Naik setiap angka komponen atau aturan tanding berubah: dua HP dengan versi berbeda tidak boleh berduel. */
export const RULES = 8;
let mark = null;
/** Tanda versi yang dihitung dari aturan yang benar-benar berjalan: berkas lama yang tersisa di simpanan browser langsung ketahuan. */
export function sign() { if (mark) return mark; let h = NET.V; const r = rng(77), add = (v) => { h = (Math.imul(h, 31) + Math.round(v * 1e4)) | 0; }; for (const k of SLOT_IDS) for (const id of Object.keys(SLOTS[k].list)) for (const v of Object.values(spec({ ...START_KIT, [k]: id }))) if (typeof v === "number") add(v); for (let i = 0; i < 2; i++) { const R = new Round([randomKit(r), randomKit(r)].map((kit) => ({ spec: spec(kit), bot: "ahli" })), 50 + i); while (!R.over) R.step(); add(sumOf(R) / 1e4); add(R.n); } return (mark = `${RULES}${(h >>> 0).toString(36)}`); }
const count = (v) => (Number.isInteger(v) && v > 0 ? Math.min(v, 99999) : 0);
export function cleanSave(raw) {
  const g = cleanGrowth(raw), kit = cleanKit(raw?.kit); for (const k of SLOT_IDS) if (!has(g, k, kit[k])) kit[k] = START_KIT[k];
  return { v: 2, ...g, kit, win: Object.fromEntries(Object.keys(LEVELS).map((k) => [k, count(raw?.win?.[k])])), lose: count(raw?.lose), seen: raw?.seen === true, solo: raw?.solo === true, duel: { w: count(raw?.duel?.w), l: count(raw?.duel?.l) }, at: Number.isInteger(raw?.at) && raw.at > 0 ? raw.at : 0 };
}
export const placeOf = (pid) => (pid ? `dg.simpan.${pid}` : "dg.simpan");
export function openSave(box = globalThis.localStorage, pid = null) { try { return cleanSave(JSON.parse(box.getItem(placeOf(pid)))); } catch { return cleanSave(null); } }
export function keepSave(s, box = globalThis.localStorage, pid = null) { try { box.setItem(placeOf(pid), JSON.stringify(s)); return true; } catch { return false; } }
/** Kartu yang terlihat pemain lain: bilah|inti|kaki|peluncur|menang|evolusi|versi aturan|piala|roh|tambahan kekuatan (per seribu, 0-50). */
export const packCard = (s) => [s.kit.blade, s.kit.core, s.kit.foot, s.kit.launcher, s.duel.w, evoOf(s, s.kit.blade), sign(), bestCup(s) ?? "", s.kit.soul, Math.round(bonus(s, s.kit) * 1000)].join("|");
/** Kartu pemain lain; isi yang tidak dikenal diganti bawaan. */
export function readCard(text) { const [blade, core, foot, launcher, w, evo, v, cup, soul, up] = String(text ?? "").split("|"); return launcher ? { kit: cleanKit({ blade, soul, core, foot, launcher }), w: count(Number(w)), more: Math.min(50, count(Number(up))) / 1000, evo: Math.min(3, count(Number(evo))), same: v === sign(), cup: Object.hasOwn(CUPS, cup ?? "") ? cup : null } : null; }
