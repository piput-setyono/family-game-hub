import test from "node:test";
import assert from "node:assert/strict";
import { createKart, stepKart, wrap } from "../../public/js/game/kart-physics.js";
import { RemoteTrack } from "../../public/js/net/interpolation.js";
import { StateSender, EventQueue } from "../../public/js/net/sync.js";
import { CHARACTER_IDS, PHYSICS } from "../../public/js/shared/config.js";
import { PATH, CHECKPOINTS, distToTrack, insideIsland, inLake, spawnPoint, mulberry32 } from "../../public/js/shared/track.js";

const idle = { steer: 0, target: null, gas: false, brake: false, drift: false };
test("kart dapat menyelesaikan satu putaran penuh memakai joystick", () => {
  for (const id of CHARACTER_IDS) {
    const k = createKart(spawnPoint(0), id); let cp = 0, laps = 0, t = 0;
    while (laps < 1 && t < 60) {
      const i = distToTrack(k.x, k.y).index, p = PATH[(i + 9) % PATH.length];
      stepKart(k, { ...idle, gas: true, target: Math.atan2(p.y - k.y, p.x - k.x) }, 1 / 60); t += 1 / 60;
      const n = (cp + 1) % 8, c = CHECKPOINTS[n]; if (Math.hypot(k.x - c.x, k.y - c.y) < 175 && (k.x - c.x) * Math.cos(c.a) + (k.y - c.y) * Math.sin(c.a) > 0) { cp = n; if (!n) laps++; }
    }
    assert.equal(laps, 1, `${id} gagal dalam ${t.toFixed(1)} detik`); assert.ok(t > 12 && t < 40, `${id}: ${t}`);
  }
});
test("kecepatan tidak pernah melebihi batas server dan kart tidak keluar arena/masuk danau", () => {
  for (let s = 1; s <= 40; s++) {
    const r = mulberry32(s), k = createKart(spawnPoint(s % 6), CHARACTER_IDS[s % 6]); let inp = idle;
    for (let i = 0; i < 1800; i++) {
      if (i % 40 === 0) inp = { steer: Math.sign(r() - 0.5), target: r() < 0.5 ? r() * 6.28 : null, gas: r() < 0.85, brake: r() < 0.15, drift: r() < 0.35 };
      const x = k.x, y = k.y; stepKart(k, inp, 1 / 60, [{ x: 1300, y: 330 }]);
      assert.ok(Number.isFinite(k.x + k.y + k.a)); assert.ok(Math.hypot(k.vx, k.vy) <= PHYSICS.MAX_SPEED);
      assert.ok(Math.hypot(k.x - x, k.y - y) < 60, "lompatan"); assert.ok(insideIsland(k.x, k.y, 0), `keluar pulau ${k.x},${k.y}`); assert.ok(!inLake(k.x, k.y, 0), "di dalam danau");
    }
  }
});
test("rem, mundur, dan drift-turbo bekerja", () => {
  const k = createKart(spawnPoint(0), "fox");
  for (let i = 0; i < 90; i++) stepKart(k, { ...idle, gas: true }, 1 / 60);
  assert.ok(k.speed > 250);
  let turbo = false;
  for (let i = 0; i < 60; i++) stepKart(k, { ...idle, drift: true, steer: i % 20 < 10 ? 1 : -1 }, 1 / 60);
  for (let i = 0; i < 5; i++) turbo ||= stepKart(k, idle, 1 / 60).some((e) => e.type === "turbo");
  assert.ok(turbo && k.boost > 0);
  for (let i = 0; i < 200; i++) stepKart(k, { ...idle, brake: true }, 1 / 60);
  assert.ok(k.speed < 0);
});
test("interpolasi: halus meski paket telat, hilang, dan tak beraturan", () => {
  const r = mulberry32(9), track = new RemoteTrack(), V = 330, queue = []; let worst = 0, prev = null, moved = 0;
  for (let t = 0; t < 10000; t += 85) if (r() > 0.08) queue.push({ at: t + 60 + r() * 120, s: { x: (V * t) / 1000, y: 0, a: 0, v: V, f: 0, t } });
  queue.sort((a, b) => a.at - b.at);
  for (let now = 0; now < 10000; now += 1000 / 60) {
    while (queue[0]?.at <= now) track.push(queue.shift().s, now);
    const s = track.sample(now, 1 / 60);
    if (s && prev && now > 1500) { worst = Math.max(worst, Math.abs(s.x - prev.x)); assert.ok(s.x >= prev.x - 2, "mundur"); moved += s.x - prev.x; }
    prev = s;
  }
  assert.ok(worst < 16, `lompatan terbesar ${worst.toFixed(1)} px/frame (ideal 5,5)`);
  assert.ok(moved > 2500); assert.ok(track.delay >= 130 && track.delay <= 450);
  assert.ok(Math.abs(wrap(7) - (7 - 2 * Math.PI)) < 1e-9);
});
test("pengiriman posisi maksimal 12,5 kali/detik, hemat saat diam, dan menahan diri saat jaringan macet", async () => {
  let n = 0; const s = new StateSender(async () => { n++; }); s.rtt = 50;
  for (let t = 1000; t < 3000; t += 16) { s.tick({ x: t, y: 0, a: 0, v: 300, f: 0 }, t); await null; await null; }
  assert.ok(n >= 20 && n <= 26, `${n} dalam 2 detik`);
  n = 0; for (let t = 3100; t < 5100; t += 16) { s.tick({ x: 5, y: 0, a: 0, v: 0, f: 0 }, t); await null; await null; }
  assert.ok(n <= 5, `diam: ${n}`);
  let hung = 0; const q = new StateSender(() => { hung++; return new Promise(() => {}); });
  for (let t = 1000; t < 9000; t += 16) q.tick({ x: t, y: 0, a: 0, v: 300, f: 0 }, t);
  assert.equal(hung, 5);
});
test("antrean klaim: diulang saat jaringan gagal, dibuang saat ditolak server", async () => {
  let mode = "putus"; const results = [], sent = [];
  const q = new EventQueue(async (b) => { sent.push(b.length); if (mode === "putus") throw Object.assign(new Error(), { code: "functions/unavailable" }); if (mode === "tolak") throw Object.assign(new Error(), { code: "functions/failed-precondition" }); return { accepted: ["c1"], rejected: [] }; }, (b, r) => results.push(r));
  q.add({ k: "i", id: "c1", t: 1000 }); await q.tick(1100, true); assert.equal(q.queue.length, 1);
  mode = "ok"; await q.tick(1200, true); assert.equal(q.queue.length, 0); assert.equal(results.length, 1);
  q.add({ k: "i", id: "c2", t: 1300 }); mode = "tolak"; await q.tick(1400, true); assert.equal(q.queue.length, 0); assert.equal(results[1].rejected[0].id, "c2");
  q.add({ k: "i", id: "c3", t: 1500 }); await q.tick(99999, true); assert.equal(sent.length, 3, "klaim basi tidak dikirim");
});
