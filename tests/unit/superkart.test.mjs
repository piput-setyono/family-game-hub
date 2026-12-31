import test from "node:test";
import assert from "node:assert/strict";
import { EFFECT, KART_TRACKS, drift, kartSpec, kartTrack, rollItem, rollerAt } from "../../public/js/shared/superkart.js";
import { MOTO, advance, assistInput, fence, gridSpot, newProgress, onRoadFactor, unstick } from "../../public/js/shared/moto.js";
import { ArcadeWorld, newVehicle, stepVehicle } from "../../public/js/core/arcade-physics.js";
const DT = 1 / 60, IDS = Object.keys(KART_TRACKS);

test("super kart: semua trek rapi, ruas berjauhan, dan bisa diselesaikan dengan bantuan penuh", () => {
  for (const id of IDS) {
    const t = kartTrack(id); let near = Infinity; const jump = KART_TRACKS[id].km ? 7 : 2; for (let i = 0; i < t.n; i += jump) for (let j = i + 1; j < t.n; j += jump) { const gap = Math.min(j - i, t.n - j + i) * t.step; if (gap > 48) near = Math.min(near, Math.hypot(t.p[i].x - t.p[j].x, t.p[i].z - t.p[j].z)); } assert.ok(near > 2 * t.limit, `${id} ruas ${near.toFixed(1)}`); assert.ok(KART_TRACKS[id].km ? t.boxes.length >= 15 : t.boxes.length === 12, id); assert.ok(t.rollers.length >= 2);
    for (const ride of KART_TRACKS[id].km > 2 ? ["0"] : ["0", "1", "2"]) { const g = gridSpot(t, 1), b = newVehicle(g.x, g.z, g.a, g.y), w = new ArcadeWorld({ height: (x, z) => t.height(x, z), boxes: t.ramps }), pr = newProgress(g.s), k = kartSpec(ride), top = k.top; let n = 0, q = t.near(b.x, b.z); while (pr.n < 2 * MOTO.GATES && n < (KART_TRACKS[id].km ? 150000 : 14000)) { k.top = top * onRoadFactor(t, q, k.rough); stepVehicle(b, assistInput(t, b, { steer: 0, gas: false, brake: false }, "penuh"), w, DT, k); q = fence(t, b).q; unstick(t, b, true, q, DT); advance(t, pr, q.s, 0); n++; } assert.equal(pr.n, 16, `${id} ${ride}`); assert.ok(n * DT > t.length / 12 && n * DT < t.length / 4.5, `${id} ${n * DT}`); }
  }
});
test("super kart: jalan pintas bisa dilalui, lebih cepat, dan semua gerbang tetap terhitung", () => {
  for (const id of IDS.filter((k) => KART_TRACKS[k].cuts.length)) {
    const t = kartTrack(id), c = t.cuts[0]; assert.ok(c.s2 > c.s1 + c.len * 1.2, `${id}: pintas ${c.len.toFixed(0)} m, jalan ${(c.s2 - c.s1).toFixed(0)} m`);
    const go = (useCut) => { const s0 = c.s1 - 25, p = t.at(s0), b = newVehicle(p.x, p.z, p.a, p.y), w = new ArcadeWorld({ height: (x, z) => t.height(x, z), boxes: t.ramps }), k = kartSpec("0"), top = k.top, pr = newProgress(s0), gap = t.length / MOTO.GATES; b.vx = Math.sin(b.a) * 12; b.vz = Math.cos(b.a) * 12; pr.n = Math.floor(s0 / gap); let n = 0, q = t.near(b.x, b.z), inCut = 0;
      while (n < 1500 && !(q.s > c.s2 + 15 && q.s < c.s2 + 60 && !q.cut)) { let inp = { steer: 0, gas: true, brake: false }; if (useCut && q.s > c.s1 - 6 && q.s < c.s2 - 4 && !inCut) { const aim = c.pts[Math.min(c.pts.length - 1, 14)]; const da = Math.atan2(aim.x - b.x, aim.z - b.z) - b.a; inp.steer = Math.max(-1, Math.min(1, -Math.atan2(Math.sin(da), Math.cos(da)) * 3)); inp.gas = b.v < 13; } else inp = assistInput(t, b, inp, "penuh"); k.top = top * onRoadFactor(t, q); stepVehicle(b, inp, w, DT, k); q = fence(t, b).q; if (q.cut) inCut++; unstick(t, b, true, q, DT); advance(t, pr, q.s, 0); n++; } return { sec: n * DT, inCut, n: pr.n, want: Math.floor(q.s / gap) }; };
    const a = go(false), b = go(true); assert.ok(b.inCut > 60, `${id} tidak masuk pintas ${JSON.stringify(b)}`); assert.equal(b.n, b.want, `${id} gerbang ${JSON.stringify(b)}`); assert.ok(b.sec < a.sec, `${id} pintas ${b.sec.toFixed(1)} dtk, jalan ${a.sec.toFixed(1)} dtk`);
  }
});
test("super kart: item, drift, dan rintangan", () => {
  const count = (behind) => { const o = {}; for (let i = 0; i < 1000; i++) { const k = rollItem(behind, i / 1000); o[k] = (o[k] ?? 0) + 1; } return o; }; assert.ok(count(1).boost > count(0).boost * 1.7); assert.equal(Object.keys(count(0)).length, 3);
  const st = {}; for (let i = 0; i < 60; i++) assert.equal(drift(st, true, 1, 15, DT), 0); assert.equal(drift(st, false, 1, 15, DT), 0.75); for (let i = 0; i < 120; i++) drift(st, true, 1, 15, DT); assert.equal(drift(st, false, 0, 15, DT), 1.4); assert.equal(drift(st, false, 0, 15, DT), 0); assert.equal(drift({}, true, 0, 15, DT), 0);
  const t = kartTrack("jamur"); for (const o of t.rollers) for (let s = 0; s < 20; s += 0.5) assert.ok(Math.abs(rollerAt(t, o, s).d) <= 3.6); assert.ok(EFFECT.spin < 1.2);
});
