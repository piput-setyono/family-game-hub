import test from "node:test";
import assert from "node:assert/strict";
import { attitude, curve } from "../../public/js/core/tilt.js";
const near = (a, b, m = 0.6) => assert.ok(Math.abs(a - b) < m, `${a} bukan ${b}`);
/** Sikap perangkat dari putaran nyata: tegak menghadap pemain, rebah `lean`, lalu diputar seperti setir `roll` derajat ke kanan, dengan layar pada sudut `angle`. */
function pose(roll, lean, angle) { const r = (roll * Math.PI) / 180, l = (lean * Math.PI) / 180, q = (angle * Math.PI) / 180, sx = -Math.sin(r), k = Math.cos(r), sy = k * Math.cos(l), z = k * Math.sin(l), x = sx * Math.cos(q) + sy * Math.sin(q), y = -sx * Math.sin(q) + sy * Math.cos(q); return { beta: (Math.atan2(y, Math.hypot(x, z)) * 180) / Math.PI, gamma: (Math.atan2(-x, z) * 180) / Math.PI }; }
test("miring: setir ke kanan selalu positif di segala posisi layar dan kerebahan", () => {
  for (const angle of [0, 90, 180, 270]) for (const lean of [15, 40, 70]) for (const roll of [-25, 0, 25]) { const p = pose(roll, lean, angle), a = attitude(p.beta, p.gamma, angle); near(a.roll, roll); near(a.lean, lean); }
});
test("miring: daerah mati di tengah, penuh pada 27 derajat, dan tidak pernah lebih dari 1", () => { assert.equal(Math.abs(curve(2.5)), 0); assert.ok(curve(12) > 0.3 && curve(12) < 0.45); assert.equal(curve(27), 1); assert.equal(curve(-80), -1); });
