// Turnamen bareng teman (murni): bagan 4 atau 8 kursi. "*" = komputer. Hasil tertulis: w["babak_nomor"] = "0|2-1" (pemenang sisi 0 atau 1, lalu skor).
import { settleBots, someone } from "./cup.js";

export const BOT = "*", ORDER = { 4: [0, 2, 1, 3], 8: [0, 4, 2, 6, 1, 5, 3, 7] }, STAGES = { 4: ["Semifinal", "Final"], 8: ["Perempat final", "Semifinal", "Final"] };
/** Pemain asli disebar supaya baru saling bertemu di babak akhir. */
export function seatsFor(who) { const n = who.length > 4 ? 8 : 4, z = new Array(n).fill(BOT); who.slice(0, n).forEach((u, i) => { z[ORDER[n][i]] = u; }); return z; }
export const readSeats = (p) => { const z = String(p?.z ?? "").split("|"); return z.length === 4 || z.length === 8 ? z : null; };
/** Peserta tiap kursi: { uid } atau { bot, name, kit, face }; komputer sama di semua HP. */
export function cast(z, seed) { const taken = []; return z.map((u, i) => { if (u !== BOT) return { uid: u }; const e = someone((seed * 31 + i * 7177) | 0, taken); taken.push(e.name); return { ...e, bot: true }; }); }
export const readWin = (t) => { const m = /^([01])\|([0-2])-([0-2])$/.exec(t ?? ""); return m ? { side: Number(m[1]), w: [Number(m[2]), Number(m[3])] } : null; };
/** Semua babak: [[{ key, a, b, w, win }]] berisi nomor kursi; null = belum diketahui. memo menyimpan hitungan sesama komputer. */
export function table(z, all, p, level, memo = {}) {
  const rounds = []; let left = z.map((_, i) => i); for (let k = 0; left.length > 1; k++) {
    const list = []; for (let i = 0; i < left.length; i += 2) {
      const a = left[i], b = left[i + 1], key = `${k}_${i / 2}`; let r = null; if (a !== null && b !== null) r = all[a].bot && all[b].bot ? (memo[`${key}:${a}:${b}`] ??= ((w) => ({ w, side: w[0] > w[1] ? 0 : 1 }))(settleBots(all[a], all[b], level, (p.t % 1e9) + k * 97 + i))) : readWin(p.w?.[key]);
      list.push({ key, a, b, w: r?.w ?? null, win: r ? (r.side ? b : a) : null });
    } rounds.push(list); left = list.map((m) => m.win);
  } return rounds;
}
export const champion = (rounds) => rounds.at(-1)[0].win;
/** Pertandingan yang harus dimainkan kursi ini sekarang; null bila menunggu, kalah, atau sudah selesai. */
export const nextOf = (rounds, seat) => rounds.flat().find((m) => m.win === null && m.a !== null && m.b !== null && (m.a === seat || m.b === seat)) ?? null;
export const lostBy = (rounds, seat) => rounds.flat().some((m) => m.win !== null && m.win !== seat && (m.a === seat || m.b === seat));
