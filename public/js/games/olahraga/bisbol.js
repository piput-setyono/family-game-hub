// Lapangan bisbol: pemukul, pelempar, penjaga, dan pelari digerakkan dari jadwal yang sama di semua HP.
import { BoxGeometry, CircleGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, RingGeometry } from "../../../vendor/three.js";
import { AssetManager } from "../../core/asset-manager.js";
import { disposeMaterial, paletteMaterial } from "../../core/palette.js";
import { instances } from "../../core/scenery.js";
import { crowd } from "../common/crowd.js";
import { FootScene } from "../common/foot-scene.js";
import { TEAM_COLORS } from "../common/session3d.js";
import { BB, PITCH, batterOf, hitAt, key, pitchAt, pitcherOf, play, slotAt, tally } from "../../shared/bisbol.js";
import { FILES } from "./lapangan.js";
import { botLook, teamActor } from "./jersey.js";

const Q = Math.PI / 2, S2 = Math.SQRT1_2 * BB.BASE, BASES = [{ x: 0, z: 0 }, { x: -S2, z: S2 }, { x: 0, z: S2 * 2 }, { x: S2, z: S2 }, { x: 0, z: 0 }], POSTS = [{ x: -9, z: 21 }, { x: 0, z: 30 }, { x: 9, z: 21 }, { x: -20, z: 34 }, { x: 20, z: 34 }];
const along = (from, to, k) => { const q = Math.max(from, Math.min(to, from + (to - from) * k)), i = Math.min(3, Math.floor(q)), f = q - i, a = BASES[i], b = BASES[i + 1]; return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, a: Math.atan2(b.x - a.x, b.z - a.z) }; };
export class DiamondScene extends FootScene {
  async load(progress) {
    const g = await this.e.assets.loadAll(FILES, progress), geo = (f, n) => AssetManager.geometry(g[FILES[f]], n), lam = (color) => this.own(new MeshLambertMaterial({ color })), put = (G, m, x, y, z, a = 0) => { const o = new Mesh(this.own(G), m); o.position.set(x, y, z); o.rotation.y = a; o.receiveShadow = true; this.root.add(o); return o; }, disc = (r, color, x, y, z, seg = 48) => { const G = new CircleGeometry(r, seg); G.rotateX(-Q); return put(G, lam(color), x, y, z); }; this.charGltf = g[FILES[0]]; this.sky("#4fb0f3", "#d8f1ff", 70, 170); this.world = { t: 0, ground: () => ({ y: 0 }) };
    disc(95, 0x62c06a, 0, -0.03, 30); disc(17, 0xd99a62, 0, -0.015, S2); const inner = new BoxGeometry(BB.BASE - 2.4, 0.02, BB.BASE - 2.4); put(inner, lam(0x74d17c), 0, 0, S2, Math.PI / 4); disc(2.4, 0xd99a62, 0, 0.015, 0); disc(1.7, 0xd99a62, 0, 0.02, BB.MOUND); const chalk = this.own(new MeshBasicMaterial({ color: 0xffffff })); for (const s of [1, -1]) put(new BoxGeometry(0.12, 0.02, 58), chalk, s * 20.5, 0.03, 20.5, (s * Math.PI) / 4);
    this.mat = paletteMaterial({ stone: "#c9d2e8", shirt: "#2f9e62", accent: "#ff8a3d" }); this.own({ destroy: () => disposeMaterial(this.mat) }); this.add(instances(geo(1, "alas"), this.mat, BASES.slice(0, 4).map((b) => ({ ...b, y: 0.02, a: Math.PI / 4, s: b.z ? 1 : 0.8 })))); this.add(instances(geo(1, "pagar"), this.mat, Array.from({ length: 25 }, (_, i) => { const a = -0.84 + (i / 24) * 1.68; return { x: Math.sin(a) * 56, y: 0, z: Math.cos(a) * 56, a, s: 1 }; })));
    const st = [-22, -11, 0, 11, 22].map((x) => { const a = x / 62; return { x: Math.sin(a) * 62, y: 1.4, z: Math.cos(a) * 62, a: a + Math.PI }; }); this.add(instances(geo(2, "tribun"), this.mat, st)); this.crowd = crowd(this, geo(2, "penonton"), st); this.ballMesh = put(geo(1, "bola_bisbol").clone(), this.mat, 0, 1, 0); this.ballMesh.scale.setScalar(1.25); this.batGeo = geo(1, "tongkat");
    const ringMat = (this.ringMat = this.own(new MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.95, side: 2, depthTest: false }))), rg = new RingGeometry(0.86, 1, 40); this.cue = put(rg, ringMat, 0, 1, 0); this.aim = put(new RingGeometry(0.42, 0.5, 32), this.own(new MeshBasicMaterial({ color: 0xffffff, side: 2, transparent: true, opacity: 0.85, depthTest: false })), 0, 1, 0); for (const m of [this.cue, this.aim]) m.renderOrder = 6; const lg = new RingGeometry(0.8, 1, 36); lg.rotateX(-Q); this.spot = put(lg, ringMat, 0, 0.06, 0);
    this.setupFx(24); this.setupFeet(); this.cast = new Map(); this.b = { x: 0, y: 0, z: 0, a: 0, v: 0 }; this.prev = { ...this.b }; this.me = { root: new Group(), shadows() {}, destroy() {} }; this.role = null; this.look = { x: 0, z: 1.2 };
    this.quality(this.e.perf.spec); this.setRole("tunggu"); this.e.cameras.set("orbit", { dist: 7, high: 2.4, look: 0.9 }); this.intro = true;
  }
  /** Pemain lain tampil sebagai pemeran di lapangan, bukan sebagai pejalan bebas. */
  makeBody() { const root = new Group(); return { root, place() {}, shadows() {}, destroy() { root.removeFromParent(); } }; }
  restore() {}
  begin() { if (!this.intro) return; this.intro = false; this.e.cameras.set("iso", { dist: 6.3, high: 3.2, look: 1.35, move: 5, fov: 50, yaw: 0 }); this.e.audio.music(true); }
  actor(key, look, color) { const c = this.cast.get(key), sig = `${look}${color}`; if (c?.sig === sig) return c; c?.a.destroy(); const a = teamActor(this.charGltf, { look, name: "", color, tag: false }, color); a.shadows(this.e.perf.spec.shadows); this.root.add(a.root); if (key === "pemukul") { const bat = new Mesh(this.batGeo, this.mat); bat.position.set(-0.3, 0.95, 0.12); a.bat = bat; a.root.add(bat); } const n = { a, sig, s: null }; this.cast.set(key, n); return n; }
  show(key, look, color, s, dt) { const c = this.actor(key, look, color); c.used = true; const o = c.s ?? s; c.s = { ...s, v: s.v ?? (dt ? Math.min(9, Math.hypot(s.x - o.x, s.z - o.z) / dt) : 0), f: s.f ?? 0 }; c.a.place(c.s, dt); return c.a; }
  setRole(role) {
    if (role === this.role) return; this.role = role; const B = (id, label, icon, keys, big) => ({ id, label, icon, keys, big }), act = { pukul: B("act", "Pukul", "🏏", ["Space"], true), lempar: B("act", "Tangkap", "🧤", ["Space"], true), jaga: B("act", "Tangkap", "🧤", ["Space"], true), tunggu: B("act", "Sorak", "📣", ["Space"], true) }[role];
    this.e.input.setLayout({ buttons: role === "lempar" ? [...PITCH.map((p, i) => B(`p${i}`, p.name, p.icon, [`Digit${i + 1}`])), act] : [act] });
  }
  step(dt) {
    this.time += dt; const { input, audio } = this.e, P = this.p, ms = P.ms(), cfg = P.cfg, s = slotAt(Math.max(0, ms), P.innings), id = P.uid; this.prev = { ...this.b }; const act = input.take("act"), picks = PITCH.map((_, i) => input.take(`p${i}`)); if (this.role === "tunggu" && act) { this.joy = 2.2; audio.play("coin"); } if (!this.running) return;
    if (s.change) { this.setRole("tunggu"); return; } const live = P.live(), o = play(s, cfg, live), mine = batterOf(s, cfg.teams) === id, throwMe = pitcherOf(s, cfg.teams) === id, field = cfg.teams[1 - s.bat].includes(id); this.setRole(mine ? "pukul" : throwMe ? "lempar" : field ? "jaga" : "tunggu");
    if (throwMe) picks.forEach((on, i) => { if (on && !live.p?.[key(s.i)] && ms < s.start + BB.PICK) { P.onPick(s.i, i); audio.play("tap"); P.onEvent(`${PITCH[i].icon} ${PITCH[i].name}`, 900); } });
    if (mine && act && !live.s?.[key(s.i)] && ms > o.release && ms < o.arrive + 320) { this.swingAt = this.time; P.onSwing(s.i, Math.round(ms - o.arrive), o.type); audio.play("whoosh"); }
    if (field && act && o.hit && !o.hit.hr && !live.c?.[key(s.i)]) { const e = Math.round(P.view(ms, s) - o.hit.land); if (e > -900 && e < 450) { P.onCatch(s.i, e); audio.play("whoosh"); } }
  }
  frame(alpha, dt) {
    const P = this.p, { cfg } = P, raw = Math.max(0, P.ms()), s = slotAt(raw, P.innings), ms = s.change ? raw : P.view(raw, s), live = P.live(), { audio, cameras } = this.e; void alpha; P.onFrame?.(dt); for (const c of this.cast.values()) c.used = false; this.blobs.begin(); const bat = s.bat, field = 1 - bat, C = (t) => TEAM_COLORS[t], bot = (k) => botLook(P.seed + k * 41), o = s.change ? null : play(s, cfg, live), on = tally(cfg, live, o ? Math.min(ms, s.start) : ms, P.innings), t = o ? ms - o.release : -9999;
    const seat = (key, look, team, x, z, a, extra = {}) => { this.blobs.add(x, 0, z, 0.4); return this.show(key, look, C(team), { x, y: 0, z, a, ...extra }, dt); }; let ball = { x: -0.28, y: 1.15, z: BB.MOUND - 0.3 }, focus = { x: 0, z: 1.2 };
    const pit = !s.change && pitcherOf(s, cfg.teams), who = !s.change && batterOf(s, cfg.teams), wind = t < 0 ? Math.max(0, 1 + t / 500) : 0; const pa = seat("pelempar", (pit && P.lookOf(pit)) || bot(10 + field), field, 0, BB.MOUND, Math.PI, { v: 0 }); pa.char.root.rotation.x = wind ? -wind * 0.35 : t < 250 && t > 0 ? 0.3 : 0;
    const hit = o?.hit && ms >= o.arrive ? o.hit : null, h = hit ? Math.min(1.4, (ms - o.arrive) / hit.hang) : 0, ran = o?.bases && ms >= o.arrive ? (ms - o.arrive) / Math.max(1500, hit.hang) : 0;
    const swing = this.swingT(o, ms), run = o?.bases && h > 0.1; if (!run) { const ba = seat("pemukul", (who && P.lookOf(who)) || bot(20 + bat + (s.k ?? 0)), bat, 0.95, -0.1, -Q * 0.9, { v: 0 }); ba.bat.visible = true; ba.bat.rotation.set(-0.5 + swing * 1.9, 0, -0.25 + swing * 1.5); ba.char.root.rotation.y = swing * 0.9; }
    if (o) { const from = [...on.on]; if (run) from.push(0); from.forEach((b0, i) => { const k = o.bases ? Math.min(1, ran) : 0, to = Math.min(4, b0 + (o.bases || 0)), q = along(b0, to, k); if (to === 4 && k >= 1) return; seat(`lari${i}`, b0 === 0 && who ? P.lookOf(who) : bot(20 + bat + ((s.k + 3 + b0) % 6)), bat, q.x, q.z, q.a, k > 0 && k < 1 ? {} : { v: 0 }); }); }
    const land = hit ? hitAt(hit, 1) : null; let best = -1, bd = 1e9; if (land) POSTS.forEach((p, i) => { const d = Math.hypot(p.x - land.x, p.z - land.z); if (d < bd) { bd = d; best = i; } }); POSTS.forEach((p, i) => { let x = p.x, z = p.z, a = Math.atan2(-x, -z), v = 0; if (i === best && hit && !hit.hr) { const k = Math.min(1, h / 0.96), stop = o.caught || h < 1 ? 1 : 1; x += (land.x - p.x) * k * stop; z += (land.z - p.z) * k * stop; if (k < 1) { a = Math.atan2(land.x - p.x, land.z - p.z); v = Math.min(8, bd / (hit.hang / 1000)); } } seat(`jaga${i}`, bot(30 + field * 7 + i), field, x, z, a, { v }); });
    if (o && t >= 0) { const k = t / PITCH[o.type].fly; if (!hit) ball = k < 1.25 ? { ...pitchAt(o, Math.min(1, k)), z: BB.MOUND * (1 - k) } : { x: 0, y: 0.5, z: -3 }; else { ball = h < 1 ? hitAt(hit, h) : o.caught ? { x: land.x, y: 1.1, z: land.z } : { x: land.x * (1 + (h - 1) * 0.25), y: 0.2 + Math.abs(Math.sin((h - 1) * 14)) * 0.7 * Math.max(0, 1.4 - h), z: land.z * (1 + (h - 1) * 0.25) }; focus = { x: ball.x * 0.85, z: Math.max(1.2, Math.min(44, ball.z * 0.92 - 1)) }; } }
    this.ballMesh.position.set(ball.x, ball.y, ball.z); this.ballMesh.rotation.x += dt * 14; this.blobs.add(ball.x, 0, ball.z, 0.22); this.blobs.end(); for (const [k, c] of this.cast) { c.a.root.visible = !!c.used; if (!c.used) c.s = null; void k; }
    // Penanda waktu: lingkaran mengecil sampai pas saat bola tiba
    const left = o ? o.arrive - ms : 1e9, cueing = !!o && this.role === "pukul" && t > 0 && left > -150 && !live.s?.[key(s.i)]; this.cue.visible = this.aim.visible = cueing; if (cueing) { this.cue.position.set(0, 1, 0.1); this.aim.position.set(0, 1, 0.1); this.cue.scale.setScalar(0.5 + Math.max(0, left) / 520); this.ringMat.color.set(Math.abs(left) < 110 ? 0x3ecf7a : 0xffd23f); }
    const lf = hit ? o.hit.land - ms : 1e9, grabCue = !!hit && !hit.hr && ["lempar", "jaga"].includes(this.role) && lf > -150 && !live.c?.[key(s.i)]; this.spot.visible = grabCue; if (grabCue) { this.spot.position.set(land.x, 0.06, land.z); this.spot.scale.setScalar(0.9 + Math.max(0, lf) / 420); this.ringMat.color.set(Math.abs(lf) < 170 ? 0x3ecf7a : 0xffd23f); }
    if (o) this.cues(o, s, ms, hit); this.joy = Math.max(0.3, (this.joy ?? 0.3) - dt); this.crowd(this.time, this.joy); this.drawFeet([]); this.sparks.update(dt); this.light({ x: focus.x, y: 0, z: focus.z }); if (!this.intro) { const sp = this.e.cameras.spec, q = Math.min(1, dt * 3); sp.high += ((hit ? 8 : 3.2) - sp.high) * q; sp.dist += ((hit ? 15 : 6.3) - sp.dist) * q; } this.ballMesh.scale.setScalar(1.25 + Math.max(0, ball.z) / 22); cameras.update({ x: focus.x, y: hit ? Math.min(7, ball.y * 0.5) : 0, z: focus.z, a: 0, v: 0 }, dt); void audio;
  }
  swingT(o, ms) { if (!o || o.e === null) { return this.swingAt && this.time - this.swingAt < 0.3 ? Math.min(1, (this.time - this.swingAt) / 0.13) : 0; } const q = (ms - (o.arrive + o.e) + 60) / 130; return q < 0 ? 0 : q < 3.5 ? Math.min(1, q) : Math.max(0, 4.5 - q); }
  /** Suara dan tulisan, sekali untuk tiap kejadian. */
  cues(o, s, ms, hit) {
    const { audio } = this.e, P = this.p, once = (k, f) => { const q = `${s.i}${k}`; if ((this.done ??= new Set()).has(q)) return; this.done.add(q); f(); };
    if (ms > s.start && ms < s.start + 600) once("mulai", () => P.onTurn(s, this.role)); if (ms >= o.release && ms < o.release + 300) once("lempar", () => audio.play("jump")); if (hit && ms < o.arrive + 400) once("pukul", () => { audio.play("hit"); this.sparks.burst(0, 1, 0.2, 12); if (hit.hr) this.joy = 4; });
    const at = hit ? o.hit.land : o.arrive + 330; if (ms >= at && ms < at + 1200) once("hasil", () => P.onResult(o, s));
  }
  quality(q) { this.e.cameras.resize(this.e.renderer.width, this.e.renderer.height, 260); this.sun.castShadow = q.shadows; for (const c of this.cast?.values() ?? []) c.a.shadows(q.shadows); this.root.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
  destroy() { for (const c of this.cast?.values() ?? []) c.a.destroy(); super.destroy(); }
}
