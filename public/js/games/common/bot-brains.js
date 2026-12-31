// Otak pemain komputer (murni, tanpa layar dan tanpa jaringan). Tiap game memberi: spawn(q, pos, score, late) dan step(q, dt, t).
// q = { id, slot, lv, rnd, b: badan, f: tanda, sum, fin, out }; api = { report(q, set), claim(q, kind, i, n), put(q, kind, value, key), drop(kind, key), live(), others(q), now() }.
import { isBot } from "../../shared/bots.js";
import { ArcadeWorld, newFlyer, newRunner, newVehicle, stepFlyer, stepRunner, stepVehicle, wrapAngle } from "../../core/arcade-physics.js";
import { MOTO, advance, assistInput, fence, gridSpot, motoSpec, motoTrack, newProgress, onRoadFactor, unstick } from "../../shared/moto.js";
import { EFFECT, kartSpec, kartTrack, rollerAt } from "../../shared/superkart.js";
import { featureAt, newRider, stepTrail, trailCourse, trailSpec, trailStart, trailTrack } from "../../shared/trail.js";
import { ROAD, LANES, LEVELS, bump, carSpec, carsAt, drive, itemsAt, newCar, touching } from "../../shared/traffic.js";
import { RUN, buildCourse, buildStage, hazardHit } from "../../shared/runner.js";
import { buildNinja } from "../../shared/ninja.js";
import { buildWorld } from "../../shared/petualang.js";
import { buildRoll, buildSumo, clash, newBall, stepBall } from "../../shared/hamster.js";
import { ARENA, BOXES, PILLARS, powerOf, shoved, starAt, starReady, zoneAt } from "../../shared/arena.js";
import { goalOf, newCar as buildCar, placeCar, rakitTrack, stepCar, trackId } from "../../shared/rakit.js";
import { newMind, think } from "../../shared/rakit-ai.js";
import { SKY, buildSky, droneAlive, droneAt, hitWorld, skySpec, stormAt } from "../../shared/sky.js";

/** Sama dengan FLAG di core/actor.js (berkas itu memuat Three.js, jadi tidak diimpor di sini). */
export const FLAG = { DONE: 1, SLIDE: 2, AIR: 4, STUN: 8, POWER: 16 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const add = (q, api, set) => { q.sum ??= {}; for (const [k, v] of Object.entries(set)) q.sum[k] = Math.max(0, (q.sum[k] ?? 0) + v); api.report(q, { ...q.sum }); };
const gone = (q, api) => { if (q.out) return; q.out = Math.round(api.now()); q.f |= FLAG.DONE; api.report(q, { ...(q.sum ?? {}), out: q.out }); };
const finish = (q, api, set = {}) => { if (q.fin) return; q.fin = Math.round(api.now()); q.f |= FLAG.DONE; api.report(q, { ...set, fin: q.fin }); };
/** Yang jauh di depan orang terdepan sedikit mengalah, yang tertinggal sedikit mengejar. */
const rubber = (q, mine, best, span = 160) => (best === null ? 1 : 1 + clamp((best - mine) / span, -q.lv.ease, 0.08));

// ---- Balapan di sirkuit ----------------------------------------------------------
function track({ game, opt, api }) {
  const T = game === "moto" ? motoTrack(opt.track) : kartTrack(opt.track), world = new ArcadeWorld({ height: (x, z) => T.height(x, z), boxes: T.ramps }), goal = opt.laps * MOTO.GATES, dist = (n, s) => { const gap = T.length / MOTO.GATES; let r = (s - (n % MOTO.GATES) * gap + T.length) % T.length; if (r > T.length * 0.6) r -= T.length; return n * gap + clamp(r, -30, gap); };
  return {
    spawn(q, pos, sc, late) { const g = late && pos ? T.near(pos.x, pos.z) : gridSpot(T, q.slot), s = late ? T.at(g.s, clamp(g.d ?? 0, -3, 3)) : g; q.b = newVehicle(s.x, s.z, s.a, s.y); q.pr = { ...newProgress(g.s), n: sc.n ?? 0 }; q.q = T.near(s.x, s.z); q.spec = game === "moto" ? motoSpec(q.ride, opt.kelas) : kartSpec(q.ride, opt.kelas); q.top = q.spec.top; q.lane = ((q.slot % 3) - 1) * 2; q.boost = q.spin = q.safe = 0; q.item = 9 + q.rnd() * 9; q.lapAt = api.start(); },
    step(q, dt, t) {
      const b = q.b, L = q.lv, best = Math.max(...api.others(q).filter((o) => o.human && !o.fin).map((o) => { const n = T.near(o.s.x, o.s.z); return dist(o.sc.n ?? 0, n.s); }), -1); q.think = (q.think ?? 0) - dt; if (q.think <= 0) { q.think = 1.5 + q.rnd() * 2.5; q.lane = clamp(q.lane + (q.rnd() - 0.5) * 3.4, -2.8, 2.8); q.slow = q.rnd() < L.miss * 0.6 ? 0.8 : 1; }
      let lane = q.lane; if (T.rollers) for (const r of T.rollers) { const gap = (r.s - q.q.s + T.length) % T.length; if (gap < 16) { const p = rollerAt(T, r, t + gap / Math.max(6, b.v)); lane = p.d > 0 ? -3.2 : 3.2; } }
      const inp = assistInput(T, b, { steer: 0, gas: false, brake: false }, "penuh", lane); if (q.fin && b.v > 9) inp.gas = false; q.spin = Math.max(0, q.spin - dt); q.safe = Math.max(0, q.safe - dt); q.boost = Math.max(0, q.boost - dt); if (q.spin) { inp.gas = false; inp.steer = 0; }
      const k = q.spec; k.top = q.top * onRoadFactor(T, q.q, k.rough) * L.pace * q.own * q.slow * rubber(q, dist(q.pr.n, q.pr.s), best < 0 ? null : best); inp.boost = q.boost > 0; stepVehicle(b, inp, world, dt, k); q.q = fence(T, b).q; if (!q.q.cut && b.onGround) for (const p of T.boosts) if (q.boost < 0.8 && Math.abs(q.q.d - p.d) < 2 && Math.abs(q.q.s - p.s) < 2.8) q.boost = MOTO.BOOST_S;
      for (const o of api.others(q)) { const dx = b.x - o.s.x, dz = b.z - o.s.z, d = Math.hypot(dx, dz), R = k.radius * 2 - 0.1; if (d < R && d > 0.01 && Math.abs(b.y - o.s.y) < 1.2) { b.x += (dx / d) * (R - d) * 0.5; b.z += (dz / d) * (R - d) * 0.5; } }
      if (game === "superkart" && !q.fin) items(q, dt, t); q.f = (q.fin ? 1 : 0) | (q.spin ? 4 : 0); if (q.fin) return;
      if (unstick(T, b, inp.gas && !inp.brake, q.q, dt)) { const s = T.at(q.pr.s); Object.assign(b, newVehicle(s.x, s.z, s.a, s.y)); }
      const ev = advance(T, q.pr, q.q.s); if (!ev) return; const set = { n: ev.n, s: Math.round(q.pr.s * 100) / 100 }; if (ev.lap) { const now = Math.round(api.now()); q.lap = Math.min(q.lap ?? Infinity, now - q.lapAt); q.lapAt = now; set.lap = q.lap; } if (ev.n >= goal) finish(q, api, set); else api.report(q, set);
    },
  };
  function items(q, dt, t) {
    const b = q.b, hurt = () => { if (q.safe) return; q.spin = EFFECT.spin; q.safe = 2.4; q.boost = 0; b.vx *= 0.35; b.vz *= 0.35; };
    for (const r of T.rollers) { const p = rollerAt(T, r, t), dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz), m = r.r + 0.65; if (d < m && b.y < p.y + 1.9) { b.x += (dx / (d || 1)) * (m - d); b.z += (dz / (d || 1)) * (m - d); hurt(); } }
    for (const [id, s] of Object.entries(api.live().traps ?? {})) if (s.by !== q.id && !(q.used ??= new Set()).has(id) && api.now() - s.t < EFFECT.slimeLife && Math.hypot(b.x - s.x, b.z - s.z) < 1.35 && b.onGround) { q.used.add(id); hurt(); api.drop("traps", id); }
    q.item -= dt; if (q.item > 0) return; q.item = 11 + q.rnd() * 10 + q.lv.miss * 14; if (q.rnd() < 0.55) q.boost = EFFECT.boost; else api.put(q, "traps", { x: Math.round((b.x - Math.sin(b.a) * 2.6) * 100) / 100, z: Math.round((b.z - Math.cos(b.a) * 2.6) * 100) / 100 });
  }
}
// ---- Motocross ---------------------------------------------------------------------
function trail({ opt, api }) {
  const T = trailTrack(opt.track), C = trailCourse(opt.track, opt.level), goal = opt.laps * MOTO.GATES, far = (n, s) => { const gap = T.length / MOTO.GATES; let r = (s - (n % MOTO.GATES) * gap + T.length) % T.length; if (r > T.length * 0.6) r -= T.length; return n * gap + clamp(r, -30, gap); }, sync = (b) => { const p = T.at(b.s, b.d); b.x = p.x; b.z = p.z; b.a = p.a; };
  return {
    spawn(q, pos, sc, late) { const g = late && pos ? { s: T.near(pos.x, pos.z).s, lane: q.slot % 4 } : trailStart(T, q.slot); q.b = newRider(g.s, g.lane); q.pr = { ...newProgress(g.s), n: sc.n ?? 0 }; q.spec = trailSpec(q.ride); q.lapAt = api.start(); q.wait = 0; sync(q.b); },
    step(q, dt) {
      const b = q.b, L = q.lv, at = ((b.s % T.length) + T.length) % T.length, best = Math.max(...api.others(q).filter((o) => o.human && !o.fin).map((o) => far(o.sc.n ?? 0, T.near(o.s.x, o.s.z).s)), -1); q.wait -= dt; const inp = { gas: q.fin ? b.v < 6 : true, turbo: false, up: false, down: false, nose: 0 };
      const bad = (lane) => [5, 9, 13].some((d) => featureAt(C, at + d, lane)?.type === "lumpur") || api.others(q).some((o) => { const n = T.near(o.s.x, o.s.z), ds = (n.s - at + T.length) % T.length; return ds > 0 && ds < 5 && Math.abs(n.d - [3.3, 1.1, -1.1, -3.3][lane]) < 0.9; });
      if (!q.fin && q.wait <= 0 && b.onGround) { q.wait = 0.35 + L.think * 0.8; if (bad(b.lane) && q.rnd() > L.miss) { const to = [b.lane - 1, b.lane + 1].filter((l) => l >= 0 && l < 4), good = to.find((l) => !bad(l)) ?? to[0]; if (good < b.lane) inp.up = true; else inp.down = true; } q.push = b.temp < 0.35 + 0.25 * L.pace && q.rnd() > 0.45 + L.miss * 0.5; } if (b.temp > 0.72) q.push = false; inp.turbo = !q.fin && !!q.push;
      if (!b.onGround) inp.nose = clamp((Math.atan2(b.vy, b.v + 1) - b.pitch) * 2.2, -1, 1) * (1 - L.miss); stepTrail(b, inp, C, dt, q.spec, (0.8 + 0.2 * L.pace) * q.own * rubber(q, far(q.pr.n, at), best < 0 ? null : best)); sync(b); q.f = q.fin ? 1 : 0; if (q.fin) return;
      const ev = advance(T, q.pr, ((b.s % T.length) + T.length) % T.length); if (!ev) return; const set = { n: ev.n, s: Math.round(q.pr.s * 100) / 100 }; if (ev.lap) { const now = Math.round(api.now()); q.lap = Math.min(q.lap ?? Infinity, now - q.lapAt); q.lapAt = now; set.lap = q.lap; } if (ev.n >= goal) finish(q, api, set); else api.report(q, set);
    },
  };
}
// ---- Jalan Raya ----------------------------------------------------------------------
function road({ opt, seed, api }) {
  const race = opt.mode === "lomba";
  return {
    spawn(q, pos, sc) { q.b = newCar(pos.x, pos.z); q.x = pos.x; q.wait = 0; q.safe = 0; q.took = new Set(); q.sum = race ? { coins: sc.coins ?? 0 } : { score: sc.score ?? 0, far: sc.far ?? 0, coins: sc.coins ?? 0, hp: sc.hp ?? ROAD.HP }; },
    step(q, dt, t) {
      const b = q.b, L = q.lv; if (q.out) return; const S = carSpec(q.ride, opt.level, b.z, !race), best = Math.max(...api.others(q).filter((o) => o.human && !o.fin && !o.out).map((o) => o.s.z), -1), pull = (0.7 + 0.3 * L.pace) * q.own * (race ? rubber(q, b.z, best < 0 ? null : best) : 1); S.cruise *= pull; q.safe = Math.max(0, q.safe - dt); q.wait -= dt; q.boost = Math.max(0, (q.boost ?? 0) - dt);
      if (q.wait <= 0) {
        // Tiap jalur dinilai dari berapa detik lagi ada kendaraan yang menghalangi, sejak mobil ini sampai di jalur itu.
        q.wait = 0.1 + L.think * 0.3; const V = LEVELS[opt.level] ?? LEVELS.mudah, cars = carsAt(seed, opt.level, b.z - 12, b.z + 95, t), now = LANES.reduce((m, x, i) => (Math.abs(x - b.x) < Math.abs(LANES[m] - b.x) ? i : m), 0), far = 1.1 + 2.1 * (1 - L.miss), clear = (i, from, to) => { let best = to; for (const c of cars) { if (c.lane !== i) continue; const d = c.z - b.z, rel = b.v - (c.own ? V.own : -V.opp); for (let s = from; s < best; s += 0.12) if (Math.abs(d - rel * s) < 4.6) { best = s; break; } } return best; };
        const score = (i) => { const n = Math.abs(i - now), t0 = n * 0.42; if (n > 1 && clear((i + now) / 2 | 0, 0.2, 0.7) < 0.7) return -1; return clear(i, n ? Math.max(0.12, t0 - 0.2) : 0, far + t0) - t0 * 0.75 - (i > 1 ? 0.3 : 0); }; const list = LANES.map((_, i) => score(i)), top = list.indexOf(Math.max(...list)); q.x = LANES[list[top] > list[now] + 0.12 ? top : now]; q.brake = list[now] < 0.9 && list[top] < 0.9 && q.rnd() > L.miss; if (!q.boost && list[now] > 2.4 && q.rnd() < 0.05 * L.pace && (q.turbo ??= 1 + Math.round(L.pace * 2)) > 0) { q.turbo--; q.boost = ROAD.TURBO_S; }
      }
      const go = !q.fin; drive(b, { steer: go ? clamp(-(q.x - b.x) * 0.55, -1, 1) * (Math.abs(q.x - b.x) > 0.25 ? 1 : 0) : 0, brake: q.brake, turbo: q.boost > 0, go }, S, dt); q.f = q.fin ? 1 : 0; if (!go) return;
      const hit = carsAt(seed, opt.level, b.z - 9, b.z + 9, t).find((c) => touching(b, c)); if (hit) q.hits = (q.hits ?? 0) + (q.safe > 0 ? 0 : 1); if (hit && q.safe > 0) q.safe = Math.max(q.safe, 0.35); else if (hit) { bump(b, hit); q.safe = ROAD.SAFE; if (!race) { q.sum.hp--; if (q.sum.hp <= 0) { q.sum.hp = 0; return gone(q, api); } } }
      for (const i of itemsAt(seed, b.z - 2, b.z + 2.2, !race)) if (i.type === "koin" && !q.took.has(i.id) && Math.abs(i.x - b.x) < 1.45 && Math.abs(i.z - b.z) < 1.9) { q.took.add(i.id); q.sum.coins++; if (!race) q.sum.score += 10; }
      if (race && b.z >= opt.length) return finish(q, api, { far: opt.length, coins: q.sum.coins }); const far = Math.floor(b.z); if (race) { if (far > (q.sent ?? 0) + 25) { q.sent = far; api.report(q, { far, coins: q.sum.coins }); } } else if (far > q.sum.far) { q.sum.score += far - q.sum.far; q.sum.far = far; api.report(q, { ...q.sum }); }
    },
  };
}
// ---- Lomba lintasan (lari, ninja, dunia lompat, bola hamster) ----------------------------
function course({ game, opt, api }) {
  const C = { runner: buildCourse, ninja: buildNinja, petualang: buildWorld, hamster: buildRoll }[game](opt.level), ball = game === "hamster", path = [...C.path].sort((a, b) => a.z - b.z), speed = ball ? 6.6 : 5.1, topOf = (p, z, m) => p.y + (m?.y ?? 0) + p.hy + (p.rise ?? 0) * clamp(((z - p.z) / p.hz + 1) / 2, 0, 1), risky = new Set(["mover", "log", "spring", "ramp"]);
  const pads = path.map((p) => ({ p, z0: p.z - p.hz, z1: p.z + p.hz })), walls = C.boxes.filter((b) => b.wall), at = (z) => { let i = 0; for (let k = 0; k < pads.length; k++) if (pads[k].z0 <= z) i = k; while (i > 0 && pads[i].z1 < z && pads[i - 1].z1 >= z) i--; return i; };
  /** Tinggi pijakan atau lengkung lompatan pada jarak z. */
  function feet(z, t) {
    const i = at(z), a = pads[i], ma = a.p.move?.(t); if (z <= a.z1) { let y = topOf(a.p, z, ma), air = false; for (const w of walls) { if (w.gate && !w.pipe) continue; const top = w.y + w.hy, d = Math.abs(z - w.z) - w.hz; if (Math.abs(w.x) > 1 || w.gift !== undefined || d > 1.1) continue; const k = d <= 0 ? 1 : 1 - d / 1.1; if (top > y) { y += (top - y + 0.05) * Math.sin((k * Math.PI) / 2); air = d > 0; } } return { y, i, air }; }
    const n = pads[i + 1]; if (!n) return { y: topOf(a.p, a.z1, ma), i, air: false }; const h = C.hangs?.find((q) => z > q.z0 - 0.4 && z < q.z1); if (h) return { y: h.y - 1.75, i, hang: true }; const k = (z - a.z1) / Math.max(0.01, n.z0 - a.z1), y0 = topOf(a.p, a.z1, ma), y1 = topOf(n.p, n.z0, n.p.move?.(t)); return { y: y0 + (y1 - y0) * k + Math.sin(Math.PI * k) * Math.min(1.5, 0.35 + (n.z0 - a.z1) * 0.28), i, air: true };
  }
  return {
    spawn(q, pos, sc) { q.b = { x: pos.x, y: pos.y, z: pos.z, a: 0, v: 0 }; q.cp = sc.cp ?? 0; q.far = sc.far ?? 0; q.lane = ((q.slot % 5) - 2) * 0.34; q.stun = 0; q.seen = at(pos.z); q.coins = sc.coins ?? 0; q.coinZ = pos.z; },
    step(q, dt, t) {
      const b = q.b, L = q.lv; q.stun = Math.max(0, q.stun - dt); const best = Math.max(...api.others(q).filter((o) => o.human && !o.fin).map((o) => o.s.z), -99), was = b.z, z0 = b.z, here = feet(b.z, t); let goal = speed * L.pace * q.own * rubber(q, b.z, best > -90 ? best : null, 60) * (here.hang ? 0.62 : 1); if (q.fin) goal = b.z < C.finish + 1.6 + (q.slot % 3) * 0.5 ? 2.5 : 0; if (q.stun) goal = 0;
      b.v += clamp(goal - b.v, -24 * dt, 14 * dt); b.z += b.v * dt; const now = feet(b.z, t);
      // Di tiap pijakan sulit ada peluang ragu atau tersandung.
      if (now.i > q.seen && !q.fin) { const p = pads[now.i].p; q.seen = now.i; const hard = risky.has(p.kind) || p.hx < 1 || C.hazards.some((h) => Math.abs(h.z - p.z) < p.hz); if (q.rnd() < L.miss * (hard ? 0.62 : 0.2)) q.stun = 0.7 + q.rnd() * 0.9; }
      const p = pads[now.i].p, m = p.move?.(t); let x = p.x + (m?.x ?? 0) + clamp(q.lane * 2.6, -(p.hx - 0.45), p.hx - 0.45); if (now.air) { const n = pads[now.i + 1]; if (n) x = n.p.x + (n.p.move?.(t)?.x ?? 0) + clamp(q.lane * 2.6, -(n.p.hx - 0.45), n.p.hx - 0.45); } if (now.hang) x = 0; for (const o of C.posts ?? []) if (o.z > b.z - 0.6 && o.z - b.z < 3.4 && Math.abs(o.x - x) < 1.45) x = o.x + (o.x > 0 ? -1.5 : 1.5);
      const dx = clamp(x - b.x, -5.5 * dt, 5.5 * dt); b.x += dx; b.y += clamp(now.y - b.y, -15 * dt, 15 * dt); b.a = Math.atan2(dx, Math.max(0.02, b.z - z0)) * 0.6; const duck = !ball && walls.some((w) => w.gate && Math.abs(w.z - b.z) < 1 && w.y - w.hy > b.y + 0.6);
      q.f = (q.fin ? FLAG.DONE : 0) | (q.stun ? FLAG.STUN : 0) | (now.air && !ball ? FLAG.AIR : 0) | (now.hang ? FLAG.POWER : 0) | (duck ? FLAG.SLIDE : 0); if (q.fin) return;
      if (C.coins) for (const c of C.coins) if (c.z > was && c.z <= b.z && q.rnd() > L.miss + 0.2) q.coins++;
      if (q.cp < C.cps.length - 1 && b.z > C.cps[q.cp + 1].z - 2) { q.cp++; api.report(q, { cp: q.cp, far: C.cps[q.cp].z, ...(C.coins ? { coins: q.coins } : {}) }); } if (b.z > C.finish) finish(q, api, { far: C.finish, ...(C.coins ? { coins: q.coins } : {}) });
    },
  };
}
// ---- Eliminasi ubin runtuh ----------------------------------------------------------
function tiles({ seed, api }) {
  const S = buildStage(seed), world = new ArcadeWorld({ height: () => -60, boxes: S.boxes });
  return {
    tick(t) { world.setTime(t); },
    spawn(q, pos) { q.b = newRunner(pos.x, pos.z, pos.a, pos.y); q.wait = 0; q.stun = 0; q.to = { x: pos.x, z: pos.z }; q.miss = {}; },
    step(q, dt, t) {
      const b = q.b, L = q.lv; if (q.out) return; q.wait -= dt; q.stun = Math.max(0, q.stun - dt);
      if (q.wait <= 0) { q.wait = L.think * (0.6 + q.rnd() * 0.8); let best = -Infinity; for (const o of S.boxes) { const left = o.falls - t; if (left < 2.4 - L.miss * 3) continue; const d = Math.hypot(o.x - b.x, o.z - b.z), v = Math.min(left, 40) * 0.5 - d * 1.5 - Math.max(0, Math.hypot(o.x, o.z) - 4.5) * (2.6 - L.miss * 4) + q.rnd() * (2 + L.miss * 14) - api.others(q).reduce((n, p) => n + (Math.hypot(p.s.x - o.x, p.s.z - o.z) < 1.2 ? 2.5 : 0), 0); if (v > best) { best = v; q.to = { x: o.x, z: o.z }; } } }
      let jump = false, slide = false; for (const [i, h] of S.hazards.entries()) { const soon = hazardHit([h], { ...b, x: b.x + b.vx * 0.22, z: b.z + b.vz * 0.22 }, t + 0.24, 1.5); if (!soon) { if (q.miss[i] && t - q.miss[i].t > 0.7) delete q.miss[i]; continue; } q.miss[i] ??= { t, bad: q.rnd() < L.miss * 0.75 + Math.min(0.3, t * 0.0035) }; if (q.miss[i].bad) continue; if (h.high) slide = b.onGround && !b.slide; else jump = b.onGround; }
      const dx = q.to.x - b.x, dz = q.to.z - b.z, d = Math.hypot(dx, dz), k = q.stun ? 0 : d > 0.35 ? Math.min(1, d) * (0.7 + 0.3 * L.pace) : slide ? 0.5 : 0; if (slide) { const r = Math.hypot(b.x, b.z), a = r > 4 ? Math.atan2(-b.x, -b.z) : b.a; b.vx *= 0.3; b.vz *= 0.3; b.vx += Math.sin(a) * 1.7; b.vz += Math.cos(a) * 1.7; } if (q.stun && !b.onGround) { const { vx, vz } = b; stepRunner(b, { x: 0, z: 0 }, world, dt); b.vx = vx * 0.995; b.vz = vz * 0.995; } else stepRunner(b, { x: d ? (dx / d) * k : 0, z: d ? (dz / d) * k : 0, jump, slide }, world, dt);
      if (!q.stun) { const h = hazardHit(S.hazards, b, t, b.slide ? 0.7 : 1.5); if (h) { b.vx = h.vx; b.vy = h.vy; b.vz = h.vz; b.onGround = false; b.box = null; b.slide = 0; q.stun = RUN.STUN; } } q.f = (b.slide ? FLAG.SLIDE : 0) | (b.onGround ? 0 : FLAG.AIR) | (q.stun ? FLAG.STUN : 0); if (b.y < RUN.FALL) gone(q, api);
    },
  };
}
// ---- Sumo bola -------------------------------------------------------------------------
function sumo({ api }) {
  const S = buildSumo(), world = new ArcadeWorld({ height: (x, z) => S.height(x, z, world.t), posts: S.posts });
  return {
    tick(t) { world.setTime(t); },
    spawn(q, pos) { q.b = newBall(pos.x, pos.z, pos.a, pos.y); q.wait = 0; q.stun = 0; q.seen = {}; q.dash = 3.5 + q.rnd() * 3; q.way = { x: 0, z: 0 }; },
    step(q, dt, t) {
      const b = q.b, L = q.lv; if (q.out) return; q.wait -= dt; q.stun = Math.max(0, q.stun - dt); q.dash -= dt; const R = S.disc(t), r = Math.hypot(b.x, b.z), foes = api.others(q).filter((o) => !o.out && o.s.y > -1); let hit = false;
      if (q.wait <= 0) {
        q.wait = L.think * 0.45; const later = Math.hypot(b.x + b.vx * 0.55, b.z + b.vz * 0.55), edge = Math.max(r, later) > R - 1.2 - (1 - L.miss) * 1.4, foe = foes.filter((o) => t > 5 + L.miss * 20 || isBot(o.id)).map((o) => ({ o, d: Math.hypot(o.s.x - b.x, o.s.z - b.z), far: Math.hypot(o.s.x, o.s.z) })).sort((x, y) => x.d - x.far * 0.5 - (y.d - y.far * 0.5))[0]; let x = -b.x, z = -b.z;
        // Dekat tepi: kembali ke tengah. Selain itu dorong lawan dari arah tengah ke luar.
        if (!(edge && q.rnd() > L.miss * 0.4) && foe) { const o = foe.o.s, k = foe.far || 1, bx = o.x - (o.x / k) * 1.1, bz = o.z - (o.z / k) * 1.1; x = bx - b.x; z = bz - b.z; if (foe.d < 1.9 + L.pace) { x = o.x - b.x; z = o.z - b.z; } if (q.dash <= 0 && foe.d < 4.4 && r < R - 1.5 && (foe.d < 2.3 || Math.hypot(b.x + (x / (Math.hypot(x, z) || 1)) * 5.5, b.z + (z / (Math.hypot(x, z) || 1)) * 5.5) < R - 0.8 || q.rnd() < L.miss * 0.4)) hit = true; } const l = Math.hypot(x, z) || 1; q.way = { x: x / l, z: z / l }; q.back = edge;
      }
      const soon = t > 3.6 && b.onGround && hazardHit(S.hazards, { ...b, x: b.x + b.vx * 0.2, z: b.z + b.vz * 0.2 }, t + 0.22, 1.5, 0.62); if (!soon) q.skip = undefined; else q.skip ??= q.rnd() < L.miss; const jump = !!soon && !q.skip; if (hit) q.dash = 2.8 + L.miss * 7 + q.rnd() * 2; const k = q.stun ? 0 : (q.back ? 1 : 0.55 + 0.4 * L.pace) * (0.94 + 0.06 * q.own); stepBall(b, { x: q.way.x * k, z: q.way.z * k, dash: hit && !q.stun, jump }, world, dt);
      for (const o of foes) { const c = clash(b, o.s); if (!c) continue; q.met = { ...(q.met ?? {}), [o.id]: t }; }
      for (const [by, p] of Object.entries(api.live().bumps ?? {})) if (p.to === q.id && q.seen[by] !== p.t) { q.seen[by] = p.t; if (api.now() - p.t < 1200 && t - (q.met?.[by] ?? -9) > 0.5) { b.vx += p.x; b.vz += p.z; } }
      if (!q.stun) { const h = hazardHit(S.hazards, b, t, 1.5, 0.62); if (h) { b.vx = h.vx; b.vy = h.vy; b.vz = h.vz; b.onGround = false; q.stun = RUN.STUN; } } q.f = b.onGround ? 0 : FLAG.AIR; if (b.y < RUN.FALL) gone(q, api);
    },
  };
}
// ---- Rebut Bintang ------------------------------------------------------------------------
function arena({ seed, api }) {
  const world = new ArcadeWorld({ height: () => 0, boxes: BOXES, posts: PILLARS, radius: ARENA.R - 0.6 });
  return {
    tick(t) { world.setTime(t); },
    spawn(q, pos, sc) { q.b = newRunner(pos.x, pos.z, pos.a, pos.y); q.wait = q.rnd(); q.stun = 0; q.cool = 3 + q.rnd() * 4; q.power = powerOf(q.ride); q.sum = { score: sc.score ?? 0, stars: sc.stars ?? 0, zone: sc.zone ?? 0, hits: sc.hits ?? 0 }; q.seen = new Set(); q.zoneT = 0; q.taken = {}; q.magnet = 0; q.to = { x: pos.x, z: pos.z, y: 0 }; },
    step(q, dt, t) {
      const b = q.b, L = q.lv, now = api.now(), live = api.live(); q.wait -= dt; q.stun = Math.max(0, q.stun - dt); q.cool -= dt; q.magnet = Math.max(0, q.magnet - dt); q.dash = Math.max(0, (q.dash ?? 0) - dt); const z = zoneAt(seed, t), star = (i) => { const s = live.stars?.[i], n = s?.n ?? 0; return starReady(s, now) && !(q.taken[i] > n) ? { ...starAt(seed, i, n), i, n } : null; }, foes = api.others(q).filter((o) => q.team === undefined || o.sc.team !== q.team);
      if (q.wait <= 0) { q.wait = L.think * (0.6 + q.rnd() * 0.8); let best = -Infinity, to = null; for (let i = 0; i < ARENA.STARS; i++) { const s = star(i); if (!s) continue; const v = (s.gold ? 26 : 10) - Math.hypot(s.x - b.x, s.z - b.z) * 1.6 - (s.y > 1.5 ? 3 : 0) + q.rnd() * (3 + L.miss * 26) - api.others(q).reduce((n, o) => n + (Math.hypot(o.s.x - s.x, o.s.z - s.z) < 2 ? 4 : 0), 0); if (v > best) { best = v; to = { x: s.x, z: s.z, y: s.y - 0.7 }; } } const dz = Math.hypot(z.x - b.x, z.z - b.z); if (z.left > 3 && 9 - dz * 1.2 + q.rnd() * 6 > best) { const a = q.slot * 1.7; to = { x: z.x + Math.cos(a) * 1.4, z: z.z + Math.sin(a) * 1.4, y: 0 }; } q.to = to ?? { x: 0, z: 6, y: 0 }; if (q.last && Math.hypot(q.last.x - b.x, q.last.z - b.z) < 0.25 * q.wait) q.hop = true; q.last = { x: b.x, z: b.z }; }
      const dx = q.to.x - b.x, dz = q.to.z - b.z, d = Math.hypot(dx, dz), ahead = world.ground(b.x + (dx / (d || 1)) * 0.75, b.z + (dz / (d || 1)) * 0.75, b.y + 1.4).y, jump = b.onGround && ((d < 1.5 && q.to.y - b.y > 0.7) || ahead > b.y + 0.36 || (q.hop && d > 1)); if (jump) q.hop = false; const k = q.stun || d < 0.25 ? 0 : (0.72 + 0.28 * L.pace) * q.own; if (q.stun && !b.onGround) { const { vx, vz } = b; stepRunner(b, { x: 0, z: 0 }, world, dt); b.vx = vx * 0.995; b.vz = vz * 0.995; } else stepRunner(b, { x: (dx / (d || 1)) * k, z: (dz / (d || 1)) * k, jump }, world, dt);
      if (q.dash) { b.vx = Math.sin(q.dashA) * 17; b.vz = Math.cos(q.dashA) * 17; }
      for (const o of api.others(q)) { const ox = b.x - o.s.x, oz = b.z - o.s.z, r = Math.hypot(ox, oz); if (r < 0.72 && r > 0.01 && Math.abs(b.y - o.s.y) < 1.3) { b.x += (ox / r) * (0.72 - r) * 0.5; b.z += (oz / r) * (0.72 - r) * 0.5; } }
      for (const [id, f] of Object.entries(live.shoves ?? {})) { if (q.seen.has(id)) continue; q.seen.add(id); if (now - f.t > 1500 || f.by === q.id || (q.team !== undefined && live.scores?.[f.by]?.team === q.team)) continue; const h = shoved(f, b); if (h) { Object.assign(b, { ...h, onGround: false, box: null, slide: 0 }); q.stun = ARENA.STUN; if (q.sum.score >= ARENA.DROP) add(q, api, { score: -ARENA.DROP }); } }
      if (q.cool <= 0 && !q.stun) { const near = foes.map((o) => ({ s: o.s, d: Math.hypot(o.s.x - b.x, o.s.z - b.z) })).sort((x, y) => x.d - y.d)[0], ok = q.power.part === "magnet" ? d < 5 : near && near.d < (q.power.part === "kilat" ? 5 : 3.6); if (ok) { q.cool = q.power.cool * (1 + L.miss * 3) + q.rnd() * 3; if (q.power.part === "magnet") q.magnet = 3.2; else if (q.power.part === "kilat") { q.dash = 0.3; q.dashA = Math.atan2(near.s.x - b.x, near.s.z - b.z); q.ram = true; } else shove(q, ARENA.WAVE_R); } }
      if (q.ram && !q.dash) q.ram = false; if (q.ram && foes.some((o) => Math.hypot(o.s.x - b.x, o.s.z - b.z) < 1.5)) { q.ram = false; shove(q, ARENA.DASH_R); }
      for (let i = 0; i < ARENA.STARS; i++) { const s = star(i); if (s && Math.hypot(s.x - b.x, s.y - (b.y + 0.7), s.z - b.z) < (q.magnet ? 4.2 : 1.05)) { q.taken[i] = s.n + 1; q.wait = Math.min(q.wait, 0.1); api.claim(q, "stars", i, s.n).then((got) => got && add(q, api, { score: s.gold ? ARENA.GOLD : ARENA.POINT, stars: 1 })); } }
      if (Math.hypot(b.x - z.x, b.z - z.z) < ARENA.ZONE_R) { q.zoneT += dt; if (q.zoneT > 0.5) { q.zoneT = 0; add(q, api, { score: ARENA.ZONE_POINT, zone: 1 }); } } else q.zoneT = 0; q.f = (b.onGround ? 0 : FLAG.AIR) | (q.stun ? FLAG.STUN : 0) | (q.dash || q.magnet ? FLAG.POWER : 0);
    },
  };
  function shove(q, r) { api.put(q, "shoves", { x: Math.round(q.b.x * 100) / 100, z: Math.round(q.b.z * 100) / 100, r }, null, 2500); add(q, api, { hits: 1 }); }
}
// ---- Jagoan Langit --------------------------------------------------------------------------
function sky({ opt, seed, api }) {
  const W = buildSky(seed), world = new ArcadeWorld({ height: () => 0, radius: SKY.RADIUS }), survive = opt.mode === "bertahan", goals = [...W.stars.map((o) => ({ ...o, star: true })), ...W.rings.map((o) => ({ ...o, ring: true }))];
  return {
    spawn(q, pos, sc) { q.b = newFlyer(pos.x, pos.z, pos.a, Math.max(6, pos.y)); q.spec = skySpec(q.ride); q.wait = 0; q.back = new Map(); q.safe = SKY.SAFE; q.aim = 0; q.sum = { score: sc.score ?? 0, stars: sc.stars ?? 0, rings: sc.rings ?? 0, drones: sc.drones ?? 0, hp: sc.hp ?? SKY.HP }; },
    step(q, dt, t) {
      const b = q.b, L = q.lv, now = api.now(), live = api.live(); if (q.out) return; q.wait -= dt; q.safe = Math.max(0, q.safe - dt); const face = (o) => wrapAngle(Math.atan2(o.x - b.x, o.z - b.z) - b.a), ready = (o) => (q.back.get(o) ?? -1) < t;
      if (q.wait <= 0 || !q.to || !ready(q.to)) { q.wait = 1.2 + L.think * 2; let best = Infinity; for (const o of goals) { if (!ready(o) || (survive && o.y < 20 - L.miss * 40)) continue; const d = Math.hypot(o.x - b.x, o.y - b.y, o.z - b.z), a = Math.abs(face(o)); if (d < 9 && a > 0.8) continue; const v = d + a * 14 + q.rnd() * (6 + L.miss * 50) - (o.ring ? 5 : 0); if (v < best) { best = v; q.to = o; } } }
      let turn = clamp(-face(q.to) * 1.7, -1, 1), up = clamp(((survive ? Math.max(q.to.y, 27 - L.miss * 40) : q.to.y) - b.y) / 3, -1, 1); const nx = b.x + Math.sin(b.a) * 9, nz = b.z + Math.cos(b.a) * 9, wall = hitWorld(W, { x: nx, y: b.y, z: nz }, t); if (wall && q.rnd() > L.miss * 0.2) { up = 1; turn = clamp(-wrapAngle(Math.atan2(wall.nx, wall.nz) - b.a) * 1.5, -1, 1); }
      const drones = Array.from({ length: SKY.DRONES }, (_, i) => { const d = live.drones?.[i], n = d?.n ?? 0; return droneAlive(d, now) && !(q.popped?.[i] > n) ? { ...droneAt(seed, i, n, t), i, n } : null; }).filter(Boolean);
      if (survive) { for (let i = 0; i < SKY.STORMS; i++) { const s = stormAt(seed, i, t + 0.6); if (!s) continue; const d = Math.hypot(s.x - b.x, s.y - b.y, s.z - b.z); if (d < 13 && Math.abs(face(s)) < 1.2 && q.rnd() > L.miss * 0.5) { turn = face(s) > 0 ? 1 : -1; up = s.y > b.y ? -1 : 1; } if (Math.hypot(s.x - b.x, (s.y - b.y) * 1.2, s.z - b.z) < s.r + 0.7) hurt(q); } for (const d of drones) { const l = Math.hypot(d.x - b.x, d.y - b.y, d.z - b.z); if (l < 9 && Math.abs(face(d)) < 0.9 && q.rnd() > L.miss) up = d.y > b.y ? -1 : 1; if (l < 1.9) hurt(q); } if (q.out) return; }
      stepFlyer(b, { x: turn, y: up, boost: false }, world, dt, { ...q.spec, cruise: q.spec.cruise * (0.82 + 0.18 * L.pace) * q.own }); const h = hitWorld(W, b, t); if (h) { b.x += h.nx * (h.over + 0.05); b.y += h.ny * h.over; b.z += h.nz * (h.over + 0.05); b.a = wrapAngle(b.a + clamp(wrapAngle(Math.atan2(h.nx, h.nz) - b.a), -0.12, 0.12)); b.vy += h.ny * 3; if (survive) hurt(q); if (q.out) return; }
      for (const o of W.stars) { const g = goals.find((x) => x.star && x.x === o.x && x.z === o.z); if (ready(g) && Math.hypot(o.x - b.x, o.y - b.y, o.z - b.z) < 2.1) { q.back.set(g, t + 14); add(q, api, { score: SKY.POINTS.star, stars: 1 }); } }
      for (const g of goals) if (g.ring && ready(g)) { const dx = b.x - g.x, dz = b.z - g.z, along = dx * Math.sin(g.a) + dz * Math.cos(g.a), off = Math.hypot(dx * Math.cos(g.a) - dz * Math.sin(g.a), b.y - g.y); if (Math.abs(along) < 0.9 && off < 2.9) { q.back.set(g, t + 10); add(q, api, { score: SKY.POINTS.ring, rings: 1 }); } }
      const mark = drones.filter((d) => Math.abs(face(d)) < 0.5).map((d) => ({ d, l: Math.hypot(d.x - b.x, d.y - b.y, d.z - b.z) })).filter((x) => x.l < 34).sort((x, y) => x.l - y.l)[0]; q.aim = mark ? q.aim + dt : 0; if (mark && q.aim > 0.8 + L.miss * 5 + L.think) { q.aim = 0; if (q.rnd() > L.miss) { (q.popped ??= {})[mark.d.i] = mark.d.n + 1; api.claim(q, "drones", mark.d.i, mark.d.n).then((ok) => ok && add(q, api, { score: SKY.POINTS.drone, drones: 1 })); } } q.f = mark ? 8 : 0;
    },
  };
  function hurt(q) { if (q.safe > 0 || q.out) return; q.safe = SKY.SAFE; add(q, api, { hp: -1 }); if (q.sum.hp <= 0) gone(q, api); }
}
// ---- Balap Mobil Rakitan: pikirannya di shared/rakit-ai.js, mobilnya dijalankan stepCar yang sama dengan pemain ----
function rakitan({ opt, api }) {
  const T = rakitTrack(trackId(opt)), world = new ArcadeWorld({ height: (x, z) => T.height(x, z), boxes: T.ramps }), goal = goalOf(opt);
  return {
    spawn(q, pos, sc, late) { q.c = buildCar(T, q.slot, sc.kit); q.m = newMind(opt.aiLevel, q.rnd); if (late && pos) { const n = T.near(pos.x, pos.z); placeCar(q.c, T, n.s, n.d); q.c.pr.n = sc.n ?? 0; } q.b = q.c.b; q.c.fin = q.fin; q.lapAt = api.start(); },
    step(q, dt, t) {
      const others = api.others(q).map((o) => o.s), { gate } = stepCar(q.c, think(q.c, q.m, T, others, dt, t), T, world, dt, others, t); q.f = (q.fin ? 1 : 0) | (q.c.boost ? 2 : 0); if (!gate) return;
      const set = { n: gate.n, s: Math.round(q.c.pr.s * 100) / 100 }; if (gate.lap || gate.n === goal) { const now = Math.round(api.now()); q.lap = Math.min(q.lap ?? Infinity, now - q.lapAt); q.lapAt = now; set.lap = q.lap; } if (gate.n >= goal) { finish(q, api, set); q.c.fin = q.fin; } else api.report(q, set);
    },
  };
}
const pick = ({ game, opt }) => (game === "rakit" ? rakitan : game === "arena" ? arena : game === "sky" ? sky : game === "trail" ? trail : game === "traffic" ? road : ["moto", "superkart"].includes(game) ? track : opt.mode === "eliminasi" ? (game === "hamster" ? sumo : tiles) : course);
/** ctx: { game, opt, seed, api } */
export const makeBrain = (ctx) => pick(ctx)(ctx);
