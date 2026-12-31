import test from "node:test";
import assert from "node:assert/strict";
import { RUN, barAngle, buildCourse, buildStage, hammerAt, hazardHit, runStart, runnerRules } from "../../public/js/shared/runner.js";
import { ARENA, BOXES, PILLARS, shoved, starAt, starReady, zoneAt } from "../../public/js/shared/arena.js";
import { ArcadeWorld, newRunner, stepRunner } from "../../public/js/core/arcade-physics.js";
import { decide } from "../runner-bot.mjs";
const DT = 1 / 60;

function runCourse(level, slot = 1, t0 = 0) {
  const c = buildCourse(level), w = new ArcadeWorld({ height: () => -60, boxes: c.boxes }), b = newRunner((slot - 1.5) * 1.4, -1.2, 0, 0), mem = {}; let t = t0, cp = 0, falls = 0, stun = 0;
  while (t < 240) {
    t += DT; w.setTime(t); const d = decide({ b, w, hazards: c.hazards, t, mem }); stun = Math.max(0, stun - DT); if (stun) stepRunner(b, { x: 0, z: 0 }, w, DT); else stepRunner(b, d, w, DT); if (!stun) { const h = hazardHit(c.hazards, b, t, b.slide ? 0.7 : 1.5); if (h) { Object.assign(b, h, { onGround: false, box: null, slide: 0 }); stun = RUN.STUN; } }
    if (cp < c.cps.length - 1 && b.onGround && b.z > c.cps[cp + 1].z - 2) cp++; if (b.y < RUN.FALL) { falls++; const q = c.cps[cp]; Object.assign(b, newRunner(q.x + ((slot % 3) - 1) * 0.8, q.z, 0, q.y)); mem.on = null; } if (b.z > c.finish && b.onGround) return { t, falls, cp, c };
  } return { t, falls, cp, c, z: b.z };
}
test("runner: ketiga lintasan bisa diselesaikan lewat fisika asli", () => { for (const level of ["mudah", "sedang", "sulit", "ahli"]) { for (let slot = 0; slot < 4; slot++) for (const t0 of [0, 0.7, 1.9, 3.1]) { const r = runCourse(level, slot, t0); assert.ok(r.t < 120, `${level} ${slot} ${t0}: berhenti di z=${r.z?.toFixed(0)} dari ${r.c.finish.toFixed(0)}, bendera ${r.cp}, jatuh ${r.falls}`); assert.equal(r.cp, r.c.cps.length - 1); assert.deepEqual(buildCourse(level).cps, r.c.cps); } } });
test("runner: palu dan batang mendorong; melompat atau meluncur menghindarinya", () => {
  const bar = { type: "batang", x: 0, y: 0.42, z: 0, w: 1, ph: 0, half: 5 }, high = { ...bar, y: 1.22 }; assert.ok(hazardHit([bar], { x: 3, y: 0, z: 0 }, 0, 1.5)); assert.equal(hazardHit([bar], { x: 3, y: 0.9, z: 0 }, 0, 1.5), null); assert.ok(hazardHit([high], { x: 3, y: 0, z: 0 }, 0, 1.5)); assert.equal(hazardHit([high], { x: 3, y: 0, z: 0 }, 0, 0.7), null); assert.equal(hazardHit([bar], { x: 3, y: 0, z: 2 }, 0, 1.5), null);
  const h = hazardHit([bar], { x: 3, y: 0, z: 0.1 }, 0, 1.5); assert.ok(h.vz < 0, "terdorong searah putaran"); const p = { type: "palu", x: 0, y: 5, z: 0, w: 1, ph: 0, amp: 1, len: 4.1, r: 0.7 }; assert.ok(hazardHit([p], { x: 0, y: 0, z: 0 }, 0, 1.5)); assert.ok(Math.abs(hammerAt(p, Math.PI / 2).x) > 3);
});
test("runner: panggung eliminasi menyusut tetapi selalu tersisa pijakan; tempat mulai aman", () => {
  for (const seed of [1, 99, 12345]) { const s = buildStage(seed); assert.equal(s.boxes.length, 61); const left = (t) => s.boxes.filter((b) => b.falls > t).length; assert.equal(left(8), 61); assert.ok(left(60) < 30); assert.ok(left(100) >= 7); for (let i = 0; i < 8; i++) { const p = runStart("eliminasi", i, 8), w = new ArcadeWorld({ height: () => -60, boxes: s.boxes }); assert.ok(w.ground(p.x, p.z, 1).y > -1); assert.ok(s.boxes.find((b) => Math.abs(b.x - p.x) <= b.hx && Math.abs(b.z - p.z) <= b.hz).falls > 5); } }
  // Anak yang diam saja tidak langsung jatuh: dorongan awal lembut
  for (let i = 0; i < 6; i++) { const s = buildStage(7), w = new ArcadeWorld({ height: () => -60, boxes: s.boxes }), p = runStart("eliminasi", i, 6), b = newRunner(p.x, p.z, 0, 0); let stun = 0, t = 0; for (; t < 60 && b.y > RUN.FALL; t += DT) { w.setTime(t); stun = Math.max(0, stun - DT); stepRunner(b, { x: 0, z: 0 }, w, DT); if (!stun) { const h = hazardHit(s.hazards, b, t, 1.5); if (h) { Object.assign(b, h, { onGround: false, box: null }); stun = RUN.STUN; } } } if (process.env.LIHAT) console.log("diam", i, t.toFixed(1)); assert.ok(t > 9, `pemain ${i} jatuh pada ${t.toFixed(1)}`); }
  const room = { players: { a: { name: "A", char: "fox" }, b: { name: "B", char: "fox" } }, race: { startAt: 0, endAt: 240000 }, options: { mode: "lomba", level: "mudah" }, live: { scores: { a: { far: 20 }, b: { fin: 50000, far: 90 } } } }, r = runnerRules.results(room); assert.deepEqual(r.map((x) => x.uid), ["b", "a"]); assert.equal(r[0].ms, 50000); assert.ok(r[1].gates > 5 && r[1].gates < 60); assert.equal(runnerRules.record(room, r).key, "mudah"); assert.equal(runnerRules.over(room, 60000, () => true), false); assert.equal(runnerRules.over(room, 96000, () => true), true);
});
test("arena: bintang dan zona selalu di tempat yang bisa dicapai", () => {
  for (let i = 0; i < ARENA.STARS; i++) for (let n = 0; n < 60; n++) { const s = starAt(77, i, n); assert.ok(Math.hypot(s.x, s.z) < ARENA.R - 1 && s.y < 3.3); for (const p of PILLARS) assert.ok(Math.hypot(p.x - s.x, p.z - s.z) > p.r + 0.6); }
  assert.equal(starReady({ t: 0 }, 1000), false); assert.equal(starReady({ t: 0 }, 4000), true); assert.notDeepEqual(zoneAt(5, 1), zoneAt(5, 20)); for (let t = 0; t < 300; t += 3) { const z = zoneAt(5, t); assert.ok(Math.hypot(z.x, z.z) + ARENA.ZONE_R < ARENA.R && z.left > 0); }
  assert.ok(shoved({ x: 0, z: 0, r: 4 }, { x: 2, z: 0 }).vx > 5); assert.equal(shoved({ x: 0, z: 0, r: 4 }, { x: 5, z: 0 }), null); assert.ok(BOXES.some((b) => b.bounce) && BOXES.some((b) => b.move));
});
