import test from "node:test";
import assert from "node:assert/strict";
import { BAWAAN, cleanCfg, cleanUse, dayOf, extra, fresh, roll, spend, status, chipText, mmss } from "../../public/js/shared/screentime.js";
const T = new Date(2027, 0, 5, 14, 0).getTime(), MIN = 60000, C = cleanCfg({ on: true, menit: 20, kali: 2, jeda: 30, pin: "a.b" });
const run = (use, menit, t) => { for (let i = 0; i < menit * 60; i++) use = spend(C, use, 1, t + i * 1000); return use; };
test("screentime: habis sesuai lama main, lalu jeda, lalu sesi berikutnya, lalu terkunci sampai besok", () => {
  let u = run(fresh(T), 19, T); assert.deepEqual([status(C, u, T).open, status(C, u, T).left, status(C, u, T).ke], [true, 60, 1]); u = run(u, 1, T + 19 * MIN); let s = status(C, u, T + 21 * MIN); assert.deepEqual([s.open, s.why, s.sisa], [false, "jeda", 1]); assert.ok(Math.abs(s.until - (T + 50 * MIN)) < 2000);
  assert.deepEqual(spend(C, u, 1, T + 25 * MIN), u, "waktu tidak berjalan selama terkunci"); s = status(C, u, T + 51 * MIN); assert.deepEqual([s.open, s.left, s.ke, s.dari], [true, 1200, 2, 2]); u = run(u, 20, T + 51 * MIN); s = status(C, u, T + 300 * MIN); assert.deepEqual([s.open, s.why], [false, "habis"]); assert.equal(s.until, new Date(2027, 0, 6).getTime()); assert.equal(status(C, u, T + 24 * 60 * MIN).open, true);
});
test("screentime: sesi yang belum habis dilanjutkan, jeda melewati tengah malam tetap berlaku, dan jam mundur tidak memberi jatah", () => {
  const u = run(fresh(T), 7, T); assert.equal(status(C, u, T + 200 * MIN).left, 13 * 60); const late = new Date(2027, 0, 5, 23, 50).getTime(), v = { day: dayOf(late), used: 0, n: 2, end: late }; assert.equal(status(C, v, late + 15 * MIN).why, "jeda"); assert.equal(status(C, v, late + 31 * MIN).open, true); assert.deepEqual(roll(v, late - 48 * 60 * MIN), v);
});
test("screentime: tambahan waktu dari orang tua, dan simpanan rusak tidak mengunci", () => {
  let u = run(fresh(T), 20, T); u = extra(C, u, 15, T + 21 * MIN); let s = status(C, u, T + 21 * MIN); assert.deepEqual([s.open, s.left, s.ke], [true, 900, 1]); u = extra(C, u, 15, T + 21 * MIN); assert.equal(status(C, u, T + 21 * MIN).left, 1800); assert.equal(cleanUse(JSON.parse(JSON.stringify(u))).used, u.used);
  assert.deepEqual(cleanCfg({ on: true, menit: 7, kali: "x" }), { ...BAWAAN, pin: null }, "tanpa PIN tidak menyala"); assert.deepEqual(status(cleanCfg(null), cleanUse(null), T), { on: false, open: true }); assert.deepEqual(cleanUse({ used: "x", n: -4, end: NaN }), { day: 0, used: 0, n: 0, end: 0 });
});
test("lencana: menit penuh, lalu menit:detik pada lima menit terakhir", () => { assert.deepEqual([1800, 301, 300, 61, 9].map(chipText), ["30 mnt", "6 mnt", "5:00", "1:01", "0:09"]); assert.deepEqual([3600, 7265, 59].map(mmss), ["1:00:00", "2:01:05", "0:59"]); });
