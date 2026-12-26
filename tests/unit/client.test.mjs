import test from "node:test";
import assert from "node:assert/strict";
import { createKart, stepKart, wrap } from "../../public/js/game/kart-physics.js";
import { RemoteTrack } from "../../public/js/net/interpolation.js";
import { StateSender, EventQueue } from "../../public/js/net/sync.js";
import { spawnPoint, PATH, CHECKPOINTS, CHECKPOINT_RADIUS, SOLIDS, distToTrack, insideIsland, inLake, TRACK_LENGTH } from "../../public/js/shared/track.js";
import { CHARACTER_IDS, PHYSICS } from "../../public/js/shared/config.js";

const DT = 1 / 60;
// Pengemudi sederhana: mengejar titik lintasan di depannya.
export function drive(k, dt = DT, input = {}) {
  const i = distToTrack(k.x, k.y).index, p = PATH[(i + 7) % PATH.length];
  return stepKart(k, { steer: 0, target: Math.atan2(p.y - k.y, p.x - k.x), gas: true, brake: false, drift: false, ...input }, dt);
}
test("setiap karakter bisa menyelesaikan putaran penuh tanpa macet", () => {
  for (const id of CHARACTER_IDS) {
    const k = createKart(spawnPoint(0), id); let cp = 0, laps = 0, t = 0;
    for (; t < 90 && laps < 2; t += DT) { drive(k); const n = CHECKPOINTS[(cp + 1) % 8]; if (Math.hypot(n.x - k.x, n.y - k.y) < CHECKPOINT_RADIUS - 20) { cp = n.id; if (!cp) laps++; } }
    assert.equal(laps, 2, `${id} macet`); assert.ok(t < 60, `${id}: ${t.toFixed(1)}s`);
  }
  assert.ok(TRACK_LENGTH > 5000);
});
test("masukan acak tidak pernah menembus batas kecepatan, pulau, danau, atau rintangan", () => {
  let s = 1; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 24; n++) {
    const k = createKart(spawnPoint(n % 6), CHARACTER_IDS[n % 6]); let inp = {};
    for (let i = 0; i < 2400; i++) {
      if (i % 40 === 0) inp = { steer: Math.round(rnd() * 2 - 1), target: rnd() < 0.5 ? rnd() * 6.28 - 3.14 : null, gas: rnd() < 0.85, brake: rnd() < 0.1, drift: rnd() < 0.3 };
      const x = k.x, y = k.y; stepKart(k, inp, DT);
      assert.ok(Number.isFinite(k.x + k.y + k.a));
      assert.ok(Math.hypot(k.vx, k.vy) <= PHYSICS.MAX_SPEED); assert.ok(Math.hypot(k.x - x, k.y - y) < 45, "lompatan");
      assert.ok(insideIsland(k.x, k.y, 0), `keluar pulau ${k.x},${k.y}`); assert.ok(!inLake(k.x, k.y, 8), "masuk danau");
      for (const o of SOLIDS) assert.ok(Math.hypot(o.x - k.x, o.y - k.y) > o.r * 0.55, "menembus rintangan");
    }
  }
});
test("menabrak jamur dari depan tidak membuat kart tersangkut", () => {
  for (const b of SOLIDS.filter((o) => o.kind === "mushroom" && distToTrack(o.x, o.y).d < 80)) {
    const i = distToTrack(b.x, b.y).index, p = PATH[i], k = createKart({ x: b.x - Math.cos(p.a) * 200, y: b.y - Math.sin(p.a) * 200, a: p.a }, "tiger");
    const off = -Math.sin(p.a) * (b.x - p.x) + Math.cos(p.a) * (b.y - p.y);
    for (let t = 0; t < 5; t += DT) { const q = PATH[(distToTrack(k.x, k.y).index + 7) % PATH.length]; stepKart(k, { steer: 0, target: Math.atan2(q.y + Math.cos(q.a) * off - k.y, q.x - Math.sin(q.a) * off - k.x), gas: true }, DT); }
    assert.ok(((distToTrack(k.x, k.y).index - i + PATH.length) % PATH.length) > 8, `tersangkut di ${b.x | 0},${b.y | 0}`);
  }
});
test("drift mengisi mini-turbo", () => {
  const k = createKart({ x: 900, y: 300, a: 0 }, "fox"); k.vx = 320;
  let turbo = null; for (let i = 0; i < 70; i++) stepKart(k, { steer: 1, target: null, drift: true }, DT);
  for (const e of stepKart(k, { steer: 0, target: null, gas: true }, DT)) if (e.type === "turbo") turbo = e;
  assert.ok(turbo && k.boost > 0);
});
test("interpolasi: halus meski paket tidak rata, hilang, dan arah melewati ±π", () => {
  const tr = new RemoteTrack(); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const at = (t) => ({ x: 500 + t * 0.3, y: 500, a: wrap(3 + t * 0.0004), v: 300, f: 0, t });
  const net = []; for (let t = 0; t < 8000; t += 85) if (rnd() > 0.08) net.push({ arrive: t + 60 + rnd() * 90, s: at(t) });
  let prev = null, worst = 0;
  for (let now = 0; now < 8000; now += 16) {
    for (const p of net) if (!p.done && p.arrive <= now) { p.done = true; tr.push(p.s, now); }
    const v = tr.sample(now, 0.016); if (!v) continue;
    if (prev && now > 800) { worst = Math.max(worst, Math.hypot(v.x - prev.x, v.y - prev.y)); assert.ok(Math.abs(wrap(v.a - prev.a)) < 0.1); }
    prev = v;
  }
  assert.ok(worst < 14, `langkah terbesar ${worst.toFixed(1)}px (normal 4,8)`);
});
test("pengirim posisi: maksimal 12,5/detik, hemat saat diam, menahan diri saat jaringan macet", async () => {
  let n = 0; const go = new StateSender(async () => { n++; }); go.rtt = 0;
  for (let t = 100; t <= 5100; t += 16) { go.tick({ x: t, y: 0, a: 0, v: 300, f: 0 }, t); await null; }
  assert.ok(n >= 45 && n <= 63, `${n} dalam 5 detik`);
  n = 0; const idle = new StateSender(async () => { n++; });
  for (let t = 1000; t <= 6000; t += 16) { idle.tick({ x: 1, y: 1, a: 0, v: 0, f: 0 }, t); await null; }
  assert.ok(n <= 9, `${n}`);
  n = 0; const stuck = new StateSender(() => { n++; return new Promise(() => {}); });
  for (let t = 1000; t < 9000; t += 16) stuck.tick({ x: t, y: 0, a: 0, v: 300, f: 0 }, t);
  assert.equal(n, 5);
});
test("antrean klaim: diulang saat jaringan gagal, dibuang saat ditolak permanen", async () => {
  let calls = 0; const got = [];
  const q = new EventQueue(async (b) => { if (++calls === 1) throw Object.assign(new Error(), { code: "functions/unavailable" }); return { accepted: b.map((e) => e.id), rejected: [] }; }, (b, r) => got.push(r));
  q.add({ k: "i", id: "c1", t: 1000 }); await q.tick(1000, true); assert.equal(q.queue.length, 1); await q.tick(1500, true); assert.deepEqual(got[0].accepted, ["c1"]);
  const bad = new EventQueue(async () => { throw Object.assign(new Error(), { code: "functions/failed-precondition" }); }, (b, r) => got.push(r));
  bad.add({ k: "i", id: "c2", t: 1000 }); await bad.tick(1000, true); assert.equal(bad.queue.length, 0); assert.equal(got[1].rejected[0].id, "c2");
});
