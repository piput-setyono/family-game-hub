// Balap Mobil Rakitan: adegan dan sesi. Mobil pemain dijalankan stepCar yang sama dengan komputer.
import { $ } from "../../ui/dom.js";
import { AssetManager, keepFiles } from "../../core/asset-manager.js";
import { CHARACTER_FILE } from "../../core/character.js";
import { ArcadeWorld } from "../../core/arcade-physics.js";
import { KIT_FILE, clearKits, ghostly, kitOptions } from "../../core/kit-car.js";
import { Rider } from "../../core/rider.js";
import { paletteMaterial } from "../../core/palette.js";
import { instances, setInstance } from "../../core/scenery.js";
import { TRACK_FILES, TrackWorld } from "../../core/track-world.js";
import { assistInput } from "../../shared/moto.js";
import { isBot } from "../../shared/bots.js";
import { RAKIT, TRACKS, TURBO, cleanKit, goalOf, kitName, loopPitch, newCar, placeCar, rakitTrack, stepCar, trackId } from "../../shared/rakit.js";
import { clockText } from "../../shared/naga.js";
import { RaceScene } from "../common/race-scene.js";
import { RaceSession } from "../common/race-session.js";
import { colorOf } from "../common/session3d.js";
import { Recorder, coach, ghostAt } from "./ghost.js";
import { bestOf, ghostOf, myKit, saveBest, saveGhost } from "./store.js";

const FILES = [CHARACTER_FILE, KIT_FILE, ...TRACK_FILES], LAYOUT = { tilt: "steer", look: true, buttons: [
  { id: "left", label: "Kiri", icon: "◀", keys: ["ArrowLeft", "KeyA"], side: "left", big: true }, { id: "right", label: "Kanan", icon: "▶", keys: ["ArrowRight", "KeyD"], side: "left", big: true },
  { id: "reset", label: "Ulang", icon: "↩", keys: ["KeyR"] }, { id: "brake", label: "Rem", icon: "✋", keys: ["ArrowDown", "KeyS"] }, { id: "turbo", label: "Turbo", icon: "🚀", keys: ["Space", "ShiftLeft"] }, { id: "gas", label: "Gas", icon: "🔥", keys: ["ArrowUp", "KeyW"], big: true }] };
const SAY = { cell: "🔋 Turbo terisi!", cone: "🚧 Kena kerucut!", pad: "🚀 Melaju!", splash: "💦 Licin!", loop: "🎢 Putar 360°!", fly: "🦅 Lompat jurang!", fall: "🕳️ Jatuh! Naik lagi…" };

export class RakitScene extends RaceScene {
  static files() { return FILES; }
  get files() { return FILES; }
  async load(progress) {
    const g = (this.gltf = await this.e.assets.loadAll(FILES, progress)), { slot, track, theme } = this.p, geo = (n) => AssetManager.geometry(g[KIT_FILE], n); this.track = track; this.kits = new Map(); this.own({ destroy: () => clearKits(this.kits) }); this.kit = kitOptions(g[KIT_FILE], g[CHARACTER_FILE], this.kits);
    this.world = new ArcadeWorld({ height: (x, z) => track.height(x, z), boxes: track.ramps }); this.view = new TrackWorld(this.root, track, theme, g, RAKIT.GATES, this.e.perf.spec); this.me = new Rider(this.kit, { ...this.p, part: this.p.kit, tag: false }); this.root.add(this.me.root); this.setupFx();
    this.blobs.begin(); for (const u of this.view.used) if (this.blobs.n < 90 && u.s > 1) this.blobs.add(u.x, u.y, u.z, 1.1 * u.s); this.fixed = this.blobs.n;
    this.propMat = paletteMaterial({ pink: "#ff7a2f", glass: "#2fd3ff" }); this.own({ destroy: () => { this.propMat.map.dispose(); this.propMat.dispose(); } }); this.cells = this.add(instances(geo("sel"), this.propMat, track.cells, { dynamic: true })); this.cones = this.add(instances(geo("kerucut"), this.propMat, track.cones, { dynamic: true })); this.pools = this.discs(Math.max(12, track.pools.length), 0x3fa9e8, 0.62); track.pools.forEach((o, i) => setInstance(this.pools, i, { x: o.x, y: o.y + 0.05, z: o.z, s: o.r, sy: 1, a: o.a })); this.pools.count = track.pools.length; this.cells.frustumCulled = this.cones.frustumCulled = false;
    this.car = newCar(track, slot, this.p.kit); this.b = this.car.b; this.prev = { ...this.b }; this.pr = this.car.pr; this.q = this.car.q; this.quality(this.e.perf.spec); this.e.input.setLayout(LAYOUT); this.e.cameras.set("orbit", { dist: 5.2, high: 1.9, look: 0.8 }); this.intro = true;
  }
  restore(pos, live) { const n = this.track.near(pos.x, pos.z); placeCar(this.car, this.track, n.s, n.d); this.car.pr.n = live.n ?? 0; this.prev = { ...this.b }; this.q = this.car.q; }
  reset() { placeCar(this.car, this.track, this.pr.s, this.q.d); this.afterReset(); }
  afterReset() { this.prev = { ...this.b }; this.e.audio.play("whoosh"); this.sparks.burst(this.b.x, this.b.y + 0.4, this.b.z, 8); }
  /** Bayangan terlihat, tetapi tidak bisa ditabrak. */
  live() { return super.live().filter((o) => !o.info.ghost); }
  makeBody(info) { const r = new Rider(this.kit, info); return info.ghost ? ghostly(r) : r; }
  step(dt) {
    const { input, audio, cameras } = this.e, b = this.b, t = this.track, c = this.car; this.prev = { x: b.x, y: b.y, z: b.z, a: b.a, pitch: b.pitch, lean: b.lean }; this.time += dt; c.fin = this.finished ? 1 : 0;
    let inp = { steer: input.steer(), gas: input.held("gas"), brake: input.held("brake") }; const fire = input.take("turbo");
    if (!this.running) inp = { steer: 0, gas: false, brake: false }; else if (this.finished) { inp = assistInput(t, b, { steer: 0, gas: false, brake: false }, "penuh"); if (b.v > 9) inp.gas = false; } else { this.p.onDrive?.(inp, dt); inp = assistInput(t, b, inp, this.assist); if (input.take("reset")) this.reset(); }
    const { ev, gate } = stepCar(c, { ...inp, turbo: this.running && fire }, t, this.world, dt, this.live().map((o) => o.s), this.p.clock()); this.q = c.q; this.boost = c.boost;
    for (const e of ev) {
      if (e === "reset" || e === "fall") this.afterReset(); if (e !== "reset") audio.play({ loop: "whoosh", looped: "gem", fly: "gem", fall: "splash", turbo: "boost", pad: "boost", cell: "gem", cone: "bounce", bump: "bounce" }[e] ?? e, { gap: 180 });
      if (SAY[e] && !(e === "splash" && c.k.wet > 0.6)) this.p.onEvent?.(SAY[e]); if (e === "splash") this.sparks.burst(b.x, b.y + 0.2, b.z, 14, ["#8fdcff", "#ffffff"], 3); if (e === "turbo" || e === "pad") this.sparks.burst(b.x, b.y + 0.4, b.z, 12, ["#2fd3e6", "#ffffff"]); if (e === "cell") this.sparks.burst(b.x, b.y + 0.9, b.z, 12, ["#2fd3ff", "#ffffff"]); if (e === "cone") this.sparks.burst(b.x, b.y + 0.6, b.z, 10, ["#ff7a2f", "#ffffff"]);
      if (e === "hit" || e === "cone") cameras.shake(0.2); if (e === "land") { cameras.shake(0.12); this.sparks.burst(b.x, b.y + 0.1, b.z, 7, ["#ffffff", "#ffe9b8"], 2); } this.p.onCar?.(e);
    }
    if (Math.abs((this.prev.pitch ?? 0) - b.pitch) > 3) this.prev.pitch = b.pitch; const lit = c.fuel >= TURBO.use - 0.001 && !c.boost; if (lit !== this.lit) { this.lit = lit; input.setButton("turbo", { lit }); } if (!this.running || this.finished) return;
    this.wrong = Math.cos(b.a - this.q.a) < -0.25 && b.v > 2 ? (this.wrong ?? 0) + dt : 0; if (gate) this.p.onGate(gate);
  }
  /** Saat berputar, kamera diam di depan putaran supaya mobilnya terlihat utuh dan tidak membuat pusing. */
  aim(me) { const o = this.car.loop; if (!o) return null; const l = this.track.loops[o.i]; return { ...me, x: l.x - Math.sin(l.a) * 4.2, z: l.z - Math.cos(l.a) * 4.2, y: l.y + 0.7 + (me.y - l.y) * 0.3, a: l.a }; }
  setOther(id, s, online) { if (s && this.track.loops.length) { const p = loopPitch(this.track, s); if (p !== null) s = { ...s, pitch: p, lean: 0 }; } super.setOther(id, s, online); }
  extraFrame(dt) {
    const now = this.p.clock(), c = this.car, T = this.track; T.cells.forEach((o, i) => setInstance(this.cells, i, { x: o.x, y: o.y + 0.95 + Math.sin(this.time * 2.6 + i) * 0.1, z: o.z, a: this.time * 1.8 + i, s: now < (c.took[i] ?? -9) ? 0 : 1.15 })); this.cells.instanceMatrix.needsUpdate = true;
    T.cones.forEach((o, i) => { const left = (c.knock[i] ?? -9) - now, down = left > 0, k = Math.min(1, (6 - left) * 3); setInstance(this.cones, i, { x: o.x, y: o.y + (down ? 0.22 + Math.sin(k * 3.14) * 0.9 : 0), z: o.z, a: o.a, tilt: down ? k * 1.45 : 0, s: 1.15 }); }); this.cones.instanceMatrix.needsUpdate = true;
    for (const o of this.live()) if (o.s.f & 2 && Math.random() < dt * 24) this.sparks.burst(o.s.x - Math.sin(o.s.a) * 1.2, o.s.y + 0.5, o.s.z - Math.cos(o.s.a) * 1.2, 1, ["#ffd23f", "#ff6f5e"], 1.2);
  }
}
export const preload = () => keepFiles(FILES);

const LESSON = [["gas", "🎓 Tahan tombol Gas 🔥 supaya mobil melaju."], ["turn", "🎓 Bagus! Coba belok dengan ◀ dan ▶."], ["cell", "🎓 Ambil tabung biru 🔋 di jalan."], ["turbo", "🎓 Sekarang tekan Turbo 🚀!"], ["lap", "🎓 Ikuti gapura sampai satu putaran penuh."]];
export class GameSession extends RaceSession {
  constructor(room) {
    const { options } = room.data, id = trackId(options), kit = room.io?.kit ?? myKit(); super(room, { game: "rakit", Scene: RakitScene, track: rakitTrack(id), params: { theme: TRACKS[id].theme, shade: 0.95, leanBy: 0.3, layout: LAYOUT, kit, onCar: (e) => this.lesson(e), onDrive: (inp, dt) => { if (inp.steer) this.lesson("turn", dt); } } });
    this.goal = room.plan?.free ? Infinity : goalOf(options); this.sprint = options.format === "sprint"; this.kitCode = kit; $("r3Gauge").hidden = false; $("r3Gauge").className = "turbo"; $("r3GaugeL").textContent = "🚀"; if (this.sprint) this.labels("Posisi", "Jalur"); if (room.plan?.free) this.labels("Mode", "Putaran"); else if (room.plan?.mode === "solo") this.labels("Terbaik", this.sprint ? "Jalur" : "Putaran"); this.step = room.plan?.sub === "latihan" ? 0 : -1; this.teach(); this.setupGhost();
  }
  /** Pada sprint, garis finis ditandai kuning di peta. */
  drawMap() { super.drawMap(); if (this.track.format !== "sprint") return; const s = (this.track.length * RAKIT.SPRINT) / RAKIT.GATES, a = this.track.at(s, 11), b = this.track.at(s, -11), c = this.map.cv.getContext("2d"); c.beginPath(); c.moveTo(this.map.X(a.x), this.map.Y(a.z)); c.lineTo(this.map.X(b.x), this.map.Y(b.z)); c.lineWidth = 9; c.strokeStyle = "#0d1b4c"; c.stroke(); c.lineWidth = 5; c.strokeStyle = "#ffd23f"; c.stroke(); }
  hint() { return this.step >= 0 ? null : this.assist === "penuh" ? "Berjalan sendiri. Tekan Turbo ya!" : "Tahan Gas saat hitungan selesai!"; }
  otherInfo(p, sc) { return { look: p.look, name: p.name, slot: sc.slot, color: colorOf(sc), part: cleanKit(sc.kit) }; }
  flags() { return (this.scene.finished ? 1 : 0) | (this.scene.boost ? 2 : 0); }
  ready(s, live) { super.ready(s, live); if (live.kit !== this.kitCode) this.report({ kit: this.kitCode }); }
  /** Rakitan pemain lain bisa tiba setelah mobilnya digambar. */
  onLive() { for (const [id, o] of this.scene?.others ?? []) { const k = this.live.scores?.[id]?.kit; if (k && !o.info.ghost && cleanKit(k) !== o.info.part) this.scene.removeOther(id); } }

  // ---- Bayangan dan rekaman
  setupGhost() { const { plan } = this.room; if (!plan || plan.free) return; this.rec = new Recorder(); if (!plan.ghost) return; this.ghost = ghostOf(plan.key) ?? (plan.sub === "bayangan" ? coach(this.opt) : null); this.room.ghost = this.ghost ? { ...this.ghost, mobil: kitName(this.ghost.kit) } : null; }
  extraFrame(dt, now) {
    super.extraFrame(); const t = this.clock(), s = this.scene; if (this.rec && !this.fin && t >= 0 && t < 900) this.rec.add(t, s.b); $("r3GaugeB").style.transform = `scaleX(${s.car.fuel})`; if (!this.ghost) return;
    if (!s.others.has("ghost")) s.addOther("ghost", { ghost: true, look: this.room.io.me.look, name: this.ghost.coach ? "👻 Pelatih" : "👻 Rekormu", slot: 7, color: "#ffffff", part: this.ghost.kit }); const p = ghostAt(this.ghost, t); s.setOther("ghost", p ?? s.others.get("ghost").s, !!p);
  }

  // ---- Latihan
  teach() { $("r3Info").textContent = this.step >= 0 ? LESSON[this.step]?.[1] ?? "🏆 Kamu siap balapan! Tekan ✕ bila sudah cukup." : this.room.plan?.sub === "bebas" ? "Jalan-jalan bebas. Tekan ✕ untuk kembali." : ""; }
  lesson(what, dt = 1) { const want = LESSON[this.step]?.[0]; if (this.step < 0 || want !== what) return; if (what === "turn" && (this.turned = (this.turned ?? 0) + dt) < 0.9) return; this.step++; if (this.step === 4) this.lessonLap = this.scene.pr.n; this.teach(); this.engine.audio.play("lap"); }

  gate(ev) {
    const s = this.scene, now = Math.round(this.now()), { n } = ev, G = RAKIT.GATES, end = n >= this.goal; let lap = this.mine?.lap; if (this.step === 4 && n >= this.lessonLap + G) this.lesson("lap");
    if (ev.lap || end) { const t = now - (this.lapAt ?? this.race.startAt); this.lapAt = now; this.lastLap = t; if (!this.bestLap || t < this.bestLap) this.bestLap = t; lap = lap ? Math.min(lap, this.bestLap) : this.bestLap; if (end) this.finish(now); else { this.msg(n / G === this.goal / G - 1 ? "Putaran terakhir!" : `Putaran ${n / G + 1}`, 1700, true); this.engine.audio.play("lap"); } } else this.engine.audio.play("coin", { gap: 100 });
    this.report({ n, s: Math.round(s.pr.s * 100) / 100, lap, fin: this.fin });
  }
  finish(now) {
    const alone = this.room.plan?.mode === "solo", ms = now - this.race.startAt; super.finish(now); if (alone) this.msg("Finis!", 3000, true); if (!this.room.plan) return;
    const { key } = this.room.plan, { record, old } = saveBest(key, { ms, lap: this.bestLap, kit: this.kitCode, at: Date.now() }); if (record && ms < 600e3) saveGhost(key, { p: this.rec.p, ms, kit: this.kitCode }); this.room.best = { record, old };
  }
  hud(now) {
    super.hud(now); const s = this.scene, n = s?.pr.n ?? 0; if (s) s.pull = 1; if (this.sprint) $("r3Lap").textContent = `${Math.min(100, Math.floor((100 * n) / this.goal))}%`;
    if (this.room.plan?.free) { $("r3Place").textContent = this.step >= 0 ? "Latihan" : "Bebas"; $("r3Lap").textContent = Math.floor(n / RAKIT.GATES) + 1; if (this.step === 0 && s?.b.v > 7) this.lesson("gas"); }
    if (this.room.plan?.mode !== "solo") return; $("r3Board").replaceChildren(); if (this.room.plan.free) return; const best = (this.wasBest ??= bestOf(this.room.plan.key) ?? {}); $("r3Place").textContent = best.ms ? clockText(best.ms, true) : "–"; if (this.ghost?.coach) $("r3Info").textContent = "👻 Kejar pelatihnya!";
  }
  ranking() { return super.ranking().map((r) => ({ ...r, komputer: isBot(r.id) })); }
}
