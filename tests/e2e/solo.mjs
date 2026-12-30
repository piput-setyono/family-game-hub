// Main sendiri: SEMUA game dan mode yang mengubah aturan dimulai oleh satu pemain saja, dimainkan, ditutup lewat aturan selesainya sendiri, lalu diulang.
import { create, switchTo } from "./pilih.mjs";
import { CARDS, CARD_IDS } from "../../public/js/shared/catalog.js";
import { BOT_GAMES } from "../../public/js/shared/bots.js";
/** [game, pilihan, cara selesai]. fin = garis finis dicapai, out = pemain gugur, end = waktu habis. */
export const SOLO = [
  ["kart", {}, "end"], ["superkart", { laps: 1 }, "fin"], ["moto", { laps: 1 }, "fin"], ["trail", { laps: 1 }, "fin"], ["traffic", { mode: "lomba" }, "fin"], ["traffic", { mode: "jarak" }, "out"],
  ["runner", { mode: "lomba" }, "fin"], ["runner", { mode: "eliminasi" }, "out"], ["ninja", {}, "fin"], ["petualang", { mode: "lomba" }, "fin"], ["petualang", { mode: "tim" }, "fin"], ["hamster", { mode: "lomba" }, "fin"], ["hamster", { mode: "eliminasi" }, "out"],
  ["arena", { mode: "bebas" }, "end"], ["arena", { mode: "tim" }, "end"], ["sky", { mode: "tim" }, "end"], ["sky", { mode: "bertahan" }, "out"],
  ["olahraga", { sport: "bola", lawan: "tim" }, "end"], ["olahraga", { sport: "bola", lawan: "komputer" }, "end"], ["olahraga", { sport: "basket", lawan: "tim" }, "end"], ["olahraga", { sport: "bisbol", lawan: "tim" }, "end"], ["olahraga", { sport: "bisbol", lawan: "komputer" }, "end"],
  ["atletik", { event: "panca" }, "end"], ["panah", { mode: "sasaran", team: "bebas" }, "end"], ["panah", { mode: "galeri", team: "tim" }, "end"], ["ekstrem", { mode: "bebas" }, "end"], ["ekstrem", { mode: "tim" }, "end"],
  ["benteng", { lawan: "tim" }, "end"], ["benteng", { lawan: "komputer" }, "end"], ["zuma", { team: "bebas" }, "end"], ["zuma", { team: "tim" }, "end"], ["karambol", { lawan: "komputer" }, "end"], ["karambol", { lawan: "latihan" }, "end"],
  ["maze", { mode: "survival" }, "end"], ["maze", { mode: "race" }, "end"], ["maze", { mode: "treasure" }, "end"], ["maze", { mode: "team" }, "end"],
];
const fixed = (game, k) => CARD_IDS.some((c) => CARDS[c].play.some((x) => x.game === game && x.set?.[k] !== undefined));

export async function playSolo({ P, on, step, shot, sleep, assert }) {
  const [A] = P, R = (f, a) => A.evaluate(f, a), bad = [], want = process.env.FK_SOLO?.split(","), list = SOLO.filter(([g]) => !want || want.includes(g)); let first = true;
  for (const [game, base, how] of list) {
    const opts = BOT_GAMES.includes(game) && !(game === "petualang" && base.mode === "tim") ? { ...base, bots: "0" } : base; // tanpa pemain komputer; yang dengan komputer diuji di komputer.mjs
    const name = `${game}${Object.keys(opts).length ? ` (${Object.values(opts).join(", ")})` : ""}`, fail = (m) => { bad.push(`${name}: ${m}`); console.log(`+ GAGAL SENDIRI ${name}: ${m}`); };
    try {
      if (first) { await create(A, game, opts); first = false; } else await switchTo(A, game, opts); await on(A, "lobby");
      for (const [k, v] of Object.entries(opts)) if (!fixed(game, k)) { await A.selectOption(`[data-opt=${k}]`, String(v)); await A.waitForFunction(([a, b]) => String(window.__fk.room.data.options[a]) === b, [k, String(v)]); }
      if (await A.isDisabled("#startRace")) { fail("tombol mulai terkunci"); continue; }
      const rides = A.locator("#rides [data-ride]"); if (await rides.count() && await rides.first().isVisible()) await rides.first().click();
      await A.click("#startRace"); const kind = game === "kart" ? "game" : game === "maze" ? "maze" : "race3d"; await on(A, kind);
      await A.waitForFunction((k) => (k === "game" ? window.__fk.race?.game?.scene?.me : k === "maze" ? window.__fk.race?.me : window.__fk.race?.scene), kind, { timeout: 90000 }); await A.waitForFunction(() => window.__fk.serverNow() > window.__fk.room.data.race.startAt + 300, null, { timeout: 30000 });
      const look = () => R((k) => { const r = window.__fk.race, b = k === "game" ? r.game.scene.me : k === "maze" ? r.me : r.scene.b; return { pos: b ? [b.x, b.z ?? b.y, b.s ?? 0, b.y] : null, live: JSON.stringify(window.__fk.room.data.live ?? {}), sc: JSON.stringify(r.sum ?? {}), units: r.war?.S.units.length ?? 0, n: r.st?.n ?? 0 }; }, kind), a = await look(); a.n0 = a.n;
      // Tombol dan joystick yang sama dengan pemain
      await R(async ([kind, game]) => {
        const r = window.__fk.race; let n = 0; clearInterval(window.__bot); const kar = game === "karambol" ? await import(new URL("./js/shared/karambol.js", location.href)) : null, zu = game === "zuma" ? await import(new URL("./js/shared/zuma.js", location.href)) : null;
        window.__bot = setInterval(() => {
          const s = r.scene; n++; if (window.__fk.race !== r) return clearInterval(window.__bot);
          if (kind === "game") { r.controls.touch.gas = true; return; }
          if (kind === "maze") { if (n % 2) window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW", key: "w", bubbles: true })); if (n % 25 === 0) { window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyD", key: "d", bubbles: true })); setTimeout(() => window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyD", key: "d", bubbles: true })), 400); } return; }
          if (!s) return;
          if (kar) { if (r.myTurn() && !s.sim && n % 6 === 0) { const q = kar.robotShot(r.st.coins, r.side(r.uid), Math.random, 0.02); r.shoot(r.uid, q.pos, q.angle, q.power); } return; }
          if (zu) { if (s.running && n % 4 === 0) { const q = zu.bestShot(s.S); if (q === null) s.e.input.queue.add("swap"); else { s.angle = q; s.e.input.queue.add("fire"); } } return; }
          if (r.war) { if (n % 9 === 0 && r.war.S.phase === "main") { r.pickK = n % 27 ? 0 : 1; r.placeAt(n % 5, 1); } return; }
          const i = s.e.input; i.stick = game === "petualang" ? { x: 0.95, y: 0 } : { x: Math.sin(n / 14) * 0.5, y: 0.9 }; i.press("gas", "touch", true); i.press("turbo", "touch", n % 20 < 6);
          const keys = [...document.querySelectorAll("#race3d [data-key]")].filter((b) => b.offsetParent).map((b) => b.dataset.key); const k = keys[Math.floor(n / 5) % Math.max(1, keys.length)]; if (k && !["brake", "rem", "gas", "back"].includes(k)) { if (n % 5 === 0) { i.press(k, "touch", true); i.queue.add(k); } if (n % 5 === 4) i.press(k, "touch", false); }
        }, 100);
      }, [kind, game]);
      // Lewat dari 15 detik: aturan "semua terputus" tidak boleh menutup permainan orang yang masih bermain
      let shown = false, early = false; for (let t = 0; t < 34; t++) { await sleep(500); if (t === 14) { await shot(A, `solo-${game}-${Object.values(opts).join("-") || "biasa"}`); shown = true; } if ((await R(() => document.body.dataset.screen)) !== kind) { early = true; break; } } void shown;
      if (early && how !== "out") { fail("berhenti sebelum waktunya"); }
      if (!early) {
        const b = await look(), moved = a.pos && b.pos && Math.hypot(...a.pos.map((v, i) => (Number(v) || 0) - (Number(b.pos[i]) || 0))) > 0.5; if (!(moved || a.live !== b.live || a.sc !== b.sc || b.units > a.units || b.n > a.n)) fail("tidak ada yang bergerak");
        if (game === "karambol" && opts.lawan === "komputer") await A.waitForFunction(() => Object.values(window.__fk.room.data.live.shots ?? {}).some((q) => q.who === "bot"), null, { timeout: 40000 }).catch(() => fail("komputer tidak membalas"));
        if (game === "benteng") await A.waitForFunction(() => window.__fk.race.war.S.units.some((u) => u.who === "bot"), null, { timeout: 25000 }).catch(() => fail("komputer tidak menyerang"));
        if (game === "olahraga" && opts.sport !== "bisbol" && !(await R(() => window.__fk.race.scene.bots.size)) ) fail("tidak ada pemain komputer");
        // Selesai lewat aturan game, bukan tombol keluar
        const wrote = await R(async (how) => { const { fb, db, uid } = await import("./js/firebase/client.js"), { code, data } = window.__fk.room, now = Math.round(window.__fk.serverNow()); const w = (p, v) => fb.set(fb.ref(db, `rooms/${code ?? data.code ?? document.getElementById("lobbyCode").textContent}/${p}`), v); try { if (how === "end") await w("race/endAt", now + 1500); else await w(`live/scores/${uid}/${how}`, now); return true; } catch (e) { return e.message; } }, how); if (wrote !== true) fail(`penutup: ${wrote}`);
      }
      await on(A, "results", 60000); await sleep(500); const rows = await R(() => window.__fk.room.data.results); if (rows?.length !== 1 || !Number.isFinite(rows[0].score) || rows[0].rank === undefined) fail(`hasil ${JSON.stringify(rows)}`); if (rows?.[0].pts) fail("main sendiri menambah poin peringkat");
      const win = await A.textContent("#winner"); assert.ok(win.trim().length > 3); step(`sendiri: ${name} → "${win}" skor ${rows[0].score}`);
    } catch (e) { fail(e.message.split("\n")[0]); await shot(A, `solo-GAGAL-${game}`); }
    await R(() => clearInterval(window.__bot)); const scr = await R(() => document.body.dataset.screen);
    try { if (scr === "results") { await A.click("#rematch"); await on(A, "lobby"); } else if (scr !== "lobby") { await A.reload(); await sleep(2500); await R(async () => { const { fb, db } = await import("./js/firebase/client.js"); void fb; void db; const { call } = await import("./js/backend/index.js"); await call("finishRace", { code: window.__fk.room.code }).catch(() => {}); }); await on(A, "results", 30000); await A.click("#rematch"); await on(A, "lobby"); } } catch { await A.goto("http://localhost:5050/"); await sleep(1500); first = true; }
  }
  const go = async (game, opts) => { if (first) { await create(A, game, opts); first = false; } else await switchTo(A, game, opts); await on(A, "lobby"); for (const [k, v] of Object.entries(opts)) await A.selectOption(`[data-opt=${k}]`, String(v)); await sleep(500); await A.click("#startRace"); await on(A, game); };
  if (!want || want.includes("face")) { // bertanya sampai tinggal sedikit, lalu menebak; giliran selalu kembali ke satu-satunya pemain
    await go("face", { rounds: 3 }); for (let n = 0; n < 3; n++) {
      await A.waitForFunction((k) => window.__fk.room.data.face?.n === k && window.__fk.room.data.face.phase === "play" && document.querySelectorAll("#faceBoard .card[data-i]").length === 20, n, { timeout: 40000 });
      for (let q = 0; q < 5 && (await A.locator("#faceBoard .card:not(.out)").count()) > 3; q++) { const was = await R(() => Object.keys(window.__fk.room.data.face.asked ?? {}).length); await A.waitForFunction(() => !document.getElementById("askBtn").disabled, null, { timeout: 20000 }); await A.click("#askBtn"); const chips = A.locator("#askList button"); await chips.nth(Math.floor((await chips.count()) / 2)).click(); await A.waitForFunction((k) => Object.keys(window.__fk.room.data.face.asked ?? {}).length > k, was); await sleep(200); }
      if (!n) await shot(A, "solo-face"); const left = await R(() => [...document.querySelectorAll("#faceBoard .card:not(.out)")].map((c) => Number(c.dataset.i))); for (const i of left) { if (await R(() => window.__fk.race?.solved || window.__fk.room.data.face?.phase !== "play")) break; await R((k) => { const b = document.getElementById("guessBtn"); if (!b.disabled) { b.click(); document.querySelector(`#faceBoard [data-i="${k}"]`).click(); } }, i); await sleep(600); }
    }
    await on(A, "results", 60000); const rows = await R(() => window.__fk.room.data.results); assert.equal(rows.length, 1); assert.ok(rows[0].correct > 0, JSON.stringify(rows)); step(`sendiri: face → ${rows[0].correct} dari 3 tebakan benar`); await A.click("#rematch"); await on(A, "lobby");
  }
  if (!want || want.includes("naga")) { // satu pemain memegang semua peran sampai naganya pulang
    await go("naga", { level: "mudah" }); const G = () => R(() => { const q = window.__fk.race; return q?.g ? { ...q.g, phase: q.phase, plan: q.plan } : null; }), tap = (sel) => R((q) => { const b = [...document.querySelectorAll(q)].find((x) => !x.disabled); if (!b) return false; if (b.dataset.tap) b.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true })); else b.click(); return true; }, sel), end = Date.now() + 240000; let seen = 0;
    while (Date.now() < end && (await R(() => document.body.dataset.screen)) !== "results") {
      const g = await G(); if (!g || g.phase !== "play") { await sleep(200); continue; } if (seen !== g.m) { seen = g.m; await sleep(400); await shot(A, `solo-naga-${g.m}`); }
      if ((g.m === 1 ? g.hits : g.m === 2 ? g.feed : g.pump) || 0) { await tap(".bigtap.ready[data-tap]"); await sleep(140); continue; } if (g.land) { await A.tap("#nLandBtn", { timeout: 3000 }).catch(() => {}); await sleep(600); continue; }
      if (g.m === 1) await tap(`[data-piece=${g.plan.bridge[g.i]}]`); else if (g.m === 2) { const x = g.plan.meals[g.i].find((q) => (g.bowl?.[q.fruit] ?? 0) < q.n); await tap(x ? `[data-fruit="${x.fruit}1"]` : "#nServe"); } else await tap(`[data-lane="${g.plan.sky[g.i]}"]`); await sleep(g.m === 2 ? 260 : 700);
    }
    await on(A, "results", 5000); const run = await R(() => window.__fk.room.data.runs[`r${window.__fk.room.data.meta.round}`]); assert.ok(run.done && run.n === 1, JSON.stringify(run)); step(`sendiri: naga → pulang dalam ${(run.ms / 1000).toFixed(1)} detik`); await A.click("#rematch"); await on(A, "lobby");
  }
  await R(() => document.getElementById(document.body.dataset.screen === "lobby" ? "leaveLobby" : "backHome").click()); await on(A, "home");
  if (bad.length) throw new Error(`main sendiri gagal:\n${bad.join("\n")}`); step(`main sendiri: ${list.length} permainan lulus`);
}
