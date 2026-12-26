import test from "node:test";
import assert from "node:assert/strict";
import { Maze, LEVEL, CELL, MAZE, MAZE_SCORE, doorOpen } from "../../public/js/shared/maze.js";
import { applyMazeEvents, initialMaze, mazeResults, sanitizeMazeEvents, everyoneOut } from "../../public/js/backend/maze-logic.js";
import { cleanOptions, matchPoints, OPTIONS } from "../../public/js/shared/games.js";
import { isCorrect, answerPoints, nextDue, normalize } from "../../public/js/shared/face.js";
import { STARTER } from "../../public/js/shared/faces-starter.js";
import { cleanImage, cleanQuestion, faceResults } from "../../public/js/backend/face-logic.js";
import { mergeStats } from "../../public/js/backend/helpers.js";

test("labirin: sama dari seed yang sama, selalu bisa diselesaikan tanpa kunci, kunci cukup", () => {
  for (const n of [7, 9, 13, 21]) for (const lv of Object.keys(LEVEL)) for (let s = 1; s <= 25; s++) {
    const m = new Maze(s * 7919 + n, n, lv), d = m.distances(0, (x) => x.type === "door"), keys = Object.values(m.items).filter((i) => i.kind === "key");
    assert.ok(m.exit !== 0 && d[m.exit] !== Infinity, `${n} ${lv} ${s}`); assert.ok(keys.length > m.chests.length && keys.every((k) => d[k.cell] !== Infinity));
    if (s === 1) assert.deepEqual(JSON.stringify(new Maze(s * 7919 + n, n, lv)), JSON.stringify(m));
  }
});
const T0 = 1_000_000, race = { startAt: T0, endAt: T0 + 240000 }, maze = new Maze(12345, 9, "easy");
const fresh = (mode, ...ids) => ({ scores: Object.fromEntries(ids.map((id, i) => [id, initialMaze(i, mode, T0)])) });
const run = (live, uid, ev, at, { mode = "survival", now = ev.t, others = {} } = {}) => applyMazeEvents(live, uid, sanitizeMazeEvents([ev]), { race, maze, mode, now, online: new Set(["a", "b", "c"]), positions: { [uid]: { ...at, t: now }, ...others } });
const byKind = (k) => Object.entries(maze.items).find(([, i]) => i.kind === k);
const reachable = maze.distances(0, (x) => x.type === "door");
const [cid, crystal] = Object.entries(maze.items).find(([, i]) => i.kind === "crystal" && reachable[i.cell] > 6 && reachable[i.cell] !== Infinity);

test("maze: kristal sah dihitung sekali; terlalu cepat, terlalu jauh, atau lewat tembok ditolak", () => {
  const live = fresh("survival", "a", "b");
  assert.equal(run(live, "a", { k: "i", id: cid, t: T0 + 500 }, crystal).rejected[0].why, "path");
  assert.equal(run(live, "a", { k: "i", id: cid, t: T0 + 60000 }, { x: 60, z: 60 }).rejected[0].why, "position");
  assert.deepEqual(run(live, "a", { k: "i", id: cid, t: T0 + 60000 }, crystal).accepted, [cid]);
  assert.equal(live.scores.a.score, MAZE_SCORE.crystal);
  assert.equal(run(live, "b", { k: "i", id: cid, t: T0 + 61000 }, crystal).rejected[0].why, "taken");
  const [chest, spot] = byKind("chest"); // ruang hadiah masih terkunci
  assert.equal(run(live, "a", { k: "i", id: chest, t: T0 + 200000 }, spot).rejected[0].why, "path");
});
test("maze: pintu terkunci butuh kunci, lalu peti bisa diambil", () => {
  const live = fresh("survival", "a"), door = Object.values(maze.doors).find((d) => d.type === "locked"), [key, kp] = byKind("key"), [chest, cp] = byKind("chest");
  assert.equal(run(live, "a", { k: "d", id: door.id, t: T0 + 90000 }, door).rejected[0].why, "key");
  run(live, "a", { k: "i", id: key, t: T0 + 120000 }, kp); assert.deepEqual(live.scores.a.bag, ["key"]);
  assert.equal(run(live, "a", { k: "d", id: door.id, t: T0 + 170000 }, door).accepted.length, 1); assert.equal(doorOpen(door, live.doors[door.id], T0 + 170001), true); assert.deepEqual(live.scores.a.bag, []);
  assert.equal(run(live, "a", { k: "i", id: chest, t: T0 + 180000 }, cp).accepted.length, 1);
  assert.equal(live.scores.a.score, MAZE_SCORE.chest + 2 * MAZE_SCORE.goal);
});
test("maze: gangguan mengenai lawan, ditahan perisai, dan ada masa kebal", () => {
  const live = fresh("survival", "a", "b"), at = maze.center(0), o = { others: { b: { ...at, t: T0 } } }; live.scores.a.bag = ["slow", "fog", "reverse"]; live.fx = { b: { shield: T0 + 9e4 } };
  run(live, "a", { k: "u", item: "slow", t: T0 + 1000 }, at, o); assert.equal(live.fx.b.slow, undefined); assert.equal(live.fx.b.shield, null);
  run(live, "a", { k: "u", item: "fog", t: T0 + 2000 }, at, o); assert.ok(live.fx.b.fog > T0 + 2000);
  assert.equal(run(live, "a", { k: "u", item: "reverse", t: T0 + 3000 }, at, o).rejected[0].why, "target"); assert.deepEqual(live.scores.a.bag, ["reverse"]);
  assert.equal(run(live, "a", { k: "u", item: "speed", t: T0 + 4000 }, at, o).rejected[0].why, "bag");
  const team = fresh("team", "a", "b", "c"); team.scores.a.bag = ["slow"]; // a & c satu tim
  run(team, "a", { k: "u", item: "slow", t: T0 + 1000 }, at, { mode: "team", others: { b: { x: 20, z: 20, t: T0 }, c: { ...at, t: T0 } } }); assert.ok(team.fx.b.slow && !team.fx.c);
});
test("maze: urutan keluar menentukan bonus; setelah keluar tidak bisa mengambil apa pun", () => {
  const live = fresh("race", "a", "b"), x = maze.exitPoint;
  run(live, "b", { k: "x", t: T0 + 100000 }, x, { mode: "race" }); run(live, "a", { k: "x", t: T0 + 110000 }, x, { mode: "race" });
  assert.equal(live.scores.b.score, MAZE_SCORE.race[0] + MAZE_SCORE.goal); assert.equal(live.scores.a.out, 2);
  assert.equal(run(live, "b", { k: "i", id: cid, t: T0 + 200000 }, crystal).rejected[0].why, "out"); assert.ok(everyoneOut(live, () => true));
  assert.deepEqual(mazeResults({ a: { name: "A", char: "fox" }, b: { name: "B", char: "frog" } }, live, "race").map((r) => r.uid), ["b", "a"]);
});
test("maze: masukan rusak dibuang", () => assert.deepEqual(sanitizeMazeEvents([null, { k: "i", id: "constructor", t: 1 }, { k: "u", item: "crystal", t: 1 }, { k: "u", item: "__proto__", t: 1 }, { k: "x" }]), []));

test("pengaturan host hanya menerima pilihan yang tersedia", () => {
  assert.deepEqual(cleanOptions("maze", { mode: "race", size: 9999, minutes: "3", difficulty: "constructor", x: 1 }), { mode: "race", difficulty: "easy", size: 9, minutes: 3 });
  assert.deepEqual(Object.keys(cleanOptions("face")), Object.keys(OPTIONS.face)); assert.deepEqual(cleanOptions("kart", { a: 1 }), {});
});
test("poin peringkat 0-100 dan tidak bergantung pada skala skor game", () => {
  const rows = (...s) => s.map((score, i) => ({ score, rank: i + 1 }));
  assert.deepEqual(matchPoints(rows(1400, 700, 0)), matchPoints(rows(14, 7, 0))); assert.deepEqual(matchPoints(rows(10, 5)), [100, 20]); assert.deepEqual(matchPoints(rows(500)), [0]);
  let p = mergeStats(null, "kart", { name: "A", char: "fox", score: 900, pts: 100, win: true }); p = mergeStats(p, "maze", { name: "A", char: "fox", score: 50, pts: 20, win: false });
  assert.deepEqual([p.games, p.wins, p.points, p.by.kart.best, p.by.maze.points], [2, 1, 120, 900, 20]);
});
test("jawaban: ejaan longgar, tetapi nama lain tetap salah", () => {
  const q = { answer: "Ki Hajar Dewantara", aliases: ["Soewardi"] };
  for (const ok of ["ki hajar dewantara", "Hajar Dewantara", "hajar dewantoro", "HAJAR-DEWANTARA", "soewardi"]) assert.ok(isCorrect(ok, q), ok);
  for (const no of ["", "ki", "dewa", "Soekarno", "x"]) assert.ok(!isCorrect(no, q), no);
  assert.ok(isCorrect("sukarno", { answer: "Soekarno", aliases: ["Sukarno"] })); assert.ok(!isCorrect("ronaldinho", { answer: "Ronaldo" })); assert.equal(normalize("Dr. Ir. José"), "jose");
});
test("poin jawaban: cepat lebih besar, petunjuk mengurangi, pertama dapat bonus", () => {
  const b = { points: 100, startAt: 0, endAt: 40000, hints: 0, first: false };
  assert.equal(answerPoints({ ...b, now: 0 }), 100); assert.equal(answerPoints({ ...b, now: 40000 }), 50); assert.equal(answerPoints({ ...b, now: 0, hints: 2 }), 70); assert.equal(answerPoints({ ...b, now: 0, first: true }), 125);
  const f = { phase: "play", stage: 0, startAt: 0, endAt: 1000 }; assert.equal(nextDue(f, "medium", false), 180); assert.equal(nextDue({ ...f, stage: 4 }, "medium", false), 1000); assert.equal(nextDue(f, "medium", true), 0);
});
test("soal dan foto divalidasi; petunjuk yang membocorkan jawaban dibuang", () => {
  assert.deepEqual(cleanQuestion({ answer: "Albert Einstein", clues: ["Nama depannya Albert", "Lahir di Ulm"], cat: "zzz" }).clues, ["Lahir di Ulm"]);
  assert.equal(cleanQuestion({ answer: " " }), null); assert.equal(cleanQuestion(null), null); assert.equal(cleanQuestion({ answer: "A<script>" }).answer, "A script");
  for (const l of Object.values(STARTER)) for (const s of l) { const c = cleanQuestion(s); assert.equal(c.clues.length, 3, s.answer); assert.ok(isCorrect(s.answer, c)); }
  const ok = "data:image/jpeg;base64,AAAA", img = { low: Array(4).fill(ok), tiles: Array(16).fill(ok) };
  assert.ok(cleanImage(img)); assert.equal(cleanImage({ ...img, low: Array(4).fill("https://x/y.jpg") }), null); assert.equal(cleanImage({ ...img, tiles: Array(16).fill('data:image/svg+xml;base64,AAAA') }), null);
  assert.deepEqual(faceResults({ a: { name: "A" }, b: { name: "B" } }, { scores: { a: { score: 1 }, b: { score: 9 } } }).map((r) => r.uid), ["b", "a"]);
});

import { stepWalker, blocked } from "../../public/js/games/maze/physics.js";
import { makeBoard, QUESTIONS, QUESTION_IDS, remaining, BOARD } from "../../public/js/shared/cartoon.js";
import { nextAsker } from "../../public/js/backend/helpers.js";
test("pejalan maze tidak pernah menembus dinding atau pintu, dan tidak melebihi batas kecepatan", () => {
  let s = 3; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 12; n++) {
    const m = new Maze(n + 5, 9, "medium"), p = { ...m.spawn(n % 8), stamina: 1 }; let inp = {}, fx = {};
    for (let i = 0; i < 4000; i++) {
      if (i % 25 === 0) { inp = { f: rnd() * 2 - 0.6, s: rnd() * 2 - 1, run: rnd() < 0.7 }; p.a = rnd() * 6.28; fx = rnd() < 0.3 ? { speed: 1 } : {}; }
      const c0 = m.cellAt(p.x, p.z), x = p.x, z = p.z; stepWalker(m, p, inp, fx, {}, 0, 1 / 30); const c1 = m.cellAt(p.x, p.z);
      assert.ok(Math.hypot(p.vx, p.vz) <= MAZE.MAX_SPEED && Math.hypot(p.x - x, p.z - z) < 0.6);
      if (c0 !== c1) { const d = [0, 1, 2, 3].find((k) => m.next(c0, k) === c1); assert.ok(d !== undefined && !blocked(m, c0, d, {}, 0), `tembus ${c0}->${c1}`); }
    }
  }
});
test("papan kartun: 20 wajah unik, selalu bisa dipersempit menjadi satu", () => {
  for (let s = 1; s <= 200; s++) {
    const b = makeBoard(s * 7919); assert.equal(b.length, BOARD); assert.equal(new Set(b.map((f) => f.name)).size, BOARD);
    const i = s % BOARD, asked = Object.fromEntries(QUESTION_IDS.map((q) => [q, { q, yes: !!QUESTIONS[q].test(b[i]) }])); assert.deepEqual(remaining(b, asked), [i]);
  }
  assert.deepEqual(makeBoard(9), makeBoard(9)); assert.equal(remaining(makeBoard(9), null).length, BOARD);
});
test("giliran bertanya melewati pemain yang offline atau sudah selesai", () => {
  const players = { a: { joinedAt: 1 }, b: { joinedAt: 2 }, c: { joinedAt: 3 } }, live = { scores: { a: {}, b: { a: 4 }, c: {} } };
  assert.equal(nextAsker(players, live, () => true, "a", 4), "c"); assert.equal(nextAsker(players, live, () => true, "c", 4), "a"); assert.equal(nextAsker(players, live, (id) => id === "a", "a", 4), "a"); assert.equal(nextAsker(players, { scores: { b: { a: 4 } } }, () => true, "b", 4), null);
});
