import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { SPECIES } from "../../public/monster/js/data/species.js";
import { SKILLS } from "../../public/monster/js/data/skills.js";
import { ELEMENTS, RING, ROLES, RARITIES } from "../../public/monster/js/data/elements.js";
import { addExp, damage, elementFactor, expFrom, expNeed, newMonster, skillsOf, statsOf } from "../../public/monster/js/systems/monster.js";
import { LIMIT, choose, cleanSave, decode, encode, startSave } from "../../public/monster/js/systems/save.js";
import { Training } from "../../public/monster/js/systems/training.js";
test("katalog monster: lengkap, paling banyak dua elemen, dan modelnya ada", () => { for (const [id, s] of Object.entries(SPECIES)) { assert.ok(s.elements.length >= 1 && s.elements.length <= 2 && s.elements.every((e) => ELEMENTS[e]), id); assert.ok(ROLES[s.role] && RARITIES[s.rarity]); for (const [k] of s.skills) assert.ok(SKILLS[k], k); for (const f of s.files) assert.ok(existsSync(new URL(`../../public/assets/models/${f}`, import.meta.url)), f); } });
test("level: Hewan Utama berhenti di 100, Forest Monster di 50; skill terbuka sesuai level", () => {
  let m = newMonster("flare_fox", { gender: "f" }), total = 0; assert.equal(m.g, "f"); assert.equal(expNeed(m), 41); const r = addExp(m, 41); assert.deepEqual([r.m.lv, r.m.exp, r.ups], [2, 0, 1]); assert.deepEqual(addExp({ ...m, lv: 20 }, expNeed(m, 20)).opened, ["flame_ring"]);
  for (let L = 1; L < 100; L++) total += expNeed(m, L) / expFrom(L); assert.ok(Math.abs(total - 495) < 3, `pertarungan ${total}`); assert.deepEqual([addExp(m, 1e9).m.lv, addExp(m, 1e9).m.exp], [100, 0]);
  const b = newMonster("leaf_bunny"); assert.equal(b.g, undefined); assert.equal(b.stage, undefined); assert.equal(addExp(b, 1e9).m.lv, 50); assert.equal(skillsOf(m).filter((s) => s.open).length, 2);
});
test("statistik: gender tidak berpengaruh; lawan setara kalah dalam jumlah serangan yang sama di semua level", () => {
  const f = newMonster("flare_fox", { gender: "f" }), m = newMonster("flare_fox", { gender: "m" }); assert.deepEqual(statsOf(f), statsOf(m)); const hits = [1, 50, 100].map((lv) => { const s = statsOf({ ...m, lv }); return s.hp / damage(1, s.attack, s.defense); }); assert.ok(Math.max(...hits) - Math.min(...hits) < 0.4, hits.join());
  for (const e of RING) { assert.equal(RING.filter((t) => elementFactor(e, [t]) > 1).length, 1); assert.equal(RING.filter((t) => elementFactor(e, [t]) < 1).length, 1); } assert.equal(elementFactor("fire", ["nature", "water"]), 1);
});
test("simpanan: utuh setelah bolak-balik, data rusak dibatasi, dan koleksi penuh tetap muat", () => {
  const s = startSave({ sp: "flare_fox", name: "Api", gender: "m", now: 5 }); assert.deepEqual(decode(encode(s)), s); for (const bad of [null, "x", {}, { v: 9, main: s.main }, { v: 1, main: { sp: "leaf_bunny" } }, { v: 1, main: { sp: "__proto__" } }]) assert.equal(cleanSave(bad), null);
  const cheat = cleanSave({ ...s, main: { ...s.main, lv: 999, bond: -5, name: "<b>Nama sangat panjang sekali" }, forest: { s0: { ...s.forest.s0, lv: 80 }, s10: s.forest.s0, s1: s.main } }); assert.equal(cheat.main.lv, 100); assert.equal(cheat.main.bond, 0); assert.ok(!/</.test(cheat.main.name) && cheat.main.name.length <= 14); assert.equal(cheat.forest.s0.lv, 50); assert.deepEqual(Object.keys(cheat.forest), ["s0"]);
  const full = { ...s, forest: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`s${i}`, { ...s.forest.s0, name: "Nama Panjang14", lv: 50, exp: 99999, at: 1798425000123 }])), inv: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`bahan_nomor_${"abcdefghij"[i % 10]}${"abcd"[i >> 3 & 3]}${"xy"[i & 1]}`, 9999])) }; assert.ok(encode(full).length < LIMIT * 0.75, String(encode(full).length));
});
test("simpanan: pilihan saat dibuka di dua perangkat", () => { const L = (dirty, base) => ({ dirty, base }), S = { rev: 4 }; assert.equal(choose(null, null).use, "none"); assert.equal(choose(null, S).use, "server"); assert.equal(choose(L(false, 3), S).use, "server"); assert.deepEqual(choose(L(true, 4), S), { use: "local", push: true }); assert.equal(choose(L(true, 3), S).use, "ask"); assert.deepEqual(choose(L(true, 0), null), { use: "local", push: true }); });
test("latihan: energi, waktu tunggu, skill terkunci, boneka kalah lalu bangun", () => {
  const t = new Training(newMonster("flare_fox")); assert.equal(t.why("flame_ring"), "terkunci"); assert.ok(t.use("ember_dash")); assert.equal(t.use("ember_dash"), null); assert.equal(t.energy, 75); let exp = 0, ko = 0, up = 0; for (let i = 0; i < 60 * 30; i++) { t.use("ember_claw"); t.use("ember_dash"); for (const e of t.step(1 / 60)) { if (e.ko) { ko++; exp += e.exp; } if (e.up) up++; } } assert.ok(ko >= 3 && ko <= 7, `kalah ${ko}`); assert.equal(exp, ko * 7); assert.ok(up >= ko - 1); assert.ok(t.energy >= 0);
});
