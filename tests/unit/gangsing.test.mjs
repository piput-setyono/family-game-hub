import test from "node:test";
import assert from "node:assert/strict";
import { BLADES, CORES, FEET, LAUNCHERS, SLOTS, SLOT_IDS, START_KIT, cleanKit, power } from "../../public/gangsing/js/data/parts.js";
import { RULE, Round, greenOf, quality, rng, spec } from "../../public/gangsing/js/systems/battle.js";
import { LEVELS, Rival, randomKit } from "../../public/gangsing/js/systems/ai.js";
import { cleanSave, keepSave, openSave } from "../../public/gangsing/js/systems/save.js";
import { PLACES, START, near, plants } from "../../public/gangsing/js/data/village.js";

const play = (kits, seed, levels = ["sedang", "sedang"], hook) => { const v = levels.map((l, i) => new Rival(l, seed * (7 + i * 6) + 1)), r = new Round(kits.map((k, i) => ({ spec: spec(k), ...v[i].launch() })), seed); while (!r.over) { r.step(v.map((q, i) => (q ? q.think(r, i) : {}))); hook?.(r); } return r; };
test("gangsing: katalog 60 komponen, dan tidak ada yang kalah di semua angka dari saudara sekeluarganya", () => {
  assert.deepEqual(SLOT_IDS.map((k) => Object.keys(SLOTS[k].list).length), [24, 16, 16, 4]); const group = (v) => v.fam ?? v.kind ?? "semua", per = {}; for (const k of SLOT_IDS) for (const v of Object.values(SLOTS[k].list)) per[`${k}/${group(v)}`] = (per[`${k}/${group(v)}`] ?? 0) + 1; assert.ok(Object.values(per).every((n) => n === 4), JSON.stringify(per));
  for (const k of SLOT_IDS) { const L = Object.values(SLOTS[k].list), nums = (o) => Object.values(o).filter((v) => typeof v === "number"); for (const a of L) for (const b of L) if (a !== b && group(a) === group(b)) assert.ok(nums(a).some((v, i) => v > nums(b)[i]), `${a.name} selalu kalah dari ${b.name}`); assert.equal(new Set(L.map((v) => v.name)).size, L.length); }
  assert.deepEqual(cleanKit({ blade: "constructor", core: 5, foot: "kilat", x: 1 }), { ...START_KIT, foot: "kilat" }); assert.ok(Object.values(power(START_KIT)).every((v) => v > 20 && v < 130));
});
test("gangsing: masukan yang sama memberi hasil yang sama persis, dan ronde selalu selesai", () => {
  const r = rng(3); for (let i = 1; i <= 60; i++) { const kits = [randomKit(r), randomKit(r)], a = play(kits, i), b = play(kits, i); assert.deepEqual(a.over, b.over); assert.deepEqual(a.tops.map((t) => [t.x, t.spin]), b.tops.map((t) => [t.x, t.spin])); assert.ok(a.t <= RULE.TIME + 0.1 && a.t > 3); assert.ok(["habis", "terlempar", "terlepas", "waktu"].includes(a.over.how)); }
});
test("gangsing: tombol Dorong dan Jurus punya jeda, dan jurus memakai Tenaga Roh", () => {
  const r = new Round([{ spec: spec(START_KIT), q: 1 }, { spec: spec(START_KIT), q: 1 }], 5); for (let i = 0; i < 70; i++) r.step(); assert.ok(r.canPush(0)); r.step([{ push: true }]); assert.ok(r.ev.some((e) => e.k === "dorong" && e.i === 0)); assert.ok(!r.canPush(0)); r.step([{ push: true }]); assert.ok(!r.ev.some((e) => e.k === "dorong"));
  while (!r.canSkill(0) && !r.over) r.step(); const en = r.tops[0].en; r.step([{ skill: true }]); assert.ok(r.ev.some((e) => e.k === "jurus")); assert.ok(r.tops[0].en < en - 20); assert.ok(!r.canSkill(0));
});
test("gangsing: jarum di bagian hijau sempurna, makin jauh makin lemah, dan alat yang mudah lebih lebar", () => { const { tarik, tepat } = LAUNCHERS; assert.ok(greenOf(tarik) > greenOf(tepat)); assert.equal(quality(0.5, tepat), 1); let last = 2; for (const at of [0.5, 0.35, 0.2, 0.05]) { const q = quality(at, tepat); assert.ok(q < last && q >= 0); last = q; } assert.ok(spec(START_KIT, 9).atk < spec(START_KIT).atk * 1.05, "tambahan level dibatasi 5%"); });
test("gangsing: seimbang. Pasangan keluarga paling tinggi 60% dan rakitan paling tinggi 65% (dengan toleransi sampel)", () => {
  const r = rng(11), pair = {}, kit = {}, part = {}; for (let n = 1; n <= 14000; n++) { const a = randomKit(r), b = randomKit(r), w = play([a, b], n).over.win === 0 ? 1 : 0; for (const [x, y, v] of [[a, b, w], [b, a, 1 - w]]) { const F = BLADES[x.blade].fam, G = BLADES[y.blade].fam; if (F !== G) { const p = (pair[`${F} lawan ${G}`] ??= [0, 0]); p[0] += v; p[1]++; } const q = (kit[[F, CORES[x.core].kind, FEET[x.foot].kind].join("/")] ??= [0, 0]); q[0] += v; q[1]++; for (const k of SLOT_IDS) { const m = (part[x[k]] ??= [0, 0]); m[0] += v; m[1]++; } } }
  for (const [k, [w, n]] of Object.entries(part)) assert.ok(Math.abs(w / n - 0.5) < 0.065, `${k}: ${((100 * w) / n).toFixed(0)}% dari ${n}`);
  for (const [k, [w, n]] of Object.entries(pair)) assert.ok(w / n < 0.65, `${k}: ${((100 * w) / n).toFixed(0)}%`); for (const [k, [w, n]] of Object.entries(kit)) assert.ok(w / n < 0.75 && w / n > 0.25, `${k}: ${((100 * w) / n).toFixed(0)}%`);
});
test("gangsing: tiap tingkat komputer lebih kuat dari tingkat di bawahnya, dan yang aktif mengalahkan yang diam", () => {
  const ids = Object.keys(LEVELS), r = rng(5), rate = (x, y) => { let w = 0; for (let n = 1; n <= 500; n++) w += play([randomKit(r), randomKit(r)], n, [x, y]).over.win === 0; return w / 500; }; for (let i = 1; i < ids.length; i++) assert.ok(rate(ids[i], ids[i - 1]) > 0.62, ids[i]);
});
test("gangsing: simpanan rusak dibersihkan dan kampung bisa dilewati", () => {
  const box = { getItem() { return "{rusak"; }, setItem() { throw new Error("penuh"); } }; assert.deepEqual(openSave(box), cleanSave(null)); assert.equal(keepSave(cleanSave(null), box), false); assert.equal(cleanSave({ win: { mudah: -3, ahli: 2.5, sulit: 4 } }).win.sulit, 4); assert.equal(cleanSave({ win: { mudah: -3 } }).win.mudah, 0);
  const P = plants(); assert.ok(P.length > 80); assert.equal(near(START.x, START.z), null); for (const p of PLACES) { assert.equal(near(p.door.x, p.door.z).id, p.id); for (let k = 0; k <= 20; k++) { const x = (p.door.x * k) / 20, z = START.z + ((p.door.z - START.z) * k) / 20; if (Math.hypot(x, z) > 2) assert.ok(!P.some((q) => q.big && Math.hypot(q.x - x, q.z - z) < 1), `jalan ke ${p.id} terhalang`); } }
});
test("gangsing: analog cepat terasa, tetapi tidak melempar gangsing sendiri", () => {
  const go = (x, z) => { const r = new Round([{ spec: spec(START_KIT), q: 1 }, { spec: spec(START_KIT), q: 1 }], 9); let far = 0; for (let i = 0; i < 12; i++) { r.step([{ x, z }]); far = Math.max(far, Math.hypot(r.tops[0].x, r.tops[0].z)); } return { x: r.tops[0].x, z: r.tops[0].z, far }; }, o = go(0, 0), a = go(1, 0), b = go(-1, 0), c = go(50, 0); assert.ok(a.x - o.x > 0.25 && o.x - b.x > 0.25, JSON.stringify([o, a, b])); assert.ok(a.x - b.x < 3 && a.far < 3, "tetap di dalam arena"); assert.deepEqual(a, c, "masukan berlebihan dibatasi");
  for (let seed = 1; seed < 30; seed++) { const r = new Round([{ spec: spec(START_KIT), q: 1 }, { spec: spec(START_KIT), q: 0 }], seed); for (let i = 0; i < 200 && !r.over; i++) { const t = r.tops[0], l = Math.hypot(t.x, t.z) || 1; r.step([{ x: t.x / l, z: t.z / l }]); } assert.ok(!(r.over?.win === 1 && r.over.how === "terlempar"), `benih ${seed}`); }
});
test("gangsing: Lahir Kembali memulihkan putaran yang terasa", () => {
  const kit = { blade: "bulu_feniks", core: "standar", foot: "luncur", launcher: "tarik" }, r = new Round([{ spec: spec(kit), q: 1 }, { spec: spec(START_KIT), q: 1 }], 4), t = r.tops[0]; for (let i = 0; i < 60; i++) r.step(); t.spin = 50; t.en = 69; assert.ok(!r.canSkill(0)); t.en = 100; r.step([{ skill: true }]); assert.ok(t.en <= 34); for (let i = 0; i < 61 && !r.over; i++) r.step(); assert.ok(t.healed >= 4 && t.healed < 8, `${t.healed}`);
});
