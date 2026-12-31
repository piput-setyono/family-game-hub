import test from "node:test";
import assert from "node:assert/strict";
import { GAMES, OPTIONS, cleanOptions } from "../../public/js/shared/games.js";
import { ROOM } from "../../public/js/shared/config.js";
import { spawnPoint } from "../../public/js/shared/track.js";
import { SEATS } from "../../public/monster/js/data/social.js";
import { assignRoles, activeRoles, mine, holders } from "../../public/js/shared/naga.js";
import { G3 as RULES } from "../../public/js/shared/g3.js";

test("batas pemain: tidak ada game atau tempat bersama yang lebih dari delapan", () => {
  for (const [id, g] of Object.entries(GAMES)) assert.equal(g.max, id === "karambol" ? 4 : 8, id); assert.equal(ROOM.MAX_PLAYERS, 8); assert.equal(SEATS, 8);
});
test("batas pemain: delapan orang mulai di tempat yang berbeda di semua game 3D", () => {
  const ids = Array.from({ length: 8 }, (_, i) => [`p${i}`, { ride: "0" }]); let n = 0;
  for (const [g, r] of Object.entries(RULES)) { if (GAMES[g].max < 8 || ["zuma", "benteng"].includes(g)) continue; const modes = Object.keys(OPTIONS[g].mode?.choices ?? { "": 1 }); for (const mode of modes) { if (g === "olahraga") continue; const { p3, scores } = r.setup(ids, cleanOptions(g, { mode }), 7), P = Object.values(p3); assert.equal(Object.keys(scores).length, 8, g); for (let i = 0; i < 8; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y, P[i].z - P[j].z) > 1, `${g} ${mode} pemain ${i} dan ${j}`); n++; } }
  assert.ok(n >= 12, String(n)); const K = ids.map((_, i) => spawnPoint(i)); for (let i = 0; i < 8; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(K[i].x - K[j].x, K[i].y - K[j].y) > 48);
});
test("Naga Kecil: delapan pemain berbagi tiga peran", () => { const roles = assignRoles(Array.from({ length: 8 }, (_, i) => ({ id: `p${i}` }))), act = activeRoles(roles, Object.keys(roles)); for (const r of ["kecil", "tengah", "besar"]) { const h = holders(act, r); assert.ok(h.length >= 2 && h.length <= 3); assert.ok(h.every((id) => mine(4, h, id).some(Boolean))); } });
test("tingkat Ahli dan kelas kecepatan ada di permainan yang memakai tingkat, dan nilai lama tetap berlaku", async () => {
  for (const g of ["runner", "traffic", "trail", "hamster", "panah", "karambol", "atletik", "zuma", "benteng", "olahraga", "naga"]) assert.deepEqual(Object.keys(OPTIONS[g].level.choices), ["mudah", "sedang", "sulit", "ahli"], g);
  const { motoSpec } = await import("../../public/js/shared/moto.js"), { kartSpec } = await import("../../public/js/shared/superkart.js"); for (const f of [motoSpec, kartSpec]) { assert.deepEqual(f("0"), f("0", "biasa")); assert.ok(f("0", "santai").top < f("0").top && f("0", "kilat").top > f("0").top * 1.2); } for (const g of ["moto", "superkart"]) assert.equal(cleanOptions(g, {}).kelas, "biasa");
  const { nagaPlan } = await import("../../public/js/shared/naga.js"), calc = (t) => { const [a, o, b] = t.split(" "); return { "+": +a + +b, "−": a - b, "×": a * b, ":": a / b }[o]; }; let sums = 0; for (let seed = 1; seed < 60; seed++) for (const m of nagaPlan(seed, "ahli").meals) for (const x of m) { assert.equal(calc(x.text), x.n, x.text); sums++; } assert.ok(sums > 300);
});
