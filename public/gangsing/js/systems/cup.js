// Bagan turnamen (murni): delapan peserta dari satu benih. Pertandingan peserta lain dihitung dengan aturan yang sama, jadi hasilnya masuk akal.
import { RULE, Round, rng, spec } from "./battle.js";
import { randomKit } from "./ai.js";
import { CUPS } from "./growth.js";
import { ARENA_IDS } from "../scenes/arenas.js";

export const NAMES = ["Rimba", "Bayu", "Sekar", "Guntur", "Laras", "Jaka", "Melati", "Surya", "Cakra", "Dewi", "Panji", "Kirana"], STAGE = ["Perempat final", "Semifinal", "Final"];
const mix = (s, a, b = 0) => (Math.imul(s ^ (a * 7919 + 17), 2654435761) + b * 104729) | 0;
/** Lawan komputer dari sebuah benih: nama, rakitan, dan benih untuk wajahnya. */
export function someone(seed, taken = []) { const r = rng(seed), kit = randomKit(r); let i = Math.floor(r() * NAMES.length); while (taken.includes(NAMES[i])) i = (i + 1) % NAMES.length; return { name: NAMES[i], kit, face: seed }; }
export function entrants(seed) { const out = [{ name: "Kamu", me: true }]; for (let i = 1; i < 8; i++) out.push(someone(mix(seed, i), out.map((e) => e.name))); return out; }
/** Pemenang antara dua peserta komputer, sampai dua ronde. */
export function settleBots(a, b, level, seed) { const w = [0, 0]; for (let n = 1; Math.max(...w) < RULE.WINS; n++) { const R = new Round([a, b].map((e) => ({ spec: spec(e.kit), bot: level })), mix(seed, n)); while (!R.over) R.step(); w[R.over.win]++; } return w; }
/** Bagan sampai babak ke-r (0..2, 3 = selesai); kamu dianggap memenangkan babak sebelumnya. Tiap babak: [{ a, b, w: [skor], win }]. */
export function bracket({ c, s, r }) {
  const all = entrants(s), rounds = []; let left = all; for (let k = 0; k <= Math.min(2, r); k++) { const list = []; for (let i = 0; i < left.length; i += 2) { const a = left[i], b = left[i + 1], mine = a.me; if (mine) list.push({ a, b, mine, w: null, win: k < r ? a : null }); else { const w = settleBots(a, b, CUPS[c].levels[k], mix(s, 40 + k, i)); list.push({ a, b, w, win: w[0] > w[1] ? a : b }); } } rounds.push(list); left = list.map((m) => m.win); if (k === r) break; } return rounds;
}
export const rivalOf = (tour) => bracket(tour)[tour.r][0].b;
export const arenaOf = (tour) => (tour.r === 2 ? "istana" : ARENA_IDS[Math.abs(mix(tour.s, 90 + tour.r)) % (ARENA_IDS.length - 1)]);
