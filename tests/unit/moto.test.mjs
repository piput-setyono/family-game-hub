import test from "node:test";
import assert from "node:assert/strict";
import { ASSIST, MOTO, TRACKS, VEHICLE_MOTO, advance, assistInput, distance, fence, gridSpot, motoSpec, raceOver, raceResults, motoTrack, newProgress, onRoadFactor, standings, unstick } from "../../public/js/shared/moto.js";
import { ArcadeWorld, newVehicle, stepVehicle } from "../../public/js/core/arcade-physics.js";

const DT = 1 / 60;
/** Menjalankan motor dengan bantuan, lewat fisika dan aturan yang sama dengan permainan. */
function drive(id, laps, level, slot = 0, inp = { steer: 0, gas: false, brake: false }) {
  const t = motoTrack(id), g = gridSpot(t, slot), b = newVehicle(g.x, g.z, g.a, g.y), w = new ArcadeWorld({ height: (x, z) => t.height(x, z), boxes: t.ramps }), pr = newProgress(g.s); let time = 0, air = 0, hits = 0, off = 0, top = 0; const lapT = [];
  while (pr.n < laps * MOTO.GATES && time < (TRACKS[id].km ? 1500 : 420)) {
    const q0 = t.near(b.x, b.z), k = { ...VEHICLE_MOTO, top: VEHICLE_MOTO.top * onRoadFactor(t, q0) }; stepVehicle(b, assistInput(t, b, inp, level, slot % 2 ? -1 : 1), w, DT, k); const f = fence(t, b); hits += f.hit; off += Math.abs(f.q.d) > t.half; time += DT; if (!b.onGround) air += DT; top = Math.max(top, b.v); const e = advance(t, pr, f.q.s, time); if (e?.lap) lapT.push(time);
  } return { time, air, hits, off: off * DT, lapT, top, t };
}
test("trek: tertutup rapi, ruas berbeda tidak berdekatan, dan ada tanjakan", () => {
  for (const id of Object.keys(TRACKS)) {
    const t = motoTrack(id); assert.ok(t.length > 300 && t.length < (TRACKS[id].km ?? 1.4) * 1010, `${id} ${t.length}`); let near = Infinity; const jump = TRACKS[id].km ? 7 : 2; for (let i = 0; i < t.n; i += jump) for (let j = i + 1; j < t.n; j += jump) { const gap = Math.min(j - i, t.n - j + i) * t.step; if (gap > 45) near = Math.min(near, Math.hypot(t.p[i].x - t.p[j].x, t.p[i].z - t.p[j].z)); }
    assert.ok(near > 2 * t.limit, `${id}: ruas berjarak ${near.toFixed(1)}`); const ys = t.p.map((p) => p.y); assert.ok(Math.max(...ys) - Math.min(...ys) > 4.5); assert.ok(Math.max(...t.p.map((p) => Math.abs(p.k))) < 0.16, `${id} tikungan ${Math.max(...t.p.map((p) => Math.abs(p.k)))}`);
    if (TRACKS[id].km) assert.ok(t.ramps.length >= TRACKS[id].ramps * 0.75 && t.boosts.length >= TRACKS[id].boosts * 0.75 && t.p.every((p) => Math.abs(p.x) < 385 && Math.abs(p.z) < 385), id); else { assert.equal(t.ramps.length, TRACKS[id].ramps); assert.equal(t.boosts.length, TRACKS[id].boosts); }
    for (let i = 0; i < 200; i++) { const s = (i / 200) * t.length, p = t.at(s, 3), q = t.near(p.x, p.z); assert.ok(Math.min(Math.abs(q.s - s), t.length - Math.abs(q.s - s)) < 2 && Math.abs(q.d - 3) < 0.6, `${id} ${s} ${JSON.stringify(q)}`); assert.ok(Math.abs(t.height(p.x, p.z) - p.y) < 0.5); }
  }
});
test("balapan: bantuan penuh menyelesaikan semua trek, benar-benar melompat, dan lajunya masuk akal", () => {
  for (const id of Object.keys(TRACKS)) for (const slot of [0, 5]) { const r = drive(id, 2, "penuh", slot); assert.equal(r.lapT.length, 2, `${id} tidak selesai`); const lap = r.lapT[1] - r.lapT[0]; assert.ok(lap > r.t.length / 26 && lap < r.t.length / 9, `${id} putaran ${lap}`); assert.ok(r.air > 1, `${id} udara ${r.air}`); assert.ok(r.hits <= (TRACKS[id].km ? 12 : 3), `${id} pagar ${r.hits}`); assert.ok(r.top > 15); }
});
test("bantuan ringan: menahan gas saja sudah bisa berkeliling; tanpa bantuan tidak", () => {
  const gas = { steer: 0, gas: true, brake: false }; assert.ok(drive("hijau", 1, "ringan", 0, gas).time < 90); assert.equal(assistInput(motoTrack("hijau"), newVehicle(), gas, "tanpa"), gas); assert.equal(Object.keys(ASSIST).length, 3);
});
test("gerbang: harus berurutan; mundur atau berpindah jauh tidak dihitung", () => {
  const t = motoTrack("hijau"), gap = t.length / MOTO.GATES, pr = newProgress(t.length - 5); assert.equal(advance(t, pr, 2, 0), null, "melewati garis mulai pertama kali belum satu putaran");
  assert.equal(advance(t, pr, gap * 3, 0), null, "teleport"); pr.s = gap - 1; assert.equal(advance(t, pr, gap + 1, 0).n, 1); pr.s = gap + 1; advance(t, pr, gap - 1, 0); assert.equal(advance(t, pr, gap + 1, 0), null, "gerbang sama tidak dihitung dua kali");
  for (let s = gap; s < t.length + 3; s += 2) advance(t, pr, s % t.length, 0); assert.equal(pr.n, MOTO.GATES);
  assert.ok(distance(t, 0, t.length - 5) < 0); assert.ok(distance(t, 3, gap * 3.5) > distance(t, 3, gap * 3.1)); assert.ok(distance(t, 8, 10) > distance(t, 7, gap * 7.9));
});
test("hasil: finis lebih dulu menang; yang belum finis diurutkan menurut jarak", () => {
  assert.deepEqual(standings([{ id: "a", dist: 90 }, { id: "b", dist: 10, fin: 50 }, { id: "c", dist: 95 }]).map((r) => r.id), ["b", "c", "a"]);
  const t = motoTrack("hijau"), P = { a: { name: "A", char: "fox", look: "00000000" }, b: { name: "B", char: "fox" } }, r = raceResults({ ...P }, { a: { n: 5, s: 1 }, b: { n: 16, s: 1, fin: 61000, lap: 29000 }, hilang: { n: 9 } }, t, 2, 1000); assert.deepEqual(r.map((x) => x.uid), ["b", "a"]); assert.equal(r[0].ms, 60000); assert.equal(r[0].score, 100); assert.ok(r[1].score < 30 && !("ms" in r[1])); assert.ok(!JSON.stringify(r).includes("null"));
});
test("akhir balapan: semua finis, sisa 45 detik, atau waktu maksimum; yang terputus tidak ditunggu", () => {
  const race = { startAt: 0, endAt: 200000 }, L = (scores) => ({ scores }), all = () => true; assert.equal(raceOver(L({ a: { fin: 1000 }, b: {} }), race, 30000, all), false); assert.equal(raceOver(L({ a: { fin: 1000 }, b: {} }), race, 46001, all), true); assert.equal(raceOver(L({ a: { fin: 1000 }, b: {} }), race, 6000, (id) => id === "a"), true); assert.equal(raceOver(L({ a: { fin: 1000 } }), race, 2000, all), false); assert.equal(raceOver(L({ a: {} }), race, 200000, all), true);
});

test("tipe motor: terasa beda tetapi adil; pilihan asing memakai bawaan", () => {
  const time = (ride) => ["hijau", "gurun", "permen"].reduce((sum, id) => { const t = motoTrack(id), g = gridSpot(t, 0), b = newVehicle(g.x, g.z, g.a, g.y), w = new ArcadeWorld({ height: (x, z) => t.height(x, z), boxes: t.ramps }), pr = newProgress(g.s), k = motoSpec(ride), top = k.top; let n = 0; while (pr.n < 2 * MOTO.GATES && n < 20000) { k.top = top * onRoadFactor(t, t.near(b.x, b.z), k.rough); stepVehicle(b, assistInput(t, b, { steer: 0, gas: false, brake: false }, "penuh"), w, DT, k); advance(t, pr, fence(t, b).q.s, 0); n++; } return sum + n * DT; }, 0);
  const t = [0, 1, 2].map(time); assert.ok(Math.max(...t) / Math.min(...t) < 1.05, t.join()); assert.deepEqual(motoSpec("99"), motoSpec("0")); assert.deepEqual(motoSpec(undefined), motoSpec("0"));
});
test("motor tidak pernah tersangkut: menabrak pagar tegak lurus atau masuk papan miring dari arah salah tetap bisa jalan lagi", () => {
  for (const id of Object.keys(TRACKS)) {
    const t = motoTrack(id), w = new ArcadeWorld({ height: (x, z) => t.height(x, z), boxes: t.ramps }), cases = [];
    for (let s = 5; s < t.length; s += 17) for (const side of [1, -1]) cases.push([s, side * (t.limit - 2), Math.PI / 2 * side]); for (const r of t.ramps) cases.push([r.s + 5, 0, Math.PI], [r.s + 4, 3, Math.PI]);
    for (const [s, d, turn] of cases) for (const steer of [0, 1, -1]) { const p = t.at(s, d), b = newVehicle(p.x, p.z, p.a + turn, p.y); let stop = 0, worst = 0, q = t.near(b.x, b.z); for (let i = 0; i < 360; i++) { stepVehicle(b, { steer, gas: true, brake: false }, w, DT, motoSpec("0")); q = fence(t, b).q; unstick(t, b, true, q, DT); stop = Math.hypot(b.vx, b.vz) < 1 && i > 20 ? stop + DT : 0; worst = Math.max(worst, stop); } assert.ok(worst < 1.6, `${id} s=${s} d=${d} steer=${steer}: diam ${worst.toFixed(1)} dtk`); }
  }
});
