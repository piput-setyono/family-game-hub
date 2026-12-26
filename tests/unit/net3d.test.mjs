import test from "node:test";
import assert from "node:assert/strict";
import { RemoteTrack3D, Sender3D } from "../../public/js/net/track3d.js";

test("posisi 3D: gerakan pemain lain halus walau paket telat dan sebagian hilang", () => {
  const r = new RemoteTrack3D(), pk = []; let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let t = 0; t < 8000; t += 125) if (rnd() > 0.1) pk.push({ at: t + 60 + rnd() * 90, s: { x: 0, y: Math.sin(t / 900), z: t * 0.018, a: 0, v: 18, f: 0, t } });
  let jump = 0, prev = null, err = 0; for (let now = 0; now < 8000; now += 16) { while (pk.length && pk[0].at <= now) r.push(pk.shift().s, now); const s = r.sample(now, 0.016); if (!s || now < 1500) continue; if (prev) jump = Math.max(jump, Math.abs(s.z - prev)); prev = s.z; err = Math.max(err, now * 0.018 - s.z); }
  assert.ok(jump < 0.95, `lompatan ${jump} m per bingkai`); assert.ok(err < 10, `tertinggal ${err} m`);
});
test("posisi 3D: paling banyak sekitar 8 kiriman per detik, dan jarang ketika diam", () => {
  let n = 0; const s = new Sender3D(() => { n++; return Promise.resolve(); }), b = { x: 0, y: 0, z: 0, a: 0, v: 5 }; for (let t = 0; t < 10000; t += 16) { b.z += 0.1; s.pending = 0; s.tick(b, 0, t); } assert.ok(n > 60 && n <= 81, `${n}`); n = 0; for (let t = 10000; t < 20000; t += 16) { s.pending = 0; s.tick(b, 0, t); } assert.ok(n <= 15);
});
