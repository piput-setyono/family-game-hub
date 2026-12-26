import test from "node:test";
import assert from "node:assert/strict";
import { SKY, aimAt, arcadeOver, arcadeResults, balloonAt, buildSky, droneAlive, droneAt, hitWorld, skyRules, skySpec, stormAt } from "../../public/js/shared/sky.js";
import { ArcadeWorld, newFlyer, stepFlyer } from "../../public/js/core/arcade-physics.js";

test("sky: dunia sama dari seed yang sama; cincin dan bintang bebas dari pulau", () => {
  for (let seed = 1; seed < 40; seed++) { const w = buildSky(seed * 7919); assert.deepEqual(w, buildSky(seed * 7919)); assert.equal(w.islands.length, 7); assert.equal(w.rings.length, 10); assert.ok(w.stars.length >= 40, `${w.stars.length}`); for (const o of [...w.rings, ...w.stars]) { assert.equal(hitWorld({ islands: w.islands, balloons: [] }, o, 0), null); assert.ok(Math.hypot(o.x, o.z) <= SKY.RADIUS && o.y > 3 && o.y < 33); } assert.ok(balloonAt(w.balloons[0], 5).y > 5); }
});
test("sky: drone pindah tempat tiap muncul; badai bertambah; bidikan hanya ke depan", () => {
  for (let i = 0; i < SKY.DRONES; i++) for (let t = 0; t < 200; t += 7) { const d = droneAt(5, i, 0, t); assert.ok(d.y > 4 && d.y < 28 && Math.hypot(d.x, d.z) < SKY.RADIUS); } assert.notDeepEqual(droneAt(5, 0, 0, 3), droneAt(5, 0, 1, 3)); assert.equal(droneAlive({ t: 1000 }, 2000), false); assert.equal(droneAlive({ t: 1000 }, 9000), true); assert.equal(droneAlive(undefined, 0), true);
  const n = (t) => Array.from({ length: SKY.STORMS }, (_, i) => stormAt(3, i, t)).filter(Boolean).length; assert.equal(n(0), 0); assert.ok(n(5) >= 4 && n(60) > n(10) && n(180) === SKY.STORMS);
  const b = { x: 0, y: 10, z: 0, a: 0 }; assert.equal(aimAt(b, [{ x: 0, y: 10, z: -20 }]), null); assert.equal(aimAt(b, [{ x: 0, y: 10, z: 30, id: 1 }, { x: 2, y: 11, z: 15, id: 2 }]).id, 2);
});
test("sky: terbang acak lama tidak menembus pulau atau keluar batas", () => {
  const w = buildSky(99), world = new ArcadeWorld({ height: () => 0, radius: SKY.RADIUS }), b = newFlyer(0, 0, 0, 15), k = skySpec("1"); let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; let deep = 0; for (let i = 0; i < 12000; i++) { stepFlyer(b, { x: rnd() * 2 - 1, y: rnd() * 2 - 1, boost: true }, world, 1 / 60, k); const h = hitWorld(w, b, i / 60); if (h) { deep = Math.max(deep, h.over); b.x += h.nx * h.over; b.y += h.ny * h.over; b.z += h.nz * h.over; } assert.ok(Number.isFinite(b.x) && Math.hypot(b.x, b.z) < 130 && b.y > 0.9 && b.y < 36); } assert.ok(deep < 1.5);
});
test("skor dan bertahan: akhir permainan, peringkat tim, dan yang bertahan paling lama", () => {
  const race = { startAt: 0, endAt: 180000 }, on = () => true, L = (scores) => ({ live: { scores }, race }); assert.equal(arcadeOver(L({ a: {}, b: {} }), 100000, on, false), false); assert.equal(arcadeOver(L({ a: {} }), 181000, on, false), true); assert.equal(arcadeOver(L({ a: { out: 20000 }, b: {} }), 21000, on, true), false); assert.equal(arcadeOver(L({ a: { out: 20000 }, b: {} }), 23000, on, true), true); assert.equal(arcadeOver(L({ a: {} }), 23000, on, true), false); assert.equal(arcadeOver(L({ a: {}, b: {} }), 23000, (id) => id === "a", true), true);
  const players = { a: { name: "A", char: "fox" }, b: { name: "B", char: "fox" }, c: { name: "C", char: "fox" } }, t = arcadeResults({ players, race, live: { scores: { a: { score: 50, team: 0 }, b: { score: 40, team: 1 }, c: { score: 30, team: 1 } } } }); assert.deepEqual(t.map((r) => [r.uid, r.rank, r.teamScore]), [["b", 1, 70], ["c", 1, 70], ["a", 2, 50]]);
  const s = arcadeResults({ players, race, live: { scores: { a: { score: 90, out: 30000 }, b: { score: 5 }, c: { score: 10, out: 60000 } } } }, { survive: true }); assert.deepEqual(s.map((r) => r.uid), ["b", "c", "a"]); assert.equal(s[0].alive, true); assert.equal(s[1].lasted, 60000);
  const set = skyRules.setup([["a", {}], ["b", {}]], { mode: "tim", minutes: 2 }); assert.deepEqual([set.scores.a.team, set.scores.b.team, set.lasts], [0, 1, 120000]);
});
