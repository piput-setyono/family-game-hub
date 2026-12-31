// Juara Atletik 3D: lari, gawang, lompat jauh, lompat jangkit, dan lembing. Semua pemain bertanding serentak di jalur masing-masing.
import { BoxGeometry, BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Group, Mesh, MeshLambertMaterial, SRGBColorSpace, Sprite, SpriteMaterial } from "../../../vendor/three.js";
import { $ } from "../../ui/dom.js";
import { AssetManager } from "../../core/asset-manager.js";
import { CHARACTER_FILE } from "../../core/character.js";
import { FLAG } from "../../core/actor.js";
import { disposeMaterial, paletteMaterial } from "../../core/palette.js";
import { instances, setInstance } from "../../core/scenery.js";
import { FootScene } from "../common/foot-scene.js";
import { ArcadeSession } from "../common/arcade-session.js";
import { colorOf, preloadFiles } from "../common/session3d.js";
import { crowd } from "../common/crowd.js";
import { ATL, EVENTS, better, eventPoints, isRun, LANES, laneX, markText, newAthlete, schedule, slotAt, stepAthlete } from "../../shared/atletik.js";

const FILES = [CHARACTER_FILE, "environment/stadion.glb", "environment/taman.glb", "environment/lintasan.glb"], YAW = Math.PI / 2 * 0.8;
const LAYOUT = { buttons: [{ id: "left", label: "Lari", icon: "👟", keys: ["ArrowLeft", "KeyA"], side: "left", big: true }, { id: "act", label: "Lompat", icon: "⬆️", keys: ["Space", "ArrowUp"] }, { id: "right", label: "Lari", icon: "👟", keys: ["ArrowRight", "KeyD"], big: true }] };
class StadiumScene extends FootScene {
  async load(progress) {
    const g = await this.e.assets.loadAll(FILES, progress), geo = (f, n) => AssetManager.geometry(g[FILES[f]], n), pal = (o) => { const m = paletteMaterial(o); this.own({ destroy: () => disposeMaterial(m) }); return m; }; this.charGltf = g[FILES[0]]; this.sky("#4fb0f3", "#cdeeff", 70, 170); this.world = { ground: () => ({ y: 0 }), boxes: [] }; this.boxes = []; const mat = pal({ stone: "#c9d2e8", pants: "#3f62d9", pink: "#ff5a4d", accent: "#ffd23f" }); this.field();
    const stands = Array.from({ length: 16 }, (_, i) => ({ x: 14.5, y: 0, z: -42 + i * 10.2, a: -Math.PI / 2 })); this.add(instances(geo(1, "tribun"), mat, stands, { cast: true })); this.crowd = crowd(this, geo(1, "penonton"), stands); this.add(instances(geo(1, "lampu"), mat, [-46, 10, 66, 122].map((z) => ({ x: 22, y: 0, z, a: -Math.PI / 2 })))); this.add(instances(geo(2, "awan"), mat, Array.from({ length: 9 }, (_, i) => ({ x: 48 + (i % 3) * 8, y: 15 + (i % 4) * 4, z: -50 + i * 26, s: 2.4 + (i % 3) * 0.6 }))));
    this.gates = this.add(instances(geo(1, "gawang"), mat, ATL.HURDLES.flatMap((z) => Array.from({ length: LANES }, (_, s) => ({ x: laneX(s), y: 0, z }))), { dynamic: true, cast: true })); this.arch = this.add(instances(geo(3, "gapura_mulai"), pal({ shirt: "#ff6f5e", accent: "#ff6f5e" }), [{ x: 0, y: 0, z: ATL.FINISH, s: 1.02 }])); this.spear = new Mesh(geo(1, "lembing"), mat); this.root.add(this.spear); this.flags = this.add(instances(this.own(new BoxGeometry(0.5, 0.05, 0.28)), this.own(new MeshLambertMaterial()), Array.from({ length: 6 }, () => ({ x: 0, y: -9, z: 0 })), { dynamic: true })); this.flags.frustumCulled = this.gates.frustumCulled = false; for (let i = 0; i < 6; i++) this.flags.setColorAt(i, new Color("#ffffff"));
    this.setupFx(24); this.setupFeet(); this.me = this.makeBody({ ...this.p, tag: false }); this.root.add(this.me.root); this.b = { x: laneX(this.p.slot), y: 0, z: 0, a: 0, v: 0 }; this.list = this.p.list; this.enter(slotAt(this.list, Math.max(0, this.p.clock())) ?? this.list.at(-1));
    this.quality(this.e.perf.spec); this.e.input.setLayout(LAYOUT); this.e.cameras.set("orbit", { dist: 4.4, high: 1.6, look: 0.9 }); this.intro = true; this.paintAct();
  }
  /** Rumput, lintasan delapan jalur, bak pasir, dan papan jarak tiap cabang. */
  field() {
    const pos = [], nor = [], col = [], c = new Color(), quad = (x0, x1, z0, z1, y, hex, to = [pos, nor, col]) => { c.set(hex); for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) { to[0].push(x, y, z); to[1].push(0, 1, 0); to[2].push(c.r, c.g, c.b); } }, W = (ATL.LANE * LANES) / 2, mat = this.own(new MeshLambertMaterial({ vertexColors: true })), mesh = ([p, n, k], group) => { const G = this.own(new BufferGeometry()); G.setAttribute("position", new Float32BufferAttribute(p, 3)); G.setAttribute("normal", new Float32BufferAttribute(n, 3)); G.setAttribute("color", new Float32BufferAttribute(k, 3)); const m = new Mesh(G, mat); m.receiveShadow = true; group.add(m); };
    for (let z = -72; z < 192; z += 8) quad(-60, 90, z, z + 8, -0.1, (z / 8) & 1 ? "#7fd67a" : "#74cc70"); quad(-W - 0.7, W + 0.7, -50, 0, 0, "#e2694f"); for (let i = 0; i <= LANES; i++) quad(-W + i * ATL.LANE - 0.05, -W + i * ATL.LANE + 0.05, -50, 0, 0.02, "#ffffff"); mesh([pos, nor, col], this.root); this.sets = {};
    const make = (key, build) => { const g = (this.sets[key] = new Group()), k = [[], [], []]; build((x0, x1, z0, z1, y, hex) => quad(x0, x1, z0, z1, y, hex, k), (text, z, big) => g.add(this.plate(text, z, big))); mesh(k, g); this.root.add(g); };
    make("lari", (q, sign) => { q(-W - 0.7, W + 0.7, 0, 124, 0, "#e2694f"); for (let i = 0; i <= LANES; i++) q(-W + i * ATL.LANE - 0.05, -W + i * ATL.LANE + 0.05, 0, 124, 0.02, "#ffffff"); q(-W, W, -0.1, 0.15, 0.03, "#ffffff"); for (let i = 0; i < LANES * 4; i++) for (let j = 0; j < 2; j++) q(-W + i * 0.475, -W + (i + 1) * 0.475, 100 + j * 0.5, 100.5 + j * 0.5, 0.03, (i + j) & 1 ? "#ffffff" : "#1c2450"); for (let m = 10; m <= 100; m += 10) sign(`${m}`, m); });
    const jump = (from, to, step) => (q, sign) => { q(-W - 0.7, W + 0.7, 0, from, 0, "#e2694f"); q(-W, W, -0.32, 0, 0.03, "#ffffff"); q(-W, W, 0, 0.16, 0.03, "#ff3b30"); q(-W - 0.5, W + 0.5, from, to + 3, 0, "#ffffff"); q(-W - 0.2, W + 0.2, from + 0.2, to + 2.7, 0.012, "#f3d596"); for (let m = Math.ceil(from + 1); m <= to; m += step) { q(-W, W, m - 0.03, m + 0.03, 0.02, "#d2a964"); sign(`${m}`, m); } };
    make("jauh", jump(1.4, 11, 1)); make("jangkit", jump(8, 22, 1)); make("lembing", (q, sign) => { q(-W, W, 0, 0.18, 0.03, "#ffffff"); for (let m = 10; m <= 120; m += 10) { q(-W - 2, W + 4, m - 0.12, m + 0.12, -0.06, "#ffffff"); sign(`${m}`, m, true); } });
  }
  plate(text, z, big) { const cv = document.createElement("canvas"); cv.width = 128; cv.height = 64; const c = cv.getContext("2d"); c.fillStyle = "#0d1b4c"; c.beginPath(); c.roundRect(4, 4, 120, 56, 16); c.fill(); c.fillStyle = "#fff"; c.font = "900 44px Nunito, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, 64, 35); const map = this.own(new CanvasTexture(cv)); map.colorSpace = SRGBColorSpace; const s = new Sprite(this.own(new SpriteMaterial({ map, fog: false }))), k = big ? 2 : 0.92; s.scale.set(1.3 * k, 0.65 * k, 1); s.position.set(ATL.LANE * 3 + 1.4, 0.55 * k, z); return s; }
  /** Pindah ke giliran berikutnya. */
  enter(slot) {
    this.slot = slot; this.ath = newAthlete(slot); this.told = false; Object.assign(this.b, { z: this.ath.z, y: 0, v: 0, a: 0 }); this.prev = { ...this.b }; for (const [k, g] of Object.entries(this.sets)) g.visible = k === (isRun(slot.ev) ? "lari" : slot.ev); this.gates.visible = slot.ev === "gawang"; this.arch.visible = isRun(slot.ev); this.tilt = new Map(); this.spear.visible = slot.ev === "lembing"; this.drawGates(); this.focus = null; if (!this.intro) this.paintAct(); this.p.onSlot(slot);
  }
  paintAct() { const ev = this.slot.ev; this.e.input.setButton("act", { icon: ev === "lembing" ? "🎯" : "⬆️", label: ev === "lembing" ? "Lempar" : "Lompat" }); const n = this.e.input.root.querySelector('[data-key="act"]'); if (n) n.style.visibility = ev === "lari" ? "hidden" : ""; }
  restore() { /* jadwal bersama menentukan giliran; tidak ada posisi yang perlu dilanjutkan */ }
  begin() { if (!this.intro) return; this.intro = false; this.e.cameras.set("iso", { dist: 10.5, high: 4.6, look: 1, move: 9, fov: 44, yaw: YAW }); this.e.audio.music(true); this.p.onSlot(this.slot); }
  drawGates() { ATL.HURDLES.forEach((z, i) => { for (let s = 0; s < LANES; s++) { const t = s === this.p.slot ? this.tilt.get(i) ?? 0 : 0; setInstance(this.gates, i * LANES + s, { x: laneX(s), y: 0, z: z + t * 0.3, tilt: t * 1.45 }); } }); this.gates.instanceMatrix.needsUpdate = true; }
  step(dt) {
    const { input, audio, cameras } = this.e, b = this.b, t = this.p.clock(), a0 = this.ath; this.prev = { ...b }; this.time += dt; const inp = { left: input.take("left"), right: input.take("right"), press: input.take("act"), hold: input.held("act") }; if (!this.running) return; const slot = slotAt(this.list, t); if (slot && slot !== this.slot) this.enter(slot); const a = this.ath; if (a !== a0) return;
    stepAthlete(a, inp, t - this.slot.t0, dt, this.p.level); Object.assign(b, { z: a.z, y: a.y, v: a.v });
    for (const ev of a.out) {
      if (ev === "step") audio.play("tap", { gap: 90 }); else if (ev === "jump" || ev === "throw") audio.play(ev === "throw" ? "whoosh" : "jump"); else if (ev === "land") audio.play("land"); else if (ev === "tepat") { audio.play("coin"); this.p.onEvent("Tepat!", 600); this.sparks.burst(b.x, 0.3, b.z, 10); } else if (ev === "hit") { audio.play("hit"); cameras.shake(0.2); this.tilt.set(a.knocked.at(-1), 0.01); this.sparks.burst(b.x, 0.7, b.z, 8); }
      if (["done", "foul", "late"].includes(ev) && !this.told) { this.told = true; if (ev === "done") { audio.play("finish"); this.sparks.burst(b.x, 1, a.jz ?? b.z, 30, undefined, 4.5); if (!isRun(a.ev)) this.sparks.burst(b.x, 0.1, a.jz ?? b.z, 16, ["#f3d596", "#ffffff"], 2.4); } else audio.play("slide"); this.p.onMark(this.slot, a); }
    }
    if (this.tilt.size) { let move = false; for (const [k, v] of this.tilt) if (v < 1) { this.tilt.set(k, Math.min(1, v + dt * 3.4)); move = true; } if (move) this.drawGates(); }
  }
  myFlags() { const a = this.ath; return (a.phase === "selesai" && a.mark ? FLAG.DONE : 0) | (a.y > 0.05 ? FLAG.AIR : 0); }
  frame(alpha, dt) {
    const p = this.prev, b = this.b, L = (k) => p[k] + (b[k] - p[k]) * alpha, a = this.ath, me = { x: b.x, y: L("y"), z: L("z"), a: 0, v: a.phase === "terbang" ? 5 : b.v, f: this.myFlags() }, { cameras } = this.e; this.me.place(me, dt); this.p.onFrame?.(dt); this.crowd(this.time, a.phase === "selesai" ? 1.4 : 0.5);
    if (this.spear.visible) { if (a.jz !== undefined) { this.spear.position.set(b.x, Math.max(0.35, a.jy), a.jz); this.spear.rotation.set(-(a.jt ?? 0), 0, 0); } else { this.spear.position.set(b.x + 0.34, 1.32 + me.y, me.z); this.spear.rotation.set(-0.25 - (a.phase === "ancang" ? (a.angle * Math.PI) / 180 : 0), 0, 0); } }
    const marks = this.p.marks(this.slot.ev), run = isRun(this.slot.ev); for (let i = 0; i < LANES; i++) { const m = marks[i]; setInstance(this.flags, i, m && !run ? { x: laneX(i), y: 0.06, z: m.mark, s: this.slot.ev === "lembing" ? 2.4 : 1 } : { x: 0, y: -9, z: 0, s: 0 }); if (m) this.flags.setColorAt(i, this.tint.set(m.color)); } this.flags.instanceMatrix.needsUpdate = true; if (this.flags.instanceColor) this.flags.instanceColor.needsUpdate = true;
    this.blobs.begin(); this.shadeAt(me, 0.38); this.drawOthers(dt, (q) => this.shadeAt(q, 0.38), 1.5, 3); this.blobs.end(); this.drawFeet([{ p: me, color: this.p.color }, ...this.live().map((o) => ({ p: o.s, color: o.info.color }))]); this.sparks.update(dt);
    const far = a.jz !== undefined, z = far ? a.jz : me.z + (run ? 3 : 2.4); this.light({ x: b.x, y: 0, z }); if (this.intro) return cameras.update(me, dt); cameras.spec.dist = 10.5 + (far ? Math.min(9, a.jy * 0.6) : 0); cameras.yaw = YAW; cameras.update({ x: b.x + (far ? 2 : 0.6), y: far ? a.jy * 0.62 : me.y * 0.3, z, a: 0, v: 0 }, dt);
  }
}
export const preload = () => preloadFiles(FILES);
export class GameSession extends ArcadeSession {
  constructor(room) { super(room); this.list = schedule(this.opt.event); this.labels("Skor", "Terbaik"); $("r3Gauge").hidden = false; this.begin(); }
  sceneSpec() { return { Scene: StadiumScene, params: { list: this.list, level: this.opt.level, onSlot: (s) => this.onSlot(s), onMark: (s, a) => this.onMark(s, a), marks: (ev) => this.marks(ev) } }; }
  hint() { return "Ketuk dua tombol Lari bergantian secepat mungkin!"; }
  flags() { return this.scene.myFlags(); }
  /** Kembali ke garis awal terjadi seketika; ke pemain lain dikirim sebagai lari cepat supaya lolos aturan jarak. */
  wire(b) { const now = performance.now(), dt = Math.min(0.5, (now - (this.wiredAt ?? now)) / 1000); this.wiredAt = now; const z = this.wz ?? b.z, d = Math.max(-34 * dt, Math.min(34 * dt, b.z - z)); this.wz = z + d; return { ...b, z: this.wz }; }
  onSlot(s) { if (this.shown === s.i || !this.scene || this.clock() < -0.5) return; this.shown = s.i; const e = EVENTS[s.ev]; this.msg(`${e.icon} ${e.name}${s.tries > 1 ? ` · ${s.tryNo}/${s.tries}` : ""}`, 2300, true); const how = { gawang: "Tekan Lompat di depan gawang.", jauh: "Tahan Lompat sebelum garis putih, lepas di sudut 45°.", jangkit: "Tekan Lompat lagi tiap kali kaki mendarat.", lembing: "Tahan Lempar sebelum garis, lepas di sudut 45°." }[s.ev]; if (how && s.tryNo === 1) this.msg(how, 4200); }
  best(ev) { return this.sum?.[ev] ?? this.mine?.[ev]; }
  onMark(s, a) {
    const old = this.best(s.ev), isBest = better(s.ev, a.mark, old), pts = (m) => eventPoints(s.ev, m), was = old ? pts(old) : this.part?.[s.ev] ?? 0; if (isBest) { this.score({ score: pts(a.mark) - was }); this.sum[s.ev] = a.mark; this.msg(`${markText(s.ev, a.mark)}${old ? " · terbaik!" : ""}`, 2100, true); } else if (a.mark) this.msg(markText(s.ev, a.mark), 1800, true);
    else { this.msg(a.over ? "Lewat garis!" : isRun(s.ev) ? "Waktu habis" : "Belum berhasil", 1700, true); if (isRun(s.ev) && !old && !this.part?.[s.ev]) { const p = Math.round(Math.min(100, a.z) * 0.25); (this.part ??= {})[s.ev] = p; this.score({ score: p }); } }
  }
  marks(ev) { return Object.fromEntries(Object.entries(this.live.scores ?? {}).map(([id, v]) => [v.slot, { mark: id === this.uid ? this.best(ev) : v[ev], color: colorOf(v) }]).filter(([, m]) => m.mark)); }
  extraFrame() {
    const s = this.scene, a = s.ath, aim = a.phase === "ancang", k = aim ? (a.angle - 20) / 60 : Math.min(1, a.v / 10.5); $("r3GaugeL").textContent = aim ? `📐 ${Math.round(a.angle)}°` : "👟 Laju"; $("r3GaugeB").style.transform = `scaleX(${k})`; $("r3Gauge").classList.toggle("good", aim && Math.abs(a.angle - 45) < 7); const t = this.clock() - s.slot.t0, n = Math.ceil(ATL.READY - t); if (s.running && s.slot.i > 0 && n !== this.cd) { this.cd = n; if (n > 0 && n <= 2) this.engine.audio.play("count"); else if (n === 0) { this.engine.audio.play("go"); this.msg("Mulai!", 800, true); } } if (s.running && s.slot.i === 0 && !this.first && n <= 0) { this.first = true; this.engine.audio.play("go"); this.msg("Lari!", 800, true); }
  }
  hud(now) { super.hud(now); const s = this.scene?.slot; if (!s) return; const t = Math.max(0, this.clock() - s.t0 - ATL.READY); if (isRun(s.ev) && this.scene.ath.phase !== "siap") this.time(`${(this.scene.ath.mark ?? Math.min(t, s.len)).toFixed(1).replace(".", ",")} dtk`); else this.time(`${EVENTS[s.ev].icon} ${s.i + 1}/${this.list.length}`); }
  info() { const s = this.scene?.slot; return s ? EVENTS[s.ev].name : ""; }
  stat() { const s = this.scene?.slot; $("r3Lap").textContent = s ? markText(s.ev, this.best(s.ev)) : "–"; }
}
