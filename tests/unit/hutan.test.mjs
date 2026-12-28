import test from "node:test";
import assert from "node:assert/strict";
import { addItem, catchChance, freeSlot, itemOf, keep, lootNow, release, takeLoot, wildGone, wildNow } from "../../public/monster/js/systems/forest.js";
import { BUBBLE, EDGE, GIANT, HABITATS, LOOT_EVERY, LOOT_SPOTS, MAX_WILD_LEVEL, POND, SPOTS, START, TIRED, TRAILS, WILD_EVERY, WILD_HARD, buildForest, height } from "../../public/monster/js/data/forest.js";
import { FOREST_IDS, SPECIES } from "../../public/monster/js/data/species.js";
import { Battle } from "../../public/monster/js/systems/battle.js";
import { newMonster } from "../../public/monster/js/systems/monster.js";
import { LIMIT, decode, encode, startSave } from "../../public/monster/js/systems/save.js";
import { toggleSupport, wildFoe } from "../../public/monster/js/systems/reward.js";
import { Wild } from "../../public/monster/js/entities/wild.js";
import { ArcadeWorld } from "../../public/js/core/arcade-physics.js";
const T = 1.8e12, fresh = () => startSave({ sp: "flare_fox", g: "m", name: "Bara", now: T }), wild = (sp, lv = 1) => ({ i: 0, freed: -1, m: newMonster(sp, { level: lv }) });
test("hutan: monster liar sama di semua HP, berganti tiap 10 menit, dan ketiga spesies selalu ada", () => {
  const s = fresh(), a = wildNow(s, T), b = wildNow(s, T + 1000); assert.deepEqual(a, b); assert.equal(a.list.length, SPOTS.length); assert.notDeepEqual(wildNow(s, T + WILD_EVERY).list, a.list);
  for (let k = 0; k < 40; k++) { const { list } = wildNow(s, T + k * WILD_EVERY); for (const id of FOREST_IDS) assert.ok(list.some((w) => w.m.sp === id), id); for (const w of list) { assert.equal(w.m.st, undefined); assert.equal(w.m.g, undefined); assert.ok(w.m.lv >= 1 && w.m.lv <= 2); } } const high = { ...s, main: { ...s.main, lv: 80 } }; assert.ok(wildNow(high, T).list.every((w) => w.m.lv <= MAX_WILD_LEVEL));
});
test("hutan: peluang tangkap sesuai rumus rancangan", () => {
  const c = (sp, hp, o) => Math.round(catchChance({ sp }, hp, o) * 100); assert.deepEqual([1, 0.5, 0.3, 0.1].map((h) => c("leaf_bunny", h)), [21, 56, 70, 84]); assert.deepEqual([1, 0.5, 0.3, 0.1].map((h) => c("volt_chick", h)), [17, 44, 55, 66]); assert.equal(c("leaf_bunny", 1, { food: 9 }), 66); assert.equal(c("leaf_bunny", 0.3, { fails: 1 }), 80); assert.equal(c("leaf_bunny", 0.1, { fails: 5 }), 95);
});
test("hutan: tangkapan masuk slot kosong; slot ke-11 ditolak di layar dan saat simpanan dibaca", () => {
  let s = fresh(); for (let i = 0; i < 9; i++) { const k = keep(s, { ...wild(FOREST_IDS[i % 3], 3), i }, T); assert.equal(k.slot, `s${i + 1}`); s = k.save; } assert.equal(Object.keys(s.forest).length, 10); assert.equal(freeSlot(s), null); assert.equal(keep(s, wild("leaf_bunny"), T), null); assert.equal(s.prog.got, 9); assert.equal(new Set(Object.values(s.forest).map((m) => m.id)).size, 10); assert.ok(wildNow(s, T).list.every((w) => w.i >= 9), "yang ditangkap hilang dari hutan");
  const back = decode(encode(s)); assert.deepEqual(back, s); assert.ok(encode(s).length < LIMIT * 0.6, String(encode(s).length)); const cheat = decode(encode({ ...s, forest: { ...s.forest, s10: s.forest.s1 } })); assert.equal(Object.keys(cheat.forest).length, 10); assert.equal(keep(fresh(), wild("flare_fox"), T), null, "Hewan Utama tidak bisa ditangkap");
});
test("hutan: pendamping dan induk breeding tidak bisa dilepas; yang dilepas bisa muncul lagi dan ditangkap kembali", () => {
  let s = fresh(); s = { ...s, forest: { s0: { ...s.forest.s0, lv: 7 } } }; const busy = toggleSupport(s, "s0"); assert.equal(release(busy, "s0"), null); assert.equal(release({ ...s, forest: { s0: { ...s.forest.s0, st: "breeding" } } }, "s0"), null); assert.equal(release(s, "s5"), null); s = release(s, "s0"); assert.deepEqual(s.forest, {}); assert.deepEqual(decode(encode(s)).freed, [{ sp: "leaf_bunny", name: "Kiko", lv: 7 }]);
  const seen = []; for (let k = 0; k < 6; k++) seen.push(wildNow(s, T + k * WILD_EVERY).list.find((w) => w.freed >= 0)); const w = seen.find(Boolean); assert.ok(w && seen.some((x) => !x)); assert.equal(w.m.name, "Kiko"); assert.equal(w.m.lv, 7); const k = keep(s, w, T); assert.equal(k.save.forest.s0.name, "Kiko"); assert.deepEqual(k.save.freed, []);
});
test("hutan: barang di tanah; gelembung selalu ada, tidak lewat batas, dan simpanan lama mendapat gelembung awal", () => {
  let s = fresh(); for (let k = 0; k < 30; k++) assert.ok(lootNow(null, T + k * LOOT_EVERY).list.filter((q) => q.item === BUBBLE.id).length >= 2); const q = lootNow(s.prog.loot, T).list[0], n = s.inv[q.item]; s = takeLoot(s, q, T); assert.equal(s.inv[q.item], n + 1); assert.ok(!lootNow(s.prog.loot, T).list.some((x) => x.i === q.i)); assert.equal(lootNow(s.prog.loot, T + LOOT_EVERY).list.length, LOOT_SPOTS.length); assert.equal(addItem(s, BUBBLE.id, 99).inv.gelembung, BUBBLE.max); assert.equal(addItem(s, BUBBLE.id, -99).inv.gelembung, 0); for (const x of lootNow(null, T).list) assert.ok(itemOf(x.item).name);
  const old = JSON.parse(encode(fresh())); delete old.inv.gelembung; delete old.freed; delete old.prog.wild; delete old.prog.loot; const up = decode(JSON.stringify(old)); assert.equal(up.inv.gelembung, BUBBLE.start); assert.deepEqual(up.freed, []); assert.equal(decode(encode({ ...fresh(), inv: { gelembung: 0 } })).inv.gelembung, 0, "yang sudah habis tidak diisi ulang");
});
test("hutan: lawan yang lelah tidak diserang pendamping, dan luka bakar tidak menjatuhkannya", () => {
  const b = new Battle({ main: newMonster("flare_fox", { level: 25 }), supports: [newMonster("volt_chick", { level: 15 })], foe: newMonster("leaf_bunny", { level: 15 }), hard: WILD_HARD, gentle: true }), ev = []; b.hurt(b.foe, Math.ceil(b.foe.max * (1 - TIRED)), ev); assert.ok(ev.some((e) => e.type === "tired")); assert.equal(b.decide(b.supports[0]), null); b.effect(b.foe, ["burn", 50], b.main); for (let i = 0; i < 300; i++) b.step(1 / 60); assert.equal(b.foe.hp, 1); assert.equal(b.over, null); assert.ok(b.supports.every((u) => u.hp > 0));
});
test("hutan: melemahkan monster liar setara butuh 8-35 detik dan hampir selalu aman bagi pemain yang tidak menghindar", () => {
  for (const lv of [1, 15]) for (const sp of FOREST_IDS) { const b = new Battle({ main: newMonster("flare_fox", { level: lv }), foe: newMonster(sp, { level: lv }), hard: WILD_HARD, gentle: true }); while (!b.over && !b.tired && b.t < 100) { const d = Math.hypot(b.foe.x - b.main.x, b.foe.z - b.main.z); if (d < 4) b.use("ember_dash") ?? b.use("ember_claw"); b.step(1 / 60, d > 1.8 ? { x: (b.foe.x - b.main.x) / d, z: (b.foe.z - b.main.z) / d } : undefined); } assert.ok(b.tired, `${sp} ${lv}`); assert.ok(b.t > 8 && b.t < 35, `${sp} ${lv}: ${b.t}`); assert.ok(b.main.hp / b.main.max > 0.25, `${sp} ${lv}: ${b.main.hp / b.main.max}`); }
});
test("hutan: tata letak: semua titik di dalam batas, bisa didatangi, dan jalan bebas pohon", () => {
  const { posts } = buildForest(), clear = (x, z, r) => posts.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + r); for (const [h, x, z] of SPOTS) { assert.ok(Math.hypot(x, z) < EDGE); assert.ok(Math.hypot(x - HABITATS[h].x, z - HABITATS[h].z) < HABITATS[h].r); assert.ok(clear(x, z, 0.3), `${x},${z}`); } for (const [x, z] of LOOT_SPOTS) assert.ok(clear(x, z, 0.5)); assert.ok(clear(START.x, START.z, 0.5)); for (const t of TRAILS) for (const [x, z] of t.slice(0, -1)) assert.ok(Math.hypot(x - GIANT.x, z - GIANT.z) < 7 || clear(x, z, 0.45), `${x},${z}`); assert.ok(height(POND.x, POND.z) < POND.level && height(POND.x, POND.z) > -1.3);
});
test("hutan: Volt Chick lari bila dikejar, tidak bila didekati pelan, dan akhirnya bisa disapa", () => {
  const world = new ArcadeWorld({ height, radius: EDGE }), make = () => new Wild({ i: 6, x: 0, z: -22, m: { sp: "volt_chick" } }, world), slow = make(); for (let i = 0; i < 60; i++) slow.live({ x: 0, z: -18, v: 2 }, false, 1 / 60); assert.ok(!(slow.away > 0) && slow.shy === 2); const f = make(); let runs = 0; for (let i = 0; i < 900; i++) { f.live({ x: f.b.x + 3, z: f.b.z, v: 6 }, false, 1 / 60); if (f.scared) { runs++; f.scared = false; } } assert.equal(runs, 2); assert.ok(!(f.away > 0));
});
test("hutan: lawan menantang tidak memakai elemen yang unggul atas hewan utama", () => { for (let i = 0; i < 200; i++) assert.notEqual(wildFoe(fresh().main, "sulit").sp, "aqua_turtle"); assert.ok(Object.values(SPECIES).every((s) => s.base.hp > 0)); assert.equal(wildGone(fresh(), 3, T).prog.wild.m, 8); });
