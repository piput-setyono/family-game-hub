// Uji ujung-ke-ujung: beberapa "HP" (konteks browser terpisah) memainkan satu balapan penuh.
//   npm run test:e2e                 emulator resmi Firebase (perlu Java)
//   FK_DB=mini npm run test:e2e      RTDB tiruan (tanpa unduhan)
// Opsi: FK_PLAYERS=2..8, CHROME_PATH, FK_SHOTS=1 (simpan tangkapan layar)
import { loadRules } from "../rules-loader.mjs";
import { create } from "./pilih.mjs";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync, rmSync } from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { startMiniRtdb } from "./mini-rtdb.mjs";
import { readFileSync } from "node:fs";

const ROOT = new URL("../../", import.meta.url), OUT = new URL("../output/", import.meta.url).pathname;
const N = Math.max(2, Math.min(8, Number(process.env.FK_PLAYERS ?? 3))), MINI = process.env.FK_DB === "mini", SHOTS = process.env.FK_SHOTS === "1";
const URL0 = "http://localhost:5050/", sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });

let mini = null, emu, browser, cfgFile = null, log = "";
const stop = (sig) => { try { process.kill(process.platform === "win32" ? emu.pid : -emu.pid, sig); } catch { /* sudah berhenti */ } }, alive = () => { try { process.kill(-emu.pid, 0); return true; } catch { return false; } };
const cleanup = async () => { await browser?.close().catch(() => {}); stop("SIGINT"); for (let i = 0; i < 40 && alive(); i++) await sleep(250); stop("SIGKILL"); mini?.close(); if (cfgFile) rmSync(cfgFile, { force: true }); };
const step = (m) => console.log(`✓ ${m}`);

async function boot() {
  const args = ["firebase", "emulators:start", "--project", "demo-fantasy-kart"], env = { ...process.env };
  if (MINI) {
    mini = await startMiniRtdb(9000);
    const cfg = JSON.parse(readFileSync(new URL("firebase.json", ROOT))); delete cfg.emulators.database; cfg.emulators.ui = { enabled: false };
    cfgFile = new URL("firebase.mini.json", ROOT).pathname; writeFileSync(cfgFile, JSON.stringify(cfg));
    args.push("--config", cfgFile, "--only", "auth,hosting");
  }
  emu = spawn("npx", args, { cwd: ROOT.pathname, env, detached: process.platform !== "win32" });
  await new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error("Emulator tidak siap\n" + log)), 120000);
    const on = (d) => { log += d; if (/All emulators ready/.test(log)) { clearTimeout(t); ok(); } };
    emu.stdout.on("data", on); emu.stderr.on("data", on); emu.on("exit", (c) => no(new Error(`Emulator berhenti (${c})\n${log}`)));
  });
}

const errors = [];
async function phone(i) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); page.setDefaultNavigationTimeout(90000);
  // Panduan otomatis dimatikan di sini; kemunculannya diuji tersendiri (awal.mjs).
  await page.addInitScript(() => { window.__tanpaMimpi = true; try { if (!localStorage.getItem("fk.quality")) localStorage.setItem("fk.quality", "low"); for (const g of ["kart", "face", "foto", "maze", "naga", "moto", "superkart", "sky", "runner", "arena", "traffic", "trail", "atletik", "ninja", "hamster", "panah", "karambol", "petualang", "zuma", "benteng", "ekstrem", "olahraga", "rakit"]) if (localStorage.getItem(`fk.guide.${g}`) === null) localStorage.setItem(`fk.guide.${g}`, "1"); } catch { /* halaman kosong */ } });
  page.on("pageerror", (e) => errors.push(`HP${i}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "warning" && !/GL|Phaser|preload/.test(m.text())) console.log(`  HP${i} peringatan: ${m.text().slice(0, 200)}`); if (m.type() === "error" && !/favicon|40[0-9]|ERR_|\/\.lp\?/.test(m.text())) errors.push(`HP${i} console: ${m.text()}`); });
  await page.goto(URL0); await page.waitForFunction(() => document.getElementById("homeStatus").textContent === "Mode emulator lokal", null, { timeout: 30000 });
  await page.fill("#setupName", `Pemain ${"ABCDEFGH"[i]}`);
  await page.click(`#setupChars [data-char=${["fox", "panda", "frog", "tiger", "bunny", "dragon"][i % 6]}]`);
  await page.click("#setupNext"); await page.click("#setupDone");
  return page;
}
const shot = (p, name) => (SHOTS ? p.screenshot({ path: `${OUT}${name}.png` }).catch((e) => console.log(`  gambar ${name} dilewati: ${e.message.split("\n")[0]}`)) : null);
const on = (p, id, ms = 30000) => p.waitForFunction((s) => document.body.dataset.screen === s, id, { timeout: ms });

// Pengemudi uji: menekan kontrol yang sama dengan pemain (arah joystick + gas) lewat objek Controls.
const autopilot = (page, off) => page.evaluate(async (off) => {
  const { PATH, distToTrack } = await import("./js/shared/track.js");
  const fk = window.__fk;
  fk.log = []; fk.maxJump = 0; const last = {};
  setInterval(() => {
    const r = fk.race; if (!r?.game?.scene?.me) return;
    const me = r.game.scene.me, i = distToTrack(me.x, me.y).index, p = PATH[(i + 7) % PATH.length];
    r.controls.touch.gas = true; r.controls.stick = Math.atan2(p.y + Math.cos(p.a) * off - me.y, p.x - Math.sin(p.a) * off - me.x);
  }, 40);
  const loop = () => { const r = fk.race; if (r?.game?.scene?.remotes) for (const [id, q] of Object.entries(r.game.scene.remotes)) if (q.s) { const n = performance.now(), l = last[id]; if (l && n - l.n < 60) { const d = Math.hypot(q.s.x - l.x, q.s.y - l.y); fk.maxJump = Math.max(fk.maxJump, d); if (d > 110) fk.jumps = (fk.jumps ?? 0) + 1; } last[id] = { x: q.s.x, y: q.s.y, n }; } requestAnimationFrame(loop); };
  loop();
}, off);
const ready = async (pages) => { for (const p of pages) { await p.click("#readyBtn"); await p.waitForFunction(() => window.__fk.room.roster().find((x) => x.me)?.ready); } };
const scores = (p) => p.evaluate(() => JSON.stringify(Object.entries(window.__fk.room.data.live.scores).map(([k, v]) => [k, v.score, v.coins, v.laps]).sort()));

try {
  await boot(); if (!MINI) { // emulator resmi: pasang aturan dengan email admin khusus uji
    const rules = JSON.stringify(loadRules()).replaceAll("EMAIL_ADMIN", "admin@contoh.test"), r = await fetch("http://127.0.0.1:9000/.settings/rules.json?ns=demo-fantasy-kart-default-rtdb", { method: "PUT", headers: { Authorization: "Bearer owner" }, body: rules }); if (!r.ok) throw new Error(`aturan uji ditolak emulator: ${await r.text()}`);
  } step(`emulator siap (${MINI ? "RTDB tiruan" : "RTDB resmi"})`);
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? (existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined), args: ["--no-sandbox", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"] });
  const P = []; for (let i = 0; i < N; i++) P.push(await phone(i));
  await shot(P[0], "1-beranda");
  for (const [width, height] of [[667, 375], [844, 390], [858, 386], [932, 430], [390, 844], [1194, 834]]) {
    await P[0].setViewportSize({ width, height }); await P[0].evaluate(() => { const h = document.getElementById("home"); h.scrollTop = 0; requestAnimationFrame(() => { h.scrollTop = 700; }); }); await sleep(420);
    const bad = await P[0].evaluate(() => [...document.querySelectorAll(".gcard")].filter((c) => [...c.children].some((x) => x.getBoundingClientRect().right > c.getBoundingClientRect().right + 1 || x.scrollWidth > x.clientWidth + 1)).map((c) => c.innerText.split("\n")[0])); assert.deepEqual(bad, [], `kartu meluber di ${width}x${height}`);
    if (width > height && height < 480) assert.equal(await P[0].evaluate(() => getComputedStyle(document.getElementById("nav")).pointerEvents), "none", "menu tidak menutupi tombol"); if (width === 390 || width === 844 || width === 1194) { await P[0].evaluate(() => { document.getElementById("home").scrollTop = 0; }); await sleep(500); await P[0].evaluate(() => { document.getElementById("home").style.cssText = "position:static;height:auto;overflow:visible"; }); if (SHOTS) await P[0].screenshot({ path: `${OUT}1c-beranda-${width}.png`, fullPage: true }); await P[0].evaluate(() => { document.getElementById("home").style.cssText = ""; }); } if (width === 858) { await P[0].evaluate(() => { document.getElementById("home").scrollTop = 1400; }); await sleep(300); await shot(P[0], "1b-beranda-gulir"); }
  }
  await P[0].setViewportSize({ width: 844, height: 390 }); await P[0].evaluate(() => { document.getElementById("home").scrollTop = 0; }); await sleep(300); assert.notEqual(await P[0].evaluate(() => getComputedStyle(document.getElementById("nav")).pointerEvents), "none", "menu kembali di atas"); step("beranda rapi di enam ukuran layar; menu tidak menutupi tombol");
  await create(P[0], "kart"); await on(P[0], "lobby");
  const code = await P[0].textContent("#lobbyCode"); assert.match(code, /^[A-Z2-9]{5}$/);
  assert.equal(await P[0].isDisabled("#startRace"), false, "host boleh main sendiri"); step(`room ${code} dibuat; boleh dimulai sendirian`);
  await P[1].fill("#roomCode", "ZZZZZ"); await P[1].click("#joinRoom"); await P[1].waitForFunction(() => /tidak ditemukan/.test(document.getElementById("toast").textContent)); step("kode salah ditolak dengan pesan jelas");
  for (const p of P.slice(1)) { await p.fill("#roomCode", code.toLowerCase()); await p.click("#joinRoom"); await on(p, "lobby"); }
  for (const p of P) await p.waitForFunction((n) => document.getElementById("playerCount").textContent === `${n}/8`, N); step(`${N} HP berada di lobby yang sama`);
  assert.equal(await P[1].isHidden("#startRace"), true); await shot(P[0], "2-lobby");

  if (process.env.FK_SKIP_KART !== "1") {
  // Serangan langsung dari konsol browser pemain biasa
  var attack = await P[1].evaluate(async (code) => {
    const { fb, db, uid } = await import("./js/firebase/client.js"), { call } = await import("./js/backend/index.js"), r = {};
    const tryIt = async (k, f) => { try { await f(); r[k] = "LOLOS"; } catch { r[k] = "ditolak"; } }, host = window.__fk.room.data.meta.hostId;
    const w = (p, v) => () => fb.set(fb.ref(db, `rooms/${code}/${p}`), v);
    await tryIt("status", w("meta/status", "racing")); await tryIt("hostId", w("meta/hostId", uid)); await tryIt("pengaturan", w("options/size", 1)); await tryIt("keluarkan host", w(`players/${host}`, null));
    await tryIt("start", () => call("startRace", { code })); await tryIt("daftar room", () => fb.get(fb.ref(db, "rooms"))); await tryIt("semua profil", () => fb.get(fb.ref(db, "profiles")));
    await tryIt("poin palsu", () => fb.set(fb.ref(db, `profiles/${uid}`), { name: "X", char: "fox", points: 9999, games: 1, wins: 1, at: fb.serverTimestamp() })); return r;
  }, code);
  assert.deepEqual([...new Set(Object.values(attack))], ["ditolak"], JSON.stringify(attack)); step(`klien nakal ditolak: ${Object.keys(attack).join(", ")}`);

  await P[0].click("#startRace"); await sleep(700); assert.equal(await P[0].evaluate(() => document.body.dataset.screen), "lobby", "harus memperingatkan bila ada yang belum siap");
  await ready(P.slice(1)); await P[0].click("#startRace"); await Promise.all(P.map((p) => on(p, "game")));
  for (let i = 0; i < N; i++) await autopilot(P[i], [0, 45, -45, 25, -25, 60][i]);
  await sleep(3200); await shot(P[0], "3-hitung-mundur");
  await Promise.all(P.map((p) => p.waitForFunction((n) => Object.keys(window.__fk.race?.game?.scene?.remotes ?? {}).length === n - 1, N, { timeout: 30000 }))); assert.equal(await P[0].locator("#game #board li").count(), N, "papan skor kart"); step("semua kart saling terlihat, papan skor terisi");
  await sleep(14000); await shot(P[0], "4-balapan"); await shot(P[1], "4b-balapan");
  const seeds = await Promise.all(P.map((p) => p.evaluate(() => JSON.stringify(Object.values(window.__fk.race.game.scene.items).map((i) => [i.id, i.x, i.y]))))); assert.equal(new Set(seeds).size, 1); step("letak koin identik di semua HP");
  const s1 = JSON.parse(await scores(P[0])); assert.ok(s1.some((s) => s[1] > 0), "belum ada skor"); step(`skor dari server berjalan: ${s1.map((s) => s[1]).join(", ")}`);
  const cheat = await P[1].evaluate(async () => { const r = window.__fk.room, t = window.__fk.serverNow(); const far = Object.values(window.__fk.race.game.scene.items).map((i) => ({ k: "i", id: i.id, t })); const before = r.data.live.scores; const res = await r.submit(far); return { ok: res.accepted.length, no: res.rejected.length, before: !!before }; });
  assert.ok(cheat.ok <= 2 && cheat.no >= 20, JSON.stringify(cheat)); step(`klaim semua koin sekaligus: ${cheat.no} ditolak`);

  const jumps = await Promise.all(P.map((p) => p.evaluate(() => Math.round(window.__fk.maxJump)))); console.log(`  gerak terbesar kart remote per frame (px): ${jumps.join(", ")}`);
  const many = await Promise.all(P.map((p) => p.evaluate(() => window.__fk.jumps ?? 0))); // satu-dua frame tersendat di mesin uji yang sibuk bukan teleport
  assert.ok(Math.max(...jumps) < 220 && Math.max(...many) <= 3, `kart remote teleport: ${jumps} px, ${many} kali`);

  // Muat ulang halaman di tengah balapan = reconnect
  const pos = await P[1].evaluate(() => { const m = window.__fk.race.game.scene.me; return [m.x, m.y]; });
  await P[1].reload(); await on(P[1], "game"); await P[1].waitForFunction(() => window.__fk.race?.game?.scene?.me, null, { timeout: 75000 });
  const pos2 = await P[1].evaluate(() => { const m = window.__fk.race.game.scene.me; return [m.x, m.y]; });
  assert.ok(Math.hypot(pos[0] - pos2[0], pos[1] - pos2[1]) < 500, `${pos} -> ${pos2}`); await autopilot(P[1], 45); step("muat ulang halaman: kembali ke balapan di posisi terakhir");

  // Koneksi host ke RTDB terputus: host berpindah
  await P[0].evaluate(async () => { const { fb, db } = await import("./js/firebase/client.js"); fb.goOffline(db); });
  await P[1].waitForFunction(() => window.__fk.room.isHost, null, { timeout: 30000 }); step("host terputus: host berpindah otomatis");
  await P[0].evaluate(async () => { const { fb, db } = await import("./js/firebase/client.js"); fb.goOnline(db); });
  await P[1].waitForFunction(() => window.__fk.room.roster().every((p) => p.online), null, { timeout: 40000 }); await P[0].waitForFunction(() => window.__fk.room.isHost, null, { timeout: 20000 }); step("pemain pertama tersambung lagi dan kembali menjadi pengatur");
  await sleep(9000); await shot(P[N - 1], "5-balapan-lanjut");
  const fps = await P[0].evaluate(() => Math.round(window.__fk.race.game.scene.game.loop.actualFps)); console.log(`  fps di mesin uji (tanpa GPU): ${fps}`);

  await Promise.all(P.map((p) => on(p, "results", 150000))); step("waktu habis: hasil tampil di semua HP");
  const res = await Promise.all(P.map((p) => p.evaluate(() => JSON.stringify(window.__fk.room.data.results)))); assert.equal(new Set(res).size, 1);
  const board = JSON.parse(res[0]); assert.equal(board.length, N); step(`hasil identik: ${board.map((r) => `${r.rank}. ${r.name} ${r.score} (${r.laps} putaran, ${r.coins} koin)`).join(" | ")}`);
  assert.ok(board.every((r) => r.score > 0), "ada pemain tanpa skor"); assert.ok(board.some((r) => r.laps > 0), "tidak ada putaran sah");
  await sleep(600); await shot(P[1], "6-hasil");

  await P[0].click("#rematch"); await Promise.all(P.map((p) => on(p, "lobby"))); step("rematch: semua kembali ke lobby");
  await ready(P.slice(1)); await P[0].click("#startRace"); await Promise.all(P.map((p) => on(p, "game"))); await P[0].waitForFunction(() => window.__fk.room.data.meta.round === 2); step("ronde kedua dimulai");
  await P[0].waitForFunction(() => window.__fk.race?.hud, null, { timeout: 30000 }); await P[0].evaluate(() => document.getElementById("exitRace").click()); await P[0].click("#exitEnd"); await Promise.all(P.map((p) => on(p, "results"))); step("host mengakhiri lebih awal");
  }
  for (const p of P) await p.evaluate(() => document.getElementById(document.body.dataset.screen === "lobby" ? "leaveLobby" : "backHome").click()); await Promise.all(P.map((p) => on(p, "home"))); for (let i = 0; mini && mini.dump()?.rooms && i < 60; i++) await sleep(250);
  if (mini) { assert.equal(mini.dump()?.rooms ?? null, null, "room kosong harus terhapus"); step("room kosong terhapus"); console.log("  penulisan:", mini.stats.writes, "| ditolak:", JSON.stringify(mini.stats.deniedPaths)); }
  if (mini) assert.deepEqual([...mini.stats.namespaces], ["demo-fantasy-kart-default-rtdb"], "klien dan server memakai database berbeda");
  const only = (process.env.FK_GAMES ?? "awal,gangsing,koleksi,roh,ramai,kampung,pulau,monster,rawat,jurus,battle,hutan,telur,tumbuh,perasaan,mimpi,utama,bersama,zona,daftar,akun,suara,miring,hemat,setelan,taman,moto,panjang,superkart,sky,runner,arena,traffic,trail,atletik,ninja,hamster,panah,karambol,petualang,zuma,benteng,ekstrem,olahraga,naga,face,maze").split(",");
  if (only.includes("pulau")) await (await import("./pulau.mjs")).playIsland({ P, step, shot, sleep, assert, on, URL0 });
  if (only.includes("koleksi")) await (await import("./koleksi.mjs")).playCollection({ P, on, step, shot, sleep, assert, URL0, mini });
  if (only.includes("roh")) await (await import("./roh.mjs")).playSouls({ P, on, step, shot, sleep, assert, URL0 });
  if (only.includes("lencana")) await (await import("./lencana.mjs")).playBadge({ P, on, step, shot, sleep, assert, URL0 });
  if (only.includes("ramai")) await (await import("./ramai.mjs")).playMany({ P, on, step, shot, sleep, assert, URL0 });
  if (only.includes("liga")) await (await import("./liga.mjs")).playLeague({ P, on, step, shot, sleep, assert, URL0 });
  if (only.includes("kampung")) await (await import("./kampung.mjs")).playCrowd({ P, on, step, shot, sleep, assert, URL0, mini });
  if (only.includes("gangsing")) await (await import("./gangsing.mjs")).playTops({ P, on, step, shot, sleep, assert, URL0 });
  if (only.includes("monster")) await (await import("./monster.mjs")).playMonster({ P, browser, on, step, shot, sleep, assert, URL0 });
  if (only.includes("jurus")) await (await import("./jurus.mjs")).playSkills({ P, step, shot, sleep, assert, on, URL0 });
  if (only.includes("rawat")) await (await import("./rawat.mjs")).playCare({ P, step, shot, sleep, assert, on, URL0 });
  if (only.includes("battle")) await (await import("./battle.mjs")).playBattle({ P, step, shot, sleep, assert, on, URL0 });
  if (only.includes("hutan")) await (await import("./hutan.mjs")).playForest({ P, step, shot, sleep, assert, on, URL0 });
  if (only.includes("telur")) await (await import("./telur.mjs")).playEggs({ P, step, shot, sleep, assert, on, URL0 });
  if (only.includes("tumbuh")) await (await import("./tumbuh.mjs")).playGrow({ P, step, shot, sleep, assert, on, URL0 });
  if (only.includes("utama")) await (await import("./utama.mjs")).playMains({ P, step, shot, sleep, assert, on, URL0 });
  if (only.includes("bersama")) await (await import("./bersama.mjs")).playTogether({ P, step, shot, sleep, assert, on, URL0, stats: mini?.stats ?? { writes: 0 } });
  if (only.includes("zona")) await (await import("./zona.mjs")).playZones({ P, step, shot, sleep, assert, on, URL0 });
  if (only.includes("mimpi")) await (await import("./mimpi.mjs")).playDreams({ P, step, shot, sleep, assert, on, URL0 });
  if (only.includes("perasaan")) await (await import("./perasaan.mjs")).playFeelings({ P, step, shot, sleep, assert, on, URL0 });
  if (only.includes("daftar")) await (await import("./daftar.mjs")).playList({ P, on, step, shot, sleep, assert });
  if (only.includes("akun")) await (await import("./akun.mjs")).playAccount({ P, browser, on, step, shot, sleep, assert, URL0 });
  if (only.includes("awal")) await (await import("./awal.mjs")).playStart({ P, browser, on, step, shot, sleep, assert, URL0 });
  if (only.includes("taman")) await (await import("./taman.mjs")).playPark({ P, on, step, shot, sleep, assert });
  if (only.includes("waktu")) await (await import("./waktu.mjs")).playTime({ P, on, step, shot, sleep, assert, URL0 });
  if (only.includes("setelan")) await (await import("./setelan.mjs")).playSettings({ P, on, step, shot, sleep, assert });
  if (only.includes("panjang")) await (await import("./panjang.mjs")).playLong({ P, on, step, shot, sleep, assert });
  if (only.includes("moto")) await (await import("./moto.mjs")).playMoto({ P, N, on, step, shot, sleep, ready, assert, mini });
  if (only.includes("suara")) await (await import("./suara.mjs")).playVoice({ P, N, on, step, shot, sleep, assert, mini });
  if (only.includes("hemat")) await (await import("./hemat.mjs")).playSaver({ P, on, step, sleep, assert, ready });
  if (only.includes("miring")) await (await import("./miring.mjs")).playTilt({ P, on, step, shot, sleep, assert, ready });
  for (const g of ["superkart", "sky", "runner", "arena", "traffic", "trail", "atletik", "ninja", "hamster", "panah", "karambol", "petualang", "zuma", "benteng", "ekstrem", "olahraga"]) if (only.includes(g)) await (await import("./g3.mjs")).play[g]({ P, N, on, step, shot, sleep, ready, assert, mini });
  if (only.includes("komputer")) await (await import("./komputer.mjs")).playBots({ P, on, step, shot, sleep, assert });
  if (only.includes("rakit")) await (await import("./rakit.mjs")).playRakit({ P, N, on, step, shot, sleep, assert });
  if (only.includes("solo")) await (await import("./solo.mjs")).playSolo({ P, on, step, shot, sleep, assert });
  if (only.includes("naga")) await (await import("./naga.mjs")).playNaga({ P, N, on, step, shot, sleep, ready, assert, mini });
  if (only.includes("face") || only.includes("maze")) await (await import("./games.mjs")).playOthers({ P, N, on, step, shot, sleep, ready, assert, mini, only });
  assert.deepEqual(errors, []); step("tidak ada error di konsol browser");
  console.log("\nE2E LOLOS");
} catch (e) {
  console.error("\nE2E GAGAL:", e.stack, "\n", errors.slice(0, 8).join("\n")); writeFileSync(`${OUT}emulator.log`, log);
  for (const [i, c] of (browser?.contexts() ?? []).entries()) await c.pages()[0]?.screenshot({ path: `${OUT}gagal-${i}.png` }).catch(() => {});
  for (const [i, c] of (browser?.contexts() ?? []).entries()) console.error(`HP${i}:`, await c.pages()[0]?.evaluate(() => `layar=${document.body.dataset.screen} toast="${document.getElementById("toast").textContent}" status="${document.getElementById("homeStatus").textContent}"`).catch((x) => x.message));
  console.error(`--- emulator ---\n${log.split("\n").filter((l) => l.trim() && !/hosting:|callable-request-verification|Beginning execution|Finished "/.test(l)).slice(-45).join("\n")}`);
  process.exitCode = 1;
} finally { writeFileSync(`${OUT}emulator.log`, log); await cleanup(); process.exit(); }
