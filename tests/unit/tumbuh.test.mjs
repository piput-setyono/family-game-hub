import test from "node:test";
import assert from "node:assert/strict";
import { cleanFuse, cleanStage, evolve, fuse, fuseCost, fuseTotal, mission, nextStage, spent, unfuse } from "../../public/monster/js/systems/growth.js";
import { CRYSTAL, FUSE_COST } from "../../public/monster/js/data/growth.js";
import { SPECIES } from "../../public/monster/js/data/species.js";
import { Battle } from "../../public/monster/js/systems/battle.js";
import { birthStats, cleanBirth, newMonster, stageName, starsFor, statsOf } from "../../public/monster/js/systems/monster.js";
import { decode, encode, startSave } from "../../public/monster/js/systems/save.js";
import { hardFor, reward, wildFoe } from "../../public/monster/js/systems/reward.js";
import { lootNow } from "../../public/monster/js/systems/forest.js";
const T = 1.8e12, make = (main = {}, prog = {}, forest) => { const s = startSave({ sp: "flare_fox", g: "f", name: "Bara", now: T }); return { ...s, main: { ...s.main, ...main }, prog: { ...s.prog, ...prog }, forest: forest ?? s.forest }; }, pal = (sp, x = {}) => ({ ...newMonster(sp, { now: T }), ...x });
test("tumbuh: remaja butuh level 21 dan bond 40; identitas tidak berubah", () => {
  assert.equal(evolve(make({ lv: 21, bond: 39.9 })), null); assert.equal(evolve(make({ lv: 20, bond: 90 })), null); const s = make({ lv: 21, bond: 40, sk: { ...make().main.sk, ember_claw: 3 } }), n = evolve(s); assert.equal(n.main.stage, 1); assert.equal(stageName(n.main), "Flare Fox"); assert.deepEqual({ ...n.main, stage: 0, ev: 0, tr: [], way: s.main.way }, s.main); assert.ok(statsOf(n.main).hp > statsOf(s.main).hp); assert.equal(evolve(n), null);
});
test("tumbuh: dewasa butuh level 51, bond 70, dan misi Batu Evolusi; tidak ada tahap keempat", () => {
  const forest = { s0: pal("leaf_bunny"), s1: pal("aqua_turtle"), s2: pal("volt_chick") }, ok = make({ lv: 51, bond: 70, stage: 1 }, { win: 20, dex: 1 }, forest); assert.equal(evolve(ok).main.stage, 2); assert.equal(nextStage(evolve(ok)), null); assert.equal(evolve(evolve(ok)), null);
  for (const bad of [{ ...ok, prog: { ...ok.prog, win: 19 } }, { ...ok, prog: { ...ok.prog, dex: 0 } }, { ...ok, forest: { s0: forest.s0, s1: forest.s1 } }, { ...ok, main: { ...ok.main, bond: 69 } }, { ...ok, main: { ...ok.main, lv: 50 } }]) assert.equal(evolve(bad), null); assert.equal(mission({ ...ok, prog: { ...ok.prog, dex: 0 }, forest: { ...forest, s3: pal("leaf_bunny", { b: birthStats("leaf_bunny") }) } })[2].now, 1, "anak sejenis juga dihitung menetas"); assert.equal(mission({ ...ok, forest: { ...forest, s2: { ...forest.s2, st: "egg" } } })[1].now, 2);
  const skip = make({ lv: 60, bond: 80 }, { win: 30, dex: 1 }, forest); assert.equal(evolve(skip).main.stage, 1, "tahap tidak dilompati");
});
test("tumbuh: gender tidak memengaruhi statistik di tahap mana pun", () => { for (const stage of [0, 1, 2]) for (const lv of [1, 50, 100]) { const a = { ...make().main, lv, stage }; assert.deepEqual(statsOf({ ...a, g: "m" }), statsOf({ ...a, g: "f" })); } });
test("tumbuh: Power Fusion: biaya naik, paling banyak 5 per jalur dan 10 semuanya, dan bisa diulang tanpa rugi", () => {
  let s = make(); assert.equal(s.inv.kristal, CRYSTAL.start); s = fuse(s, "a"); assert.equal(s.inv.kristal, 0); assert.equal(fuse(s, "a"), null, "kristal habis"); s = { ...s, inv: { ...s.inv, kristal: 500 } }; const before = statsOf(make().main); for (let i = 0; i < 4; i++) s = fuse(s, "a"); assert.equal(fuseCost(s.main, "a"), null); assert.equal(statsOf(s.main).attack, Math.round(before.attack * 1.2)); assert.equal(statsOf(s.main).hp, before.hp); for (let i = 0; i < 5; i++) s = fuse(s, "d"); assert.equal(statsOf(s.main).hp, Math.round(before.hp * 1.2)); assert.equal(fuseTotal(s.main), 10); assert.equal(fuse(s, "s"), null); const all = FUSE_COST.reduce((a, b) => a + b, 0) * 2; assert.equal(spent(s.main), all); const u = unfuse(s); assert.equal(u.inv.kristal, 500 - (all - 3) + all); assert.equal(fuseTotal(u.main), 0); assert.equal(fuse(s, "__proto__"), null); assert.deepEqual(decode(encode(s)), s);
});
test("tumbuh: jalur Dukung menguatkan pendamping, bukan hewan utama", () => { const mk = (n) => new Battle({ main: { ...make().main, fu: { a: 0, d: 0, s: n } }, supports: [pal("volt_chick")], foe: pal("leaf_bunny") }); assert.equal(mk(5).supports[0].st.attack, Math.round(17 * 1.2)); assert.deepEqual(mk(5).main.st, mk(0).main.st); });
test("tumbuh: simpanan lama dan angka palsu dirapikan", () => {
  const old = JSON.parse(encode(make({ lv: 12 }))); delete old.main.fu; delete old.inv.kristal; const s = decode(JSON.stringify(old)); assert.deepEqual(s.main.fu, { a: 0, d: 0, s: 0 }); assert.equal(s.inv.kristal, 3); assert.deepEqual(cleanFuse({ a: 9, d: 9, s: 9 }), { a: 5, d: 5, s: 0 }); assert.deepEqual(cleanFuse({ a: -2, d: "x" }), { a: 0, d: 0, s: 0 }); assert.equal(cleanStage(2, 30), 1); assert.equal(cleanStage(2, 3), 0); assert.equal(cleanStage(1, 80), 1); assert.equal(decode(encode(make({ lv: 5, stage: 2 }))).main.stage, 0);
});
test("tumbuh: kristal dari lawan Setara, Menantang, dan hutan; lawan liar ikut memakai bentuk yang lebih besar", () => {
  const s = make({ lv: 60 }), foe = pal("leaf_bunny", { lv: 60 }), got = (level) => reward(s, { won: true, foe, level, now: T }).save.inv.kristal - s.inv.kristal; assert.deepEqual(["mudah", "setara", "sulit", "hutan"].map(got), [0, 1, 2, 1]); let n = 0; for (let k = 0; k < 100; k++) n += lootNow(null, T + k * 9e5).list.filter((q) => q.item === "kristal").length; assert.ok(n > 40, String(n)); const fox = (lv) => { for (;;) { const f = wildFoe({ ...s.main, lv }, "setara"); if (f.sp === "flare_fox") return f; } }; assert.equal(fox(10).name, "Flare Cub Liar"); assert.equal(fox(30).name, "Flare Fox Liar"); assert.equal(fox(60).name, "Inferno Fox Liar"); assert.equal(fox(60).fu, undefined);
  assert.equal(hardFor({ stage: 2 }, "mudah").hp, hardFor({ stage: 0 }, "mudah").hp); assert.ok(hardFor({ stage: 2 }, "sulit").attack > hardFor({ stage: 0 }, "sulit").attack);
});
test("tumbuh: bintang bayi ditentukan level induk, andalan selalu tertinggi, energi tetap; bayi aturan lama tidak diturunkan", () => {
  assert.deepEqual([1, 6.5, 7, 14, 15, 50].map(starsFor), [1, 1, 2, 2, 3, 3]); const avg = (sp, k, lv) => { let n = 0; for (let i = 0; i < 300; i++) n += birthStats(sp, lv)[k]; return n / 300; }; assert.ok(avg("aqua_turtle", "hp", 20) > avg("aqua_turtle", "hp", 1) + 9); assert.ok(avg("aqua_turtle", "hp", 10) > avg("aqua_turtle", "hp", 1) + 3); for (const sp of Object.keys(SPECIES).filter((k) => SPECIES[k].category === "forest")) { const t = SPECIES[sp].talent, top = birthStats(sp, 1, () => 0.999)[t]; for (let i = 0; i < 40; i++) assert.equal(birthStats(sp, 1)[t], top, sp); assert.equal(birthStats(sp, 30).energy, 100); }
  const old = { hp: 124, attack: 19, defense: 21, speed: 18, energy: 147 }, kept = cleanBirth("leaf_bunny", old); assert.deepEqual({ ...kept, q: undefined }, { ...old, q: undefined }); assert.ok(kept.q >= 1 && kept.q <= 3);
});
