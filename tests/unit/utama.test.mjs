import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { MAIN_IDS, SPECIES } from "../../public/monster/js/data/species.js";
import { SKILLS } from "../../public/monster/js/data/skills.js";
import { Battle } from "../../public/monster/js/systems/battle.js";
import { newMonster, skillsOf, speciesOf, stageName } from "../../public/monster/js/systems/monster.js";
import { Training } from "../../public/monster/js/systems/training.js";
import { decode, encode, startSave } from "../../public/monster/js/systems/save.js";
import { evolve, repick } from "../../public/monster/js/systems/growth.js";
const T = 1.8e12;
test("hewan utama: enam pilihan, satu tiap elemen, masing-masing tiga bentuk, empat skill, dan modelnya ada", () => {
  assert.deepEqual(MAIN_IDS, ["flare_fox", "aqua_drake", "leaf_guardian", "volt_lynx", "terra_golem", "zephyr_wolf"]); assert.equal(new Set(MAIN_IDS.map((id) => SPECIES[id].elements[0])).size, 6); for (const id of MAIN_IDS) { const s = SPECIES[id]; assert.equal(s.stages.length, 3); assert.equal(s.stageColors.length, 3); assert.ok(s.glow); for (const f of s.files) assert.ok(existsSync(new URL(`../../public/assets/models/${f}`, import.meta.url)), f); assert.deepEqual(s.skills.map(([, lv]) => lv), [1, 1, 21, 51]); assert.equal(SKILLS[s.skills[0][0]].energy, 0); for (const [k] of s.skills) assert.equal(SKILLS[k].element, s.elements[0]); }
  const sum = MAIN_IDS.map((id) => { const b = SPECIES[id].base; return b.hp / 100 + b.attack / 22 + b.defense / 13 + b.speed / 56; }); assert.ok(Math.max(...sum) / Math.min(...sum) < 1.05, "status awal setara");
});
test("hewan utama: tersimpan, berlatih, dan berevolusi sampai dewasa", () => {
  for (const sp of MAIN_IDS.slice(1)) { let s = startSave({ sp, gender: "f", name: "Nila", now: T }); assert.deepEqual(decode(encode(s)), s); const t = new Training(s.main); let ko = 0; for (let i = 0; i < 60 * 60 && !ko; i++) { t.use(SPECIES[sp].skills[1][0]); t.use(SPECIES[sp].skills[0][0]); for (const e of t.step(1 / 60)) if (e.ko) ko++; } assert.equal(ko, 1); s = evolve({ ...s, main: { ...s.main, lv: 21, bond: 40 } }); assert.equal(stageName(s.main), SPECIES[sp].stages[1]); s = evolve({ ...s, main: { ...s.main, lv: 51, bond: 70 }, prog: { ...s.prog, win: 20, dex: 1 }, forest: { s0: newMonster("leaf_bunny"), s1: newMonster("aqua_turtle"), s2: newMonster("volt_chick") } }); assert.equal(stageName(s.main), SPECIES[sp].stages[2]); assert.equal(speciesOf(s.main).name, SPECIES[sp].name); }
});
test("hewan utama: Leaf Guardian memulihkan diri dan menyemangati seluruh tim; Aqua Drake memperlambat dan melindungi diri", () => {
  const run = (b, sec) => { for (let i = 0; i < sec * 60; i++) b.step(1 / 60); }, foe = () => newMonster("aqua_turtle", { level: 60 }), g = new Battle({ main: newMonster("leaf_guardian", { level: 60 }), supports: [newMonster("volt_chick", { level: 5 })], foe: foe(), rnd: () => 0.9 }); g.main.hp = 100; g.rest = 99; assert.ok(g.use("dew_heal")); run(g, 0.7); assert.ok(g.main.hp > 100); assert.ok(g.use("forest_song")); run(g, 0.7); assert.ok(g.has(g.main, "boost") && g.has(g.supports[0], "boost"));
  const d = new Battle({ main: newMonster("aqua_drake", { level: 60 }), foe: foe(), rnd: () => 0.9 }); d.rest = 99; Object.assign(d.main, { x: d.foe.x, z: d.foe.z - 1.5 }); assert.ok(d.use("wave_tail")); run(d, 0.6); assert.ok(d.has(d.foe, "slow")); assert.ok(d.use("tidal_wall")); run(d, 0.7); assert.ok(d.has(d.main, "shield")); assert.equal(skillsOf(d.main.m).every((s) => s.open), true);
});
test("hewan utama: Zephyr Wolf lebih sering menghindar; Terra Golem berperisai sejak bayi", () => { const mk = (sp) => new Battle({ main: newMonster(sp), foe: newMonster("leaf_bunny") }); assert.ok(mk("zephyr_wolf").dodgeCd < mk("flare_fox").dodgeCd * 0.7); const g = mk("terra_golem"); g.rest = 99; assert.ok(g.use("stone_skin")); for (let i = 0; i < 40; i++) g.step(1 / 60); assert.ok(g.has(g.main, "shield")); });
test("memilih ulang: satu kali saja, semua kemajuan ikut pindah, dan tersimpan", () => {
  let s = startSave({ sp: "flare_fox", gender: "m", name: "Bara", now: T }); s = { ...s, main: { ...s.main, lv: 34, stage: 1, ev: 20, tr: ["ceria"], bond: 77, fu: { a: 2, d: 1, s: 0 }, sk: { ...s.main.sk, ember_claw: 3, ember_dash: 2 } } }; assert.equal(repick(s, { sp: "flare_fox" }, "m_ABCDEF"), null); assert.equal(repick(s, { sp: "leaf_bunny" }, "m_ABCDEF"), null);
  const n = repick(s, { sp: "zephyr_wolf", name: "Angin", gender: "f" }, "m_ABCDEF"); assert.deepEqual([n.main.sp, n.main.name, n.main.g, n.main.lv, n.main.stage, n.main.bond], ["zephyr_wolf", "Angin", "f", 34, 1, 77]); assert.deepEqual(n.main.fu, s.main.fu); assert.deepEqual(n.main.tr, s.main.tr); assert.deepEqual(n.main.sk, { gale_fang: 3, wind_rush: 2, wind_veil: 1, tempest: 1 }); assert.equal(stageName(n.main), "Zephyr Wolf"); assert.deepEqual(n.forest, s.forest); assert.deepEqual(decode(encode(n)), n); assert.equal(repick(n, { sp: "terra_golem" }, "m_BCDEFG"), null);
});
