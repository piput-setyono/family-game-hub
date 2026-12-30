// Balap Mobil Rakitan: suku cadang, lintasan, pengendali mobil, dan aturan hasil (murni).
// stepCar() dipakai apa adanya oleh pemain, komputer, dan pelatih, jadi semua tunduk pada fisika yang sama.
import { Track3D, loop } from "./track3d.js";
import { advance, distance, fence, gridSpot, MOTO, newProgress, onRoadFactor, raceOver, standings, unstick } from "./moto.js";
import { newVehicle, stepVehicle } from "../core/arcade-physics.js";
import { botKit } from "./rakit-ai.js";
import { isBot } from "./bots.js";

// ---- Suku cadang -----------------------------------------------------------------
// Katalog tiga jenis: Speed (kencang), Agility (lincah), Balance (serba bisa). Ban punya dua tambahan: off-road dan hujan.
// Tiap kelebihan dibayar kekurangan kecil, supaya semua rakitan bisa menang.
export const TYPES = { speed: { name: "Speed", tag: "Paling kencang", color: "#ff6a2b" }, agility: { name: "Agility", tag: "Paling lincah", color: "#2fc8f0" }, balance: { name: "Balance", tag: "Serba bisa", color: "#ffc52e" }, offroad: { name: "Off-Road", tag: "Jalan tanah", color: "#d08a45" }, hujan: { name: "Hujan", tag: "Jalan basah", color: "#4f8cff" } };
const T3 = ["speed", "agility", "balance"], part = (type, name, tag, mod = {}) => ({ type, name, tag, mod }), trio = (...l) => l.map((x, i) => part(T3[i], ...x));
export const PARTS = {
  rangka: { label: "Rangka", icon: "🦴", items: trio(["SL-01", "Ringan dan ramping", { top: 0.006, accel: 0.03, turn: -0.02, tough: -0.2 }], ["SD-02", "Pendek, cepat berputar", { turn: 0.05, grip: 0.1 }], ["MC-03", "Kuat ditabrak", { tough: 0.4, rough: 0.12 }]) },
  bodi: { label: "Bodi", icon: "🚗", items: trio(["Apex Jet", "Membelah angin", { top: 0.014, turn: -0.05, rough: -0.1 }], ["Vortex", "Lebar dan menempel", { turn: 0.07, grip: 0.1 }], ["Quantum", "Halus dan tangguh", { top: 0.004, rough: 0.15, tough: 0.2 }]) },
  mesin: { label: "Mesin", icon: "⚙️", items: trio(["V6 Twin-Turbo", "Laju tertinggi", { top: 0.018, accel: -0.04 }], ["Inline-6", "Tarikan kuat", { accel: 0.18, top: -0.006 }], ["V6 Hybrid", "Turbo cepat terisi", { accel: 0.06, fill: 0.2 }]) },
  ban: { label: "Ban", icon: "🛞", items: [...trio(["Slick", "Mulus untuk aspal", { top: 0.01, rough: -0.15, wet: -0.2 }], ["Semi-Slick", "Mantap di tikungan", { turn: 0.07, grip: 0.25 }], ["Segala Cuaca", "Cocok di mana saja", { rough: 0.12, wet: 0.45, turn: 0.02 }]), part("offroad", "Off-Road", "Mencengkeram tanah", { rough: 0.55 }), part("hujan", "Ban Hujan", "Tidak tergelincir di genangan", { wet: 1, turn: 0.03 })] },
  suspensi: { label: "Suspensi", icon: "🌀", items: trio(["Pushrod", "Kaku, stabil saat kencang", { top: 0.006, turn: -0.02, rough: -0.05 }], ["Drift Coilover", "Belok lebih cepat", { turn: 0.06, grip: 0.1 }], ["Magnetik", "Meredam jalan kasar", { rough: 0.22, turn: 0.02, tough: 0.1 }]) },
  sayap: { label: "Sayap", icon: "🪽", items: trio(["Sirip Kembar", "Lurus dan stabil", { top: 0.008, turn: -0.03 }], ["Sayap Lebar", "Menekan ke jalan", { turn: 0.06, grip: 0.15 }], ["Ekor Bebek", "Kecil dan ringan", { accel: 0.06, turn: 0.02 }]) },
  turbo: { label: "Turbo", icon: "🔥", items: trio(["Turbo Jet", "Dorongan besar", { power: 0.055, fill: -0.06 }], ["Turbo Kilat", "Cepat terisi", { fill: 0.3, len: -0.08 }], ["Turbo Ganda", "Menyala lama", { len: 0.2, power: -0.02 }]) },
  cat: { label: "Cat", icon: "🎨", items: [["Jingga", "#ff6a2b"], ["Biru", "#2f7df6"], ["Kuning", "#ffc52e"], ["Merah", "#f0423a"], ["Hijau", "#35c26b"], ["Ungu", "#9a6cf0"], ["Jambu", "#ff7fb6"], ["Perak", "#a9b3cc"], ["Putih", "#f4f6ff"], ["Hitam", "#3a4263"]].map(([name, color]) => ({ name, tag: "", mod: {}, color })) },
};
export const PART_KEYS = Object.keys(PARTS);
/** Satu mobil utuh per jenis. */
export const PRESETS = { speed: "00000000", agility: "11111111", balance: "22222222" };
/** Kode rakitan delapan angka. Kode lama atau rusak menjadi mobil Balance; suku cadang yang tidak dikenal menjadi yang pertama. */
export const cleanKit = (code) => { const c = String(code ?? ""); return c.length !== PART_KEYS.length ? PRESETS.balance : PART_KEYS.map((k, i) => { const n = Number(c[i]); return Number.isInteger(n) && n < PARTS[k].items.length ? n : 0; }).join(""); };
export const readKit = (code) => Object.fromEntries([...cleanKit(code)].map((n, i) => [PART_KEYS[i], PARTS[PART_KEYS[i]].items[Number(n)]]));
/** Jenis yang paling banyak dipakai; pure = semuanya sejenis. */
export function kitType(code) { const n = {}; for (const p of Object.values(readKit(code))) if (T3.includes(p.type)) n[p.type] = (n[p.type] ?? 0) + 1; const top = T3.map((t) => [t, n[t] ?? 0]).sort((a, b) => b[1] - a[1])[0]; return { type: top[0], pure: top[1] === PART_KEYS.length - 1 }; }
export const kitName = (code) => { const t = kitType(code); return `${readKit(code).bodi.name} ${t.pure ? TYPES[t.type].name : "Racikan"}`; };
export const kitColors = (code) => { const c = readKit(code).cat.color; return { shirt: c, accent: { "#ff6a2b": "#ffffff", "#ffc52e": "#ffffff", "#ff7fb6": "#ffffff", "#f0423a": "#ffffff", "#f4f6ff": "#ff6a2b", "#3a4263": "#ff6a2b" }[c] ?? "#ffd23f", pink: "#ff6a2b", glass: "#2fc8f0", gold: "#ffc52e", shoes: "#4f8cff", hair: "#424d78", leaf: "#c4ebfa", leaf2: "#ff7a4a", skin: "#ff4438" }; };
export const CAR = { top: 20.5, accel: 11.5, brake: 26, reverse: 5, drag: 0.5, turn: 2.6, grip: 8, radius: 0.78 };
export const TURBO = { boost: 1.3, len: 1.35, fill: 0.045, cell: 0.34, use: 1 / 3 };
/** Angka fisika dari sebuah rakitan. Komputer memakai fungsi yang sama. */
export function kitSpec(code) {
  const m = { top: 0, accel: 0, turn: 0, grip: 0, rough: 0, wet: 0, tough: 0, power: 0, len: 0, fill: 0 }; for (const p of Object.values(readKit(code))) for (const [k, v] of Object.entries(p.mod)) m[k] += v;
  return { ...CAR, top: CAR.top * (1 + m.top), accel: CAR.accel * (1 + m.accel), turn: CAR.turn * (1 + m.turn), grip: CAR.grip * (1 + m.grip), rough: 1 + m.rough, wet: Math.max(0, Math.min(1, 0.2 + m.wet)), tough: Math.max(-0.2, Math.min(0.7, m.tough)), boost: TURBO.boost + m.power, len: TURBO.len * (1 + m.len), fill: TURBO.fill * (1 + m.fill) };
}
/** Batang 0..1 untuk bengkel. */
export function kitBars(code) { const s = kitSpec(code), r = (v, a, b) => Math.max(0.06, Math.min(1, 0.1 + (0.9 * (v - a)) / (b - a))); return { Laju: r(s.top / CAR.top, 0.994, 1.062), Tarikan: r(s.accel / CAR.accel, 0.92, 1.27), Belok: r(s.turn / CAR.turn, 0.88, 1.33), "Jalan tanah": r(s.rough, 0.7, 2.05), "Jalan basah": r(s.wet, 0, 1), Kokoh: r(s.tough, -0.2, 0.7), Turbo: r((s.boost - 1) * s.len * (0.6 + 0.4 * (s.fill / TURBO.fill)), 0.36, 0.5) }; }

// ---- Lintasan --------------------------------------------------------------------
export const RAKIT = { GATES: MOTO.GATES, SPRINT: 7, MAX: 6 };
const base = { half: 5.4, edge: 4 };
export const TRACKS = {
  taman:  { name: "Taman Kota", len: "pendek", format: "sirkuit", theme: "hijau", hills: 0.9, ramps: 1, boosts: 2, cells: 2, cones: 3, pools: 2, pts: [[0, 0, 0], [40, 0, 0], [66, 10, 1], [70, 36, 2], [48, 48, 3], [40, 70, 3], [58, 92, 3], [44, 114, 2], [8, 112, 1], [-10, 90, 1], [-2, 62, 2], [-26, 46, 2], [-52, 40, 1], [-50, 10, 0]], cuts: [{ from: 0.603, to: 0.815 }] },
  teluk:  { name: "Teluk Ombak", len: "sedang", format: "sirkuit", theme: "pantai", hills: 0.8, ramps: 1, boosts: 3, cells: 3, cones: 4, pools: 3, pts: [[0, 0, 0], [48, 0, 0], [92, -8, 1], [122, 16, 3], [112, 52, 4], [76, 62, 4], [54, 88, 3], [16, 98, 2], [-16, 78, 1], [-52, 84, 1], [-88, 62, 2], [-90, 26, 2], [-52, 4, 0]], cuts: [{ at: [[92, -8], [76, 62]], via: [[86, 26]] }] },
  ngarai: { name: "Ngarai Jingga", len: "sedang", format: "sirkuit", theme: "gurun", hills: 1.4, ramps: 2, boosts: 3, cells: 3, cones: 4, pools: 1, pts: [[0, 0, 1], [46, 2, 1], [84, -18, 3], [120, -4, 6], [126, 36, 8], [92, 56, 7], [62, 44, 5], [32, 58, 4], [38, 94, 5], [6, 116, 7], [-32, 102, 6], [-38, 66, 4], [-74, 56, 3], [-94, 26, 3], [-62, 2, 2]], cuts: [{ at: [[84, -18], [92, 56]], via: [[99, 18]] }] },
  puncak: { name: "Puncak Beku", len: "panjang", format: "sirkuit", theme: "salju", hills: 1.5, ramps: 2, boosts: 4, cells: 4, cones: 5, pools: 4, pts: loop(112, 6, 0.21, 36, 1.12, 10), cuts: [{ from: 0.471, to: 0.633 }] },
  desa:   { name: "Desa ke Pantai", len: "550 m", format: "sprint", theme: "hijau", hills: 0.9, ramps: 1, boosts: 3, cells: 3, cones: 4, pools: 2, pts: loop(74, 4, 0.24, 24, 1.25, 5, 1), cuts: [] },
  bukit:  { name: "Lintas Bukit Permen", len: "800 m", format: "sprint", theme: "permen", hills: 1.4, ramps: 2, boosts: 4, cells: 4, cones: 5, pools: 3, pts: loop(108, 6, 0.21, 36, 1.12, 11, 0.6), cuts: [{ from: 0.443, to: 0.611 }] },
  rimba:  { name: "Ekspres Rimba Jamur", len: "1,1 km", format: "sprint", theme: "jamur", hills: 1.4, ramps: 3, boosts: 5, cells: 6, cones: 6, pools: 5, pts: loop(146, 8, 0.17, 48, 1.1, 12, 0.4), cuts: [{ from: 0.16, to: 0.259 }, { from: 0.659, to: 0.757 }] },
};
export const TRACK_IDS = Object.keys(TRACKS), CIRCUITS = TRACK_IDS.filter((t) => TRACKS[t].format === "sirkuit"), SPRINTS = TRACK_IDS.filter((t) => TRACKS[t].format === "sprint");
const cache = {};
export function rakitTrack(id) {
  const key = Object.hasOwn(TRACKS, id) ? id : "taman"; if (cache[key]) return cache[key]; const spec = { ...base, ...TRACKS[key] }, plain = new Track3D({ ...spec, cuts: [] }), frac = ([x, z]) => plain.nearMain(x, z).s / plain.length;
  const t = new Track3D({ ...spec, cuts: spec.cuts.map((c) => c.from ? { ...c, via: [] } : ({ from: frac(c.at[0]), to: frac(c.at[1]), via: c.via })) }), used = [...t.ramps.map((r) => r.s), ...t.boosts.map((b) => b.s)]; t.id = key; t.format = spec.format;
  const cells = t.spots(spec.cells, 5, 0, used); t.cells = cells.flatMap((s, i) => [-2.6, 2.6].map((d) => ({ ...t.at(s, d * (i % 2 ? -1 : 1)), s, d: d * (i % 2 ? -1 : 1) })));
  t.cones = t.spots(spec.cones, 3, 0, [...used, ...cells, ...t.cuts.flatMap((c) => [c.s1, c.s2, c.s2 + 18])]).flatMap((s, i) => (i % 2 ? [[0, 3.4], [2, 2.1]] : [[0, -3.4], [2, -2.1]]).map(([o, d]) => ({ ...t.at(s + o, d), s: s + o, d })));
  // Genangan: hanya ban hujan dan segala cuaca yang melewatinya dengan mantap.
  t.pools = t.spots(spec.pools, 4, 0, [...used, ...cells, ...t.cones.map((c) => c.s), ...t.cuts.flatMap((c) => [c.s1, c.s2])]).map((s, i) => { const d = [1.6, -1.8, 0.4][i % 3]; return { ...t.at(s, d), s, d, r: 2.5 }; }); return (cache[key] = t);
}
export const trackId = (o) => (o.format === "sprint" ? o.jalur : o.track);
/** Banyaknya gerbang sampai finis. Sprint berakhir di gapura ketujuh, sebelum kembali ke garis mulai. */
export const goalOf = (o) => (o.format === "sprint" ? RAKIT.SPRINT : RAKIT.GATES * o.laps);
/** Kunci untuk waktu terbaik dan bayangan. */
export const raceKey = (o) => (o.format === "sprint" ? o.jalur : `${o.track}-${o.laps}`);

// ---- Pengendali mobil ------------------------------------------------------------
export function newCar(T, slot, kit) { const s = gridSpot(T, slot); return { b: newVehicle(s.x, s.z, s.a, s.y), pr: newProgress(s.s), q: T.near(s.x, s.z), kit: cleanKit(kit), k: kitSpec(kit), top: kitSpec(kit).top, fuel: TURBO.use, boost: 0, took: {}, knock: {}, slow: 0 }; }
export function placeCar(c, T, s, d = 0) { const p = T.at(s, Math.max(-3, Math.min(3, d))); Object.assign(c.b, newVehicle(p.x, p.z, p.a, p.y)); c.b.still = 0; c.q = T.near(p.x, p.z); c.pr.s = c.q.s; c.boost = 0; }
/** Satu langkah untuk siapa pun. inp: { steer, gas, brake, turbo }. Mengembalikan kejadian untuk suara dan gambar. */
export function stepCar(c, inp, T, world, dt, others = [], t = 0) {
  const { b, k } = c, ev = [], racing = !c.fin; const wet = b.onGround && !c.q.cut && T.pools.some((p) => (c.q.s - p.s) ** 2 + (c.q.d - p.d) ** 2 < p.r * p.r), base = c.base ?? (c.base = { grip: k.grip, turn: k.turn }), slip = wet ? 1 - k.wet : 0; if (wet && !c.wet && b.v > 5) ev.push("splash"); c.wet = wet; k.grip = base.grip * (1 - 0.75 * slip); k.turn = base.turn * (1 - 0.35 * slip); c.slow = Math.max(0, c.slow - dt); c.boost = Math.max(0, c.boost - dt); if (racing && b.v > 6) c.fuel = Math.min(1, c.fuel + k.fill * dt);
  if (inp.turbo && racing && !c.boost && c.fuel >= TURBO.use - 0.001) { c.fuel = Math.max(0, c.fuel - TURBO.use); c.boost = k.len; c.used = (c.used ?? 0) + 1; ev.push("turbo"); }
  const cut = Math.min(1, 0.76 + 0.2 * (k.rough - 0.8)); k.top = c.top * (c.q.cut ? cut : onRoadFactor(T, c.q, Math.min(1.6, k.rough))) * (c.slow ? 0.6 : 1) * (1 - 0.3 * slip);
  stepVehicle(b, { ...inp, boost: c.boost > 0 }, world, dt, k); for (const e of b.ev) ev.push(e); const f = fence(T, b); c.q = f.q; if (f.hit) ev.push("hit");
  for (const o of others) { const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz), R = k.radius * 2; if (d < R && d > 0.01 && Math.abs(b.y - o.y) < 1.2) { const m = (R - d) * 0.5; b.x += (dx / d) * m; b.z += (dz / d) * m; b.vx += (dx / d) * m * 5 * (1 - 0.6 * k.tough); b.vz += (dz / d) * m * 5 * (1 - 0.6 * k.tough); c.bumps = (c.bumps ?? 0) + 1; if (t - (c.bumpAt ?? -9) > 0.6) ev.push("bump"); c.bumpAt = t; } }
  if (b.onGround && !c.q.cut && racing) {
    for (const p of T.boosts) if (c.boost < 0.6 && Math.abs(c.q.d - p.d) < 2 && Math.abs(c.q.s - p.s) < 2.8) { c.boost = 1; ev.push("pad"); }
    T.cells.forEach((p, i) => { if (t > (c.took[i] ?? -9) && Math.abs(c.q.s - p.s) < 1.7 && Math.abs(c.q.d - p.d) < 1.5) { c.took[i] = t + 7; c.fuel = Math.min(1, c.fuel + TURBO.cell); ev.push("cell"); } });
    T.cones.forEach((p, i) => { if (t > (c.knock[i] ?? -9) && Math.abs(c.q.s - p.s) < 1.1 && Math.abs(c.q.d - p.d) < 1.05) { c.knock[i] = t + 6; c.slow = 0.7 * (1 - 0.6 * k.tough); const keep = 0.75 + 0.15 * k.tough; b.vx *= keep; b.vz *= keep; ev.push("cone"); } });
  }
  if (racing && unstick(T, b, inp.gas && !inp.brake, c.q, dt)) { placeCar(c, T, c.pr.s, c.q.d); ev.push("reset"); return { ev, gate: null }; }
  return { ev, gate: racing ? advance(T, c.pr, c.q.s) : null };
}

// ---- Aturan balapan --------------------------------------------------------------
const r2 = (n) => Math.round(n * 100) / 100;
export function rakitResults(players, scores, options, startAt) {
  const T = rakitTrack(trackId(options)), total = goalOf(options), rows = standings(Object.entries(scores).filter(([id]) => players[id]).map(([id, v]) => ({ id, ...v, dist: distance(T, v.n ?? 0, v.s ?? 0) })));
  return rows.map((r, i) => { const p = players[r.id]; return Object.fromEntries(Object.entries({ uid: r.id, name: p.name, char: p.char, look: p.look, rank: i + 1, ms: r.fin ? r.fin - startAt : null, lap: r.lap, laps: options.format === "sprint" ? 1 : options.laps, format: options.format, gates: Math.min(total, r.n ?? 0), total, kit: cleanKit(r.kit), mobil: kitName(r.kit), jenis: isBot(r.id) ? "komputer" : "orang", score: r.fin ? [100, 85, 70, 60, 50, 40][i] ?? 40 : Math.round((30 * Math.min(total, r.n ?? 0)) / total) }).filter(([, v]) => v !== null && v !== undefined)); });
}
export const rakitRules = {
  setup: (active, options, seed) => { const T = rakitTrack(trackId(options)), scores = {}, p3 = {}; active.forEach(([id], slot) => { const g = gridSpot(T, slot); scores[id] = { score: 0, n: 0, s: r2(g.s), slot, ...(isBot(id) ? { kit: botKit(T, options.aiLevel, seed, slot) } : {}) }; p3[id] = { x: g.x, y: g.y, z: g.z, a: g.a }; }); return { scores, p3, lasts: Math.max(120000, Math.round((T.length * (goalOf(options) / RAKIT.GATES)) / 6) * 1000) }; },
  over: (room, now, active) => raceOver(room.live, room.race, now, active),
  results: ({ players, live, race, options, p3 }) => { const T = rakitTrack(trackId(options)); return rakitResults(players, Object.fromEntries(Object.entries(live.scores).map(([id, s]) => [id, !s.fin && p3?.[id] ? { ...s, s: T.near(p3[id].x, p3[id].z).s } : s])), options, race.startAt); },
};
