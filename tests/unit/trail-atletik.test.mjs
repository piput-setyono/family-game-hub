import test from "node:test";
import assert from "node:assert/strict";
import { TRAIL, TRAIL_TRACKS, groundAt, newRider, stepTrail, trailCourse, trailStart, trailTrack } from "../../public/js/shared/trail.js";
import { ATL, EVENTS, atletikRules, better, eventPoints, isRun, newAthlete, schedule, slotAt, stepAthlete } from "../../public/js/shared/atletik.js";
import { MOTO, advance, newProgress } from "../../public/js/shared/moto.js";
const DT = 1 / 60, LEVELS = ["mudah", "sedang", "sulit", "ahli"];
function ride(id, level, turbo, press = () => ({})) {
  const C = trailCourse(id, level), T = C.track, q = trailStart(T, 1), b = newRider(q.s, q.lane), pr = newProgress(q.s), n = {}; let t = 0, air = 0, high = 0; while (pr.n < MOTO.GATES && t < (TRAIL_TRACKS[id].km ? 1200 : 300)) { t += DT; stepTrail(b, { gas: true, turbo: turbo(b), ...press(b, C) }, C, DT); for (const e of b.ev) n[e] = (n[e] ?? 0) + 1; if (!b.onGround) air += DT; high = Math.max(high, b.y - groundAt(C, b.s, b.lane)); advance(T, pr, b.s % T.length); assert.ok(b.y >= -0.01 && b.y < 9 && b.v <= TRAIL.TURBO * 1.1); } return { t, n, air, high, T };
}
test("motocross: delapan sirkuit dengan panjang berbeda, dalam batas database, dan rapi", () => {
  const len = Object.keys(TRAIL_TRACKS).map((id) => { const t = trailTrack(id); for (const p of t.p) assert.ok(Math.abs(p.x) < 385 && Math.abs(p.z) < 385, id); assert.ok(Math.max(...t.p.map((p) => Math.abs(p.k))) < (TRAIL_TRACKS[id].km ? 0.1 : 0.05)); for (const level of LEVELS) { const C = trailCourse(id, level); assert.ok(C.list.length >= 6); C.list.reduce((a, f) => { assert.ok(f.s >= a && f.s + f.len < t.length - 20); return f.s + f.len + 6; }, 30); } return t.length; }); assert.ok(len.every((l, i) => !i || l > len[i - 1] + 100) && len[0] < 450 && len.at(-1) > 1300, len.join());
});
test("motocross: menahan gas saja selalu sampai; turbo yang diatur lebih cepat, turbo terus-menerus membuat mogok", () => {
  for (const id of Object.keys(TRAIL_TRACKS)) for (const level of TRAIL_TRACKS[id].km > 2 ? ["sedang"] : LEVELS) { const gas = ride(id, level, () => false), wise = ride(id, level, (b) => b.temp < 0.8), wild = ride(id, level, () => true); assert.ok(gas.t < gas.T.length / 9, `${id} ${level} ${gas.t}`); assert.ok(wise.t < gas.t * (level === "ahli" ? 1.1 : 0.9) && !wise.n.hot); assert.ok(wild.n.hot >= 1 && wild.t > wise.t * 0.99, `${id} ${level} ${wild.t} ${wise.t}`); assert.ok(wise.air > 1 && wise.high > 0.4, `${id} ${level} lompat ${wise.air} ${wise.high}`); }
});
test("motocross: moncong terlalu miring saat mendarat membuat jatuh, tetapi motor selalu bangun lagi", () => { const r = ride("gurun", "sulit", (b) => b.temp < 0.8, () => ({ nose: 1 })); assert.ok(r.n.fall >= 1 && r.t < 120, JSON.stringify(r.n)); const easy = ride("gurun", "mudah", (b) => b.temp < 0.8, () => ({ nose: 0 })); assert.ok(!easy.n.fall); });

/** Atlet uji: mengetuk bergantian `rate` kali per detik dan melepas tombol pada sudut `deg`. */
function compete(ev, level, rate, deg = 45) {
  const slot = schedule(ev)[0], a = newAthlete(slot); let next = 0, foot = 0; for (let t = 0; t < slot.len; t += DT) { const i = {}; if (rate && t > ATL.READY && t >= next) { next = t + 1 / rate; foot ^= 1; i[foot ? "left" : "right"] = true; } if (ev === "gawang") i.press = ATL.HURDLES.some((h) => h > a.z && h - a.z < a.v * 0.3) && !a.y; else if (!isRun(ev)) { const wait = (deg - 22) / 62; if (a.phase === "lari" && a.z > -a.v * wait - 0.35) i.press = i.hold = true; if (a.phase === "ancang") i.hold = a.hold < wait; if (a.phase === "terbang" && a.time - a.air < 0.05) i.press = true; } stepAthlete(a, i, t, DT, level); } return a;
}
test("atletik: semua cabang bisa diselesaikan; makin cepat mengetuk makin baik", () => {
  for (const ev of Object.keys(EVENTS)) for (const level of LEVELS) { const slow = compete(ev, level, 2.5), mid = compete(ev, level, 5), fast = compete(ev, level, 8); for (const a of [slow, mid, fast]) assert.ok(a.mark > 0, `${ev} ${level}`); assert.ok(better(ev, fast.mark, mid.mark) && better(ev, mid.mark, slow.mark), `${ev} ${level} ${slow.mark} ${mid.mark} ${fast.mark}`); assert.ok(eventPoints(ev, slow.mark) >= 25 && eventPoints(ev, fast.mark) <= 110); }
});
test("atletik: sudut 45 terbaik, melewati papan gagal, dan di tingkat mudah anak yang diam pun mendapat hasil", () => {
  for (const ev of ["jauh", "lembing"]) { const best = compete(ev, "sedang", 6, 45).mark; assert.ok(best > compete(ev, "sedang", 6, 26).mark && best > compete(ev, "sedang", 6, 72).mark); } const over = newAthlete({ ev: "jauh" }); for (let t = 3; t < 12; t += DT) stepAthlete(over, { left: Math.floor(t * 6) % 2 === 0, right: Math.floor(t * 6) % 2 === 1 }, t, DT, "sedang"); assert.ok(over.foul && over.over); for (const ev of ["jauh", "jangkit", "lembing"]) assert.ok(compete(ev, "mudah", 0, 45).mark > 0, ev);
  const slip = compete("gawang", "sedang", 5), a = newAthlete({ ev: "gawang" }); let f = 0; for (let t = 3; t < 29 && !a.mark; t += DT) stepAthlete(a, { [(f = (f + 1) % 24) === 0 ? "left" : f === 12 ? "right" : "x"]: true }, t, DT, "sedang"); assert.ok(a.knocked.length > 5 && (!a.mark || a.mark > slip.mark + 2), "menabrak gawang memperlambat");
});
test("atletik: jadwal berurutan tanpa celah, pancalomba memuat semua cabang, dan juara menurut jumlah nilai", () => {
  for (const e of ["panca", ...Object.keys(EVENTS)]) { const s = schedule(e); s.reduce((t, x) => { assert.equal(x.t0, t); return t + x.len; }, 0); assert.equal(slotAt(s, s[1].t0 + 0.1), s[1]); assert.equal(slotAt(s, 9999), null); } assert.equal(new Set(schedule("panca").map((s) => s.ev)).size, 5);
  const set = atletikRules.setup([["a", {}], ["b", {}]], { event: "panca" }, 1); assert.ok(set.lasts > 100000 && set.lasts < 200000); const r = atletikRules.results({ players: { a: { name: "A", char: "fox" }, b: { name: "B", char: "fox" } }, race: { startAt: 0, endAt: 9 }, options: {}, live: { scores: { a: { score: 90, jauh: 7.1 }, b: { score: 120, lari: 12 } } } }); assert.equal(r[0].uid, "b"); assert.deepEqual(r[1].marks, { jauh: 7.1 });
});
