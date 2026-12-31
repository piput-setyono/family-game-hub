import test from "node:test";
import assert from "node:assert/strict";
import { NAGA, NAGA_LEVEL, activeRoles, applyNaga, assignRoles, holders, mine, nagaPlan, stars, startNaga, totalMs } from "../../public/js/shared/naga.js";

const T = 1_000_000;
/** Memainkan ketiga misi sampai selesai dengan sejumlah pemain. */
function playAll(level, ids, roles) {
  const plan = nagaPlan(77, level), g = startNaga(roles ?? assignRoles(ids.map((id) => ({ id }))), 77, { level, clock: "jam" }, T); let now = g.startAt, guard = 0;
  const act = (a, id = ids[0]) => { now += 400; return applyNaga(g, id, a, { now, online: ids, plan }); };
  while (!g.doneAt && guard++ < 2000) {
    if (now < g.startAt) now = g.startAt;
    if (g.m === 1) act(g.hits ? { k: "tap", n: 1 } : { k: "piece", id: plan.bridge[g.i] });
    else if (g.m === 2) { const need = plan.meals[g.i].find((x) => (g.bowl?.[x.fruit] ?? 0) < x.n); act(g.feed ? { k: "tap" } : need ? { k: "fruit", f: need.fruit, d: 1 } : { k: "serve" }); }
    else if (g.land) ids.forEach((id) => act({ k: "land" }, id)); else act(g.pump ? { k: "tap", n: 2 } : { k: "lane", v: plan.sky[g.i] });
  }
  return { g, now };
}
test("naga: bisa diselesaikan 1-6 pemain di semua kesulitan; tiga waktu tercatat", () => {
  for (const level of Object.keys(NAGA_LEVEL)) for (let n = 1; n <= 6; n++) {
    const { g } = playAll(level, Array.from({ length: n }, (_, i) => `p${i}`)); assert.ok(g.doneAt, `${level} ${n}`); assert.deepEqual(Object.keys(g.splits), ["m1", "m2", "m3"]); assert.ok(totalMs(g) > 5000 && totalMs(g) < 300000);
  }
});
test("naga: isi misi sama dari seed yang sama dan hitungannya benar", () => {
  assert.deepEqual(nagaPlan(5, "sulit"), nagaPlan(5, "sulit"));
  for (let s = 1; s < 200; s++) for (const level of Object.keys(NAGA_LEVEL)) for (const x of nagaPlan(s, level).meals.flat()) { assert.ok(x.n >= 1 && x.n <= NAGA_LEVEL[level].max); if (x.text) assert.equal(eval(x.text.replace("×", "*").replace(":", "/").replace("−", "-")), x.n, x.text); }
});
test("naga: salah pilih +3 detik, ketukan balita tidak pernah menghukum, cerita tidak memakan waktu", () => {
  const plan = nagaPlan(3, "sedang"), g = startNaga({ a: "kecil", b: "tengah", c: "besar" }, 3, { level: "sedang" }, T), ctx = (now) => ({ now, online: ["a", "b", "c"], plan }), t = g.startAt;
  assert.equal(applyNaga(g, "b", { k: "piece", id: plan.bridge[0] }, ctx(T + 100)), false, "masih cerita");
  for (let i = 0; i < 50; i++) assert.equal(applyNaga(g, "a", { k: "tap", n: 9 }, ctx(t + i)), false); assert.equal(g.pen, 0);
  applyNaga(g, "b", { k: "piece", id: plan.pieces.find((p) => p !== plan.bridge[0]) }, ctx(t + 100)); assert.equal(g.pen, NAGA.PENALTY_MS); assert.equal(g.i, 0);
  assert.equal(applyNaga(g, "b", { k: "lane", v: 0 }, ctx(t + 200)), false, "aksi misi lain diabaikan"); assert.equal(applyNaga(g, "b", { k: "fruit", f: "__proto__" }, ctx(t + 200)), false);
});
test("naga: mendarat butuh semua pemain online menekan hampir bersamaan", () => {
  const plan = nagaPlan(3, "mudah"), g = { ...startNaga({ a: "kecil", b: "tengah", c: "besar" }, 3, { level: "mudah" }, T), m: 3, land: true }, t = g.startAt + 10;
  const press = (id, now, online = ["a", "b", "c"]) => applyNaga(g, id, { k: "land" }, { now, online, plan });
  press("a", t); press("b", t + 500); assert.ok(!g.doneAt); press("c", t + 9000); assert.ok(!g.doneAt, "terlalu lama"); press("a", t + 9100); press("b", t + 9200); assert.ok(g.doneAt);
  const h = { ...startNaga({ a: "kecil", b: "tengah" }, 3, { level: "mudah" }, T), m: 3, land: true }; applyNaga(h, "a", { k: "land" }, { now: t, online: ["a"], plan }); assert.ok(h.doneAt, "yang terputus tidak ditunggu");
});
test("naga: peran kosong dirangkap, juga saat ada yang terputus; kartu dibagi rata", () => {
  assert.deepEqual(assignRoles([{ id: "a", role: "kecil" }, { id: "b" }, { id: "c", role: "xx" }]), { a: "kecil", b: "tengah", c: "besar" });
  for (const online of [["a"], ["a", "b"], ["b", "c"], ["a", "b", "c", "d"]]) { const act = activeRoles({ a: "kecil", b: "kecil", c: "besar", d: "kecil" }, online); for (const r of ["kecil", "tengah", "besar"]) assert.ok(holders(act, r).length, `${online} ${r}`); }
  assert.deepEqual(mine(4, ["a", "b"], "b"), [false, true, false, true]); assert.deepEqual(mine(2, ["a"], "a"), [true, true]);
  assert.deepEqual([1, 200000, 9e6].map((ms) => stars(ms, "sedang")), [3, 2, 1]);
});
