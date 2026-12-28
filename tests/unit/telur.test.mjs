import test from "node:test";
import assert from "node:assert/strict";
import { canParent, eggLeft, eggOf, hatch, known, lay, mendEgg, pals, recipeOf, whyNot } from "../../public/monster/js/systems/breed.js";
import { BREED_TIME, RECIPES } from "../../public/monster/js/data/breed.js";
import { BRED_IDS, FOREST_IDS, SPECIES } from "../../public/monster/js/data/species.js";
import { SKILLS } from "../../public/monster/js/data/skills.js";
import { FX } from "../../public/monster/js/data/battle.js";
import { Battle } from "../../public/monster/js/systems/battle.js";
import { freeSlot, keep, release, wildNow } from "../../public/monster/js/systems/forest.js";
import { newMonster, skillsOf } from "../../public/monster/js/systems/monster.js";
import { decode, encode, startSave } from "../../public/monster/js/systems/save.js";
import { toggleSupport, upgrade, wildFoe } from "../../public/monster/js/systems/reward.js";
const T = 1.8e12, mon = (sp, level = 1, st = "owned") => ({ ...newMonster(sp, { level, now: T }), st }), make = (...list) => ({ ...startSave({ sp: "flare_fox", g: "m", name: "Bara", now: T }), forest: Object.fromEntries(list.map((m, i) => [`s${i}`, m])) }), trio = () => make(mon("leaf_bunny", 8), mon("aqua_turtle", 4), mon("volt_chick", 6));
test("telur: semua pasangan spesies: hanya tiga resep, urutan induk tidak berpengaruh, dan hasilnya paling banyak dua elemen", () => {
  const want = { "leaf_bunny aqua_turtle": "moss_shell", "leaf_bunny volt_chick": "leaf_bunny_volt", "aqua_turtle volt_chick": "storm_shell" }; let n = 0;
  for (const a of Object.keys(SPECIES)) for (const b of Object.keys(SPECIES)) { const got = recipeOf(a, b), exp = want[`${a} ${b}`] ?? want[`${b} ${a}`] ?? null; assert.equal(got, exp, `${a}+${b}`); assert.equal(recipeOf(b, a), got); if (got) { n++; const s = make(mon(a), mon(b)), r = lay(s, "s0", "s1", T); assert.equal(eggOf(r.save)[1].sp, exp); assert.deepEqual(new Set(SPECIES[got].elements), new Set([...SPECIES[a].elements, ...SPECIES[b].elements])); assert.equal(SPECIES[got].elements.length, 2); } }
  assert.equal(n, 6); assert.deepEqual([...BRED_IDS].sort(), Object.values(RECIPES).sort()); for (const id of BRED_IDS) { assert.ok(!canParent(id)); assert.equal(SPECIES[id].skills.length, 3); } for (const id of FOREST_IDS) assert.ok(canParent(id)); assert.ok(!canParent("flare_fox"));
});
test("telur: induk berstatus breeding, telur memesan slot, dan semuanya kembali bebas setelah menetas", () => {
  const s = trio(), r = lay(s, "s1", "s0", T); assert.equal(r.slot, "s3"); assert.equal(r.save.forest.s0.st, "breeding"); assert.equal(r.save.forest.s1.st, "breeding"); assert.equal(r.save.forest.s2.st, "owned"); assert.equal(Object.keys(pals(r.save)).length, 3); assert.equal(toggleSupport(r.save, "s0"), null); assert.equal(release(r.save, "s0"), null); assert.equal(release(r.save, "s3"), null); assert.equal(toggleSupport(r.save, "s3"), null); assert.equal(upgrade({ ...r.save, inv: { serpihan: 99 } }, "s3", "healing_shield"), null); assert.equal(whyNot(r.save, "s0", "s2"), "telur");
  assert.equal(hatch(r.save, T + BREED_TIME - 1), null); const h = hatch(r.save, T + BREED_TIME); assert.equal(h.slot, "s3"); assert.equal(h.first, true); assert.ok(Object.values(h.save.forest).every((m) => m.st === "owned")); assert.equal(h.save.forest.s3.lv, 3); assert.equal(h.save.forest.s3.name, "Moss Shell"); assert.ok(known(h.save, "moss_shell") && !known(h.save, "storm_shell")); assert.equal(hatch(h.save, T * 2), null); for (const k of ["s0", "s1"]) assert.deepEqual({ ...h.save.forest[k] }, { ...s.forest[k] }, "induk tidak berubah");
  const again = lay(h.save, "s0", "s1", T + BREED_TIME); assert.equal(hatch(again.save, T + 9 * BREED_TIME).first, false); assert.equal(whyNot(h.save, "s3", "s2"), "resep", "tidak ada generasi kedua");
});
test("telur: ditolak bila koleksi penuh, induk sejenis, sama, atau sedang mendampingi", () => {
  const full = make(...Array.from({ length: 10 }, (_, i) => mon(FOREST_IDS[i % 3]))); assert.equal(whyNot(full, "s0", "s1"), "penuh"); assert.equal(lay(full, "s0", "s1", T), null); const nine = { ...full, forest: { ...full.forest } }; delete nine.forest.s4; const r = lay(nine, "s0", "s1", T); assert.equal(r.slot, "s4"); assert.equal(Object.keys(r.save.forest).length, 10); assert.equal(freeSlot(r.save), null); assert.equal(keep(r.save, { i: 0, freed: -1, m: mon("leaf_bunny") }, T), null); assert.equal(Object.keys(hatch(r.save, T + BREED_TIME).save.forest).length, 10);
  const s = make(mon("leaf_bunny"), mon("leaf_bunny"), mon("aqua_turtle", 1, "support")); assert.equal(whyNot(s, "s0", "s1"), "resep"); assert.equal(whyNot(s, "s0", "s0"), "kurang"); assert.equal(whyNot(s, "s0"), "kurang"); assert.equal(whyNot(s, "s0", "s2"), "sibuk"); assert.equal(whyNot(toggleSupport(s, "s2"), "s0", "s2"), null);
});
test("telur: jam yang kacau tidak mempercepat dan tidak membuat menunggu selamanya", () => {
  const r = lay(trio(), "s0", "s1", T + 864e5).save, egg = eggOf(r)[1]; assert.equal(eggLeft(egg, T), BREED_TIME); assert.equal(hatch(r, T + BREED_TIME), null); const m = mendEgg(r, T); assert.equal(eggOf(m)[1].at, T); assert.ok(hatch(m, T + BREED_TIME)); assert.equal(mendEgg(m, T + 10), m);
});
test("telur: simpanan: telur dan induk utuh; induk tanpa telur dibebaskan; telur ganda atau palsu dibuang", () => {
  const r = lay(trio(), "s0", "s2", T).save; assert.deepEqual(decode(encode(r)), r); const lost = { ...r, forest: { ...r.forest } }; delete lost.forest.s3; assert.ok(Object.values(decode(encode(lost)).forest).every((m) => m.st === "owned")); const two = decode(encode({ ...r, forest: { ...r.forest, s5: { ...r.forest.s3, id: "m_ZZZZZZ" } } })); assert.equal(Object.values(two.forest).filter((m) => m.st === "egg").length, 1); const fake = decode(encode({ ...trio(), forest: { s0: { ...mon("leaf_bunny"), st: "egg" } } })); assert.equal(fake.forest.s0.st, "owned"); const old = JSON.parse(encode(trio())); delete old.prog.dex; assert.equal(decode(JSON.stringify(old)).prog.dex, 0);
});
test("telur: hasil persilangan tidak muncul liar, tidak jadi lawan, dan skillnya bekerja sebagai pendamping", () => {
  const s = trio(); for (let k = 0; k < 60; k++) for (const w of wildNow(s, T + k * 6e5).list) assert.ok(!SPECIES[w.m.sp].bred); for (let i = 0; i < 100; i++) assert.ok(!SPECIES[wildFoe(s.main, "setara").sp].bred); assert.deepEqual(release(make(mon("moss_shell")), "s0").freed, []);
  for (const sp of BRED_IDS) { const m = mon(sp, 30), used = new Set(), b = new Battle({ main: newMonster("flare_fox", { level: 30 }), supports: [m], foe: newMonster("leaf_bunny", { level: 30 }) }); for (const k of skillsOf(m)) { assert.ok(k.open && SKILLS[k.id]); if (k.fx) assert.ok(FX[k.fx[0]], k.id); assert.ok(SPECIES[sp].elements.includes(k.element), k.id); } for (let i = 0; i < 60 * 90; i++) { b.foe.hp = b.foe.max; b.main.hp = Math.round(b.main.max * (i % 1800 < 900 ? 0.5 : 0.9)); for (const e of b.step(1 / 60)) if (e.type === "help") used.add(e.s.id); } assert.equal(used.size, 3, `${sp}: ${[...used]}`); }
});
