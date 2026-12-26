import test from "node:test";
import assert from "node:assert/strict";
import { MISSIONS, pickMission } from "../../public/js/backend/missions.js";
import { MISSION_TYPES } from "../../public/js/shared/config.js";
import { cleanName } from "../../public/js/backend/sanitize.js";
import { pickNextHost } from "../../public/js/backend/helpers.js";

test("misi: selalu berganti dan targetnya masuk akal", () => {
  for (const m of MISSIONS) { assert.ok(MISSION_TYPES[m.type].min <= m.target && m.target <= MISSION_TYPES[m.type].max); assert.notEqual(pickMission(m, () => 0).title, m.title); }
});
test("nama panggilan dibersihkan", () => {
  assert.equal(cleanName("  Rubah   Kilat ", 14), "Rubah Kilat");
  assert.equal(cleanName("<b>Kiki</b>", 14), "bKikib");
  assert.equal(cleanName("Asuna", 14), "Asuna");
  for (const n of ["A", "", null, {}, "081234567890", "b4ngs4t", "asu", "f u c k"]) assert.equal(cleanName(n, 14), null, String(n));
  assert.equal([...cleanName("SangatPanjangSekaliNamanya", 14)].length, 14);
});
test("host pengganti = pemain online paling awal", () => {
  const room = { players: { h: { joinedAt: 1 }, a: { joinedAt: 2 }, b: { joinedAt: 3 } }, presence: { h: { online: false }, a: { online: false }, b: { online: true } } };
  assert.equal(pickNextHost(room, "h"), "b");
});
