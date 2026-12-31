// Tebak Wajah (kartun & foto) dan Maze Room dalam SATU room yang sama.
import { create, switchTo } from "./pilih.mjs";
export async function playOthers({ P, N, on, step, shot, sleep, ready, assert, mini, only }) {
  const [A, B] = P, rest = P.slice(1);
  await create(A, "face"); await on(A, "lobby"); const code = await A.textContent("#lobbyCode");
  await A.click("#shareCode"); assert.ok(await A.evaluate(() => document.getElementById("qr").width > 200)); await A.evaluate(() => document.getElementById("shareDialog").close());
  for (const p of rest) { await p.fill("#roomCode", code); await p.click("#joinRoom"); await on(p, "lobby"); }
  // Keluarkan pemain
  await A.locator(".kick").first().click({ timeout: 10000 }); await A.click('#kickDialog [value="yes"]'); await on(B, "home"); await B.fill("#roomCode", code); await B.click("#joinRoom"); await B.waitForFunction(() => /mengeluarkanmu/.test(document.getElementById("toast").textContent)); step("host mengeluarkan pemain; ia tidak bisa masuk lagi ke room itu");
  await A.click("#leaveLobby"); for (const p of P.slice(2)) await p.click("#leaveLobby"); await sleep(400);
  await create(A, "face"); await on(A, "lobby"); const c2 = await A.textContent("#lobbyCode"); for (const p of rest) { await p.fill("#roomCode", c2); await p.click("#joinRoom"); await on(p, "lobby"); }
  const opt = async (k, v) => { await A.selectOption(`[data-opt=${k}]`, String(v)); await A.waitForFunction(([key, val]) => String(window.__fk.room.data.options[key]) === String(val), [k, v]); };

  if (only.includes("face")) {
    // --- Wajah kartun
    await opt("rounds", 3); await shot(A, "10-lobby-face"); await ready(rest); await A.click("#startRace"); await Promise.all(P.map((p) => on(p, "face")));
    for (let n = 0; n < 3; n++) {
      await Promise.all(P.map((p) => p.waitForFunction((k) => window.__fk.room.data.face?.n === k && window.__fk.room.data.face.phase === "play" && document.querySelectorAll("#faceBoard .card[data-i]").length === 20, n, { timeout: 30000 })));
      if (n === 0) {
        const leak = await B.evaluate(async () => { const { fb, db } = await import("./js/firebase/client.js"), host = window.__fk.room.data.meta.hostId, r = [JSON.stringify(window.__fk.room.data).includes('"pick"')]; for (const path of [`banks/${host}`, `profiles/${host}`]) { try { await fb.get(fb.ref(db, path)); r.push(path); } catch { r.push(false); } } return r; });
        assert.ok(leak.every((x) => x === false), JSON.stringify(leak)); step("wajah rahasia tidak ikut terkirim ke layar; bank soal dan profil orang lain tertutup");
      }
      for (let q = 0; q < 4; q++) { // pemain yang mendapat giliran bertanya lewat tombol
        if (await A.locator("#faceBoard .card:not(.out)").count() < 2) break;
        const turn = await A.evaluate(() => window.__fk.room.data.face.turn); let who = null; for (const p of P) if (await p.evaluate(async () => (await import("./js/firebase/client.js")).uid) === turn) who = p;
        const asked = await A.evaluate(() => Object.keys(window.__fk.room.data.face.asked ?? {}).length);
        for (const p of P) if (p !== who) assert.equal(await p.isDisabled("#askBtn"), true, "bukan giliran");
        await who.click("#askBtn"); if (n === 0 && q === 1) await shot(who, "11-tanya"); const chips = who.locator("#askList button"); await chips.nth(Math.min(q * 3, (await chips.count()) - 1)).click();
        await Promise.all(P.map((p) => p.waitForFunction((k) => Object.keys(window.__fk.room.data.face.asked ?? {}).length === k, asked + 1))); await sleep(120);
      }
      if (n === 0) { await shot(A, "12-kartun"); await A.setViewportSize({ width: 390, height: 780 }); await sleep(250); await shot(A, "12-kartun-potret"); await A.setViewportSize({ width: 844, height: 390 }); await B.click("#hintBtn"); await B.waitForFunction(() => document.querySelectorAll("#clues li").length === 1); }
      const left = await A.evaluate(() => [...document.querySelectorAll("#faceBoard .card:not(.out)")].map((c) => Number(c.dataset.i))); assert.ok(left.length < 20 && left.length > 0);
      for (const [w, p] of P.entries()) for (const i of left.map((_, k) => left[(k + w * 3) % left.length])) { // tiap bot mulai dari wajah berbeda; tebak sampai benar atau kesempatan habis
        if (await p.evaluate(() => window.__fk.race?.solved || window.__fk.room.data.face?.phase !== "play")) break;
        await p.evaluate((k) => { const b = document.getElementById("guessBtn"); if (!b.disabled) { b.click(); document.querySelector(`#faceBoard [data-i="${k}"]`).click(); } }, i); await sleep(450);
      }
      await Promise.all(P.map((p) => p.waitForFunction((k) => { const f = window.__fk.room.data.face; return !f || f.n > k || f.phase === "reveal"; }, n, { timeout: 70000 }))); if (n === 0) { await sleep(300); await shot(A, "13-jawaban"); }
    }
    await Promise.all(P.map((p) => on(p, "results", 40000))); const r = await A.evaluate(() => window.__fk.room.data.results); assert.equal(r.length, N); assert.ok(r.some((x) => x.correct > 0)); step(`Tebak Wajah kartun selesai: ${r.map((x) => `${x.name} ${x.score}`).join(", ")}`); await shot(B, "14-hasil-face");

    // --- Mode foto: host mengunggah gambar ke bank soal
    await A.click("#rematch"); await Promise.all(P.map((p) => on(p, "lobby"))); await opt("mode", "blur"); await A.click("#openBank"); await on(A, "bank");
    for (const [i, name] of ["Kapten Mentari", "Profesor Awan", "Putri Rembulan"].entries()) {
      const png = await A.evaluate(async (k) => { const { drawFace } = await import("./js/games/face/face-art.js"), { makeBoard } = await import("./js/shared/cartoon.js"); const c = document.createElement("canvas"); c.width = 600; c.height = 720; drawFace(c.getContext("2d"), makeBoard(77)[k], 600); return c.toDataURL("image/png").split(",")[1]; }, i);
      await A.click("#addQ"); await A.fill("#qAnswer", name); await A.setInputFiles("#qFile", { name: "x.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") }); await A.waitForSelector("#cropBox:not([hidden])"); await A.fill("#qClue0", "Tokoh rekaan untuk uji"); if (i === 0) await shot(A, "15-bank");
      await A.click("#qSave"); await A.waitForFunction((k) => document.querySelectorAll("#bankList img").length === k, i + 1, { timeout: 20000 });
    }
    await A.locator("#bankList li").first().getByText("Hapus").click(); await A.locator("#bankList li").first().getByText("Yakin?").click(); await A.waitForFunction(() => document.querySelectorAll("#bankList img").length === 2); step("bank soal: tambah dan hapus foto");
    await A.click("#bankBack"); await on(A, "lobby"); await opt("rounds", 3); await ready(rest); await A.click("#startRace"); await Promise.all(P.map((p) => on(p, "face")));
    const answers = ["Kapten Mentari", "Profesor Awan"];
    for (let n = 0; n < 2; n++) {
      await Promise.all(P.map((p) => p.waitForFunction((k) => window.__fk.room.data.face?.n === k && window.__fk.room.data.face.phase === "play", n, { timeout: 30000 })));
      if (n === 0) { const f = await B.evaluate(() => JSON.stringify(window.__fk.room.data.face)); assert.ok(!/Kapten|Profesor/.test(f) && !/t15/.test(f), "foto/jawaban bocor"); await sleep(600); await shot(B, "16-foto-buram"); }
      for (const p of P) for (const a of ["Bukan Siapa", ...answers.map((x) => x.toLowerCase().replace("r", "rr"))]) { if (await p.evaluate(() => window.__fk.race?.solved || window.__fk.room.data.face?.phase !== "play")) break; await p.fill("#answerInput", a, { timeout: 3000 }).catch(() => {}); await p.press("#answerInput", "Enter").catch(() => {}); await sleep(450); }
      await B.waitForFunction((k) => { const f = window.__fk.room.data.face; return !f || f.n > k || f.phase === "reveal"; }, n, { timeout: 70000 }); if (n === 0) { await sleep(500); await shot(B, "17-foto-jelas"); }
    }
    await Promise.all(P.map((p) => on(p, "results", 40000))); const r2 = await A.evaluate(() => window.__fk.room.data.results); assert.ok(r2.every((x) => x.correct === 2), JSON.stringify(r2)); step("mode foto: jawaban tidak bocor, salah ketik kecil diterima");
    await A.click("#rematch"); await Promise.all(P.map((p) => on(p, "lobby")));
  }

  if (only.includes("maze")) {
    await switchTo(A, "maze"); await Promise.all(P.map((p) => p.waitForFunction(() => window.__fk.room.game === "maze"))); step("ganti ke Maze Room tanpa keluar dari room"); await opt("size", 9); await opt("minutes", 3); await shot(A, "20-lobby-maze");
    await ready(rest); await A.click("#startRace"); await Promise.all(P.map((p) => on(p, "maze"))); await Promise.all(P.map((p) => p.waitForFunction((n) => Object.keys(window.__fk.race?.remotes ?? {}).length === n - 1, N, { timeout: 40000 }))); step("maze: semua pemain saling terlihat"); await sleep(1500); await shot(A, "21-maze-awal");
    const same = await Promise.all(P.map((p) => p.evaluate(() => JSON.stringify(window.__fk.race.maze.items)))); assert.equal(new Set(same).size, 1);
    await A.waitForFunction(() => window.__fk.race.running, null, { timeout: 20000 });
    const cheat = await B.evaluate(async () => { const s = window.__fk.race, m = s.maze, t = Math.round(window.__fk.serverNow()), r = await s.room.submit([...Object.keys(m.items).slice(0, 20).map((id) => ({ k: "i", id, t })), { k: "x", t }]); return r; }); assert.ok(cheat.accepted.length <= 3 && cheat.rejected.length > 10 && /* kristal yang kebetulan di dekat pemain sah diambil */ cheat.rejected.some((x) => x.id === "exit"), JSON.stringify(cheat)); step(`maze: klaim curang ditolak (${cheat.rejected.length})`);
    // Pemain uji berjalan lewat lorong dengan joystick: beberapa kristal dulu, lalu keluar.
    for (const [i, p] of P.entries()) await p.evaluate((i) => {
      const fk = window.__fk; setInterval(() => {
        const s = fk.race; if (!s?.running || !s.controls) return; const { maze: m, me } = s, here = m.cellAt(me.x, me.z), pass = (d) => d.type === "door" || s.live.doors?.[d.id]?.open;
        const left = s.race.endAt - fk.serverNow(), dist = m.distances(here, pass); let goal = m.exit;
        if ((s.mine.crystals ?? 0) < 3 + i && left > 110000) { const c = Object.entries(m.items).filter(([id, it]) => it.kind !== "chest" && !s.live.taken?.[id] && !s.pending.has(id) && dist[it.cell] < Infinity && (it.kind === "crystal" || (s.mine.bag ?? []).length < 3)).sort((a, b) => dist[a[1].cell] - dist[b[1].cell])[0]; if (c) goal = c[1].cell; if (goal === here && c) { me.a = Math.atan2(c[1].z - me.z, c[1].x - me.x); s.controls.stick = { f: 1, s: 0 }; return; } }
        const back = m.distances(goal, pass), d = [0, 1, 2, 3].filter((k) => m.open[here][k]).sort((a, b) => back[m.next(here, a)] - back[m.next(here, b)])[0], n = goal === here ? here : m.next(here, d), t = m.center(n), o = m.center(here), off = Math.abs(d % 2 ? me.x - o.x : me.z - o.z);
        const aim = n !== here && off > 0.55 ? o : t; me.a = Math.atan2(aim.z - me.z, aim.x - me.x); me.pitch = 0; s.controls.stick = { f: 1, s: 0 }; s.controls.run = true; for (const id of s.pending) if (s.live.taken?.[id]) window.__tas = (window.__tas ?? 0) + 1; if (s.nearDoor()) s.interact(); if ((s.mine.bag ?? []).some((b) => b !== "key") && Math.random() < 0.02) s.useItem(s.mine.bag.findIndex((b) => b !== "key"));
      }, 50);
    }, i);
    await sleep(9000); await shot(A, "22-maze-lorong"); await shot(B, "23-maze-lain"); await A.evaluate(() => document.getElementById("mzMap").hidden = false); await sleep(400); await shot(A, "24-maze-peta"); await A.evaluate(() => document.getElementById("mzMap").hidden = true); await sleep(5000); await shot(B, "25-maze");
    if (await B.evaluate(() => document.body.dataset.screen) === "maze" && !(await B.evaluate(() => Object.values(window.__fk.room.data.live.scores).some((s) => s.out)))) { await B.reload(); await B.waitForFunction(() => document.body.dataset.screen === "results" || (document.body.dataset.screen === "maze" && window.__fk.race?.me), null, { timeout: 90000 }); step("maze: muat ulang halaman kembali ke labirin, atau ke hasil bila rondenya baru selesai"); } else step("maze: ada yang sudah keluar labirin, uji muat ulang dilewati");
    await Promise.all(P.map((p) => on(p, "results", 230000))); const r = await A.evaluate(() => window.__fk.room.data.results); assert.equal(r.length, N); assert.ok(r.some((x) => x.out === 1), JSON.stringify(r)); assert.ok(r.some((x) => x.crystals > 0)); for (const q of P) assert.ok((await q.evaluate(() => window.__tas ?? 0)) < 8, "barang yang sudah diambil tidak dihitung lagi sebagai isi tas"); step(`Maze Room selesai: ${r.map((x) => `${x.name} ${x.score} (${x.crystals} kristal, keluar ${x.out || "-"})`).join(" | ")}`); await shot(A, "26-hasil-maze");
    await A.click('#resultTabs [data-view="session"]'); assert.equal(await A.locator("#finalBoard li").count(), N); await shot(A, "27-klasemen");
  }
  for (const p of P) await p.evaluate(() => document.getElementById(document.body.dataset.screen === "lobby" ? "leaveLobby" : "backHome").click()); await Promise.all(P.map((p) => on(p, "home")));
  if (mini) { for (let i = 0; mini.dump()?.rooms && i < 40; i++) await sleep(250); assert.equal(mini.dump()?.rooms ?? null, null, "room tertinggal"); }
  await A.evaluate(() => { const h = document.getElementById(document.body.dataset.screen); if (h) h.scrollTop = 0; }); await A.waitForTimeout(280); await A.click('#nav [data-go="ranks"]'); await A.waitForFunction(() => document.querySelectorAll("#boardList li").length >= 1, null, { timeout: 15000 }); // skor 0 tidak masuk peringkat await shot(A, "30-peringkat"); await A.evaluate(() => { const h = document.getElementById(document.body.dataset.screen); if (h) h.scrollTop = 0; }); await A.waitForTimeout(280); await A.click('#nav [data-go="profile"]'); await A.waitForSelector("#stats .nums"); await shot(A, "31-profil"); step("peringkat dan statistik profil terisi");
}
