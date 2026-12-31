import test from "node:test";
import assert from "node:assert/strict";
const G = "../../public/gangsing/js/", { cast, champion, lostBy, nextOf, readSeats, readWin, seatsFor, table } = await import(`${G}systems/league.js`), { FEATS, payFeats, payLeague, merge } = await import(`${G}systems/growth.js`), { cleanSave } = await import(`${G}systems/save.js`), { Round, spec } = await import(`${G}systems/battle.js`), { START_KIT, STYLES, styleOf } = await import(`${G}data/parts.js`);
test("liga: kursi 4 atau 8, pemain disebar, dan komputer sama di semua HP", () => {
  assert.deepEqual(seatsFor(["a", "b"]), ["a", "*", "b", "*"]); assert.deepEqual(seatsFor(["a", "b", "c"]), ["a", "c", "b", "*"]); const z = seatsFor(["a", "b", "c", "d", "e"]); assert.equal(z.length, 8); assert.equal(new Set([0, 2, 4, 6].map((i) => (z[i] !== "*") + (z[i + 1] !== "*"))).has(0), false); assert.equal(readSeats({ z: "a|b" }), null);
  assert.deepEqual(cast(z, 99), cast(z, 99)); const names = cast(seatsFor(["a"]), 5).filter((e) => e.bot).map((e) => e.name); assert.equal(new Set(names).size, 3); assert.equal(readWin("2|2-0"), null); assert.equal(readWin(undefined), null);
});
test("liga: bagan berjalan dari hasil sampai juara, dan yang kalah tidak bermain lagi", () => {
  const p = { t: 123456, z: seatsFor(["a", "b", "c"]).join("|"), w: {} }, z = readSeats(p), all = cast(z, p.t), T = () => table(z, all, p, "mudah"); let R = T(); assert.equal(R.length, 2); assert.equal(nextOf(R, 0).key, "0_0"); assert.equal(nextOf(R, 1).key, "0_0"); assert.equal(nextOf(R, 2).key, "0_1"); assert.equal(champion(R), null);
  p.w["0_0"] = "1|1-2"; R = T(); assert.equal(lostBy(R, 0), true); assert.equal(nextOf(R, 0), null); assert.equal(nextOf(R, 1), null, "menunggu lawan"); p.w["0_1"] = "0|2-0"; R = T(); assert.deepEqual([nextOf(R, 1).a, nextOf(R, 1).b], [1, 2]); p.w["1_0"] = "0|2-1"; R = T(); assert.equal(champion(R), 1); assert.equal(nextOf(R, 1), null);
  const solo = { t: 777, z: seatsFor(["a"]).join("|"), w: {} }, S = table(readSeats(solo), cast(readSeats(solo), 777), solo, "mudah"); assert.notEqual(S[0][1].win, null, "sesama komputer dihitung sendiri"); assert.deepEqual(S, table(readSeats(solo), cast(readSeats(solo), 777), solo, "mudah"));
});
test("pencapaian: dibayar sekali, dihitung dari simpanan lama, dan tidak hilang saat digabung", () => {
  let s = cleanSave({ win: { mudah: 9, ahli: 1 }, duel: { w: 1, l: 2 }, cup: { perunggu: 2 } }); const f = payFeats(s); assert.deepEqual(new Set(f.done), new Set(["m1", "m10", "a1", "t1", "c1"])); assert.equal(f.coin, 30 + 60 + 80 + 40 + 40); s = cleanSave(JSON.parse(JSON.stringify(f.save))); assert.deepEqual(payFeats(s).done, []); assert.deepEqual(new Set(merge(s, cleanSave(null)).feat), new Set(s.feat));
  assert.equal(cleanSave({ feat: ["m1", "m1", "palsu"] }).feat.length, 1); for (const F of Object.values(FEATS)) assert.ok(F.need > 0 && F.of(cleanSave(null)) < F.need, F.text);
});
test("liga: hadiah juara sekali sehari dan sekali per turnamen", () => {
  const s = cleanSave(null), a = payLeague(s, "x1", 20270101); assert.deepEqual([a.coin, a.gem, a.save.liga.n], [60, 2, 1]); assert.equal(payLeague(a.save, "x1", 20270101).coin, 0); const b = payLeague(a.save, "x2", 20270101); assert.deepEqual([b.coin, b.save.liga.n], [0, 2]); assert.equal(payLeague(cleanSave(JSON.parse(JSON.stringify(b.save))), "x3", 20270102).coin, 60);
});
test("gaya bertarung mengikuti Kaki, dan ronde yang sama tetap sama", () => {
  assert.equal(new Set(["kilat", "penjaga", "luncur", "lentur"].map((foot) => styleOf({ ...START_KIT, foot }))).size, Object.keys(STYLES).length); const play = (foot, lv) => { const R = new Round([{ spec: spec({ ...START_KIT, foot }), bot: lv }, { spec: spec(START_KIT), bot: lv }], 5); while (!R.over) R.step(); return JSON.stringify([R.n, R.over]); }; for (const f of ["kilat", "penjaga", "luncur", "lentur"]) assert.equal(play(f, "sedang"), play(f, "sedang"));
});
