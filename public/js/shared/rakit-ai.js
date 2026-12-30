// Pembalap komputer Balap Mobil Rakitan (murni, tanpa layanan AI). Ia hanya memegang setir, gas, rem, dan tombol turbo:
// tingkat kepintaran mengubah keputusannya, tidak pernah mengubah angka mobilnya.
import { wrapA } from "./track3d.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** think: jeda keputusan (detik) · see: seberapa jauh melihat · brave: seberapa dekat ke batas tikungan · cruise: bagian laju yang berani dipakai
 *  line: racing line · aim: ketelitian setir · slip: peluang salah langkah · cut: peluang jalan pintas · dodge: peluang melihat rintangan · turbo: gaya turbo */
export const AI_LEVEL = {
  mudah:  { name: "Mudah", think: 0.42, see: 0.8, brave: 0.48, cruise: 0.8, line: 0.1, aim: 0.6, slip: 0.4, cut: 0.05, dodge: 0.5, turbo: "asal" },
  sedang: { name: "Sedang", think: 0.24, see: 1, brave: 0.62, cruise: 0.92, line: 0.5, aim: 0.85, slip: 0.16, cut: 0.35, dodge: 0.85, turbo: "lurus" },
  sulit:  { name: "Sulit", think: 0.17, see: 1.15, brave: 0.74, cruise: 0.97, line: 0.8, aim: 0.95, slip: 0.07, cut: 0.8, dodge: 0.97, turbo: "taktis" },
  ahli:   { name: "Ahli", think: 0.08, see: 1.35, brave: 0.94, cruise: 1, line: 1, aim: 1.1, slip: 0, cut: 1, dodge: 1, turbo: "hemat" },
};
export const aiLevel = (id) => AI_LEVEL[id] ?? AI_LEVEL.mudah;
/** Keadaan yang mungkin, dari yang paling mendesak. */
export const STATES = ["finis", "putar", "lompat", "pulih", "rem", "turbo", "hindar", "salip", "pintas", "belok", "gas", "ikut"];

// ---- Pilihan mobil ---------------------------------------------------------------
const BUILDS = { lurus: ["0000000", "0000012", "0020020"], tikung: ["1111111", "1110121", "0111112"], tanah: ["2223222", "0203202", "2223001"], campur: ["2222222", "1112211", "0220012", "2014120"] };
const typeOf = (T) => { const bend = T.p.reduce((a, p) => a + Math.abs(p.k), 0) / T.n; return T.cuts.length ? "tanah" : bend > 0.021 ? "tikung" : "lurus"; };
/** Tingkat tinggi memilih mobil yang cocok dengan lintasannya; tingkat mudah memilih sesukanya. */
export function botKit(T, level, seed, slot) { const L = aiLevel(level), n = (seed * 31 + slot * 7) >>> 0, fit = L.line >= 0.8 && slot % 3 !== 2, list = fit ? BUILDS[typeOf(T)] : Object.values(BUILDS).flat(); return `${list[n % list.length].slice(0, 7)}${(slot * 3 + 1) % 10}`; }

// ---- Mengemudi -------------------------------------------------------------------
const gapTo = (T, from, to) => (to - from + T.length) % T.length;
/** Laju tertinggi yang masih bisa berbelok pada kelengkungan k, dihitung dari mobilnya sendiri. */
export const cornerSpeed = (k, spec, brave) => { const m = spec.turn * brave; return m / (Math.abs(k) + (0.38 * m) / spec.top); };
export const newMind = (level, rnd) => ({ L: aiLevel(level), rnd, wait: 0, lane: 0, want: 0, plan: null, seen: {}, state: "ikut", log: {} });
function decide(c, m, T, others, t) {
  const { b, q, k } = c, { L } = m, v = Math.max(4, b.v), reach = v * L.see + 6; let lane = 0, state = "ikut", bend = 0, near = 0;
  if (!q.cut) for (let o = 3; o < reach; o += 3) { const x = T.at(q.s + o).k, w = cornerSpeed(x, { ...k, top: c.top }, L.brave), stop = Math.sqrt(w * w + 2 * k.brake * 0.6 * Math.max(0, o - 4)); if (Math.abs(x) > Math.abs(bend)) bend = x; near = near ? Math.min(near, stop) : stop; }
  m.top = Math.min(near || 99, c.top * L.cruise * (c.boost ? 1.4 : 1) * (m.lazy > t ? 0.72 : 1)); lane = Math.sign(bend) * clamp(Math.abs(bend) / 0.035, 0, 1) * (T.half - 1.7) * L.line; if (Math.abs(bend) > 0.02) state = "belok";
  // Salah langkah: lepas gas sebentar atau setir goyang.
  if (t > (m.slipAt ?? 4)) { m.slipAt = t + 3 + m.rnd() * 4; if (m.rnd() < L.slip) { m.lazy = t + 0.6 + m.rnd(); m.wob = t + 0.8; } }
  if (!q.cut) {
    const ahead = (list, far) => list.map((p, i) => ({ p, i, g: gapTo(T, q.s, p.s) })).filter((o) => o.g > 1 && o.g < far).sort((x, y) => x.g - y.g);
    const drawn = c.fuel < 0.9 && L.line > 0.3 ? ahead(T.cells, reach)[0] : null; if (drawn && Math.abs(bend) < 0.04) lane = Math.abs(q.d - drawn.p.d) < 3 || L.line > 0.7 ? drawn.p.d : lane; const pad = L.line > 0.3 ? ahead(T.boosts, reach)[0] : null; if (pad && Math.abs(bend) < 0.05) lane = pad.p.d;
    // Menyalip: pindah ke sisi yang lebih kosong.
    const slow = others.map((o) => { const n = T.nearMain(o.x, o.z); return { d: n.d, g: gapTo(T, q.s, n.s), v: o.v ?? 0 }; }).filter((o) => o.g > 0.5 && o.g < 5 + v * 0.45 && Math.abs(o.d - q.d) < 1.9 && o.v < b.v + 1.5).sort((x, y) => x.g - y.g)[0]; if (slow && L.dodge > 0.6) { lane = slow.d + (slow.d > 0 ? -2.7 : 2.7); state = "salip"; }
    for (const o of ahead(T.cones, reach)) { const see = (m.seen[o.i] ??= { t, ok: m.rnd() < L.dodge }); if (t - see.t > 8) delete m.seen[o.i]; if (see.ok && Math.abs(lane - o.p.d) < 1.9) { lane = o.p.d > 0 ? o.p.d - 2.3 : o.p.d + 2.3; state = "hindar"; } }
    if (k.wet < 0.6 && L.line > 0.3) for (const o of ahead(T.pools, reach)) if (Math.abs(lane - o.p.d) < o.p.r + 0.4) { lane = o.p.d > 0 ? o.p.d - o.p.r - 0.7 : o.p.d + o.p.r + 0.7; state = "hindar"; }
    // Jalan pintas diputuskan sekali, menjelang mulutnya.
    for (const x of T.cuts) { const g = gapTo(T, q.s, x.s1); if (g < 34 && m.plan?.x !== x) { const quick = x.len / 0.86 < (x.s2 - x.s1) * 0.98; m.plan = { x, go: quick && m.rnd() < L.cut }; } if (m.plan?.x === x && g > 34 && g < T.length - 12) m.plan = null; }
  }
  // Atraksi: masuk lajur putaran, dan lurus serta cepat menuju jurang.
  for (const l of T.loops) if (gapTo(T, q.s, l.s) < 34) lane = 2.6; for (const g of T.gaps) { const far = gapTo(T, q.s, g.s1); if (far < 34) { lane = clamp(q.d, -3, 3); m.top = 99; bend = 0; state = "lompat"; } }
  if (m.plan?.go || q.cut) state = "pintas"; m.lane = clamp(lane, -(T.half - 1.3), T.half - 1.3);
  const straight = Math.abs(bend) < 0.026, room = c.fuel >= 1 / 3 && !c.boost; m.fire = room && { asal: m.rnd() < 0.035, lurus: straight && m.rnd() < 0.3, taktis: straight && b.v > c.top * 0.55, hemat: (straight && b.v > c.top * 0.4) || (c.fuel > 0.95 && Math.abs(bend) < 0.03) }[L.turbo]; if (m.fire) state = "turbo"; m.state = state;
}
/** Mengembalikan { steer, gas, brake, turbo } untuk stepCar. others: [{ x, y, z, v }]. */
export function think(c, m, T, others, dt, t) {
  if (c.loop) { m.state = "putar"; m.log.putar = (m.log.putar ?? 0) + 1; return { steer: 0, gas: true, brake: false, turbo: false }; }
  const { b, q } = c, { L } = m; m.wait -= dt; if (m.wait <= 0) { m.wait = L.think * (0.8 + 0.4 * m.rnd()); decide(c, m, T, others, t); } else m.fire = false;
  const look = 4.5 + Math.max(0, b.v) * 0.46, plan = m.plan?.go && !q.cut ? m.plan.x : null; let aim = T.ahead(q, look, m.lane), top = m.top ?? 99;
  if (plan) { const g = gapTo(T, q.s, plan.s1); if (g < look + 3) { const i = clamp(Math.round(((look - g + 3) / plan.len) * (plan.pts.length - 1)), 2, plan.pts.length - 1); aim = plan.pts[i]; top = Math.min(top, 13.5); } else if (g > T.length - 14) { aim = plan.pts[Math.min(plan.pts.length - 1, 6)]; top = Math.min(top, 11); if (g < T.length - 11) m.plan = null; } } else if (q.cut) top = c.top;
  let turn = -wrapA(Math.atan2(aim.x - b.x, aim.z - b.z) - b.a) * 2.4 * L.aim; if (m.wob > t) turn += Math.sin(t * 7) * 0.55; const steer = clamp(turn, -1, 1), off = Math.abs(q.d) > q.half + 1 || Math.cos(b.a - q.a) < 0.2 || b.still > 0.3; let gas = b.v < top, brake = b.v > top + 1.5 && b.v > 7;
  if (c.fin) { top = 9; gas = b.v < top; brake = false; m.state = "finis"; } else if (off && !q.cut && !plan) { m.state = "pulih"; brake = false; gas = b.v < 12; } else if (brake) m.state = "rem"; else if (gas && m.state === "ikut" && b.v < c.top * 0.7) m.state = "gas";
  m.log[m.state] = (m.log[m.state] ?? 0) + 1; return { steer, gas, brake, turbo: !!m.fire && !brake };
}
