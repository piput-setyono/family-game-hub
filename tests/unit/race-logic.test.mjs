import test from "node:test";
import assert from "node:assert/strict";
import { applyEvents, computeResults, initialScore, sanitizeEvents, isMissionDone } from "../../public/js/backend/race-logic.js";
import { generateItems, CHECKPOINTS, SOLIDS, BUMPERS, DECOR, PATH, TRACK_HALF, inLake, insideIsland, spawnPoint } from "../../public/js/shared/track.js";
import { SCORE, ITEM } from "../../public/js/shared/config.js";

const items = generateItems(42), T0 = 1_000_000;
const race = { startAt: T0, endAt: T0 + 120000 };
const fresh = (...ids) => ({ scores: Object.fromEntries(ids.map((id, i) => [id, initialScore(spawnPoint(i), T0)])) });
const at = (p, t) => ({ x: p.x, y: p.y, t });
const claim = (live, uid, ev, p, now = ev.t, mission) => applyEvents(live, uid, sanitizeEvents([ev]), { race, items, mission, pos: at(p, now), now });

test("arena sama untuk seed sama, berbeda untuk seed lain, dan semua item terjangkau", () => {
  assert.deepEqual(generateItems(42), items);
  assert.notDeepEqual(generateItems(43), items);
  for (let s = 1; s < 200; s++) {
    const list = Object.values(generateItems(s * 104729));
    assert.equal(list.length, ITEM.COINS + ITEM.GEMS);
    for (const it of list) for (const b of SOLIDS) assert.ok(Math.hypot(b.x - it.x, b.y - it.y) > b.r + 20);
  }
  for (const p of PATH) assert.ok(!inLake(p.x, p.y, TRACK_HALF) && insideIsland(p.x, p.y, TRACK_HALF));
  assert.ok(DECOR.length > 60 && BUMPERS.length > 0);
});
test("koin sah menambah skor; koin yang sudah diambil ditolak sampai muncul lagi", () => {
  const live = fresh("a", "b"), c = items.c5, t = T0 + 20000;
  assert.deepEqual(claim(live, "a", { k: "i", id: "c5", t }, c).accepted, ["c5"]);
  assert.equal(live.scores.a.score, SCORE.COIN);
  assert.equal(claim(live, "b", { k: "i", id: "c5", t: t + 100 }, c).rejected[0].why, "taken");
  assert.equal(live.scores.b.score, 0);
  assert.equal(claim(live, "b", { k: "i", id: "c5", t: t + ITEM.RESPAWN_MS + 1 }, c).accepted.length, 1);
});
test("klaim curang ditolak", () => {
  const t = T0 + 20000, c = items.c5, far = items.c20;
  const why = (ev, p, now, live = fresh("a")) => claim(live, "a", ev, p, now).rejected[0]?.why;
  assert.equal(why({ k: "i", id: "c5", t }, far), "position");
  const live = fresh("a"); claim(live, "a", { k: "i", id: "c5", t }, c);
  assert.equal(why({ k: "i", id: "c20", t: t + 300 }, far, t + 300, live), "speed");
  assert.equal(why({ k: "i", id: "c5", t: t + 5000 }, c, t), "time", "masa depan");
  assert.equal(why({ k: "i", id: "c5", t: T0 - 10 }, c), "time", "sebelum start");
  assert.equal(why({ k: "i", id: "c5", t: race.endAt + 5 }, c), "time", "setelah finish");
  assert.equal(why({ k: "i", id: "c99", t }, c), "unknown");
  assert.equal(applyEvents(fresh("a"), "asing", [{ k: "i", id: "c5", t }], { race, items, pos: at(c, t), now: t }).accepted.length, 0);
});
test("masukan rusak dibuang", () => {
  assert.deepEqual(sanitizeEvents("x"), []);
  assert.deepEqual(sanitizeEvents([null, 1, { k: "i", id: "__proto__", t: 1 }, { k: "i", id: "c1" }, { k: "c", n: 99, t: 1 }, { k: "score", t: 1 }, { k: "i", id: "c1", t: NaN }]), []);
  assert.equal(sanitizeEvents(Array(500).fill({ k: "i", id: "c1", t: 1 })).length, 24);
});
test("putaran hanya sah bila checkpoint berurutan", () => {
  const live = fresh("a"); let t = T0 + 1000;
  assert.equal(claim(live, "a", { k: "c", n: 0, t }, CHECKPOINTS[0]).rejected[0].why, "sequence");
  for (const n of [1, 2, 3, 4, 5, 6, 7, 0]) { t += 3000; assert.equal(claim(live, "a", { k: "c", n, t }, CHECKPOINTS[n]).accepted.length, 1, `cp ${n}`); }
  assert.equal(live.scores.a.laps, 1);
  assert.equal(live.scores.a.score, SCORE.LAP);
});
test("bonus misi diberikan tepat sekali", () => {
  const live = fresh("a"), mission = { type: "coins", target: 1 };
  claim(live, "a", { k: "i", id: "c5", t: T0 + 20000 }, items.c5, undefined, mission);
  assert.equal(live.scores.a.score, SCORE.COIN + SCORE.MISSION);
  claim(live, "a", { k: "i", id: "c6", t: T0 + 30000 }, items.c6, undefined, mission);
  assert.equal(live.scores.a.score, 2 * SCORE.COIN + SCORE.MISSION);
  assert.equal(isMissionDone(null, live.scores.a), false);
});
test("peringkat akhir memakai skor server dan mengabaikan pemain yang keluar", () => {
  const live = fresh("a", "b", "c"); live.scores.b.score = 50; live.scores.a.score = 10;
  const r = computeResults({ a: { name: "A", char: "fox" }, b: { name: "B", char: "frog" }, telat: { name: "T", char: "fox" } }, live);
  assert.deepEqual(r.map((x) => [x.uid, x.rank]), [["b", 1], ["a", 2]]);
});
