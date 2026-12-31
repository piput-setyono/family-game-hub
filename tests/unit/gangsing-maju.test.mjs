import test from "node:test";
import assert from "node:assert/strict";
import { BLADES, FREE, SLOTS, SLOT_IDS, START_KIT } from "../../public/gangsing/js/data/parts.js";
import { EVOS, MISSIONS, PAY, PRICE, TOP_LEVEL, bonus, buy, cleanGrowth, dayKey, evoOf, evolve, has, levelCost, levelOf, merge, missionsOf, owned, payBot, payDuel, today, track, train } from "../../public/gangsing/js/systems/growth.js";
import { RULES, cleanSave, openSave, keepSave, packCard, readCard } from "../../public/gangsing/js/systems/save.js";
import { spec } from "../../public/gangsing/js/systems/battle.js";
import { bladeLook, coreLook, footLook } from "../../public/gangsing/js/entities/looks.js";
const rich = (o = {}) => ({ ...cleanSave(null), coin: 999999, gem: 999, ...o });

test("kemajuan: simpanan Tahap 1 tetap utuh dan semua komponennya tetap dimiliki", () => {
  const old = cleanSave({ v: 1, kit: { blade: "bulu_feniks", core: "giro", foot: "luncur", launcher: "tepat" }, win: { mudah: 4 }, lose: 2, seen: true, duel: { w: 3, l: 1 } }); assert.equal(old.kit.blade, "bulu_feniks"); assert.equal(old.win.mudah, 4); assert.equal(old.duel.w, 3); assert.deepEqual(owned(old), [16, 60]); for (const k of SLOT_IDS) for (const id of FREE[k]) assert.equal(levelOf(old, k, id), 1);
  assert.equal(cleanSave({ kit: { blade: "raja_naga" } }).kit.blade, START_KIT.blade, "yang belum dimiliki tidak bisa dipasang"); const bad = cleanSave({ coin: -5, gem: 1.5, own: { blade: { raja_naga: 99, __proto__: 3, asing: 2 } }, evo: { raja_naga: 9, cakar_naga: 3 }, day: { k: "x", done: ["constructor", "menang2"] } }); assert.equal(bad.coin, 0); assert.equal(bad.own.blade.raja_naga, TOP_LEVEL); assert.equal(evoOf(bad, "raja_naga"), 3); assert.equal(evoOf(bad, "cakar_naga"), 0, "evolusi perlu level"); assert.deepEqual(bad.day.done, ["menang2"]);
});
test("kemajuan: membeli, menaikkan level, dan berevolusi hanya bila cukup", () => {
  const poor = cleanSave(null); assert.equal(buy(poor, "blade", "raja_naga"), null); assert.equal(train(poor, "blade", "cakar_naga"), null); let s = rich(); assert.equal(buy(s, "blade", "cakar_naga"), null, "sudah punya"); assert.equal(buy(s, "blade", "asing"), null); s = buy(s, "blade", "raja_naga"); assert.equal(s.coin, 999999 - PRICE.blade); assert.ok(has(s, "blade", "raja_naga")); assert.equal(train(s, "blade", "kuku_naga"), null, "belum dimiliki");
  let paid = 0; for (let lv = 1; lv < TOP_LEVEL; lv++) { if (evoOf(s, "raja_naga") + 1 < 4 && lv < EVOS[evoOf(s, "raja_naga") + 1].level) assert.equal(evolve(s, "raja_naga"), null); const before = s.coin; s = train(s, "blade", "raja_naga"); paid += before - s.coin; const e = evolve(s, "raja_naga"); if (e) s = e; } assert.equal(paid, levelCost(1) * 45); assert.equal(train(s, "blade", "raja_naga"), null); assert.equal(evoOf(s, "raja_naga"), 3); assert.equal(999 - s.gem, 50); assert.equal(evolve(s, "raja_naga"), null); assert.deepEqual(cleanSave(JSON.parse(JSON.stringify(s))), s);
});
test("kemajuan: tambahan kekuatan paling banyak 5%, dan tidak ikut ke kartu untuk duel", () => {
  let s = rich(); assert.equal(bonus(s, s.kit), 0); for (const k of SLOT_IDS) for (let i = 1; i < TOP_LEVEL; i++) s = train(s, k, s.kit[k]); for (let i = 0; i < 3; i++) s = evolve(s, s.kit.blade); assert.ok(Math.abs(bonus(s, s.kit) - 0.05) < 1e-9); assert.ok(spec(s.kit, bonus(s, s.kit)).atk > spec(s.kit).atk);
  const c = readCard(packCard(s)); assert.deepEqual(c, { kit: s.kit, w: 0, evo: 3, same: true }); assert.deepEqual(Object.keys(spec(c.kit)).length, Object.keys(spec(s.kit)).length); assert.equal(readCard("cakar_naga|besi|kilat|tarik|2").same, false, "versi lama dikenali"); assert.equal(readCard(`x|y|z|q|1|99|${RULES}`).evo, 3); assert.ok(packCard(s).length < 80);
});
test("misi: tiga berbeda tiap hari, sama di semua HP, dibayar sekali, dan jam mundur tidak memberi lagi", () => {
  for (let d = 20270101; d < 20270130; d++) { const m = missionsOf(d); assert.equal(new Set(m).size, 3); assert.deepEqual(m, missionsOf(d)); } assert.equal(dayKey(new Date(2027, 0, 5)), 20270105);
  let s = today(cleanSave(null), 20270110), all = {}; for (const id of missionsOf(20270110)) { const m = MISSIONS[id]; if (m.kind !== "bilah") all[m.kind] = m.need; } let r = track(s, all, 20270110); if (missionsOf(20270110).includes("ganti2")) { r = track(r.save, { pakai: "cakar_naga" }, 20270110); r = track(r.save, { pakai: "raja_naga" }, 20270110); } assert.equal(r.save.day.done.length, 3); assert.equal(r.save.coin, 3 * PAY.mission); assert.equal(r.save.gem, 3 * PAY.missionGem); const again = track(r.save, all, 20270110); assert.equal(again.done.length, 0); assert.equal(again.save.coin, r.save.coin);
  assert.equal(today(again.save, 20270109).day.k, 20270110); assert.equal(today(again.save, 20270111).day.done.length, 0); let u = today(cleanSave(null), 20270110); for (let i = 0; i < 3; i++) u = track(u, { pakai: "cakar_naga" }, 20270110).save; assert.equal(u.day.n.bilah, 1, "Bilah yang sama dihitung sekali");
});
test("hadiah: menang lebih banyak, dan duel dibatasi lima kali sehari", () => {
  const s = cleanSave(null), w = payBot(s, "mudah", true), l = payBot(s, "mudah", false); assert.deepEqual([w.coin, w.gem, l.coin, l.gem], [30, 1, 12, 0]); let d = today(s, 20270110), sum = 0; for (let i = 0; i < 9; i++) { const p = payDuel(d, 20270110); sum += p.coin; d = p.save; } assert.equal(sum, 75); assert.equal(payDuel(d, 20270111).coin, 15);
});
test("simpanan akun: penyatuan dua HP tidak menghilangkan komponen, level, atau kemenangan", () => {
  let a = { ...rich(), at: 10 }, b = { ...rich(), at: 20, coin: 50 }; a = train(buy(a, "core", "titan"), "blade", "cakar_naga"); b = { ...buy({ ...b, coin: 900 }, "foot", "badai"), win: { ...b.win, sulit: 7 } }; const m = merge(a, b); assert.ok(has(m, "core", "titan") && has(m, "foot", "badai")); assert.equal(levelOf(m, "blade", "cakar_naga"), 2); assert.equal(m.win.sulit, 7); assert.equal(m.coin, b.coin); assert.deepEqual(cleanSave(m).own, m.own); let full = rich(); for (const k of SLOT_IDS) for (const id of Object.keys(SLOTS[k].list)) full.own[k][id] = 10; for (const id of Object.keys(BLADES)) full.evo[id] = 3; assert.ok(JSON.stringify(full).length < 5900, `${JSON.stringify(full).length} huruf`);
  const box = new Map(), io = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) }; keepSave(a, io, "akunku123"); assert.ok(has(openSave(io, "akunku123"), "core", "titan")); assert.ok(!has(openSave(io), "core", "titan"), "akun lain terpisah");
});
test("rupa: semua komponen punya bentuk yang sah dan model sekeluarga berbeda", () => {
  const seen = new Set(); for (const id of Object.keys(BLADES)) { const L = bladeLook(id), sig = Array.from({ length: 40 }, (_, i) => [L.low(i / 6.4), L.high(i / 6.4)].map((v) => { assert.ok(v > 0.4 && v < 1.03, `${id} ${v}`); return v.toFixed(2); })).join(); assert.ok(!seen.has(sig), id); seen.add(sig); } for (const id of Object.keys(SLOTS.core.list)) for (let t = 0; t < 7; t += 0.3) { const r = coreLook(id).r(t); assert.ok(r > 0.3 && r < 0.5); } for (const id of Object.keys(SLOTS.foot.list)) assert.equal(footLook(id).rings.length, 3);
});
