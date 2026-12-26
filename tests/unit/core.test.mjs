import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ArcadeWorld, RUNNER, VEHICLE, newFlyer, newRunner, newVehicle, stepFlyer, stepRunner, stepVehicle } from "../../public/js/core/arcade-physics.js";
import { PerformanceManager, QUALITY, DEFAULT_QUALITY } from "../../public/js/core/performance-manager.js";
import { AVATAR, AVATAR_KEYS, avatarLook, cleanAvatar, packAvatar, randomAvatar, unpackAvatar } from "../../public/js/core/avatar.js";
import { ISLAND, STARTS, buildPark, height, onRoad } from "../../public/js/games/taman/layout.js";

const DT = 1 / 60, flat = (o = {}) => new ArcadeWorld(o), run = (b, w, inp, n) => { let top = -1e9; const ev = []; for (let i = 0; i < n; i++) { w.step(DT); stepRunner(b, typeof inp === "function" ? inp(i, b) : inp, w, DT); top = Math.max(top, b.y); ev.push(...b.ev); } return { top, ev }; };

test("fisika: karakter berlari pada laju tetap, melompat sekitar 1,5 m, dan mendarat", () => {
  const b = newRunner(), w = flat(); run(b, w, { x: 0, z: 1 }, 60); assert.ok(Math.abs(b.v - RUNNER.speed) < 0.05); assert.equal(b.onGround, true);
  const r = run(b, w, (i) => ({ x: 0, z: 1, jump: i === 0 }), 60); assert.ok(r.top > 1.3 && r.top < 1.7, r.top); assert.deepEqual(r.ev, ["jump", "land"]); assert.equal(b.y, 0);
});
test("fisika: dinding menahan, celah rendah hanya lewat dengan meluncur", () => {
  const wall = flat({ boxes: [{ x: 0, y: 1, z: 5, hx: 2, hy: 1, hz: 0.3 }] }), b = newRunner(); run(b, wall, { x: 0, z: 1 }, 180); assert.ok(b.z < 4.4);
  const gate = () => flat({ boxes: [{ x: 0, y: 1.3, z: 4, hx: 3, hy: 0.32, hz: 0.2 }] }); const s = newRunner(); run(s, gate(), { x: 0, z: 1 }, 120); assert.ok(s.z < 3.6); const t = newRunner(); run(t, gate(), (i, q) => ({ x: 0, z: 1, slide: q.z > 2 && q.z < 2.4 }), 120); assert.ok(t.z > 5);
});
test("fisika: papan bergerak membawa pemain, pegas melontarkan, papan miring bisa dinaiki", () => {
  const w = flat({ boxes: [{ x: 0, y: 0.85, z: 0, hx: 1, hy: 0.15, hz: 1, move: (t) => ({ x: 3 * Math.sin(t) }) }] }), b = newRunner(0, 0, 0, 1); run(b, w, { x: 0, z: 0 }, 90); assert.ok(Math.abs(b.x - w.boxes[0].x) < 0.1 && b.x > 2.5); assert.equal(b.y, 1);
  const s = newRunner(0, 0, 0, 0.3); assert.ok(run(s, flat({ boxes: [{ x: 0, y: 0.15, z: 0, hx: 1, hy: 0.15, hz: 1, bounce: 14 }] }), { x: 0, z: 0 }, 40).top > 3);
  const v = newVehicle(0, -14); let top = 0; const rw = flat({ boxes: [{ x: 0, y: -0.45, z: 0, hx: 2, hy: 0.5, hz: 2.6, rise: 1.35 }] }), ev = []; for (let i = 0; i < 200; i++) { stepVehicle(v, { steer: 0, gas: true }, rw, DT); top = Math.max(top, v.y); ev.push(...v.ev); } assert.ok(top > 1.6, `terlempar ${top}`); assert.ok(ev.includes("jump") && v.z > 10 && v.y === 0);
});
test("fisika: motor mencapai laju puncak, belok sesuai arah, mengerem, dan bisa mundur", () => {
  const w = flat(), b = newVehicle(); const go = (inp, n) => { for (let i = 0; i < n; i++) stepVehicle(b, inp, w, DT); }; go({ steer: 0, gas: true }, 600); assert.ok(b.v > VEHICLE.top * 0.9 && b.v < VEHICLE.top * 1.2, b.v);
  const x = b.x; go({ steer: 1, gas: true }, 60); assert.ok(b.x < x, "kanan = -x saat menghadap +z"); go({ steer: 0, brake: true }, 200); assert.ok(b.v < 0 && b.v >= -VEHICLE.reverse);
});
test("fisika: pesawat tidak menembus tanah, langit-langit, atau batas dunia", () => {
  const w = flat({ radius: 47, height: () => 2 }), b = newFlyer(); let far = 0, low = 99, high = 0; for (let i = 0; i < 6000; i++) { stepFlyer(b, { x: 0, y: i < 3000 ? -1 : 1 }, w, DT); far = Math.max(far, Math.hypot(b.x, b.z)); low = Math.min(low, b.y); high = Math.max(high, b.y); } assert.ok(far < 95 && low > 2.8 && high < 34.5, `${far} ${low} ${high}`);
});
test("taman: semua titik awal dan bintang berada di pulau; tiap rintangan bisa dicapai lompatan", () => {
  const p = buildPark(); assert.deepEqual(p.stars, buildPark().stars, "tata letak sama di semua HP");
  for (const s of p.stars) assert.ok(Math.hypot(s.x, s.z) < ISLAND && s.y > height(s.x, s.z)); for (const s of Object.values(STARTS)) assert.ok(Math.hypot(s.x, s.z) < ISLAND);
  const steps = p.boxes.filter((b) => b.x === -17).map((b) => b.y + b.hy); for (let i = 1; i < steps.length; i++) assert.ok(steps[i] - steps[i - 1] < 1.3);
  for (let t = 0; t < 6.28; t += 0.1) for (const c of p.posts) assert.ok(Math.hypot(onRoad(t).x - c.x, onRoad(t).z - c.z) > 4, "jalan bebas pohon");
});
test("performa: bawaan Rendah; resolusi turun saat berat, lalu menyerah ke onSlow; naik lagi perlahan", () => {
  assert.equal(DEFAULT_QUALITY, "low"); assert.equal(QUALITY.low.pixelRatio, 1); assert.equal(QUALITY.low.shadows, false);
  let slow = 0; const p = new PerformanceManager({ onSlow: () => slow++ }), feed = (fps, s) => { for (let i = 0; i < fps * s; i++) p.sample(1 / fps); };
  feed(60, 6); assert.equal(p.scale, 1); assert.equal(p.pixelRatio(3), 1); feed(18, 3); assert.ok(p.scale < 1); feed(18, 12); assert.equal(p.scale, QUALITY.low.minScale); assert.ok(slow >= 1); const s = p.scale; feed(60, 12); assert.equal(p.scale, s, "tidak langsung kembali ke skala yang terbukti berat"); feed(60, 60); assert.ok(p.scale > s && p.scale < 1);
  p.sample(5); assert.equal(p.time, 0, "jeda panjang tidak dihitung lambat");
});
test("avatar: kode 8 huruf bolak-balik; data asing dibersihkan; helm menutup rambut", () => {
  for (let i = 0; i < 50; i++) { const a = randomAvatar(); assert.deepEqual(unpackAvatar(packAvatar(a)), a); assert.equal(packAvatar(a).length, 8); }
  assert.deepEqual(cleanAvatar({ hair: 99, hat: "x", __proto__: { skin: 3 } }).hat, 0); assert.equal(packAvatar(unpackAvatar("<script>")).length, 8); assert.ok(!avatarLook({ hat: 3 }).parts.some((p) => p.startsWith("rambut")));
});
const glb = (f) => { const b = readFileSync(new URL(`../../public/assets/models/${f}`, import.meta.url)); assert.equal(b.toString("latin1", 0, 4), "glTF"); return { size: b.length, json: JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12))) }; };
test("aset GLB: animasi, bagian avatar, dan simpul yang dipakai kode tersedia; ukuran ringan", () => {
  const c = glb("characters/anak.glb"), names = c.json.nodes.map((n) => n.name); assert.deepEqual(c.json.animations.map((a) => a.name).sort(), ["cheer", "idle", "jump", "ride", "run", "slide"]);
  for (const k of AVATAR_KEYS.slice(0, 3)) for (const [n] of AVATAR[k].items) if (n) assert.ok(names.includes(n), n); assert.ok(names.includes("head"));
  const m = glb("vehicles/motor.glb").json.nodes.map((n) => n.name); for (const n of ["roda_depan", "roda_belakang", "setang", "dudukan", "tipe_klasik", "tipe_sport", "tipe_trail"]) assert.ok(m.includes(n)); const p = glb("aircraft/pesawat.glb").json.nodes.map((n) => n.name); for (const n of ["baling", "dudukan"]) assert.ok(p.includes(n));
  const e = glb("environment/taman.glb").json.nodes.map((n) => n.name); for (const n of ["pohon", "cemara", "batu", "semak", "bunga", "jamur", "awan", "bintang", "cincin"]) assert.ok(e.includes(n)); assert.ok(["characters/anak.glb", "vehicles/motor.glb", "aircraft/pesawat.glb", "environment/taman.glb"].reduce((s, f) => s + glb(f).size, 0) < 1_000_000);
});
