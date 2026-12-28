import test from "node:test";
import assert from "node:assert/strict";
import { Battle } from "../../public/monster/js/systems/battle.js";
import { newMonster } from "../../public/monster/js/systems/monster.js";
import { reward, supportsOf, toggleSupport, upgrade, upgradeCost, wildFoe } from "../../public/monster/js/systems/reward.js";
import { FX_MAX, LEVELS, SHARD } from "../../public/monster/js/data/battle.js";
import { decode, encode, startSave } from "../../public/monster/js/systems/save.js";
import { AREAS, DOCK, areaAt } from "../../public/monster/js/data/island.js";
import { mulberry32 } from "../../public/js/shared/track.js";
const T = 1.8e12, mon = (sp, level) => newMonster(sp, { level, now: T });
/** Pemain sederhana: mendekat, memakai skill apa saja yang siap, dan sesekali menghindar. */
function play({ lv = 1, foe = "flare_fox", key = "setara", helpers = 1, react = 0.35, seed = 1 }) {
  const rnd = mulberry32(seed), b = new Battle({ main: mon("flare_fox", lv), supports: Array.from({ length: helpers }, () => mon("leaf_bunny", Math.max(1, Math.round(lv * 0.7)))), foe: mon(foe, lv + LEVELS[key].diff || 1), hard: LEVELS[key], rnd }); let next = 0, most = 0;
  while (!b.over && b.t < 200) { const m = b.main, f = b.foe, d = Math.hypot(f.x - m.x, f.z - m.z), w = b.move; let go = d > 1.8 ? { x: (f.x - m.x) / d, z: (f.z - m.z) / d } : { x: 0, z: 0 };
    if (w && w.at - b.t < 0.3 && (w.see ??= rnd() < react)) { const a = Math.atan2(m.x - f.x, m.z - f.z); b.dodge(Math.sin(a), Math.cos(a)); } if (d < 4 && next < b.t) for (const s of ["flame_ring", "ember_dash", "ember_claw"]) if (b.use(s)) { next = b.t + 0.55; break; }
    b.step(1 / 60, go); most = Math.max(most, b.effects(m).length, b.effects(f).length); } return { b, most };
}
test("battle: lawan setara dikalahkan pemain biasa dalam 20-60 detik di level 1 sampai 60, dan lawan mudah selalu bisa menang", () => {
  for (const lv of [1, 12, 30, 60]) for (const foe of ["leaf_bunny", "flare_fox"]) { const t = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((seed) => play({ lv, foe, seed })); for (const { b } of t) assert.equal(b.over, "menang", `lv ${lv} ${foe}`); const mid = t.map((x) => x.b.t).sort((a, b) => a - b)[4]; assert.ok(mid >= 20 && mid <= 60, `lv ${lv} ${foe}: ${mid}`); }
  for (let seed = 1; seed < 12; seed++) assert.equal(play({ key: "mudah", react: 0, helpers: 0, seed }).b.over, "menang");
});
test("battle: lawan menantang bisa mengalahkan pemain yang tidak pernah menghindar; efek paling banyak dua", () => {
  const { b } = play({ key: "sulit", react: 0 }); assert.equal(b.over, "kalah"); assert.equal(b.main.hp, 0); for (let seed = 1; seed < 8; seed++) assert.ok(play({ lv: 30, helpers: 2, seed }).most <= FX_MAX); const u = b.main; b.over = null; for (const k of ["burn", "slow", "shield", "regen"]) b.effect(u, [k, 0.2], u); assert.equal(b.effects(u).length, FX_MAX);
});
test("battle: menghindar tepat waktu membatalkan serangan; keluar dari lingkaran juga aman", () => {
  const hitBy = (act) => { const b = new Battle({ main: mon("flare_fox", 1), foe: mon("leaf_bunny", 1), rnd: () => 0.9 }); Object.assign(b.main, { x: 0, z: 2 }); let dodged = false; for (let i = 0; i < 600; i++) { const w = b.move, go = act(b, w); for (const e of b.step(1 / 60, go)) { if (e.type === "dodged") dodged = true; if (e.type === "slam") return { lost: b.main.max - b.main.hp, dodged }; } } };
  assert.ok(hitBy(() => undefined).lost > 0); const a = hitBy((b, w) => { if (w && w.at - b.t < 0.2) b.dodge(0, -1); }); assert.equal(a.lost, 0); assert.ok(a.dodged); assert.equal(hitBy((b, w) => (w ? { x: 0, z: -1 } : undefined)).lost, 0);
});
test("battle: pendamping menyembuhkan saat HP utama di bawah 60%, dan hanya dua yang ikut", () => {
  const b = new Battle({ main: mon("flare_fox", 5), supports: [mon("leaf_bunny", 5), mon("leaf_bunny", 5), mon("leaf_bunny", 5)], foe: mon("leaf_bunny", 5) }); assert.equal(b.supports.length, 2); b.main.hp = Math.round(b.main.max * 0.4); assert.equal(b.decide(b.supports[0]).kind, "heal"); let healed = false; for (let i = 0; i < 180; i++) healed ||= b.step(1 / 60).some((e) => e.type === "heal" && e.on === b.main); assert.ok(healed); b.main.hp = b.main.max; assert.notEqual(b.decide(b.supports[1])?.kind, "heal");
});
test("battle: menang memberi EXP penuh, separuh untuk pendamping, dan serpihan; kalah tidak mengurangi apa pun", () => {
  let s = startSave({ sp: "flare_fox", g: "m", name: "Bara", now: T }); assert.equal(toggleSupport(s, "s9"), null); s = toggleSupport(s, "s0"); assert.equal(supportsOf(s).length, 1); const foe = wildFoe(s.main, "setara", () => 0.1); assert.equal(foe.g, undefined); assert.equal(foe.lv, s.main.lv);
  const w = reward(s, { won: true, foe, level: "sulit", now: T, rnd: () => 0 }), l = reward(s, { won: false, foe, level: "sulit", now: T }); assert.equal(w.save.inv[SHARD.id], 3); assert.equal(w.save.prog.win, 1); assert.ok(w.exp > l.exp && l.exp > 0); assert.equal(w.helpers[0].exp, Math.round(w.exp / 2)); assert.deepEqual(l.save.inv, s.inv); assert.ok(l.save.main.lv >= s.main.lv); assert.equal(l.save.prog.lose, 1); const back = decode(encode(w.save)); assert.equal(back.inv[SHARD.id], 3); assert.equal(back.prog.win, 1); assert.equal(back.forest.s0.st, "support");
});
test("battle: serpihan menaikkan tingkat skill yang terbuka, sampai batasnya", () => {
  let s = startSave({ sp: "flare_fox", g: "f", name: "Bara", now: T }); assert.equal(upgrade(s, "main", "ember_claw"), null, "belum punya serpihan"); s = { ...s, inv: { ...s.inv, [SHARD.id]: 20 } }; assert.equal(upgradeCost(s.main, "flame_ring"), null, "masih terkunci"); s = upgrade(s, "main", "ember_claw"); assert.equal(s.inv[SHARD.id], 15); s = upgrade(s, "main", "ember_claw"); assert.equal(s.inv[SHARD.id], 3); assert.equal(s.main.sk.ember_claw, 3); assert.equal(upgradeCost(s.main, "ember_claw"), null); assert.equal(decode(encode(s)).main.sk.ember_claw, 3);
});
test("battle: dermaga dikenali sebagai tempat berlayar tanpa menambah jumlah area pulau", () => { assert.equal(areaAt(0, DOCK.z)?.id, "dermaga"); assert.equal(AREAS.length, 7); assert.ok(!AREAS.some((a) => a.id === "dermaga")); });
