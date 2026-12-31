import test from "node:test";
import assert from "node:assert/strict";
import { NET, NetRound } from "../../public/gangsing/js/systems/netplay.js";
import { rng, spec } from "../../public/gangsing/js/systems/battle.js";
import { Rival, randomKit } from "../../public/gangsing/js/systems/ai.js";

/** Dua HP dengan jeda, goyangan, dan kabar hilang. Mengembalikan kedua ronde. */
function duel(seed, { lag = 120, jitter = 60, loss = 0, late = 0, cut = null } = {}) {
  const r = rng(seed), sides = [0, 1].map(() => ({ spec: spec(randomKit(r)), aim: r() - 0.5, q: r() })), P = [0, 1].map((mine) => new NetRound({ sides, seed, mine })), bots = [0, 1].map((i) => new Rival(["ahli", "sulit"][i], seed + i)), mail = [], sent = [0, 0], evs = [[], []]; let far = 0, bytes = 0;
  for (let ms = 0; ms < 95000; ms += 5) {
    for (let i = 0; i < 2; i++) { const N = P[i]; for (const m of mail.filter((m) => m.to === i && m.at <= ms)) { mail.splice(mail.indexOf(m), 1); assert.ok(N.receive(m.text, ms)); }
      const start = i ? late : 0; if (ms >= start && (ms - start) % 35 === 0 && !(N.ahead(ms) > NET.AHEAD && ms % 140 === 0)) { const v = { tops: N.tops, gap: () => N.gap(), canPush: (k) => N.canPush(k), canSkill: (k) => N.canSkill(k) }; evs[i].push(...N.step([bots[i].think(v, 0)])); for (const s of N.slip) far = Math.max(far, Math.hypot(s.x, s.z)); for (const s of N.slip) s.x = s.z = 0; }
      if (ms - sent[i] >= 100) { sent[i] = ms; const text = N.message(ms), off = cut && ms > cut[0] && ms < cut[1]; bytes += text.length; if (r() >= loss && !off) mail.push({ to: 1 - i, at: ms + lag + r() * jitter, text }); } }
    if (P[0].over && P[1].over) P.forEach((N, i) => evs[i].push(...N.step([{}]))); if (P[0].over && P[1].over) return { P, evs, ms, far, bytes };
  } return { P, evs, ms: 95000, far, bytes };
}
test("duel online: hasil sama persis di kedua HP walau sinyal lambat, goyang, dan kabar hilang", () => {
  for (let seed = 1; seed <= 40; seed++) { const o = duel(seed, { lag: 40 + (seed % 8) * 60, jitter: (seed % 5) * 60, loss: (seed % 4) * 0.12, late: (seed % 3) * 200 }), [a, b] = o.P; assert.ok(a.over && b.over, `benih ${seed} tidak selesai`); assert.equal(a.over.win, 1 - b.over.win); assert.equal(a.over.how, b.over.how); assert.equal(a.base.n, b.base.n); assert.deepEqual(a.base.tops.map((t) => [t.x, t.z, t.spin]), b.base.tops.map((t) => [t.x, t.z, t.spin])); assert.ok(Math.abs(a.tops[0].x + b.tops[1].x) < 1e-12, "tiap pemain melihat dari sisinya sendiri"); if (process.env.LIHAT) console.log(seed, a.over.how, (o.ms / 1000).toFixed(1), 'dtk, koreksi terjauh', o.far.toFixed(2), 'm, hitung ulang', a.back, b.back, 'langkah,', Math.round(o.bytes / (o.ms / 1000)), 'B/dtk'); assert.ok(o.bytes / (o.ms / 1000) < 2000, `${o.bytes} byte`);
    for (const e of o.evs) assert.equal(e.filter((x) => x.k === "selesai").length, 1); const cast = (e, i) => e.filter((x) => x.k === "jurus" && x.i === i).length; for (const [x, y] of [[0, 1], [1, 0]]) { const d = cast(o.evs[x], 0) - cast(o.evs[y], 1); assert.ok(d >= 0 && d <= 1, `benih ${seed}: jurus ${d}`); } }
});
test("duel online: tombol sendiri tidak menunggu lawan, dan sinyal putus menghentikan sebentar lalu berlanjut", () => {
  const sides = [0, 1].map(() => ({ spec: spec(randomKit(rng(4))), q: 1 })), N = new NetRound({ sides, seed: 3, mine: 1 }), x0 = N.tops[0].x; for (let i = 0; i < 10; i++) N.step([{ x: 1, z: 0 }]); const M = new NetRound({ sides, seed: 3, mine: 1 }); for (let i = 0; i < 10; i++) M.step([{ x: -1, z: 0 }]); assert.ok(N.tops[0].x > M.tops[0].x + 0.25, `langsung terasa ${x0}`); for (let i = 0; i < 80; i++) N.step([{}]); assert.ok(N.waiting); assert.ok(N.n <= NET.LEAD + 2);
  const o = duel(9, { cut: [4000, 9000] }); assert.ok(o.P[0].over && o.P[1].over); assert.equal(o.P[0].over.win, 1 - o.P[1].over.win);
});
test("duel online: kabar rusak atau mengada-ada tidak merusak ronde", () => { const sides = [0, 1].map(() => ({ spec: spec(randomKit(rng(4))), q: 1 })), N = new NetRound({ sides, seed: 3, mine: 0 }); N.step([{}]); for (const t of [null, "", "a.b", "1.zzzzz.1.0:1", "1.5.0.0:zz", "1.5.0.3:1", "x.1.1.", "1.5.0."]) assert.equal(N.receive(t, 1000), false, String(t)); assert.equal(N.far, -1); });
