// Super Kart Battle: trek dengan jalan pintas, drift, item, dan rintangan bergerak (murni).
import { Track3D, loop } from "./track3d.js";
import { SHAPES, fit, rolling, winding } from "./long-track.js";
import { rideOf } from "./rides.js";
import { speedUp } from "./moto.js";

export const KART3 = { top: 19, accel: 12, brake: 26, reverse: 5, drag: 0.5, turn: 2.5, grip: 8, radius: 0.7 };
export const KART_TRACKS = {
  jamur:  { theme: "jamur", half: 5.2, edge: 4, hills: 1, ramps: 1, boosts: 3, pts: [[0, 0, 0], [46, 0, 0], [88, 6, 2], [112, 36, 4], [100, 72, 5], [64, 86, 5], [40, 66, 3], [12, 60, 2], [-14, 84, 3], [-50, 92, 4], [-82, 70, 3], [-86, 34, 1], [-56, 6, 0]], cuts: [{ at: [[112, 36], [40, 66]], via: [[78, 48]] }] },
  salju:  { theme: "salju", half: 5.2, edge: 4, hills: 1.6, ramps: 2, boosts: 3, pts: [[0, 0, 2], [44, -6, 2], [84, -26, 4], [122, -10, 7], [124, 30, 9], [92, 52, 8], [60, 40, 6], [34, 56, 5], [40, 92, 6], [10, 118, 8], [-28, 104, 7], [-36, 66, 4], [-72, 60, 3], [-96, 30, 3], [-66, 4, 2]], cuts: [{ at: [[84, -26], [92, 52]], via: [[97, 13]] }] },
  pantai: { theme: "pantai", half: 5.2, edge: 4, hills: 0.7, ramps: 2, boosts: 4, pts: [[0, 0, 0], [50, 4, 0], [92, -10, 1], [118, 20, 3], [96, 54, 4], [52, 50, 3], [30, 78, 2], [58, 108, 2], [30, 132, 3], [-10, 118, 2], [-20, 78, 1], [-58, 64, 1], [-88, 84, 2], [-112, 52, 2], [-84, 18, 1], [-44, -2, 0]], cuts: [{ at: [[-44, 69], [-70, 13]], via: [[-73, 46]] }] },
  kilat:  { theme: "permen", half: 5.2, edge: 4, hills: 0.8, ramps: 1, boosts: 2, pts: loop(48, 0, 0, 12, 1.45, 4), cuts: [] },
  gurun:  { theme: "gurun", half: 5.2, edge: 4, hills: 1.3, ramps: 3, boosts: 4, pts: loop(130, 4, 0.17, 24, 1.1, 8), cuts: [] },
  hutan:  { theme: "hijau", half: 5.2, edge: 4, hills: 1.4, ramps: 3, boosts: 5, pts: loop(178, 3, 0.2, 24, 1.12, 10), cuts: [] },
  gp2:    { name: "Pesisir Raya", km: 2, theme: "pantai", half: 5.2, edge: 4, hills: 1, ramps: 4, boosts: 7, pts: fit(SHAPES.pesisir, 1957).map(rolling(9)), cuts: [] },
  tur5:   { name: "Rimba Jamur Raya", km: 5, theme: "jamur", half: 5.2, edge: 4, hills: 1.4, ramps: 8, boosts: 14, pts: winding({ cols: 4, rows: 5, seed: 16, metres: 4982 }).map(rolling(12, 2)), cuts: [] },
  tur10:  { name: "Keliling Negeri Permen", km: 10, theme: "permen", half: 5.2, edge: 4, hills: 1.4, ramps: 16, boosts: 26, pts: winding({ cols: 7, rows: 8, seed: 18, metres: 9977 }).map(rolling(12, 4)), cuts: [] },
};
const cache = {};
export function kartTrack(id) {
  const key = Object.hasOwn(KART_TRACKS, id) ? id : "jamur"; if (cache[key]) return cache[key]; const spec = KART_TRACKS[key], plain = new Track3D({ ...spec, cuts: [] }), frac = ([x, z]) => plain.nearMain(x, z).s / plain.length;
  const t = new Track3D({ ...spec, cuts: spec.cuts.map((c) => ({ from: frac(c.at[0]), to: frac(c.at[1]), via: c.via })) }), used = [...t.ramps.map((r) => r.s), ...t.boosts.map((b) => b.s)];
  t.items = t.spots(Math.max(4, Math.round(t.length / 330)), 6, 0, used); t.boxes = t.items.flatMap((s) => [-3, 0, 3].map((d) => ({ ...t.at(s, d), s, d })));
  t.rollers = t.spots(Math.max(3, Math.round(t.length / 600)), 8, 0, [...used, ...t.items]).map((s, i) => ({ s, amp: 3.6, w: 0.9 + (i % 5) * 0.18, ph: i * 2.1, r: 0.95 })); return (cache[key] = t);
}
/** Posisi bola bergulir pada detik t sejak mulai; sama di semua HP. */
export const rollerAt = (track, o, t) => { const d = o.amp * Math.sin(t * o.w + o.ph), p = track.at(o.s, d); return { x: p.x, y: p.y, z: p.z, a: p.a, d }; };
export const kartSpec = (ride, kelas) => { const r = rideOf("superkart", ride); return speedUp({ ...KART3, top: KART3.top * r.top, accel: KART3.accel * r.accel, turn: KART3.turn * r.turn, rough: r.rough }, kelas); };

export const ITEMS3 = { boost: { icon: "🚀", name: "Roket" }, shield: { icon: "🛡️", name: "Perisai" }, slime: { icon: "🫧", name: "Lumpur" } };
/** Yang tertinggal lebih sering mendapat roket. behind = 0 (terdepan) .. 1 (terakhir). */
export function rollItem(behind, rnd) { const b = 0.3 + 0.35 * behind, s = 0.32; return rnd < b ? "boost" : rnd < b + s ? "shield" : "slime"; }
export const EFFECT = { boost: 1.8, shield: 7, spin: 0.95, box: 6, slimeLife: 25000 };
/** Drift: menahan tombol saat berbelok mengisi tenaga; dilepas menjadi dorongan. Mengembalikan detik dorongan. */
export function drift(st, held, steer, v, dt) {
  const on = held && Math.abs(steer) > 0.25 && v > 7; if (on) { st.charge = (st.charge ?? 0) + dt; st.on = true; return 0; } const c = st.charge ?? 0; st.charge = 0; st.on = false; return c > 1.7 ? 1.4 : c > 0.7 ? 0.75 : 0;
}
