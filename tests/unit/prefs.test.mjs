import test from "node:test";
import assert from "node:assert/strict";
const mem = new Map(); globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
const { GAME_CAMERAS, cleanPrefs, prefs } = await import("../../public/js/core/prefs.js"), { raceLayout } = await import("../../public/js/games/common/race-layout.js"), { tilt } = await import("../../public/js/core/tilt.js"), { autoGas, motoTrack } = await import("../../public/js/shared/moto.js");
const side = (L, s) => L.buttons.filter((b) => b.side === s).map((b) => b.id);

test("setelan: bawaan aman dan isi rusak dibuang", () => {
  assert.deepEqual(cleanPrefs(null), { steer: "sisi", btn: "sisi", gas: "auto", cam: "bawaan", per: {} });
  assert.deepEqual(cleanPrefs({ steer: "__proto__", gas: 1, cam: "constructor", per: { moto: "belakang", trail: "kepala", asing: "atas" } }), { steer: "sisi", btn: "sisi", gas: "auto", cam: "bawaan", per: { trail: "kepala" } });
});
test("setelan: tiga cara menyetir di semua balapan", () => {
  for (const g of ["moto", "superkart", "rakit", "trail", "traffic"]) {
    const [l, r] = g === "trail" ? ["up", "down"] : ["left", "right"]; tilt.on = false; prefs.setSteer("sisi"); let L = raceLayout(g); assert.equal(side(L, "left").at(-1), l); assert.equal(side(L, "right").at(-1), r); assert.ok(!L.buttons.some((b) => b.id === "gas"));
    prefs.setSteer("kiri"); L = raceLayout(g); assert.deepEqual(side(L, "left"), [l, r]); prefs.setSteer("gyro"); assert.deepEqual(side(raceLayout(g), "left"), [l, r], "tanpa sensor, tombol tetap ada"); tilt.on = true; L = raceLayout(g); assert.ok(!L.buttons.some((b) => [l, r].includes(b.id))); assert.ok(L.buttons.length <= 3);
    for (const how of ["sisi", "kiri", "gyro"]) for (const gas of ["auto", "manual"]) { prefs.setSteer(how); prefs.setGas(gas); L = raceLayout(g); assert.equal(new Set(L.buttons.map((b) => b.id)).size, L.buttons.length); const keys = L.buttons.flatMap((b) => b.keys ?? []); assert.equal(new Set(keys).size, keys.length, `${g} ${how} ${gas}: ${keys}`); assert.equal(L.buttons.some((b) => b.id === "gas"), gas === "manual" && g !== "traffic"); } prefs.setGas("auto");
  } tilt.on = false; prefs.setSteer("sisi");
});
test("setelan: kamera umum berlaku untuk semua, pilihan per game didahulukan", () => {
  prefs.setCam("kepala"); for (const g of Object.keys(GAME_CAMERAS)) assert.equal(prefs.camOf(g), "kepala"); prefs.setCamOf("moto", "atas"); assert.equal(prefs.camOf("moto"), "atas"); assert.equal(prefs.camOf("trail"), "kepala"); assert.equal(prefs.camOf("panah"), "bawaan"); prefs.setCam("belakang"); assert.equal(prefs.camOf("moto"), "bawaan"); assert.equal(prefs.camOf("trail"), "belakang"); prefs.setCam("bawaan");
});
test("gas otomatis: melaju di lurus, mengendur di tikungan tajam, berhenti saat rem", () => {
  const t = motoTrack("gp2"), at = (s, v) => ({ ...t.at(s), v }); let sharp = 0, flat = 0; for (let s = 0; s < t.length; s += 5) { const go = autoGas(t, at(s, 40), { brake: false }); go ? flat++ : sharp++; assert.equal(autoGas(t, at(s, 40), { brake: true }), false); assert.equal(autoGas(t, at(s, 3), { brake: false }), true); } assert.ok(flat > 5 && sharp > 5, `${flat} ${sharp}`);
});
