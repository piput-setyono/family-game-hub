// Evolusi dan Power Fusion (murni). Nama, status, bond, gender, dan skill tidak pernah turun karena evolusi; hanya tampilan levelnya mulai lagi dari 1.
import { CRYSTAL, FUSE_COST, FUSE_MAX, FUSE_TOTAL, MISSION, PATHS, STAGE_NEED } from "../data/growth.js";

import { SPECIES } from "../data/species.js";
import { cleanWay, traitNow } from "./mood.js";

export const fuseOf = (m) => ({ a: 0, d: 0, s: 0, ...m.fu });
export const fuseTotal = (m) => { const f = fuseOf(m); return f.a + f.d + f.s; };
/** Misi Batu Evolusi: [{ text, now, need }]. */
export function mission(save) {
  const pals = Object.values(save.forest).filter((m) => m.st !== "egg"), kinds = new Set(pals.map((m) => m.sp)).size;
  return [{ text: "Menang bertarung", now: Math.min(MISSION.wins, save.prog.win), need: MISSION.wins }, { text: "Punya jenis teman hutan", now: Math.min(MISSION.kinds, kinds), need: MISSION.kinds }, { text: "Menetaskan telur", now: save.prog.dex || pals.some((m) => m.b) ? 1 : 0, need: 1 }];
}
/** Syarat tahap berikutnya: { stage, ready, list: [{ text, now, need }] }, atau null bila sudah tahap terakhir. */
export function nextStage(save) {
  const m = save.main, stage = (m.stage ?? 0) + 1, need = STAGE_NEED[stage]; if (!need) return null;
  const ev = m.ev ?? 0, list = [{ text: "Level", now: Math.min(need.lv, m.lv) - ev, need: need.lv - ev }, { text: "Bond", now: Math.min(need.bond, Math.floor(m.bond)), need: need.bond }, ...(need.stone ? mission(save) : [])];
  return { stage, stone: !!need.stone, list, ready: list.every((x) => x.now >= x.need) };
}
export function evolve(save) { const n = nextStage(save); return n?.ready ? { ...save, main: { ...save.main, stage: n.stage, ev: save.main.lv - 1, tr: [...(save.main.tr ?? []), traitNow(save.main)], way: cleanWay(null) } } : null; }

/** Biaya tingkat berikutnya di sebuah jalur, atau null bila jalur atau totalnya sudah penuh. */
export const fuseCost = (m, path) => (Object.hasOwn(PATHS, path) && fuseOf(m)[path] < FUSE_MAX && fuseTotal(m) < FUSE_TOTAL ? FUSE_COST[fuseOf(m)[path]] : null);
export function fuse(save, path) { const cost = fuseCost(save.main, path), have = save.inv[CRYSTAL.id] ?? 0; if (cost === null || have < cost) return null; const f = fuseOf(save.main); return { ...save, inv: { ...save.inv, [CRYSTAL.id]: have - cost }, main: { ...save.main, fu: { ...f, [path]: f[path] + 1 } } }; }
/** Semua kristal yang pernah dipakai, untuk mengatur ulang pilihan tanpa rugi. */
export const spent = (m) => Object.values(fuseOf(m)).reduce((n, t) => n + FUSE_COST.slice(0, t).reduce((a, b) => a + b, 0), 0);
export const unfuse = (save) => ({ ...save, inv: { ...save.inv, [CRYSTAL.id]: Math.min(CRYSTAL.max, (save.inv[CRYSTAL.id] ?? 0) + spent(save.main)) }, main: { ...save.main, fu: { a: 0, d: 0, s: 0 } } });
/** Dari simpanan: tiap jalur 0-5, dan totalnya paling banyak 10. */
export function cleanFuse(raw) { let left = FUSE_TOTAL; return Object.fromEntries(["a", "d", "s"].map((k) => { const n = Math.max(0, Math.min(FUSE_MAX, left, Math.floor(Number(raw?.[k]) || 0))); left -= n; return [k, n]; })); }
/** Tahap tidak boleh mendahului levelnya. */
export const cleanStage = (stage, lv) => { let s = Math.max(0, Math.min(2, Math.floor(Number(stage) || 0))); while (s && lv < STAGE_NEED[s].lv) s--; return s; };

// ---- Memilih ulang hewan utama, satu kali ----
/** Semua kemajuan ikut pindah: level, tahap, sifat, bond, Hati, Power Fusion, dan tingkat skill menurut urutannya. null = sudah pernah, atau hewannya sama. */
export function repick(save, { sp, name, gender }, id) {
  const m = save.main, s = SPECIES[sp]; if (save.prog.re || s?.category !== "main" || sp === m.sp) return null;
  return { ...save, main: { ...m, id, sp, name: name || m.name, g: gender === "f" ? "f" : "m", sk: Object.fromEntries(s.skills.map(([k], i) => [k, m.sk?.[SPECIES[m.sp].skills[i][0]] ?? 1])) }, prog: { ...save.prog, re: 1 } };
}
