import test from "node:test";
import assert from "node:assert/strict";
import { care, careNow, cleanCare, expBonus, fruitsNow, healthOf, isFavorite, pickFruit, tire, wants } from "../../public/monster/js/systems/care.js";
import { ACTS, FLOOR, FOODS, FRUIT_EVERY, FRUIT_SPOTS, NEEDS } from "../../public/monster/js/data/care.js";
import { Bath } from "../../public/monster/js/systems/bath.js";
import { newMonster } from "../../public/monster/js/systems/monster.js";
import { decode, encode, startSave } from "../../public/monster/js/systems/save.js";
import { AREAS, EDGE, PAD, buildIsland } from "../../public/monster/js/data/island.js";
const T = 1.8e12, H = 3600000, fox = () => newMonster("flare_fox", { now: T });
test("rawat: turun perlahan, paling lama 12 jam sekali buka, dan setelah 3 hari tidak ada nilai di bawah 20", () => {
  const m = fox(), one = careNow(m, T + H); assert.equal(one.h, 78); const long = careNow(m, T + 72 * H); assert.deepEqual(careNow(m, T + 12 * H), { ...long, at: T + 12 * H }); let q = m; for (let i = 1; i <= 30; i++) q = tire(q, T + i * 72 * H); for (const k of Object.keys(NEEDS)) { assert.ok(long[k] >= FLOOR, k); assert.ok(careNow(q, T + 1e10)[k] >= FLOOR, k); }
  assert.equal(careNow(m, T - 5 * H).h, 85, "jam HP mundur"); assert.ok(expBonus(careNow(q, T + 1e10)) >= 1, "monster lapar tidak dihukum");
});
test("rawat: tiap aktivitas mengisi kebutuhannya; saat penuh tidak menambah bond dan EXP", () => {
  let m = { ...fox(), care: { h: 30, j: 30, e: 30, c: 30, at: T } }; for (const k of ["feed", "play", "rest", "bath"]) { const r = care(m, k, T); assert.ok(r.add > 0 && r.exp > 0 && r.bond > 0, k); assert.ok(careNow(r.m, T)[ACTS[k].need] > 30); }
  const full = { ...m, care: { h: 100, j: 100, e: 100, c: 100, at: T } }, r = care(full, "feed", T, { food: "beri" }); assert.deepEqual([r.add, r.bond, r.exp], [0, 0, 0]); assert.equal(isFavorite(m, "beri"), true); assert.ok(care(m, "feed", T, { food: "beri" }).add > care(m, "feed", T, { food: "apel" }).add);
  const p = care(m, "pet", T); assert.equal(p.bond, 1); assert.equal(care(p.m, "pet", T + 1000).bond, 0, "elus beruntun"); assert.equal(care(p.m, "pet", T + 400000).bond, 1); assert.equal(wants(careNow(m, T)) !== null, true); assert.equal(wants(careNow(full, T)), null); assert.equal(healthOf(careNow(full, T)), 100);
  for (let i = 0; i < 400; i++) m = care({ ...m, care: { h: 20, j: 20, e: 20, c: 20, at: T } }, "play", T).m; assert.equal(m.bond, 100);
});
test("rawat: simpanan lama tanpa data perawatan tetap terbaca; nilai rusak dibatasi", () => {
  const s = startSave({ sp: "flare_fox", name: "Api", now: T }); assert.deepEqual(decode(encode(s)), s); const old = structuredClone(s); delete old.main.care; delete old.main.pet; delete old.prog.fruit; const d = decode(encode(old)); assert.equal(d.main.care.h, 85); assert.deepEqual(cleanCare({ h: 900, j: -4, e: "x", at: 5 }), { h: 100, j: 0, e: 85, c: 85, p: 100, at: 5 }); assert.equal(decode(encode({ ...s, inv: { apel: 500 } })).inv.apel, 20);
});
test("buah: bisa dicapai, tidak bisa dipetik dua kali, dan tumbuh lagi", () => {
  const land = buildIsland(); for (const [x, z] of FRUIT_SPOTS) { assert.ok(Math.hypot(x, z) < EDGE - 4); assert.ok(AREAS.every((s) => Math.hypot(s.x - x, s.z - z) > PAD)); assert.ok(land.posts.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + 0.2), `${x},${z}`); }
  const a = fruitsNow(undefined, T); assert.equal(a.list.length, 8); assert.ok(a.list.every((f) => FOODS[f.food])); const st = pickFruit(pickFruit(undefined, 3, T), 5, T); assert.equal(fruitsNow(st, T).list.length, 6); assert.equal(fruitsNow(st, T + FRUIT_EVERY).list.length, 8); const seen = new Set(); for (let i = 0; i < 20; i++) fruitsNow(undefined, T + i * FRUIT_EVERY).list.forEach((f) => seen.add(f.food)); assert.equal(seen.size, 3);
});
test("mandi: gosokan di luar badan tidak dihitung, sentuhan sebentar tidak selesai, dan harus disabuni lalu dibilas", () => {
  const b = new Bath(3), spots = [{ x: 0, y: 0 }, { x: 200, y: 0 }, null].map((s, i) => s ?? { x: 400, y: i }); assert.equal(b.rub({ x: 900, y: 900 }, 500, spots, 40).hit.length, 0); b.rub({ x: 0, y: 0 }, 9999, spots, 40); assert.ok(b.total < 0.08, "satu usapan panjang"); let n = 0; const all = () => { for (const s of spots) b.rub(s, 20, spots, 40); n += 60; };
  while (b.phase === "sabun") all(); assert.ok(n >= 3 * 120, String(n)); assert.equal(b.part, 0); while (b.phase === "bilas") all(); assert.equal(b.phase, "selesai"); assert.equal(b.total, 1); const m = { ...fox(), care: { h: 50, j: 50, e: 50, c: 20, at: T } }; assert.equal(care(m, "bath", T).m.care.c, 100); assert.equal(care(m, "bath", T, { part: 0.3 }).m.care.c, 50);
});
