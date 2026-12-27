// Dunia Lompat 3D: berlari dan melompat dari samping, saingan atau satu tim.
import { CanvasTexture, CylinderGeometry, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from "../../../vendor/three.js";
import { $ } from "../../ui/dom.js";
import { AssetManager } from "../../core/asset-manager.js";
import { FLAG } from "../../core/actor.js";
import { RUNNER, stepRunner } from "../../core/arcade-physics.js";
import { disposeMaterial, paletteMaterial } from "../../core/palette.js";
import { setInstance } from "../../core/scenery.js";
import { preloadFiles } from "../common/session3d.js";
import { FILES, RaceMode, RunnerScene } from "../runner/session.js";
import { HOP, bonk, buildWorld, foeAt, meet } from "../../shared/petualang.js";

const TOYS = "environment/mainan.glb", LAYOUT = { stick: true, buttons: [{ id: "jump", label: "Lompat", icon: "⬆️", keys: ["Space", "ArrowUp"], big: true }] }, YAW = 1.22;
class HopScene extends RunnerScene {
  constructor(e, p) { super(e, p); this.layout = LAYOUT; this.more = [TOYS]; this.hp = HOP.HP; this.safe = 0; this.boots = 0; this.shield = false; this.coins = 0; this.taken = new Set(); this.opened = new Set(); this.killed = new Set(); }
  extraLoad(g) {
    const c = this.course, geo = (n) => AssetManager.geometry(g[TOYS], n), pal = (o) => { const m = paletteMaterial(o); this.own({ destroy: () => disposeMaterial(m) }); return m; }, many = (G, M, n) => { const m = this.add(new InstancedMesh(G, M, Math.max(1, n))); m.frustumCulled = false; m.castShadow = true; return m; };
    this.pud = many(geo("puding"), pal({ shirt: "#a86a3a", pink: "#ff3b5c" }), c.foes.length); this.hog = many(geo("landak"), pal({ pink: "#5b3a29" }), c.foes.length); const coin = this.own(new CylinderGeometry(0.3, 0.3, 0.09, 18)); coin.rotateX(Math.PI / 2); this.coinMesh = many(coin, this.own(new MeshLambertMaterial({ color: 0xffc93c, emissive: 0x6b4300 })), c.coins.length);
    const cv = document.createElement("canvas"); cv.width = cv.height = 64; const x = cv.getContext("2d"); x.fillStyle = "#8a66e0"; x.fillRect(0, 0, 64, 64); x.fillStyle = "#ffd23f"; x.font = "900 52px Nunito, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("★", 32, 36); const map = this.own(new CanvasTexture(cv)); map.colorSpace = SRGBColorSpace; this.ask = this.own(new MeshBasicMaterial({ map })); this.used = this.own(new MeshLambertMaterial({ color: 0xb98a55 })); const P = this.own(new PlaneGeometry(1.1, 0.8)); this.marks = c.gifts.map((q) => { const m = new Mesh(P, this.ask); m.position.set(-0.64, q.y, q.z); m.rotation.y = -Math.PI / 2; this.root.add(m); return m; });
    const G = this.own(new CylinderGeometry(1, 1, 1, 22)), pipe = this.own(new MeshLambertMaterial({ color: 0xb0784a })), rim = this.own(new MeshLambertMaterial({ color: 0x5b6488 })); c.boxes.forEach((q, i) => { if (!q.pipe) return; this.boxes[i].visible = false; const m = new Mesh(G, pipe); m.scale.set(0.76, q.hy * 2, 0.76); m.position.set(q.x, q.y, q.z); m.castShadow = true; this.root.add(m); for (const h of [-0.62, 0.62]) { const r = new Mesh(G, rim); r.scale.set(0.79, 0.13, 0.79); r.position.set(q.x, q.y + q.hy * h, q.z); this.root.add(r); } }); this.setupBubbles(1.05, 0xffd23f);
  }
  begin() { if (!this.intro) return; super.begin(); this.e.cameras.set("iso", { dist: 11, high: 3.4, look: 1.3, move: 8, fov: 46, yaw: YAW }); this.e.cameras.shift(0.13, 0); }
  respawn(quiet) { super.respawn(quiet); this.b.x = 0; this.safe = quiet ? 0 : HOP.SAFE; }
  hurt() { if (this.safe > 0) return; this.safe = HOP.SAFE; if (this.shield) { this.shield = false; this.p.onEvent("🛡️ Terlindungi!", 900); this.e.audio.play("bounce"); return; } this.hp--; this.e.audio.play("hit"); this.e.cameras.shake(0.25); this.b.vy = 6; this.b.vz = -5; this.b.onGround = false; this.b.box = null; if (this.hp <= 0) { this.hp = HOP.HP; this.p.onEvent("Kembali ke bendera", 1400); this.respawn(); } }
  walk(dt) {
    const { input, audio } = this.e, b = this.b, go = this.running && !this.finished && this.stun <= 0, mv = input.move(), t = Math.max(0, this.p.clock()); this.stun = Math.max(0, this.stun - dt); this.safe = Math.max(0, this.safe - dt); this.boots = Math.max(0, this.boots - dt); const jump = input.take("jump"); input.take("slide"); for (const g of this.course.gifts) if (bonk(b, g, dt)) { b.vy = -1.5; this.open(g); }
    const vx = b.vx, vz = b.vz; stepRunner(b, go ? { x: mv.y * 0.5 - b.x * 0.35 * Math.abs(mv.x), z: mv.x, jump } : { x: 0, z: 0 }, this.world, dt, this.boots ? { ...RUNNER, jump: 10.4 } : RUNNER); if (this.stun > 0 && !b.onGround) { b.vx = vx; b.vz = vz; } if (go && b.vy > 3 && !input.held("jump") && !this.bounced) b.vy -= 16 * dt; if (b.onGround) this.bounced = false; for (const ev of b.ev) { audio.play(ev); if (ev === "land") this.sparks.burst(b.x, b.y + 0.1, b.z, 5, ["#ffffff", "#ffe9b8"], 1.5); } if (!this.running || this.finished) return;
    this.course.coins.forEach((c, i) => { if (!this.taken.has(i) && Math.abs(c.z - b.z) < 0.7 && Math.abs(c.y - b.y - 0.7) < 1.05) { this.taken.add(i); this.gain(1, c); } }); const dead = this.p.foes(); for (const f of this.course.foes) { if (this.killed.has(f.i) || dead[f.i]) continue; const p = foeAt(f, t), m = meet(b, f, p); if (m === "injak") { this.killed.add(f.i); b.vy = HOP.STOMP; b.onGround = false; b.box = null; this.bounced = true; audio.play("spring"); this.sparks.burst(p.x, p.y + 0.4, p.z, 14); this.p.onFoe(f.i); } else if (m) this.hurt(); }
  }
  gain(n, at) { this.coins += n; this.e.audio.play("coin", { gap: 30 }); this.sparks.burst(at.x, at.y, at.z, 6); this.p.onCoins(this.coins); }
  open(g) { if (this.opened.has(g.i)) return void this.e.audio.play("tap"); this.opened.add(g.i); this.marks[g.i].material = this.used; this.sparks.burst(0, g.y + 0.7, g.z, 16); const { audio } = this.e; if (g.type === "koin") { this.gain(5, g); this.p.onEvent("🪙 +5", 900); } else { audio.play("gem"); if (g.type === "sepatu") { this.boots = HOP.POWER_S; this.p.onEvent("👟 Lompat lebih tinggi!", 1300); } else if (g.type === "perisai") { this.shield = true; this.p.onEvent("🛡️ Perisai!", 1000); } else { this.hp = Math.min(5, this.hp + 1); this.p.onEvent("❤️ +1", 1000); } } }
  myFlags() { return super.myFlags() | (this.shield || this.boots ? FLAG.POWER : 0); }
  extraFrame(dt, t, me) {
    this.me.root.visible = !(this.safe > 0 && !this.finished && Math.sin(this.time * 28) < -0.3); const dead = this.p.foes(); let a = 0, h = 0; for (const f of this.course.foes) { if (this.killed.has(f.i) || dead[f.i]) continue; const p = foeAt(f, t), s = 1 + Math.sin(t * 9 + f.ph) * 0.06; if (f.type === "landak") setInstance(this.hog, h++, { ...p, s: 1.15 }); else setInstance(this.pud, a++, { ...p, s: 1.2, sy: 1.2 * s }); } this.pud.count = a; this.hog.count = h; this.pud.instanceMatrix.needsUpdate = this.hog.instanceMatrix.needsUpdate = true;
    let n = 0; this.course.coins.forEach((c, i) => { if (!this.taken.has(i)) setInstance(this.coinMesh, n++, { ...c, a: Math.PI / 2 + Math.sin(this.time * 3 + i) * 0.9, s: 1 }); }); this.coinMesh.count = n; this.coinMesh.instanceMatrix.needsUpdate = true; this.drawBubbles([...(this.shield || this.boots ? [me] : []), ...this.live().filter((o) => o.s.f & FLAG.POWER).map((o) => o.s)]);
  }
}
export const preload = () => preloadFiles([...FILES, TOYS]);
const extra = (g) => ({ foes: () => g.live.foes ?? {}, onFoe: (i) => { g.stomps = (g.stomps ?? 0) + 1; g.msg("Injak! +1", 700); g.report({ foes: g.stomps }); g.claim("foes", i, 0); }, onCoins: (n) => { g.dirtyCoins = n; } });
export class GameSession extends RaceMode {
  constructor(room) { super(room, { Scene: HopScene, build: buildWorld, extra, hint: room.data.options.mode === "tim" ? "Satu tim! Semua harus sampai ke bendera akhir." : "Lompati lubang, injak puding, hindari landak!" }); $("r3LapL").textContent = "Nyawa"; }
  ready(s, live) { super.ready(s, live); this.stomps = live.foes ?? 0; s.coins = live.coins ?? 0; }
  hud(now) { super.hud(now); const s = this.scene; if (!s) return; if (this.dirtyCoins !== undefined && performance.now() - (this.coinAt ?? 0) > 1200) { this.coinAt = performance.now(); this.report({ coins: this.dirtyCoins }); this.dirtyCoins = undefined; } $("r3Lap").textContent = "❤️".repeat(s.hp); const sum = Object.entries(this.live.scores ?? {}).reduce((n, [id, v]) => n + (id === this.uid ? s.coins : v.coins ?? 0), 0); $("r3Info").textContent = this.opt.mode === "tim" ? `🪙 ${sum} koin tim` : `🪙 ${s.coins} koin`; }
}
