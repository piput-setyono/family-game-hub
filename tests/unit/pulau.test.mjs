import test from "node:test";
import assert from "node:assert/strict";
import { ArcadeWorld, newRunner, stepRunner } from "../../public/js/core/arcade-physics.js";
import { AREAS, DOCK, EDGE, PAD, PATHS, SEA, START, areaAt, buildIsland, height } from "../../public/monster/js/data/island.js";
import { FpsLog } from "../../public/monster/js/fps-log.js";
const land = buildIsland(), world = () => new ArcadeWorld({ height, boxes: land.boxes, posts: land.posts, radius: EDGE + 1 });
test("pulau: tujuh area terpisah, datar, dan bebas tanaman; pulau selalu sama", () => {
  assert.equal(new Set(AREAS.map((s) => s.id)).size, 7); for (const s of AREAS) { for (let i = 0; i < 12; i++) assert.ok(Math.abs(height(s.x + Math.sin(i) * PAD, s.z + Math.cos(i) * PAD)) < 0.12, s.id); for (const t of AREAS) if (t !== s) assert.ok(Math.hypot(s.x - t.x, s.z - t.z) > PAD * 2 + 1, `${s.id}-${t.id}`); assert.equal(areaAt(s.x, s.z), s); for (const p of land.plants) assert.ok(Math.hypot(p.x - s.x, p.z - s.z) > PAD); }
  assert.deepEqual(buildIsland().plants, land.plants); assert.equal(areaAt(0, 0), null); assert.ok(height(0, EDGE + 5) < SEA);
});
test("pulau: semua area bisa dicapai dengan berjalan dari dermaga lewat alun-alun", () => {
  for (const s of AREAS) {
    const w = world(), b = newRunner(START.x, START.z, START.a); b.y = w.ground(b.x, b.z).y; let left = 60 * 30;
    for (const [tx, tz] of [[0, 0], [s.x, s.z]]) while (left-- > 0 && Math.hypot(tx - b.x, tz - b.z) > (tx || tz ? PAD : 1.5)) { const d = Math.hypot(tx - b.x, tz - b.z); stepRunner(b, { x: (tx - b.x) / d, z: (tz - b.z) / d }, w, 1 / 60); }
    assert.equal(areaAt(b.x, b.z)?.id, s.id, `${s.name} tidak tercapai`);
  }
});
test("pulau: pemain tidak bisa keluar pulau dan dermaga bisa dipijak", () => {
  for (let k = 0; k < 16; k++) { const w = world(), b = newRunner(0, 0, 0), t = (k / 16) * 6.283; for (let i = 0; i < 60 * 14; i++) stepRunner(b, { x: Math.sin(t), z: Math.cos(t) }, w, 1 / 60); assert.ok(Math.hypot(b.x, b.z) <= EDGE + 1.01); assert.ok(b.y > SEA - 1.2, `tenggelam ${b.y}`); }
  assert.ok(world().ground(0, DOCK.z + 5).y > 0);
});
test("kelancaran: rata-rata, terendah, dan porsi di bawah 30 FPS", () => { const l = new FpsLog(); assert.equal(l.report(), null); for (const f of [5, 5, 5, 5, 60, 60, 20, 60]) l.add(f); assert.deepEqual(l.report(), { minutes: "0,1", average: 50, lowest: 20, under: 25 }); });
test("pulau: jalan setapak menghubungkan alun-alun dengan semua area dan tidak tertutup tanaman", () => { for (const p of PATHS) for (let r = p.from; r < p.to; r += 0.5) for (const q of land.plants.filter((x) => ["palem", "pohon", "batu"].includes(x.kind))) assert.ok(Math.hypot(q.x - p.x * r, q.z - p.z * r) > p.half); });
