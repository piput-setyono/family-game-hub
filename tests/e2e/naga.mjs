// Naga Kecil: tiap "HP" hanya menekan tombol yang ada di layarnya; jawabannya "diucapkan" lewat rencana misi.
import { create } from "./pilih.mjs";
export async function playNaga({ P, N, on, step, shot, sleep, ready, assert, mini }) {
  const [A, B] = P, rest = P.slice(1), G = (p) => p.evaluate(() => { const s = window.__fk.race; return s?.g ? { ...s.g, phase: s.phase, plan: s.plan } : null; });
  await create(A, "naga"); await on(A, "lobby"); const code = await A.textContent("#lobbyCode");
  for (const p of rest) { await p.fill("#roomCode", code); await p.click("#joinRoom"); await on(p, "lobby"); }
  const want = ["besar", "tengah", "kecil", "tengah", "kecil", "besar"];
  for (const [i, p] of P.entries()) if (i < 2 || i > 2) await p.click(`#roleBox [data-role=${want[i]}]`); // pemain ke-3 sengaja tidak memilih
  await A.waitForFunction((n) => document.querySelectorAll(".srole").length === n, N > 2 ? N - 1 : N); await A.selectOption("[data-opt=level]", "mudah"); await A.waitForFunction(() => window.__fk.room.data.options.level === "mudah"); await sleep(200);
  await shot(A, "40-lobby-naga"); await A.setViewportSize({ width: 390, height: 780 }); await sleep(200); await shot(A, "40-lobby-naga-potret"); await A.setViewportSize({ width: 844, height: 390 });
  const round = async (tag, breakAt) => {
    await ready(rest); await A.click("#startRace"); await Promise.all(P.map((p) => on(p, "naga"))); await sleep(500); await shot(A, `41-${tag}-cerita`);
    const g0 = await G(A); assert.equal(new Set(Object.values(g0.roles)).size, Math.min(3, N), JSON.stringify(g0.roles));
    let wrong = false, broke = false; const seen = new Set(), end = Date.now() + 240000;
    const snap = async (name) => { if (seen.has(name)) return; seen.add(name); await sleep(350); for (const [i, p] of P.slice(0, 3).entries()) { await shot(p, `42-${tag}-${name}-${i}`); if (tag === "satu") { await p.setViewportSize({ width: 390, height: 780 }); await sleep(120); await shot(p, `42-${tag}-${name}-${i}-potret`); await p.setViewportSize({ width: 844, height: 390 }); } } };
    const tap = (p, sel) => p.evaluate((s) => { const b = [...document.querySelectorAll(s)].find((x) => !x.disabled); if (!b) return false; b.dataset.tap ? b.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true })) : b.click(); return true; }, sel);
    while (Date.now() < end) {
      if (await A.evaluate(() => document.body.dataset.screen) === "results") break;
      const g = await G(A); if (!g) { await sleep(100); continue; }
      if (g.phase === "end") { await sleep(1500); await snap("akhir"); await sleep(400); continue; }
      if (g.phase !== "play") { if (g.phase === "cheer") { await sleep(1300); await snap(`sorak${g.m - 1}`); } await sleep(150); continue; }
      const live = P.filter((p) => p !== g.off);
      if (breakAt && g.m === breakAt && !broke) { broke = true; await B.reload(); await on(B, "naga", 40000); step("naga: muat ulang halaman kembali ke misi yang sama"); continue; }
      const need = (g.m === 1 ? g.hits : g.m === 2 ? g.feed : g.pump) || 0;
      if (need) { await snap(`ketuk${g.m}`); for (const p of live) await tap(p, ".bigtap.ready[data-tap]"); await sleep(140); continue; }
      if (g.land) { await snap("mendarat"); await Promise.all(live.map((p) => p.tap("#nLandBtn", { timeout: 3000 }).catch(() => {}))); await sleep(600); continue; }
      await snap(`pilih${g.m}`);
      if (g.m === 1) {
        const id = g.plan.bridge[g.i];
        if (tag === "satu" && !wrong) { wrong = true; const bad = g.plan.pieces.find((x) => x !== id); for (const p of live) await tap(p, `[data-piece=${bad}]`); await A.waitForFunction(() => window.__fk.race.g.pen === 3000, null, { timeout: 8000 }); step("naga: salah papan hanya menambah 3 detik"); await sleep(900); }
        for (const p of live) if (await tap(p, `[data-piece=${id}]`)) break;
      } else if (g.m === 2) {
        const x = g.plan.meals[g.i].find((q) => (g.bowl?.[q.fruit] ?? 0) < q.n); for (const p of live) if (await tap(p, x ? `[data-fruit="${x.fruit}1"]` : "#nServe")) break;
      } else for (const p of live) if (await tap(p, `[data-lane="${g.plan.sky[g.i]}"]`)) break;
      await sleep(g.m === 2 ? 260 : 700);
    }
    await Promise.all(P.map((p) => on(p, "results", 30000)));
    const same = await Promise.all(P.map((p) => p.evaluate(() => JSON.stringify([window.__fk.room.data.runs, window.__fk.room.data.results])))); assert.equal(new Set(same).size, 1);
    const [runs, results] = JSON.parse(same[0]), run = Object.values(runs).at(-1); assert.ok(run.done && run.timed && run.ms > 10000 && Object.keys(run.splits).length === 3, JSON.stringify(run)); assert.ok(results.every((r) => r.rank === 1 && r.pts === results[0].pts && r.pts > 0));
    step(`naga: ${N} pemain menyelamatkan naga dalam ${(run.ms / 1000).toFixed(1)} detik, bintang ${run.stars}${run.record ? ", rekor" : ""}`); return run;
  };
  const one = await round("satu"); assert.ok(one.record); await sleep(400); await shot(A, "43-hasil-naga"); await A.setViewportSize({ width: 390, height: 780 }); await sleep(200); await shot(A, "43-hasil-naga-potret"); await A.setViewportSize({ width: 844, height: 390 });
  await A.click("#rematch"); await Promise.all(P.map((p) => on(p, "lobby"))); await round("dua", 2);
  await A.click('#resultTabs [data-view="runs"]'); assert.equal(await A.locator("#finalBoard li").count(), 2); await shot(A, "44-percobaan"); step("naga: daftar percobaan mencatat kedua waktu");
  // Peran yang ditinggalkan langsung dirangkap; tombol keluar harus ditahan.
  await A.click("#rematch"); await Promise.all(P.map((p) => on(p, "lobby"))); await ready(rest); await A.click("#startRace"); await Promise.all(P.map((p) => on(p, "naga")));
  await B.click("#nagaExit"); assert.equal(await B.evaluate(() => document.getElementById("exitDialog").open), false); await B.click("#nagaExit", { delay: 1100 }); await B.click('#exitDialog [value="leave"]'); await on(B, "home");
  await A.waitForFunction(() => window.__fk.race?.phase === "play", null, { timeout: 30000 }); await sleep(500);
  const count = (sel) => Promise.all(P.filter((p) => p !== B).map((p) => p.locator(sel).count())).then((a) => a.reduce((x, y) => x + y, 0));
  assert.ok((await count("[data-piece]")) > 0, "peran Penjelajah harus dirangkap"); assert.ok((await count(".secret")) > 0); step("naga: peran pemain yang keluar langsung dirangkap");
  await A.click("#nagaExit", { delay: 1100 }); await A.click("#exitEnd"); await Promise.all(P.filter((p) => p !== B).map((p) => on(p, "results")));
  for (const p of P.filter((x) => x !== B)) await p.click("#backHome"); await Promise.all(P.map((p) => on(p, "home")));
  if (mini) { for (let i = 0; mini.dump()?.rooms && i < 40; i++) await sleep(250); assert.equal(mini.dump()?.rooms ?? null, null, "room tertinggal"); }
  await A.evaluate(() => { const h = document.getElementById(document.body.dataset.screen); if (h) h.scrollTop = 0; }); await A.waitForTimeout(280); await A.click('#nav [data-go="ranks"]'); await A.click('#boardTabs button:has-text("Naga")'); await A.waitForSelector("#recordList li"); await shot(A, "45-rekor"); step("naga: rekor tampil di Peringkat"); await A.evaluate(() => { const h = document.getElementById(document.body.dataset.screen); if (h) h.scrollTop = 0; }); await A.waitForTimeout(280); await A.click('#nav [data-go="home"]'); await shot(A, "46-beranda");
}
