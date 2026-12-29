import test from "node:test";
import assert from "node:assert/strict";
import { SONGS } from "../../public/monster/js/data/songs.js";
import { STARS } from "../../public/monster/js/data/social.js";
import { SPECIES } from "../../public/monster/js/data/species.js";
import { GUARD, OTHER_IDS, ZONES } from "../../public/monster/js/data/zones.js";
import { LIMIT, decode, encode, startSave } from "../../public/monster/js/systems/save.js";
import { starSpots } from "../../public/monster/js/systems/social.js";
import { foeGone, foesNow, goodsNow, takeGoods, zoneOpen } from "../../public/monster/js/systems/zones.js";
import { keep } from "../../public/monster/js/systems/forest.js";
const T = 1.8e12, fresh = (lv = 1) => { const s = startSave({ sp: "flare_fox", g: "m", name: "Bara", now: T }); return { ...s, main: { ...s.main, lv } }; };
test("peta: semua titik di tiap tempat bisa didatangi, jalan bebas halangan, dan bintang selalu muat", () => {
  for (const z of Object.values(ZONES)) {
    const { plants, posts } = z.build(), clear = (x, y, r) => posts.every((p) => Math.hypot(p.x - x, p.z - y) > p.r + r); assert.ok(plants.length > 90 && plants.length < 340, `${z.id} ${plants.length}`);
    for (const [h, x, y] of z.SPOTS) { assert.ok(Math.hypot(x, y) < z.EDGE - 1, z.id); assert.ok(Math.hypot(x - z.HABITATS[h].x, y - z.HABITATS[h].z) < z.HABITATS[h].r, `${z.id} ${x},${y}`); assert.ok(clear(x, y, 0.4), `${z.id} penjaga ${x},${y}`); }
    for (const [x, y] of z.LOOT_SPOTS) { assert.ok(clear(x, y, 0.6), `${z.id} barang ${x},${y}`); assert.ok(Math.hypot(x, y) < z.EDGE - 1); } assert.ok(clear(z.START.x, z.START.z, 0.6));
    for (const line of z.TRAILS) for (let i = 1; i < line.length; i++) for (let k = 0; k <= 10; k++) { const x = line[i - 1][0] + ((line[i][0] - line[i - 1][0]) * k) / 10, y = line[i - 1][1] + ((line[i][1] - line[i - 1][1]) * k) / 10; if (Math.hypot(x, y - 34) > 3 && Math.hypot(x - z.GIANT.x, y - z.GIANT.z) > z.GIANT.r + 0.8) assert.ok(clear(x, y, 0.5), `${z.id} jalan ${x.toFixed(1)},${y.toFixed(1)}`); }
    for (let t = 1000; t < 1030; t++) assert.equal(starSpots(t, (x, y) => z.open(posts, x, y)).length, STARS.count, z.id); for (let a = 0; a < 6.28; a += 0.1) for (let r = 0; r < z.EDGE; r += 1) assert.ok(Number.isFinite(z.height(Math.sin(a) * r, Math.cos(a) * r))); assert.ok(SONGS[z.id]);
  }
});
test("peta: tempat terbuka menurut level", () => { assert.deepEqual(Object.keys(ZONES).filter((k) => zoneOpen(fresh(1), k)), ["hutan"]); assert.deepEqual(Object.keys(ZONES).filter((k) => zoneOpen(fresh(10), k)), ["hutan", "gua", "danau"]); assert.ok(Object.keys(ZONES).every((k) => zoneOpen(fresh(24), k))); });
test("penjaga: sama di semua HP, satu istimewa tiap giliran, tidak bisa ditangkap, dan hilang sampai giliran berikutnya", () => {
  for (const id of OTHER_IDS) for (const lv of [5, 30, 60, 100]) { const s = fresh(lv), a = foesNow(s, id, T); assert.deepEqual(a, foesNow(s, id, T + 500)); assert.equal(a.list.length, 6); assert.equal(a.list.filter((w) => w.guard === "great").length, 1); for (const w of a.list) { assert.equal(SPECIES[w.m.sp].category, "main"); assert.ok(w.m.lv >= lv - 1 && w.m.lv <= Math.min(100, lv + 2)); assert.equal(w.m.stage, w.m.lv > 50 ? 2 : w.m.lv > 20 ? 1 : 0); assert.equal(w.m.st, undefined); assert.equal(keep(s, w, T), null); } const g = foeGone(s, id, 2, T); assert.ok(!foesNow(g, id, T).list.some((w) => w.i === 2)); assert.equal(foesNow(g, id, T + GUARD.every).list.length, 6); for (const other of OTHER_IDS) if (other !== id) assert.equal(foesNow(g, other, T).list.length, 6); }
});
test("peta: barang diambil sekali per giliran di tiap tempat, dan simpanan membersihkan isi yang rusak", () => {
  let s = fresh(30); for (const id of OTHER_IDS) for (let k = 0; k < 6; k++) { const q = goodsNow(s, id, T).list[0], n = s.inv[q.item] ?? 0; s = takeGoods(s, id, q, T); assert.equal(s.inv[q.item], n + 1); } for (const id of OTHER_IDS) assert.equal(goodsNow(s, id, T).list.length, 0); s = foeGone(s, "gua", 1, T); assert.deepEqual(decode(encode(s)), s); assert.ok(encode(s).length < LIMIT * 0.4);
  const old = JSON.parse(encode(fresh())); delete old.prog.z; assert.deepEqual(decode(JSON.stringify(old)).prog.z, {}); assert.deepEqual(decode(encode({ ...s, prog: { ...s.prog, z: { gua: { g: "x", gm: 1e9 }, palsu: {} } } })).prog.z, { gua: { g: 0, gm: 255, l: 0, lm: 0 } });
});
test("lagu: tiap lagu punya jumlah nada yang pas dan suara yang pelan", () => { for (const q of Object.values(SONGS)) { assert.equal(q.lead.length, 32); assert.equal(q.bass.length, 8); assert.ok(q.vol <= 0.2 && q.bpm >= 70 && q.bpm <= 150); } });
