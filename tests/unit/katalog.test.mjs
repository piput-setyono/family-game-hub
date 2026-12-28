import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { CARDS, CARD_IDS, favorite, isFixed, placeOf, playName } from "../../public/js/shared/catalog.js";
import { GAME_IDS, OPTIONS, cleanOptions } from "../../public/js/shared/games.js";
import { cleanKey, nameKey, newKey, savable, showKey, suggest } from "../../public/js/shared/account.js";
import { POSES } from "../../public/js/core/poses.js";
test("katalog: semua game bisa dibuka dari tepat satu kartu, dan jenisnya dikenali kembali dari pilihan room", () => {
  assert.equal(CARD_IDS.length, 14); assert.deepEqual([...CARD_IDS].sort(), Object.keys(CARDS).sort()); assert.deepEqual(GAME_IDS.filter((g) => !CARD_IDS.some((c) => CARDS[c].play.some((p) => p.game === g))), []);
  for (const c of CARD_IDS) for (const [i, p] of CARDS[c].play.entries()) { const at = placeOf(p.game, cleanOptions(p.game, p.set)); assert.deepEqual([at.card, at.i], [c, i], `${c}/${p.name}`); for (const [k, x] of Object.entries(p.set ?? {})) { assert.ok(OPTIONS[p.game][k].choices[x], `${p.name}: ${x}`); assert.ok(isFixed(p.game, k, p.set)); } }
  for (const c of CARD_IDS) if (!CARDS[c].cover.startsWith("canvas:")) assert.ok(existsSync(new URL(`../../public/assets/covers/${CARDS[c].cover}.webp`, import.meta.url)), c);
  assert.equal(playName("olahraga", { sport: "bisbol" }), "Bisbol"); assert.equal(favorite({ moto: { games: 2 }, trail: { games: 2 }, naga: { games: 3 } }), "Balap Seru"); assert.equal(favorite(null), null);
});
test("akun: nama, kunci, dan saran nama", () => {
  assert.equal(nameKey("Bi Ma"), nameKey("BIMA")); for (const [n, ok] of [["Bima 7", true], ["B", false], ["  ", false], ["Bima!", false], ["Émile", false]]) assert.equal(savable(n), ok, n);
  const k = newKey((n) => Math.floor(Math.random() * n)); assert.equal(cleanKey(showKey(k).toLowerCase()), k); assert.equal(cleanKey(`https://x.io/public/#k=${k}`), k); for (const bad of ["", "https://x.io/public/", "ABC", "ABCDEFGHJKM0", null]) assert.equal(cleanKey(bad), null, String(bad));
  for (const n of ["Bima", "Petualang Raya", "A1"]) for (let i = 0; i < 12; i++) assert.ok(savable(suggest(n, i)), suggest(n, i)); assert.equal(Object.keys(POSES).length, 9); for (const id of Object.keys(POSES)) assert.match(id, /^[a-z]{2,12}$/);
});
