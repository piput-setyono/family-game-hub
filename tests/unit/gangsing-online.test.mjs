import test from "node:test";
import assert from "node:assert/strict";
import { NET, NetRound, sumOf } from "../../public/gangsing/js/systems/netplay.js";
import { Round, rng, spec } from "../../public/gangsing/js/systems/battle.js";
import { Rival, randomKit } from "../../public/gangsing/js/systems/ai.js";

const LV = ["ahli", "sulit", "sedang", "sulit"];
/** Beberapa HP dengan jeda, goyangan, dan kabar hilang. humans = kursi yang dimainkan orang; sisanya komputer. quit: { kursi, ms } pemain yang pergi. */
function play(seed, { lag = 120, jitter = 60, loss = 0, late = 0, cut = null, n = 2, humans = [0, 1], teams = false, quit = null } = {}) {
  const r = rng(seed), sides = Array.from({ length: n }, (_, i) => ({ spec: spec(randomKit(r)), ...(teams ? { team: i % 2 } : {}), ...(humans.includes(i) ? { aim: r() - 0.5, q: r() } : { bot: LV[i % 4] }) })), P = humans.map((mine) => new NetRound({ sides, seed, mine })), bots = humans.map((h, i) => new Rival(LV[i % 4], seed + i)), mail = [], sent = humans.map(() => 0), evs = humans.map(() => []), gone = new Set(), last = {}; let far = 0, bytes = 0, told = false;
  for (const b of bots) b.launch();
  for (let ms = 0; ms < 140000; ms += 5) {
    if (quit && ms >= quit.ms) gone.add(quit.i); if (quit && !told && ms > quit.ms + 5000) { told = true; const seat = humans[quit.i], who = P.findIndex((_, i) => !gone.has(i)), at = P[who].far[seat] + 1; P.forEach((N, i) => { if (!gone.has(i)) N.leave(seat, at); }); }
    for (let i = 0; i < P.length; i++) { if (gone.has(i)) continue; const N = P[i]; for (let k = mail.length - 1; k >= 0; k--) { const m = mail[k]; if (m.to === i && m.at <= ms) { mail.splice(k, 1); if (N.cut[m.seat] === undefined) assert.ok(N.receive(m.text, ms, m.seat)); } }
      const start = i ? late : 0; if (ms >= start && (ms - start) % 35 === 0 && !(N.ahead(ms) > NET.AHEAD && ms % 140 === 0)) { const v = { tops: N.tops, R: N.R, foe: (k) => N.foe(k), canPush: (k) => N.canPush(k), canSkill: (k) => N.canSkill(k), canUlt: (k) => N.canUlt(k) }; evs[i].push(...N.step([N.tops[0].out ? {} : bots[i].think(v, 0)])); for (const s of N.slip) { far = Math.max(far, Math.hypot(s.x, s.z)); s.x = s.z = 0; } }
      if (ms - sent[i] >= 100) { sent[i] = ms; const text = N.message(ms), off = cut && ms > cut[0] && ms < cut[1]; bytes += text.length; for (let to = 0; to < P.length; to++) if (to !== i && r() >= loss && !off) mail.push({ to, seat: humans[i], at: ms + lag + r() * jitter, text }); if (quit?.i === i) last.text = text; } }
    if (P.every((N, i) => gone.has(i) || N.over)) { P.forEach((N, i) => { if (!gone.has(i)) evs[i].push(...N.step([{}])); }); return { P, evs, ms, far, bytes, sides, gone }; }
  } return { P, evs, ms: 140000, far, bytes, sides, gone };
}
const same = (o, seed) => { const live = o.P.filter((_, i) => !o.gone.has(i)); assert.ok(live.every((N) => N.over), `benih ${seed} tidak selesai`); for (const N of live) { assert.deepEqual(N.base.over, live[0].base.over); assert.equal(N.base.n, live[0].base.n); assert.deepEqual(N.base.tops.map((t) => [t.x, t.z, t.spin, t.out]), live[0].base.tops.map((t) => [t.x, t.z, t.spin, t.out])); } };
test("duel online: hasil sama persis di kedua HP walau sinyal lambat, goyang, dan kabar hilang", () => {
  for (let seed = 1; seed <= 40; seed++) { const o = play(seed, { lag: 40 + (seed % 8) * 60, jitter: (seed % 5) * 60, loss: (seed % 4) * 0.12, late: (seed % 3) * 200 }), [a, b] = o.P; same(o, seed); assert.equal(a.over.win, 1 - b.over.win); assert.ok(Math.abs(a.tops[0].x + b.tops[0].x - 0) < 9); assert.deepEqual([a.tops[0].x, a.tops[0].z].map((v) => +v.toFixed(6)), [-b.tops[1].x, -b.tops[1].z].map((v) => +v.toFixed(6)), "dilihat dari sisi masing-masing");
    for (const e of o.evs) assert.equal(e.filter((x) => x.k === "selesai").length, 1); for (const k of ["jurus", "pamungkas"]) { const cast = (e, i) => e.filter((x) => x.k === k && x.i === i).length; for (const [x, y] of [[0, 1], [1, 0]]) { const d = cast(o.evs[x], 0) - cast(o.evs[y], 1); assert.ok(d >= 0 && d <= 1, `benih ${seed}: ${k} ${d}`); } } }
});
test("ramai online: 2 lawan 2 dan 3 sampai 8 gangsing sama di semua HP, dengan komputer di kursi kosong", () => {
  for (let seed = 1; seed <= 24; seed++) { const n = [4, 3, 6, 8][seed % 4], humans = [[0, 2], [0, 1, 2], [0, 1, 2, 3], [0, 3]][seed % 4].filter((h) => h < n), o = play(seed, { n, humans, teams: n === 4, lag: 60 + (seed % 5) * 60, jitter: 80, loss: (seed % 3) * 0.1, late: 150 }); same(o, seed); for (const [i, N] of o.P.entries()) { const e = o.evs[i]; assert.equal(e.filter((x) => x.k === "selesai").length, 1); assert.equal(new Set(e.filter((x) => x.k === "gugur").map((x) => x.i)).size, e.filter((x) => x.k === "gugur").length); assert.deepEqual([...N.ranks].sort((a, b) => a - b), Array.from({ length: n }, (_, k) => k)); assert.equal(N.tops[0].i, 0); assert.equal(N.tops[0].team, 0); } }
});
test("ramai online: pemain yang pergi digantikan putaran bebas tanpa membuat HP lain berbeda", () => {
  for (let seed = 1; seed <= 14; seed++) { const o = play(seed, { n: 4, humans: [0, 1, 2, 3].slice(0, 3 + (seed % 2)), teams: seed % 2 === 0, lag: 90, quit: { i: seed % 3, ms: 2500 + seed * 200 } }); same(o, seed); }
});
test("duel online: tombol sendiri tidak menunggu lawan, dan sinyal putus menghentikan sebentar lalu berlanjut", () => {
  const sides = [0, 1].map(() => ({ spec: spec(randomKit(rng(4))), q: 1 })), run = (x) => { const N = new NetRound({ sides, seed: 3, mine: 1 }); for (let i = 0; i < 10; i++) N.step([{ x, z: 0 }]); return N; }, N = run(1), M = run(-1); assert.ok(N.tops[0].x > M.tops[0].x + 0.25, "langsung terasa"); for (let i = 0; i < 80; i++) N.step([{}]); assert.ok(N.waiting); assert.deepEqual(N.late, [0]); assert.ok(N.n <= NET.LEAD + 2);
  const o = play(9, { cut: [4000, 9000] }); same(o, 9);
});
test("duel online: kabar rusak atau mengada-ada tidak merusak ronde", () => { const sides = [0, 1].map(() => ({ spec: spec(randomKit(rng(4))), q: 1 })), N = new NetRound({ sides, seed: 3, mine: 0 }); N.step([{}]); for (const t of [null, "", "a.b", "1.zzzzz.1-0.0:1", "1.5.0-0.0:zz", "1.5.0-0.3:1", "x.1.1-0.", "1.5.0-0.", "1.5.-.0:1"]) assert.equal(N.receive(t, 1000, 1), false, String(t)); assert.equal(N.receive("1.5.0-0.0:1", 1000, 7), false); assert.equal(N.far[1], -1); });
test("ronde: salinan berjalan sama persis, termasuk komputernya", () => { const r = rng(8); for (let s = 1; s < 12; s++) { const R = new Round(Array.from({ length: 2 + (s % 7) }, () => ({ spec: spec(randomKit(r)), bot: "ahli" })), s); for (let i = 0; i < 200; i++) R.step(); const C = R.clone(); for (let i = 0; i < 300; i++) { R.step(); C.step(); } assert.deepEqual(R.tops, C.tops); assert.deepEqual(R.over, C.over); } });

test("duel online: posisi di kedua layar sama selagi bertanding, bukan hanya di akhir", () => {
  for (const [lag, most] of [[60, 0.02], [150, 0.05], [280, 0.35]]) {
    const gaps = []; for (let seed = 1; seed <= 14; seed++) {
      const r = rng(seed), sides = [0, 1].map(() => ({ spec: spec(randomKit(r)), aim: r() - 0.5, q: r() })), P = [0, 1].map((mine) => new NetRound({ sides, seed, mine })), hand = [{ u: 0 }, { u: 0 }], mail = [];
      for (let ms = 0; ms < 60000 && !P.every((N) => N.over); ms += 5) {
        P.forEach((N, i) => { for (const m of mail.filter((q) => q.to === i && q.at <= ms)) { mail.splice(mail.indexOf(m), 1); assert.ok(N.receive(m.text, ms, 1 - i)); } if (ms % 35 === 0) { if (ms > hand[i].u) hand[i] = { x: r() * 2 - 1, z: r() * 2 - 1, u: ms + 200 + r() * 500, push: r() < 0.4 }; N.step([hand[i]]); } if (ms % 50 === 0) mail.push({ to: 1 - i, at: ms + lag + r() * 40, text: N.message(ms) }); });
        if (ms % 50 === 0 && P[0].n > 40 && !P[0].over && !P[1].over) gaps.push(Math.hypot(P[0].tops[0].x + P[1].tops[1].x, P[0].tops[0].z + P[1].tops[1].z)); } assert.ok(!P[0].split && !P[1].split); assert.equal(sumOf(P[0].base), sumOf(P[1].base)); }
    gaps.sort((a, b) => a - b); const p95 = gaps[Math.floor(gaps.length * 0.95)]; assert.ok(p95 < most, `jeda ${lag} ms: selisih ${p95.toFixed(2)}`);
  }
});
test("duel online: hitungan yang berbeda di dua HP langsung ketahuan", () => {
  const r = rng(5), A = [0, 1].map(() => ({ spec: spec(randomKit(r)), q: 1 })), B = A.map((s) => ({ ...s, spec: { ...s.spec, atk: s.spec.atk * 1.02, speed: s.spec.speed * 1.02 } })), P = [new NetRound({ sides: A, seed: 3, mine: 0 }), new NetRound({ sides: B, seed: 3, mine: 1 })]; for (let i = 0; i < 200 && !P[0].split; i++) { P.forEach((N) => N.step([{}])); const t = P.map((N) => N.message(i * 33)); P[0].receive(t[1], i * 33, 1); P[1].receive(t[0], i * 33, 0); } assert.ok(P[0].split || P[1].split);
});
