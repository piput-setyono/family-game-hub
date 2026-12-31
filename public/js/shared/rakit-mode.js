// Pengatur mode dan slot Balap Mobil Rakitan (murni). Mode (sendiri, lawan komputer, bareng) terpisah dari format (sirkuit, sprint).
import { cleanOptions } from "./games.js";
import { RAKIT, TRACKS, raceKey, trackId } from "./rakit.js";
import { BOT_IDS } from "./bots.js";

export const MODES = {
  solo: { name: "Sendiri", icon: "🏎️", say: "Latihan, kejar waktu, atau lawan bayangan" },
  ai: { name: "Lawan Komputer", icon: "🤖", say: "Balapan dengan 1 sampai 5 mobil komputer" },
  bareng: { name: "Main Bareng", icon: "👨‍👩‍👧", say: "Buat room dan ajak teman" },
};
/** ranked: punya hasil dan waktu terbaik; ghost: menampilkan bayangan. */
export const SOLO = {
  latihan: { name: "Latihan", icon: "🎓", say: "Belajar mengemudi langkah demi langkah", ranked: false },
  waktu: { name: "Kejar Waktu", icon: "⏱️", say: "Selesaikan secepat mungkin, raih medali", ranked: true, ghost: true },
  bebas: { name: "Jalan-jalan", icon: "🌤️", say: "Keliling lintasan sesukamu", ranked: false },
  bayangan: { name: "Lawan Bayangan", icon: "👻", say: "Kalahkan rekamanmu yang tercepat", ranked: true, ghost: true },
};
/** Pembagian slot: orang lebih dulu, sisanya komputer. Tidak pernah lebih dari enam mobil. */
export function planSlots({ humans = ["aku"], total = humans.length, max = RAKIT.MAX }) {
  if (humans.length < 1 || humans.length > max) throw new RangeError(`Pemain harus 1 sampai ${max}.`); if (new Set(humans).size !== humans.length) throw new RangeError("Ada pemain ganda.");
  const all = Math.max(humans.length, Math.min(max, Math.floor(total) || 0)), ai = all - humans.length, racers = [...humans.map((id) => ({ id, type: "orang" })), ...BOT_IDS.slice(0, ai).map((id) => ({ id, type: "komputer" }))].map((r, slot) => ({ ...r, slot }));
  return { maxSlots: max, humanPlayers: humans.length, aiPlayers: ai, totalRacers: racers.length, racers };
}
/** Menyusun satu balapan lokal dari pilihan di bengkel. */
export function planRace({ mode = "solo", sub = "latihan", total = 4, ...raw } = {}, me = "aku") {
  if (!["solo", "ai"].includes(mode)) throw new RangeError("Mode ini memakai room."); if (mode === "solo" && !Object.hasOwn(SOLO, sub)) sub = "latihan";
  const slots = planSlots({ humans: [me], total: mode === "ai" ? Math.max(2, total) : 1 }), options = cleanOptions("rakit", { ...raw, bots: String(slots.aiPlayers) });
  const free = mode === "solo" && !SOLO[sub].ranked; return { mode, sub: mode === "solo" ? sub : null, slots, options, free, ghost: mode === "solo" && !!SOLO[sub].ghost, key: raceKey(options) };
}
/** Batas medali (detik) untuk satu putaran atau satu jalur: emas, perak, perunggu. Diukur dari pembalap komputer tingkat sulit, sedang, dan mudah. */
const PAR = { langit: [24.5, 27.5, 34], jurang: [31.5, 34.5, 43], aksi: [35, 38.5, 48], taman: [22.5, 25.5, 31.5], teluk: [25.5, 28.5, 36], ngarai: [29.5, 33.5, 41], puncak: [44.5, 50, 63], desa: [26.5, 29.5, 36.5], bukit: [38.5, 44, 55], rimba: [54, 61, 76], gp2: [93, 104, 131], tur5: [230, 257, 321], tur10: [456, 512, 640] };
export const MEDALS = [["emas", "🥇"], ["perak", "🥈"], ["perunggu", "🥉"]];
export function medalOf(options, ms) { const par = PAR[trackId(options)], laps = options.format === "sprint" ? 1 : options.laps, i = par.findIndex((s) => ms <= s * 1000 * laps - (laps - 1) * 1200); return i < 0 ? null : MEDALS[i]; }
export const trackName = (o) => TRACKS[trackId(o)].name;
