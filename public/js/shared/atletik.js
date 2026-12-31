// Juara Atletik 3D: lima cabang dengan jadwal bersama, jadi semua pemain bertanding serentak (murni).
import { arcadeOver, arcadeResults } from "./sky.js";

export const EVENTS = {
  lari:    { name: "Lari 100 m", icon: "🏃", len: 26, start: 0, tries: 1, unit: "dtk" },
  gawang:  { name: "Lari gawang", icon: "🚧", len: 29, start: 0, tries: 1, unit: "dtk" },
  jauh:    { name: "Lompat jauh", icon: "🏖️", len: 15, start: -30, tries: 3, unit: "m" },
  jangkit: { name: "Lompat jangkit", icon: "🦘", len: 17, start: -30, tries: 3, unit: "m" },
  lembing: { name: "Lempar lembing", icon: "🎯", len: 16, start: -26, tries: 3, unit: "m" },
};
export const ATL = { READY: 3, FINISH: 100, HURDLES: Array.from({ length: 9 }, (_, i) => 14 + i * 9.2), LANE: 1.9, TOP: 12.5, STEP: 1.25, DRAG: 0.42, SHOW: 2.2 };
/** Banyaknya jalur; sama dengan jumlah pemain terbanyak. */
export const LANES = 8;
export const laneX = (slot) => (LANES / 2 - 0.5 - slot) * ATL.LANE;
/** Jadwal: [{ ev, tryNo, tries, t0, len }] dalam detik sejak mulai. */
export function schedule(event) {
  const out = []; let t = 0; const add = (ev, tries) => { for (let i = 1; i <= tries; i++) { out.push({ ev, tryNo: i, tries, t0: t, len: EVENTS[ev].len, i: out.length }); t += EVENTS[ev].len; } };
  if (Object.hasOwn(EVENTS, event)) add(event, EVENTS[event].tries === 1 ? 2 : 3); else for (const [ev, e] of Object.entries(EVENTS)) add(ev, e.tries === 1 ? 1 : 2); return out;
}
export const slotAt = (list, t) => list.find((s) => t < s.t0 + s.len) ?? null;
export const isRun = (ev) => EVENTS[ev].tries === 1;
/** Nilai 0-110 supaya semua cabang setara. */
export function eventPoints(ev, mark) {
  if (!mark) return 0; const p = ev === "lari" ? 100 - (mark - 10.5) * 7 : ev === "gawang" ? 100 - (mark - 12.5) * 6 : ev === "jauh" ? (mark / 8) * 100 : ev === "jangkit" ? (mark / 17) * 100 : (mark / 85) * 100; return Math.round(Math.max(5, Math.min(110, p)));
}
export const better = (ev, a, b) => (!b ? !!a : !!a && (isRun(ev) ? a < b : a > b));
export const markText = (ev, m) => (m ? `${m.toFixed(2).replace(".", ",")} ${EVENTS[ev].unit}` : "–");
export const newAthlete = (slot) => ({ ev: slot.ev, z: EVENTS[slot.ev].start, y: 0, v: 0, phase: "siap", foot: null, angle: 0, hold: 0, t: 0, mark: null, foul: false, knocked: [], hop: 0, out: [] });
const jumpRange = (v, deg) => Math.max(0.6, ((v * v * Math.sin((2 * deg * Math.PI) / 180)) / 9.8) * 0.8);
function leap(a, range, deg, time) { a.phase = "terbang"; a.from = a.z; a.range = range; a.air = 0; a.time = time ?? 0.45 + 0.6 * Math.sin((deg * Math.PI) / 180); a.high = Math.min(2.4, Math.max(0.35, (range * Math.tan((deg * Math.PI) / 180)) / 4)); a.out.push("jump"); }
/** Satu langkah. inp: { left, right (sekali tekan), press (baru ditekan), hold }. t = detik sejak giliran dimulai. */
export function stepAthlete(a, inp, t, dt, level) {
  a.out.length = 0; const easy = level === "mudah", hard = level === "sulit" || level === "ahli", tough = level === "ahli", ev = a.ev, len = EVENTS[ev].len; if (t < ATL.READY) return a; if (a.phase === "siap") { a.phase = "lari"; a.out.push("go"); }
  a.t += dt; const running = a.phase === "lari" || a.phase === "ancang";
  if (running) {
    const push = (foot) => { a.v += ATL.STEP * (a.foot === foot ? 0.62 : 1) * Math.max(0, 1 - (a.v / ATL.TOP) ** 2); a.foot = foot; a.out.push("step"); }; if (inp.left) push("L"); if (inp.right) push("R"); a.v = Math.max(easy ? (isRun(ev) ? 3.2 : 4.8) : a.foot ? 0.8 : 0, a.v - a.v * ATL.DRAG * dt); a.z += a.v * dt;
  } else if (a.phase === "selesai") { a.v = Math.max(0, a.v - 9 * dt); if (isRun(ev)) a.z += a.v * dt; }
  if (isRun(ev)) {
    if (ev === "gawang") { if (inp.press && a.y <= 0 && running) { a.hopT = 0; a.y = 0.01; a.out.push("jump"); } if (a.y > 0) { a.hopT += dt; const u = a.hopT / 0.66; a.y = u >= 1 ? 0 : 4 * 1.25 * u * (1 - u) + 0.001; } ATL.HURDLES.forEach((h, i) => { if (running && !a.knocked.includes(i) && a.z >= h && a.z - a.v * dt < h && a.y < 0.5) { a.knocked.push(i); a.v *= easy ? 0.7 : tough ? 0.3 : 0.45; a.out.push("hit"); } }); }
    if (running && a.z >= ATL.FINISH) { a.mark = Math.round((a.t - (a.z - ATL.FINISH) / Math.max(1, a.v)) * 100) / 100; a.phase = "selesai"; a.out.push("done"); } else if (running && t > len - ATL.SHOW) { a.phase = "selesai"; a.foul = true; a.out.push("late"); } return a;
  }
  const end = (mark) => { a.phase = "selesai"; a.v = 0; a.y = 0; a.mark = mark > 0 ? Math.round(mark * 100) / 100 : null; a.foul = !a.mark; a.out.push(a.mark ? "done" : "foul"); };
  if (running) {
    if (inp.press && a.phase === "lari") { a.phase = "ancang"; a.hold = 0; } if (a.phase === "ancang") { a.hold += dt; a.angle = Math.min(80, 22 + a.hold * 62); }
    const go = a.phase === "ancang" && (!inp.hold || a.hold > 1.3), board = a.z >= 0; if (easy && board && !go) { a.angle = a.phase === "ancang" ? a.angle : 38; a.z = 0; }
    if (go || (easy && board)) { if (ev === "lembing") { const v0 = 9 + a.v * 1.75; a.v0 = a.v; a.phase = "lempar"; a.from = a.z; a.air = 0; a.range = ((v0 * v0 * Math.sin((2 * a.angle * Math.PI) / 180)) / 9.8) * 1.22; a.time = 1.1 + Math.min(2.2, a.range / 38); a.high = Math.min(22, (a.range * Math.tan((a.angle * Math.PI) / 180)) / 4 + 1); a.v = 0; a.out.push("throw"); } else { a.v0 = a.v; a.hop = 1; leap(a, jumpRange(a.v, a.angle) * (ev === "jangkit" ? 0.78 : 1), a.angle); } }
    else if (board && a.z > (tough ? 0.02 : hard ? 0.1 : 0.3)) { a.over = true; end(0); } else if (t > len - ATL.SHOW - 2.6) end(0); return a;
  }
  if (a.phase === "lempar") { a.air += dt; const u = Math.min(1, a.air / a.time); a.jz = a.from + a.range * u; a.jy = 1.6 * (1 - u) + 4 * a.high * u * (1 - u); a.jt = Math.atan2(4 * a.high * (1 - 2 * u), a.range); if (u >= 1) end(a.from + a.range); return a; }
  if (a.phase === "terbang") {
    a.air += dt; const u = Math.min(1, a.air / a.time); a.z = a.from + a.range * u; a.y = 4 * a.high * u * (1 - u); if (inp.press) a.tap = a.t; if (u < 1) return a; a.y = 0; if (ev !== "jangkit" || a.hop >= 3) { end(a.z); return a; } a.phase = "tumpu"; a.wait = 0; a.out.push("land");
  }
  // Jangkit: tekan Lompat tepat saat kaki menyentuh tanah. Makin tepat, makin jauh langkah berikutnya.
  if (a.phase === "tumpu") { if (inp.press && a.wait > 0) a.tap = a.t; const early = a.t - (a.tap ?? -9), hit = early < 0.3; a.wait += dt; if (hit || a.wait > 0.26) { if (!hit && !easy) { end(a.z); return a; } const q = hit ? 1 - Math.min(0.22, Math.max(early, a.wait - dt) * 0.8) : 0.68; a.hop++; a.tap = -9; leap(a, jumpRange(a.v0, 42) * (a.hop === 2 ? 0.66 : 0.92) * q, 36, 0.62); a.out.push(q > 0.92 ? "tepat" : "lanjut"); } }
  return a;
}
export const atletikRules = {
  setup: (active, options) => { const list = schedule(options.event), scores = {}, p3 = {}; active.forEach(([id], slot) => { scores[id] = { score: 0, slot }; p3[id] = { x: laneX(slot), y: 0, z: EVENTS[list[0].ev].start, a: 0 }; }); return { scores, p3, lasts: list.reduce((n, s) => n + s.len, 0) * 1000 }; },
  over: (room, now, active) => arcadeOver(room, now, active, false),
  results: (room) => arcadeResults(room, { pick: (s) => ({ marks: Object.fromEntries(Object.keys(EVENTS).filter((e) => s[e]).map((e) => [e, s[e]])) }) }),
};
