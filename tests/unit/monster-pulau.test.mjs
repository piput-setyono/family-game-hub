import test from "node:test";
import assert from "node:assert/strict";
import { SPECIES } from "../../public/monster/js/data/species.js";
import { SKILLS } from "../../public/monster/js/data/skills.js";
import { SKILL_FX, wildMove } from "../../public/monster/js/data/skill-fx.js";
import { AREAS, buildIsland, height, openSpot } from "../../public/monster/js/data/island.js";
import { Follower } from "../../public/monster/js/entities/follower.js";
import { ArcadeWorld } from "../../public/js/core/arcade-physics.js";
import { Battle } from "../../public/monster/js/systems/battle.js";
import { bloodFor, care, careNow, cleanCare, newCare, wound } from "../../public/monster/js/systems/care.js";
import { matchup, newMonster, strongTo, weakTo } from "../../public/monster/js/systems/monster.js";
import { mulberry32 } from "../../public/js/shared/track.js";

test("darah: terbawa dari pertarungan, pulih dengan tidur, makan, dan waktu; simpanan lama dianggap penuh", () => {
  const m0 = { ...newMonster("flare_fox"), care: newCare(0) }; assert.equal(careNow({ ...m0, care: { h: 80, j: 80, e: 80, c: 80, at: 0 } }, 0).p, 100); assert.equal(cleanCare({ p: 900 }).p, 100); assert.equal(cleanCare({ p: -4 }).p, 0); assert.equal(cleanCare({}).p, 100);
  let m = wound(m0, 0, 0); assert.equal(m.care.p, 10); assert.equal(bloodFor(m, 0), 0.5); assert.equal(care(m, "feed", 0, { food: "apel" }).blood, 12); let n = 0; while (careNow(m, 0).p < 100) { m = care(m, "rest", 0).m; assert.ok(++n < 60); } assert.ok(n > 15 && n < 30, `tidur ${n} detik`);
  const w = wound(m0, 0.4, 0); assert.ok(Math.abs(careNow(w, 600000).p - 70) < 1); assert.equal(careNow(w, 3600000).p, 100); assert.ok(careNow(w, -5000).p === 40);
  const b = new Battle({ main: m0, foe: newMonster("aqua_drake"), blood: 0.5 }); assert.equal(b.main.hp, Math.round(b.main.max / 2)); assert.equal(new Battle({ main: m0, foe: newMonster("aqua_drake") }).main.hp, b.main.max);
});
test("berkeliaran: hewan menjelajahi pulau, tidak tersangkut, dan tidak masuk laut", () => {
  const land = buildIsland(), world = new ArcadeWorld({ height, boxes: land.boxes, posts: land.posts, radius: 34 }), home = AREAS.find((s) => s.id === "panggung");
  for (let k = 0; k < 6; k++) { const rnd = mulberry32(90 + k), f = new Follower(home.x + Math.sin(home.a) * 2.6, home.z + Math.cos(home.a) * 2.6, 0, world), cells = new Set(); let still = 0, worst = 0; for (let i = 0; i < 60 * 300; i++) { f.roam(26, 1 / 60, rnd, true, openSpot); if (f.goal) assert.ok(openSpot(f.goal.x, f.goal.z) || f.trip >= 8); const { x, z, v } = f.b; assert.ok(Math.hypot(x, z) < 28, `keluar ${x},${z}`); cells.add(`${Math.round(x / 6)},${Math.round(z / 6)}`); still = v < 0.1 ? still + 1 / 60 : 0; worst = Math.max(worst, still); } assert.ok(cells.size >= 12, `hanya ${cells.size} petak`); assert.ok(worst < 16, `diam ${worst}`); }
});
test("jurus: setiap jurus punya gambar sendiri, dan tidak ada dua yang sama", () => {
  const A = { x: 0, y: 0, z: 0 }, B = { x: 0, y: 0, z: 2 }, seen = new Map(), used = new Set(Object.values(SPECIES).flatMap((s) => s.skills.map(([k]) => k)));
  for (const id of new Set([...used, ...Object.keys(SKILLS)])) { const r = SKILL_FX[id]; assert.ok(r?.land, id); const parts = []; let n = 0; const E = { add(shape, o) { n++; assert.ok(o.color && o.life > 0 && (o.at || o.from || o.orbit), `${id} ${shape}`); for (const v of [o.at, o.from, o.to].filter(Boolean).flat()) assert.ok(Number.isFinite(v), id); parts.push(`${shape}:${o.color}`); } }; for (const f of Object.values(r)) f(E, { A, B, dir: 0, at: 0.3 }); assert.ok(n >= 2 && n <= 46, `${id} ${n}`); const key = [...new Set(parts)].sort().join(); assert.ok(!seen.has(key), `${id} sama dengan ${seen.get(key)}`); seen.set(key, id); }
  for (const s of Object.values(SPECIES)) for (const k of ["bite", "pound"]) assert.ok(SKILL_FX[wildMove(s, SKILLS, k)]);
});
test("elemen: tanda unggul dan lemah cocok dengan kerusakan, dan tiap hewan utama kuat dan lemah terhadap satu elemen", () => {
  for (const s of Object.values(SPECIES).filter((x) => x.category === "main")) { const e = s.elements[0]; assert.equal(strongTo([e]).length, 1); assert.equal(weakTo([e]).length, 1); assert.equal(matchup(e, strongTo([e])), "unggul"); assert.equal(matchup(e, weakTo([e])), "lemah"); assert.equal(matchup(e, [e]), null); }
  assert.deepEqual([strongTo(["fire"]), weakTo(["fire"])], [["nature"], ["water"]]);
});
