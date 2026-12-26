import test from "node:test";
import assert from "node:assert/strict";
import { validateMission, FALLBACK_MISSIONS, fallbackMission } from "../../functions/src/mission-logic.js";
import { askGemini } from "../../functions/src/gemini.js";
import { cleanName } from "../../functions/src/sanitize.js";
import { pickNextHost } from "../../functions/src/rooms.js";

const good = { type: "coins", target: 12, title: "Hujan Koin Awan", story: "Awan lucu menjatuhkan koin berkilau di sepanjang lintasan!" };
test("misi AI divalidasi", () => {
  assert.equal(validateMission(good).source, "ai");
  assert.equal(validateMission({ ...good, target: 9999 }).target, 20);
  for (const bad of [null, [], "x", { ...good, type: "score" }, { ...good, type: "constructor" }, { ...good, title: 5 }, { ...good, target: "banyak" },
    { ...good, story: "Tembak musuh dengan pistol sampai menang ya" }, { ...good, story: "Kunjungi http://contoh.id untuk hadiah" },
    { ...good, story: "Kirim nomor hp dan alamat rumahmu ke sini" }, { ...good, story: "Kumpulkan 99 koin dalam semenit" }])
    assert.equal(validateMission(bad), null, JSON.stringify(bad));
  const x = validateMission({ ...good, title: "<b>Koin</b> Awan" });
  assert.ok(!/[<>]/.test(x.title));
});
test("semua misi cadangan lolos validator yang sama", () => {
  for (const m of FALLBACK_MISSIONS) assert.ok(validateMission(m), m.title);
  assert.equal(fallbackMission(() => 0).source, "cadangan");
});
const reply = (obj, ok = true, status = 200) => ({ ok, status, json: async () => ({ candidates: [{ content: { parts: [{ text: typeof obj === "string" ? obj : JSON.stringify(obj) }] } }] }) });
const ask = (fetchFn, apiKey = "k".repeat(30)) => askGemini({ apiKey, models: ["m1", "m2"], theme: "pulau", fetchFn, log() {} });
test("Gemini: model berikutnya dicoba bila gagal, lalu null", async () => {
  const seen = [];
  const m = await ask(async (url, o) => { seen.push(url); assert.ok(!url.includes("kkk")); assert.ok(o.headers["x-goog-api-key"]); return seen.length === 1 ? reply("", false, 429) : reply(good); });
  assert.equal(m.title, good.title); assert.equal(seen.length, 2);
  assert.equal(await ask(async () => reply("bukan json")), null);
  assert.equal(await ask(async () => { throw new Error("jaringan"); }), null);
  assert.equal(await ask(async () => assert.fail("tidak boleh dipanggil"), ""), null);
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
