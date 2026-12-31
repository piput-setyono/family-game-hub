import test from "node:test";
import assert from "node:assert/strict";
import { KINDS, LANES, LEVELS, ROAD, bump, carSpec, carsAt, drive, itemsAt, newCar, pack, roadStart, touching, trafficRules, unpack } from "../../public/js/shared/traffic.js";
const DT = 1 / 60;
test("jalan raya: posisi yang dilipat selalu dalam batas database dan terbuka kembali dengan tepat", () => {
  let prev = null; for (let z = -8; z < 6300; z += 0.45) { const q = pack({ x: 1, y: 0, z, a: 0, v: 27 }), w = { ...q, y: Math.round(q.y * 100) / 100, z: Math.round(q.z * 100) / 100 }; assert.ok(Math.abs(w.z) <= 400 && w.y <= 200 && w.y > -60, `${z}`); assert.ok(Math.abs(unpack(w).z - z) < 0.75, `${z} -> ${unpack(w).z}`); if (prev) assert.ok(Math.hypot(w.z - prev.z, w.y - prev.y) < 0.6); prev = w; }
});
test("jalan raya: empat jalur, dua arah, dan celah selalu ada di sisi sendiri", () => {
  for (const level of Object.keys(LEVELS)) for (const seed of [3, 88, 9001]) {
    const seen = new Set(); for (let t = 0; t < 90; t += 3) {
      const z = t * 18, now = carsAt(seed, level, z - 20, z + 150, t), later = new Map(carsAt(seed, level, z - 60, z + 190, t + 1).map((c) => [c.id, c])); for (const c of now) { seen.add(c.lane); const d = later.get(c.id).z - c.z; assert.ok(c.own ? d > 5 : d < -5, "arah jalur"); assert.equal(c.x, LANES[c.lane]); }
      const L = (i) => now.filter((c) => c.lane === i); for (const a of L(0)) for (const b of L(1)) assert.ok(Math.abs(a.z - b.z) - (KINDS[a.kind].len + KINDS[b.kind].len) / 2 > 4.5, "tidak pernah berjejer menutup jalan"); }
    assert.equal(seen.size, 4); const start = carsAt(seed, level, -20, 40, 0); assert.ok(!start.some((c) => c.own), "tempat mulai kosong"); }
});
/** Pengemudi uji yang sederhana: pindah jalur bila di depannya ada kendaraan. */
function trip(level, seed, length, bot = true) {
  const b = newCar(1.7, 2), S = carSpec("0", level); let t = 0, hits = 0, safe = 0; while (b.z < length && t < 400) { t += DT; safe = Math.max(0, safe - DT); let steer = 0, brake = false; if (bot) { const ahead = (x, d) => carsAt(seed, level, b.z - 6, b.z + d, t).find((c) => c.x === x), mine = LANES[0] - b.x < b.x - LANES[1] ? 0 : 1, other = 1 - mine; let goal = mine; if (ahead(LANES[mine], Math.max(24, S.cruise * 1.5))) { if (!ahead(LANES[other], 12)) goal = other; else brake = !!ahead(LANES[mine], S.cruise > 22 ? 17 : 10); } const d = LANES[goal] - b.x; steer = Math.abs(d) > 0.5 ? (d > 0 ? -1 : 1) : 0; } drive(b, { steer, brake, go: true }, S, DT); const h = carsAt(seed, level, b.z - 9, b.z + 9, t).find((c) => touching(b, c)); if (h && !safe) { hits++; bump(b, h); safe = ROAD.SAFE; } } return { t, hits };
}
test("jalan raya: semua tingkat bisa diselesaikan di sisi sendiri; diam saja pun tetap sampai finis", () => {
  for (const level of Object.keys(LEVELS)) for (const seed of [5, 71, 4242]) { const r = trip(level, seed, 1000), idle = trip(level, seed, 1000, false); if (process.env.LIHAT) console.log(level, seed, r, idle); assert.ok(r.t < 110 && r.hits <= (level === "ahli" ? 4 : 2), `${level} ${seed} ${JSON.stringify(r)}`); assert.ok(idle.t < 200 && (level === "ahli" || idle.t > r.t), "yang tidak menghindar tetap sampai, tetapi lebih lambat"); }
});
test("jalan raya: belok, tepi jalan, dan benda", () => {
  const S = carSpec("0", "mudah"), b = newCar(1.7, 0); for (let i = 0; i < 90; i++) drive(b, { steer: 1, go: true }, S, DT); assert.ok(b.x < 0, "kanan = jalur berlawanan"); for (let i = 0; i < 400; i++) drive(b, { steer: 1, go: true }, S, DT); assert.ok(b.x >= -ROAD.EDGE && b.v < S.cruise * 0.7, "tepi jalan memperlambat"); for (let i = 0; i < 200; i++) drive(b, { steer: 0, go: true }, S, DT); assert.ok(LANES.some((x) => Math.abs(x - b.x) < 0.2), "kembali ke tengah jalur");
  const a = itemsAt(9, 0, 3000, true), n = (t) => a.filter((i) => i.type === t).length; assert.ok(n("koin") > 150 && n("turbo") > 5 && n("hati") > 1); assert.equal(itemsAt(9, 0, 3000, false).some((i) => i.type === "hati"), false); assert.equal(new Set(a.map((i) => i.id)).size, a.length); assert.equal(new Set(Array.from({ length: 6 }, (_, i) => JSON.stringify(roadStart(i)))).size, 6);
});
test("jalan raya: hasil lomba dan kejar jarak", () => {
  const players = { a: { name: "A", char: "fox" }, b: { name: "B", char: "fox" } }, on = () => true, room = { players, race: { startAt: 0, endAt: 420000 }, options: { mode: "lomba", level: "mudah", length: 1000 }, live: { scores: { a: { far: 500 }, b: { fin: 70000, far: 1000 } } } }, r = trafficRules.results(room); assert.deepEqual(r.map((x) => [x.uid, x.gates]), [["b", 100], ["a", 50]]); assert.equal(trafficRules.record(room, r).key, "mudah-1000"); assert.equal(trafficRules.over(room, 90000, on), false); assert.equal(trafficRules.over(room, 116000, on), true);
  const c = { players, race: { startAt: 0, endAt: 120000 }, options: { mode: "jarak" }, live: { scores: { a: { score: 900, far: 800, out: 60000 }, b: { score: 700, far: 700 } } } }; assert.equal(trafficRules.over(c, 80000, on), false, "yang masih hidup boleh terus mengejar"); assert.equal(trafficRules.over(c, 121300, on), true); assert.equal(trafficRules.results(c)[0].uid, "a"); assert.equal(trafficRules.record(c, []), null);
});
