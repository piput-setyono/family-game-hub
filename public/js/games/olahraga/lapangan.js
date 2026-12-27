// Lapangan sepak bola dan basket: gerak pemain, bola, dan pemain komputer.
import { BoxGeometry, CircleGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, RingGeometry } from "../../../vendor/three.js";
import { AssetManager } from "../../core/asset-manager.js";
import { ArcadeWorld } from "../../core/arcade-physics.js";
import { FLAG } from "../../core/actor.js";
import { CHARACTER_FILE } from "../../core/character.js";
import { disposeMaterial, paletteMaterial } from "../../core/palette.js";
import { instances } from "../../core/scenery.js";
import { crowd } from "../common/crowd.js";
import { FootScene } from "../common/foot-scene.js";
import { TEAM_COLORS } from "../common/session3d.js";
import { botLook, teamActor } from "./jersey.js";
import { AFTER, Ball, Brain, COURT, bestMate, canGrab, canSteal, goalX, grab, hoopChance, passTo, restart, shootGoal, shootHoop, spawn } from "../../shared/bola.js";

export const FILES = [CHARACTER_FILE, "environment/olahraga.glb", "environment/stadion.glb"];
const Q = Math.PI / 2;
export class CourtScene extends FootScene {
  async load(progress) {
    const g = await this.e.assets.loadAll(FILES, progress), sport = this.p.sport, C = (this.C = COURT[sport]), hoop = sport === "basket", geo = (f, n) => AssetManager.geometry(g[FILES[f]], n), lam = (color) => this.own(new MeshLambertMaterial({ color })), flat = (color, o = {}) => this.own(new MeshBasicMaterial({ color, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: 2, ...o })); this.charGltf = g[FILES[0]]; this.sky(...(hoop ? ["#4a56c9", "#cfd6ff"] : ["#4fb0f3", "#d8f1ff"]), 60, 140); this.world = new ArcadeWorld({ height: () => 0 });
    const put = (G, m, x, y, z, a = 0) => { const o = new Mesh(this.own(G), m); o.position.set(x, y, z); o.rotation.y = a; o.receiveShadow = true; this.root.add(o); return o; }, line = flat(0xffffff), bar = (x, z, w, d) => put(new BoxGeometry(w, 0.02, d), line, x, 0.012, z), ring = (x, z, r, from = 0, len = Math.PI * 2) => { const G = new RingGeometry(r - 0.06, r + 0.06, 40, 1, from, len); G.rotateX(-Q); put(G, line, x, 0.02, z); };
    put(new BoxGeometry(C.L * 2 + 9, 1, C.W * 2 + 9), lam(hoop ? 0x5b6fd6 : 0x55b867), 0, -0.52, 0); if (hoop) put(new BoxGeometry(C.L * 2, 1, C.W * 2), lam(0xe8a662), 0, -0.5, 0); else for (let i = 0; i < 8; i++) put(new BoxGeometry((C.L * 2) / 8, 1, C.W * 2), lam(i % 2 ? 0x74d17c : 0x67c56f), -C.L + (i + 0.5) * ((C.L * 2) / 8), -0.5, 0);
    for (const s of [1, -1]) { bar(0, s * C.W, C.L * 2, 0.1); bar(s * C.L, 0, 0.1, C.W * 2); } bar(0, 0, 0.1, C.W * 2); ring(0, 0, hoop ? 1.8 : 2.6);
    this.mat = paletteMaterial({ accent: "#ff8a3d", pink: "#ff5a4d", shirt: "#8a66e0", stone: "#c9d2e8" }); this.own({ destroy: () => disposeMaterial(this.mat) });
    for (const s of [1, -1]) {
      const tint = flat(TEAM_COLORS[s > 0 ? 1 : 0], { transparent: true, opacity: 0.28 }); if (hoop) { put(new BoxGeometry(5.8, 0.02, 4.4), tint, s * (C.L - 2.9), 0.006, 0); bar(s * (C.L - 5.8), 0, 0.1, 4.4); for (const z of [2.2, -2.2]) bar(s * (C.L - 2.9), z, 5.8, 0.1); ring(s * C.HOOP, 0, C.THREE, s > 0 ? Q * 1.02 : -Q * 0.98, Math.PI * 0.96); }
      else { put(new BoxGeometry(4, 0.02, 8), tint, s * (C.L - 2), 0.006, 0); bar(s * (C.L - 4), 0, 0.1, 8); for (const z of [4, -4]) bar(s * (C.L - 2), z, 4, 0.1); }
      const o = put(geo(1, hoop ? "ring" : "gawang").clone(), this.mat, s * (hoop ? C.HOOP : C.L), 0, 0, -s * Q); o.castShadow = true; for (const z of [1, -1]) if (!hoop) { const m = put(new BoxGeometry(0.2, 0.7, C.W - 2.6), lam(0xf7f4ea), s * (C.L + 0.15), 0.35, z * (C.W + 2.6) / 2); m.castShadow = true; }
    }
    const view = this.p.team ? 1 : -1, S = [-15, -5, 5, 15].map((x) => ({ x, y: 0, z: view * (C.W + 2.6), a: view > 0 ? Math.PI : 0 })); this.add(instances(geo(2, "tribun"), this.mat, S)); this.crowd = crowd(this, geo(2, "penonton"), S);
    this.ballMesh = put(geo(1, hoop ? "bola_basket" : "bola_sepak").clone(), this.mat, 0, 0.24, 0); this.ballMesh.castShadow = true; this.ballMesh.rotation.order = "XYZ"; this.draw = { x: 0, y: 0.24, z: 0 }; const arrow = new CircleGeometry(0.34, 3); arrow.rotateX(Q); arrow.rotateY(Q); this.mark = put(arrow, flat(0xffd23f, { depthTest: false }), 0, 3, 0); this.mark.renderOrder = 5;
    this.setupFx(20); this.setupFeet(); this.squad = this.p.squad; this.me = this.makeBody({ ...this.p, tag: false }); this.root.add(this.me.root); const mine = this.squad.find((q) => q.id === this.p.uid); this.place(spawn(sport, mine ?? { team: 0, lane: 0 }));
    this.bots = new Map(); this.squad.forEach((q, i) => { if (q.human) return; const a = teamActor(this.charGltf, { look: botLook(this.p.seed + i * 37), name: "", color: TEAM_COLORS[q.team], tag: false }, q.role === "kiper" ? (q.team ? "#9fd0ff" : "#ffb35c") : TEAM_COLORS[q.team]); this.root.add(a.root); this.bots.set(q.id, { a, team: q.team, s: { ...spawn(sport, q), f: 0 } }); });
    this.ball = new Ball(sport).set(this.p.state()); this.touch = this.lunge = this.dash = this.cool = this.tired = 0; this.quality(this.e.perf.spec); this.e.input.setLayout({ stick: true, tilt: "stick", buttons: [{ id: "pass", label: "Lari", icon: "💨", keys: ["KeyE", "KeyK"] }, { id: "shoot", label: "Rebut", icon: "🦶", keys: ["Space", "KeyJ"], big: true }] }); this.e.cameras.set("orbit", { dist: 4.4, high: 1.6, look: 0.9 }); this.intro = true;
  }
  makeBody(info) { return teamActor(this.charGltf, info, info.color); }
  restore(pos) { this.place(pos); }
  begin() { if (!this.intro) return; this.intro = false; this.e.cameras.set("iso", { dist: 13.5, high: 10.5, look: 0.4, move: 5, fov: 44, yaw: this.p.team ? 0 : Math.PI }); this.e.audio.music(true); }
  /** Semua pemain di lapangan menurut HP ini. */
  who(id) { if (id === this.p.uid) return this.b; const b = this.bots.get(id); if (b) return b.s; const o = this.others.get(id); return o?.s && o.online ? o.s : null; }
  act(S) { this.p.onAct(S); this.ball.set(S); }
  sync() { const S = this.p.state(), c = this.ball.S; if (S.n !== c.n || S.at !== c.at || S.own !== c.own) { this.p.onChange(c, S); if (c.own === this.p.uid && S.own && S.own !== this.p.uid && S.team !== this.p.team) { this.tired = 1.5; this.e.audio.play("hit"); this.p.onEvent("Bola direbut lawan!", 800); } this.ball.set(S); } }
  step(dt) {
    const { input, audio } = this.e, b = this.b, now = this.p.now(), id = this.p.uid, team = this.p.team, hoop = this.p.sport === "basket"; this.prev = { x: b.x, y: b.y, z: b.z, a: b.a }; this.time += dt; this.world.setTime(this.time); this.sync(); const ball = this.ball, own = ball.S.own === id; for (const k of ["lunge", "dash", "cool", "tired"]) this[k] = Math.max(0, this[k] - dt); this.hold = Math.max(0, (this.hold ?? 0) - dt);
    this.walk(dt, own ? 0.9 : this.tired > 0.9 ? 0.45 : this.lunge ? 1.55 : this.dash ? 1.35 : 1); b.x = Math.max(-this.C.L + 0.3, Math.min(this.C.L - 0.3, b.x)); b.z = Math.max(-this.C.W + 0.3, Math.min(this.C.W - 0.3, b.z)); for (const q of this.bots.values()) { const dx = b.x - q.s.x, dz = b.z - q.s.z, d = Math.hypot(dx, dz); if (d < 0.68 && d > 0.01) { b.x += (dx / d) * (0.68 - d) * 0.5; b.z += (dz / d) * (0.68 - d) * 0.5; } }
    ball.at(now, ball.S.own ? this.who(ball.S.own) : null); for (const ev of ball.ev.splice(0)) { if (ev === "gol") this.goalFx(); else if (ev === "pantul") audio.play("bounce", { gap: 90 }); else audio.play("tap", { gap: 90 }); } if (own && hoop && b.v > 1) audio.play("tap", { gap: 420 });
    const shoot = input.take("shoot"), pass = input.take("pass"); if (this.running) {
      if (own) {
        const p = { ...ball.p }; if (shoot) { if (hoop) { const d = Math.hypot(goalX("basket", team) - b.x, b.z), guard = this.foes().some((q) => Math.hypot(q.x - b.x, q.z - b.z) < 1.35), hit = Math.random() < hoopChance(d, guard, b.v); b.a = Math.atan2(goalX("basket", team) - b.x, -b.z); b.vy = 6.2; b.onGround = false; this.act(shootHoop(ball.S, now, b, id, team, hit)); } else this.act(shootGoal(ball.S, now, p, b, id, team, (Math.random() - 0.5) * 0.5)); audio.play("whoosh"); }
        else if (pass) { const m = bestMate(b, b, this.mates()); if (m) { b.a = Math.atan2(m.x - b.x, m.z - b.z); this.act(passTo(ball.S, now, p, m, id, team, this.p.sport)); audio.play("jump"); } }
      } else {
        if (shoot && !this.cool && !this.tired) { this.lunge = 0.36; this.cool = 0.8; audio.play("whoosh"); } if (pass && !this.dash && !this.cool) { this.dash = 1.1; this.cool = 2.6; audio.play("whoosh"); } const owner = ball.S.own ? this.who(ball.S.own) : null;
        if (canGrab(ball, now, b, id, team, this.lunge ? 1.35 : 1)) { this.act(grab(ball.S, now, ball.p, id, team)); audio.play("tap"); } else { const near = !this.tired && canSteal(ball, now, b, team, owner, this.lunge ? 1.4 : 0.95); this.touch = near ? this.touch + dt : 0; if (near && (this.lunge || this.touch > 0.9)) { this.touch = 0; this.act(grab(ball.S, now, ball.p, id, team)); audio.play("coin"); this.sparks.burst(b.x, 0.4, b.z, 10); this.p.onSteal(); } }
      }
    }
    if (this.p.boss()) this.runBots(dt, now); else this.brain = null;
  }
  mates() { return this.squad.filter((q) => q.team === this.p.team && q.id !== this.p.uid && q.role !== "kiper").map((q) => ({ id: q.id, ...(this.who(q.id) ?? {}) })).filter((q) => q.x !== undefined); }
  foes() { return this.squad.filter((q) => q.team !== this.p.team).map((q) => this.who(q.id)).filter(Boolean); }
  /** HP pengatur menjalankan pemain komputer, bola mati, dan mulai ulang setelah gol. */
  runBots(dt, now) {
    if (!this.brain) { this.brain = new Brain(this.p.sport, this.p.level, this.squad, this.p.seed + this.ball.S.n); for (const b of this.brain.bots) { const s = this.bots.get(b.id)?.s; if (s) Object.assign(b, { x: s.x, z: s.z, a: s.a }); } } if (!this.running) { this.copy(); return; }
    const people = new Map(), { ball } = this; for (const q of this.squad) if (q.human) { const s = this.who(q.id); if (s) people.set(q.id, { x: s.x, y: s.y, z: s.z, a: s.a, v: s.v, team: q.team }); }
    const act = this.brain.step(dt, now, ball, people); if (ball.goal) { if (now > ball.goal.at + AFTER) this.act(restart(ball, now)); } else if (act && this.ball.S === ball.S) this.act(act); else if (ball.S.own && !this.who(ball.S.own)) { this.lost = (this.lost ?? 0) + dt; if (this.lost > 1.2) { this.lost = 0; this.act({ ...restart(ball, now), x: ball.p.x, z: ball.p.z }); } } else this.lost = 0; this.copy(); this.p.onBots(this.brain.bots);
  }
  copy() { for (const b of this.brain.bots) { const t = this.bots.get(b.id); if (t) t.s = { x: b.x, y: b.y ?? 0, z: b.z, a: b.a, v: b.v, f: b.y > 0.05 ? FLAG.AIR : 0 }; } }
  goalFx() { const p = this.ball.p, { audio, cameras } = this.e; audio.play("finish"); cameras.shake(0.35); for (let i = 0; i < 3; i++) this.sparks.burst(p.x, 1.4 + i * 0.7, p.z, 16); this.joy = 3; this.p.onGoal(this.ball); }
  frame(alpha, dt) {
    const me = this.pose(alpha), now = this.p.now(), { input, cameras } = this.e; this.me.place(me, dt); this.p.onFrame?.(dt); this.p.botView?.(dt, this.bots); const own = this.ball.S.own === this.p.uid, hoop = this.p.sport === "basket"; if (own !== this.ownWas) { this.ownWas = own; input.setButton("shoot", own ? { label: hoop ? "Lempar" : "Tendang", icon: hoop ? "🏀" : "⚽", lit: true } : { label: "Rebut", icon: "🦶", lit: false }); input.setButton("pass", own ? { label: "Oper", icon: "🤝", lit: true } : { label: "Lari", icon: "💨", lit: false }); }
    this.blobs.begin(); const shade = (q) => this.shadeAt(q, 0.4); shade(me); this.drawOthers(dt, shade, 1.5, 2); for (const b of this.bots.values()) { b.a.place(b.s, dt); shade(b.s); }
    const p = this.ball.at(now, this.ball.S.own ? (own ? me : this.who(this.ball.S.own)) : null), d = this.draw, far = Math.hypot(p.x - d.x, p.z - d.z), k = far > 9 ? 1 : 1 - Math.exp(-30 * dt), ox = d.x, oz = d.z; d.x += (p.x - d.x) * k; d.y += (p.y - d.y) * k; d.z += (p.z - d.z) * k; this.ballMesh.position.set(d.x, d.y, d.z); this.ballMesh.rotation.x += (d.z - oz) * 4; this.ballMesh.rotation.z -= (d.x - ox) * 4; this.shadeAt(d, 0.26); this.blobs.end();
    const all = this.live(); this.drawFeet([{ p: me, color: this.p.color }, ...all.map((o) => ({ p: o.s, color: o.info.color }))]); this.mark.position.set(me.x, me.y + 2.35 + Math.sin(this.time * 5) * 0.08, me.z); this.mark.rotation.y = -cameras.yaw; this.mark.visible = !this.intro;
    this.joy = Math.max(0.3, (this.joy ?? 0.3) - dt); this.crowd(this.time, this.joy); this.sparks.update(dt); this.light(me); cameras.update({ x: me.x * 0.68 + d.x * 0.32, y: 0, z: me.z * 0.62 + d.z * 0.28, a: 0, v: 0 }, dt);
  }
  destroy() { for (const b of this.bots?.values() ?? []) b.a.destroy(); super.destroy(); }
}
