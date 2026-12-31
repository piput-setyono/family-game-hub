// Rupa tiap komponen (murni): garis luar, jumlah sisi, dan warna. Dipakai bersama oleh model 3D dan gambar kartu.
import { BLADES, CORES, FEET } from "../data/parts.js";
const TAU = 2 * Math.PI, wave = (t, n) => ((((t / TAU) * n) % 1) + 1) % 1;
/** Garis luar tiap bentuk dalam jari-jari (1 = pinggir terluar): bawah(n) dan logam di atas(m). */
const FAMILY = {
  taji: { low: (n) => (t) => { const u = wave(t, n); return 0.74 + 0.26 * (u < 0.62 ? (u / 0.62) ** 2.2 : 1 - ((u - 0.62) / 0.38) ** 0.6); }, high: (m) => (t) => { const u = wave(t + 0.35, m); return 0.56 + 0.2 * (u < 0.7 ? u / 0.7 : (1 - u) / 0.3); } },
  gergaji: { low: (n) => (t) => { const u = wave(t, n); return u < 0.18 ? 0.72 + 1.55 * u : u < 0.5 ? 1 - (u - 0.18) * 0.18 : 0.94 - 0.22 * ((u - 0.5) / 0.5); }, high: (m) => (t) => 0.62 + 0.16 * Math.abs(Math.sin(t * m)) ** 3 },
  sayap: { low: (n) => (t) => { const u = wave(t, n); return u < 0.72 ? 0.7 + 0.3 * u ** 0.55 * (1 - 0.1 * (Math.floor(u * 9) % 2)) / 0.84 ** 0.55 * 0.92 : 0.98 - 0.28 * ((u - 0.72) / 0.28); }, high: (m) => (t) => 0.54 + 0.22 * wave(t + 0.5, m) },
  perisai: { low: (n) => (t) => 0.94 - 0.1 * Math.max(0, Math.cos(t * n)) ** 6, high: (m) => (t) => 0.72 - 0.07 * Math.abs(Math.cos(t * m)) },
  sabit: { low: (n) => (t) => { const u = wave(t, n); return u < 0.5 ? 1 - 0.34 * Math.sin(u * TAU) ** 2 : 0.98 - 0.12 * Math.sin((u - 0.5) * TAU); }, high: (m) => (t) => 0.52 + 0.28 * Math.abs(Math.sin(wave(t + 0.6, m) * Math.PI)) ** 4 },
  kelopak: { low: (n) => (t) => 0.72 + 0.28 * Math.sin(Math.PI * wave(t, n) ** 1.7) ** 0.8, high: (m) => (t) => 0.56 + 0.2 * Math.sin(Math.PI * wave(t + 0.3, m) ** 1.5) },
};
/** Tiap model: [lekuk bawah, lekuk logam, warna logam, jumlah permata] */
const STEEL = "#b4c0d4", DARK = "#7c8aa8", PALE = "#e3ebf7", BRONZE = "#c99a6b", MODEL = {
  cakar_naga: [3, 6, STEEL, 3], kuku_naga: [6, 3, DARK, 3], sayap_naga: [2, 8, PALE, 2], raja_naga: [4, 8, BRONZE, 4],
  taring_serigala: [4, 4, STEEL, 3], cakar_serigala: [7, 3, DARK, 3], serigala_beku: [3, 6, PALE, 6], serigala_alfa: [5, 5, STEEL, 5],
  sayap_elang: [2, 4, STEEL, 3], cakar_elang: [4, 4, BRONZE, 4], paruh_elang: [3, 3, DARK, 3], raja_elang: [6, 2, PALE, 6],
  tempurung_kura: [6, 3, STEEL, 3], penjaga_kura: [4, 2, BRONZE, 4], benteng_kura: [8, 4, DARK, 4], raksasa_kura: [5, 5, STEEL, 5],
  bayangan_kumbang: [3, 3, STEEL, 3], cakar_kumbang: [5, 5, DARK, 5], taring_kumbang: [2, 4, BRONZE, 2], hantu_kumbang: [4, 2, PALE, 4],
  bulu_feniks: [5, 5, STEEL, 3], sayap_feniks: [3, 6, PALE, 3], api_feniks: [8, 4, BRONZE, 4], feniks_abadi: [6, 3, PALE, 6],
};
export function bladeLook(id) { const B = BLADES[id], F = FAMILY[B.kind], [n, m, metal, gems] = MODEL[id], low = F.low(n); return { kind: B.kind, color: B.color, n, low, high: F.high(m), metal, gems, tips: tipsOf(low, n), sides: Math.max(48, Math.min(84, n * 14)) }; }
/** Sudut ujung tiap lekuk: tempat hiasan Bilah dipasang. */
function tipsOf(low, n) { let best = 0, top = 0; for (let i = 0; i < 120; i++) { const t = (i / 120) * (TAU / n), r = low(t); if (r > top + 1e-6) { top = r; best = t; } } return Array.from({ length: n }, (_, k) => best + (k * TAU) / n); }
const KIND = { berat: [8, 6, 10, 12], imbang: [6, 4, 3, 12], stabil: [24, 28, 9, 16], balas: [5, 3, 4, 7] }, order = (list, id) => Object.keys(list).filter((k) => list[k].kind === list[id].kind).indexOf(id);
/** Inti: banyak sisi atau bintang. r(t) = jari-jari (1 = Bilah terluar). */
export function coreLook(id) { const C = CORES[id], i = order(CORES, id), n = KIND[C.kind][i], star = C.kind === "balas" || id === "nova", deep = id === "nova" ? 0.035 : 0.07; return { n: star ? 48 : n, r: star ? (t) => 0.4 + deep * Math.cos(t * (id === "nova" ? 8 : n)) : id === "cincin" ? () => 0.45 : id === "poros" ? () => 0.36 : () => 0.42, ring: id === "cincin" || id === "orbit" }; }
/** Kaki: profil dari ujung ke atas, dan jumlah tonjolan. */
export function footLook(id) {
  const f = FEET[id], i = order(FEET, id), P = { serang: [[0, 0.07], [0.03, 0.09], [0.1, 0.12]], tahan: [[0, 0.03], [0.05, 0.16], [0.1, 0.13]], awet: [[0, 0.012], [0.07, 0.05], [0.1, 0.1]], luwes: [[0, 0.045], [0.05, 0.08], [0.1, 0.11]] }[f.kind], k = [1, 1.18, 0.82, 1.32][i];
  return { rings: P.map(([y, r], j) => [y, j === 1 ? r * k : r]), studs: f.kind === "serang" ? [3, 4, 6, 5][i] : [0, 3, 4, 6][i], n: [14, 8, 6, 12][i] };
}
