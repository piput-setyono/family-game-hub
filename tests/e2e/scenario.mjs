import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";

const PLAYERS = Number(process.env.PLAYERS || 3);
const chrome = process.env.CHROME_PATH ?? ["/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(existsSync);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ok = (m) => console.log("  ok", m);
async function until(label, fn, ms = 20000) { const t = Date.now(); let last; while (Date.now() - t < ms) { try { last = await fn(); if (last) return last; } catch (e) { last = e.message; } await sleep(150); } throw new Error(`Waktu habis: ${label} (terakhir: ${JSON.stringify(last)})`); }

// Sopir otomatis: mengikuti lintasan lewat kontrol joystick yang sama dengan pemain.
const autopilot = async (offset) => {
  const T = await import("/js/shared/track.js"), s = () => __fk.race?.view?.scene;
  clearInterval(globalThis.__drive);
  globalThis.__drive = setInterval(() => {
    const sc = s(), c = __fk.race?.controls; if (!sc?.me || !c) return;
    const i = T.distToTrack(sc.me.x, sc.me.y).index, p = T.PATH[(i + 9) % T.PATH.length];
    let tx = p.x - Math.sin(p.a) * offset, ty = p.y + Math.cos(p.a) * offset;
    let best = 240; // ambil koin terdekat di depan
    for (const it of Object.values(sc.items)) { const v = sc.sprites.get(it.id), dx = it.x - sc.me.x, dy = it.y - sc.me.y, d = Math.hypot(dx, dy); if (v.on && d > 40 && d < best && (dx * Math.cos(sc.me.a) + dy * Math.sin(sc.me.a)) / d > 0.92) { best = d; tx = it.x; ty = it.y; } }
    for (const b of T.BUMPERS) { const dx = b.x - sc.me.x, dy = b.y - sc.me.y, d = Math.hypot(dx, dy); if (d < 170 && (dx * Math.cos(sc.me.a) + dy * Math.sin(sc.me.a)) / d > 0.8) { const q = T.pointAt(i / T.PATH.length + 0.03, 0); tx = q.x; ty = q.y; } }
    c.stick = Math.atan2(ty - sc.me.y, tx - sc.me.x); c.touch.brake = false; c.touch.gas = true;
    if (Math.abs(sc.me.speed) < 45) { globalThis.__slow = (globalThis.__slow ?? 0) + 1; } else globalThis.__slow = 0;
    if (globalThis.__slow > 20) { c.touch.brake = true; if (globalThis.__slow > 45) globalThis.__slow = 0; } // tersangkut: mundur sebentar
  }, 50);
};

export async function scenario({ url, out, db }) {
  const browser = await chromium.launch({ executablePath: chrome, args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const errors = [], pages = [];
  try {
    for (let i = 0; i < PLAYERS; i++) {
      const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: i ? 0.5 : 1 });
      const p = await ctx.newPage(); pages.push(p);
      p.on("pageerror", (e) => errors.push(`P${i + 1}: ${e.message}`));
      p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|WebGL|GPU/.test(m.text())) errors.push(`P${i + 1} console: ${m.text()}`); });
      await p.goto(url);
    }
    const [host, p2] = pages;
    await host.screenshot({ path: `${out}/1-beranda.png` });
    await host.fill("#nickname", "Rubah Kilat"); await host.locator("#charList .char").nth(0).tap(); await host.tap("#createRoom");
    const code = await until("room dibuat", () => host.evaluate(() => __fk.room?.data.meta && __fk.room.code), 30000);
    ok(`room ${code} dibuat`);
    assert.equal(await host.isDisabled("#startRace"), true, "host sendirian tidak boleh mulai"); ok("tidak bisa mulai dengan 1 pemain");

    const join = async (p, name, n) => { await p.fill("#nickname", name); await p.locator("#charList .char").nth(n % 6).tap(); await p.fill("#roomCode", code.toLowerCase()); await p.tap("#joinRoom"); };
    for (let i = 1; i < PLAYERS; i++) await join(pages[i], ["Panda Ceria", "Naga Super", "Awan Biru", "Kiwi Gesit", "Mochi Lucu"][i - 1], i);
    for (const p of pages) await until("lobby sinkron", () => p.evaluate((n) => document.querySelectorAll("#playerList .slot:not(.empty)").length === n, PLAYERS));
    ok(`${PLAYERS} pemain terlihat di semua lobby`);
    assert.equal(await p2.isVisible("#startRace"), false);
    await host.locator("#missionTools button").first().tap();
    await until("misi", () => host.evaluate(() => document.querySelector("#missionGoal").textContent.length > 3 && !document.querySelector("#missionTools button").disabled), 30000); ok("misi dibuat (cadangan karena tanpa kunci Gemini)");
    await sleep(400); await host.screenshot({ path: `${out}/2-lobby.png` });

    // Percobaan curang lewat konsol browser
    const cheat = await p2.evaluate(async () => { const { fb, db, room, uid } = __fk, R = `rooms/${room.code}`, me = uid(), t = async (p, v) => fb.set(fb.ref(db, p), v).then(() => "TEMBUS", () => "ditolak"); return [await t(`${R}/live/scores/${me}/score`, 9999), await t(`${R}/meta/hostId`, me), await t(`${R}/meta/status`, "racing"), await fb.get(fb.ref(db, "rooms")).then(() => "TEMBUS", () => "ditolak")]; });
    assert.deepEqual(cheat, Array(4).fill("ditolak")); ok("skor/host/status/daftar room tidak bisa diretas dari klien");

    await host.tap("#startRace");
    for (const p of pages) await until("balapan dimuat", () => p.evaluate(() => !!__fk.race?.view?.scene?.me), 60000);
    const seeds = await Promise.all(pages.map((p) => p.evaluate(() => JSON.stringify([__fk.room.data.race, __fk.race.view.scene.items]))));
    assert.equal(new Set(seeds).size, 1); ok("semua pemain mendapat arena, koin, dan timer yang sama");
    await host.waitForTimeout(700); await host.screenshot({ path: `${out}/3-hitung-mundur.png` });
    for (const [i, p] of pages.entries()) await p.evaluate(autopilot, (i - 1) * 34);
    await until("start", () => host.evaluate(() => __fk.serverNow() > __fk.room.data.race.startAt + 4000), 30000);
    await host.screenshot({ path: `${out}/4-balapan.png` });

    // Kehalusan: gerak kart remote diperiksa per frame
    const smooth = await host.evaluate(() => new Promise((done) => {
      const sc = __fk.race.view.scene, k = [...sc.karts.values()].filter((q) => !q.mine).sort((a, b) => (b.view?.v ?? 0) - (a.view?.v ?? 0))[0], log = []; let last = null, t = performance.now();
      const f = () => { const n = performance.now(); if (last && k.view) log.push({ d: Math.hypot(k.view.x - last.x, k.view.y - last.y), dt: n - t }); last = k.view && { x: k.view.x, y: k.view.y }; t = n; log.length < 150 ? requestAnimationFrame(f) : done({ total: log.reduce((a, b) => a + b.d, 0), worst: Math.max(...log.slice(9).map((_, i) => { const w = log.slice(i, i + 10); return w.reduce((a, b) => a + b.d, 0) / w.reduce((a, b) => a + b.dt, 0) * 1000; })), jump: Math.max(...log.map((l) => l.d)), slow: Math.max(...log.map((l) => l.dt)), still: log.filter((l) => l.d < 0.05).length, delay: k.track.delay, fps: 1000 / (log.reduce((a, b) => a + b.dt, 0) / log.length) }); };
      f();
    }));
    assert.ok(smooth.total > 150, `kart remote harus bergerak (${smooth.total})`); assert.ok(smooth.worst < 1000, `lonjakan ${JSON.stringify(smooth)}`);
    ok(`kart remote halus: jarak ${smooth.total.toFixed(0)} px, kecepatan puncak ${smooth.worst.toFixed(0)} px/dtk, lompatan terbesar ${smooth.jump.toFixed(0)} px pada frame <= ${smooth.slow.toFixed(0)} ms, jeda ${smooth.delay.toFixed(0)} ms, ${smooth.fps.toFixed(0)} fps`);

    await until("skor bertambah", () => host.evaluate(() => Object.values(__fk.room.data.live.scores).every((s) => s.score > 0)), 40000);
    ok("semua pemain mengumpulkan item, skor dihitung server");
    const tele = await p2.evaluate(async () => { const r = __fk.room, w = r.writeState({ x: 100, y: 100, a: 0, v: 0, f: 0 }).then(() => "TEMBUS", () => "ditolak"); const far = Object.values(__fk.race.view.scene.items).sort((a, b) => Math.hypot(b.x - __fk.race.view.scene.me.x, b.y - __fk.race.view.scene.me.y) - Math.hypot(a.x - __fk.race.view.scene.me.x, a.y - __fk.race.view.scene.me.y))[0]; return [await w, (await r.submit([{ k: "i", id: far.id, t: Math.round(__fk.serverNow()) }])).accepted.length]; });
    assert.deepEqual(tele, ["ditolak", 0]); ok("teleport dan klaim koin jarak jauh ditolak");

    // Reconnect: muat ulang halaman di tengah balapan
    const before = await p2.evaluate(() => ({ s: __fk.room.data.live.scores[__fk.uid()].score, id: __fk.uid() }));
    await p2.reload();
    await until("masuk lagi", () => p2.evaluate(() => !!__fk.race?.view?.scene?.me), 60000);
    const after = await p2.evaluate(() => ({ s: __fk.room.data.live.scores[__fk.uid()].score, id: __fk.uid() }));
    assert.equal(after.id, before.id); assert.ok(after.s >= before.s); ok("muat ulang halaman: kembali ke balapan dengan skor utuh");
    await p2.evaluate(autopilot, 0);
    if (PLAYERS > 2) {
      await pages[2].evaluate(() => __fk.fb.goOffline(__fk.db)); await sleep(300); await pages[2].context().setOffline(true);
      const id = await pages[2].evaluate(() => __fk.uid());
      await until("offline terlihat", () => host.evaluate((q) => __fk.room.isOnline(q) === false, id)); ok("pemain terputus ditandai di layar lain");
      await sleep(1500); await pages[2].context().setOffline(false); await pages[2].evaluate(() => __fk.fb.goOnline(__fk.db));
      await until("online lagi", () => host.evaluate((q) => __fk.room.isOnline(q), id)); ok("pemain tersambung kembali otomatis");
    }
    await until("satu putaran sah", () => host.evaluate(() => Object.values(__fk.room.data.live.scores).some((s) => s.laps > 0)), 90000); ok("putaran tervalidasi server");
    await host.screenshot({ path: `${out}/5-tengah-balapan.png` });
    const boards = await Promise.all(pages.map((p) => p.evaluate(() => JSON.stringify(__fk.room.data.live.scores)))); console.log("    papan skor:", boards[0].replace(/"l[xyt]":-?\d+,?/g, ""));

    await until("timer habis dan hasil tampil", async () => (await Promise.all(pages.map((p) => p.evaluate(() => !document.querySelector("#results").hidden)))).every(Boolean), 150000);
    const res = await Promise.all(pages.map((p) => p.evaluate(() => JSON.stringify(__fk.room.data.results)))); assert.equal(new Set(res).size, 1);
    ok("timer berakhir, hasil akhir sama di semua HP"); await sleep(500); await host.screenshot({ path: `${out}/6-hasil.png` });

    await host.tap("#rematch");
    for (const p of pages) await until("kembali ke lobby", () => p.evaluate(() => !document.querySelector("#lobby").hidden && !__fk.race)); ok("main lagi: semua kembali ke lobby");
    await until("tombol siap", async () => !(await host.isDisabled("#startRace")));
    await host.tap("#startRace"); await until("ronde 2", () => p2.evaluate(() => __fk.room.data.meta.round === 2 && !!__fk.race?.view?.scene?.me), 60000); ok("balapan kedua dimulai");

    // Host keluar mendadak -> host pindah
    const old = await host.evaluate(() => __fk.uid()); await host.context().close();
    await until("host berpindah", () => p2.evaluate((o) => __fk.room.data.meta.hostId !== o, old), 30000); ok("host terputus: host baru dipilih server");
    const now = PLAYERS > 2 ? pages[2] : p2, boss = (await p2.evaluate(() => __fk.room.isHost)) ? p2 : now;
    await boss.tap("#exitRace"); await boss.tap("#endForAll"); await until("diakhiri host", () => p2.evaluate(() => !document.querySelector("#results").hidden)); ok("host baru dapat mengakhiri balapan");
    if (db) console.log(`    RTDB: ${db.stats.writes} tulisan, ${db.stats.denied.length} ditolak`, [...new Set(db.stats.denied.map((d) => d.split("/").slice(2, 3)[0]))]);
    assert.deepEqual(errors, []); ok("tidak ada galat JavaScript");
  } catch (e) {
    console.error("galat halaman:", errors); for (const [i, p] of pages.entries()) await p.screenshot({ path: `${out}/gagal-${i + 1}.png` }).catch(() => {});
    throw e;
  } finally { await browser.close(); }
}
