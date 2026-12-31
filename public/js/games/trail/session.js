// Motocross 3D: balap tanah empat jalur dengan gundukan, turbo, dan suhu mesin; dilihat dari samping.
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshLambertMaterial } from "../../../vendor/three.js";
import { $ } from "../../ui/dom.js";
import { AssetManager } from "../../core/asset-manager.js";
import { CHARACTER_FILE } from "../../core/character.js";
import { paletteMaterial } from "../../core/palette.js";
import { Rider } from "../../core/rider.js";
import { instances } from "../../core/scenery.js";
import { TRACK_FILES, TrackWorld } from "../../core/track-world.js";
import { MatchScene } from "../common/match-scene.js";
import { RaceSession } from "../common/race-session.js";
import { preloadFiles } from "../common/session3d.js";
import { crowd } from "../common/crowd.js";
import { MOTO, advance, newProgress } from "../../shared/moto.js";
import { prefs } from "../../core/prefs.js";
import { raceLayout, steerNow } from "../common/race-layout.js";
import { RIDES, rideOf } from "../../shared/rides.js";
import { TRAIL, TRAIL_TRACKS, groundAt, newRider, stepTrail, trailCourse, trailSpec, trailStart, trailTrack } from "../../shared/trail.js";

const STADIUM = "environment/stadion.glb", FILES = [CHARACTER_FILE, RIDES.trail.file, ...TRACK_FILES, STADIUM], TURN = Math.PI / 2 * 0.74;
const SAY = { hot: "🌡️ Mesin kepanasan!", fall: "Ups, jatuh!", perfect: "✨ Mendarat mulus!", cool: "❄️ Mesin dingin", mud: "Lumpur!" }, SOUND = { jump: "jump", land: "land", perfect: "boost", fall: "hit", hot: "slide", cool: "gem", mud: "slide", lane: "tap" };

class TrailScene extends MatchScene {
  constructor(engine, p) { super(engine, p); this.pull = 1; this.gasAuto = true; }
  async load(progress) {
    const g = await this.e.assets.loadAll(FILES, progress), { track, slot } = this.p; this.track = track; this.C = trailCourse(this.p.id, this.p.level); this.spec = trailSpec(this.p.ride); this.kit = { vehicle: g[FILES[1]], character: g[FILES[0]], seat: -0.5, wheel: 0.33 };
    this.world = { ground: (x, z) => { const q = track.nearMain(x, z); return { y: groundAt(this.C, q.s, Math.max(0, Math.min(3, Math.round((3.3 - q.d) / TRAIL.LANE)))) }; } }; const sets = Object.fromEntries(TRACK_FILES.map((f) => [f, g[f]])); this.view = new TrackWorld(this.root, track, this.p.theme, sets, MOTO.GATES, this.e.perf.spec); this.course();
    // Tribun penonton di sisi luar, sepanjang garis mulai.
    const geo = (n) => AssetManager.geometry(g[STADIUM], n), mat = paletteMaterial({ stone: "#c9d2e8", pants: "#3f62d9", accent: "#ffd23f" }); this.own({ destroy: () => { mat.map.dispose(); mat.dispose(); } }); const seats = [-20, -9.8, 0.4, 10.6, 20.8].map((s) => { const p = track.at(s, track.limit + 4.5); return { x: p.x, y: 0, z: p.z, a: p.a - Math.PI / 2 }; }); this.add(instances(geo("tribun"), mat, seats, { cast: true })); this.crowd = crowd(this, geo("penonton"), seats);
    this.me = new Rider(this.kit, { ...this.p, part: rideOf("trail", this.p.ride).part, tag: false }); this.root.add(this.me.root); this.setupFx(20); const q = trailStart(track, slot); this.b = newRider(q.s, q.lane); this.pr = newProgress(q.s); this.sync(); this.prev = { ...this.b }; this.spin = 0;
    this.quality(this.e.perf.spec); this.relayout(); this.e.cameras.set("orbit", { dist: 5.4, high: 1.9, look: 1 }); this.intro = true; this.yaw = this.b.a + TURN;
  }
  /** Gundukan, lumpur, dan pendingin mengikuti lengkung lintasan; satu mesh. */
  course() {
    const pos = [], col = [], c = new Color(), t = this.track, quad = (a, b, d, e, hex) => { c.set(hex); for (const v of [a, b, d, a, d, e]) { pos.push(...v); col.push(c.r, c.g, c.b); } }, at = (s, d, y) => { const p = t.at(s, d); return [p.x, y, p.z]; };
    for (const f of this.C.list) {
      const dl = TRAIL.HALF - TRAIL.LANE * f.from, dr = TRAIL.HALF - TRAIL.LANE * (f.to + 1); if (!f.pts) { for (let i = 0; i < f.len; i++) quad(at(f.s + i, dl - 0.12, 0.06), at(f.s + i, dr + 0.12, 0.06), at(f.s + i + 1, dr + 0.12, 0.06), at(f.s + i + 1, dl - 0.12, 0.06), f.type === "lumpur" ? (i % 2 ? "#7a4a2f" : "#6c3f28") : i % 2 ? "#ffffff" : "#2fd3e6"); continue; }
      for (let i = 1; i < f.pts.length; i++) { const [a, h] = f.pts[i - 1], [b, k] = f.pts[i], n = Math.max(1, Math.round((b - a) / 1.3)), hex = k > h ? "#f2a765" : k < h ? "#b9683c" : h > 0 ? "#ffd9a0" : "#d98a55"; for (let j = 0; j < n; j++) { const s0 = f.s + a + ((b - a) * j) / n, s1 = f.s + a + ((b - a) * (j + 1)) / n, y0 = h + ((k - h) * j) / n + 0.05, y1 = h + ((k - h) * (j + 1)) / n + 0.05; quad(at(s0, dl, y0), at(s0, dr, y0), at(s1, dr, y1), at(s1, dl, y1), hex); for (const d of [dl, dr]) quad(at(s0, d, 0), at(s1, d, 0), at(s1, d, y1), at(s0, d, y0), "#8f4d2d"); if (k > h && j === n - 1) quad(at(s1 - 0.35, dl, y1 - 0.02), at(s1 - 0.35, dr, y1 - 0.02), at(s1, dr, y1 + 0.02), at(s1, dl, y1 + 0.02), "#ffffff"); } }
    }
    for (let s = 0; s < t.length; s += 5) for (const d of [TRAIL.LANE, -TRAIL.LANE]) { const y = 0.045; quad(at(s, d + 0.06, y), at(s, d - 0.06, y), at(s + 2, d - 0.06, y), at(s + 2, d + 0.06, y), "#fff3dc"); }
    const G = this.own(new BufferGeometry()); G.setAttribute("position", new Float32BufferAttribute(pos, 3)); G.setAttribute("color", new Float32BufferAttribute(col, 3)); G.computeVertexNormals(); const m = new Mesh(G, this.own(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }))); m.receiveShadow = true; this.root.add(m);
  }
  /** Dilihat dari belakang, pindah jalur ke atas berarti ke kiri. */
  relayout() { const side = this.e.cameras.view === "bawaan" || !this.e.cameras.view, L = raceLayout("trail"); this.e.input.setLayout({ ...L, buttons: L.buttons.map((b) => (side || !["up", "down"].includes(b.id) ? (side || b.id !== "gas" ? b : { ...b, keys: ["KeyE"] }) : { ...b, label: b.id === "up" ? "Kiri" : "Kanan", icon: b.id === "up" ? "◀" : "▶", keys: [...b.keys, ...(b.id === "up" ? ["ArrowLeft", "KeyA"] : ["ArrowRight", "KeyD"])] })) }); }
  makeBody(info) { return new Rider(this.kit, info); }
  sync() { const p = this.track.at(this.b.s, this.b.d); this.b.x = p.x; this.b.z = p.z; this.b.a = p.a; }
  restore(pos, live) { const q = this.track.near(pos.x, pos.z); this.b = newRider(q.s, Math.max(0, Math.min(3, Math.round((3.3 - q.d) / TRAIL.LANE)))); this.pr = { ...newProgress(q.s), n: live.n ?? 0 }; this.sync(); this.prev = { ...this.b }; }
  quality(q) { this.e.cameras.resize(this.e.renderer.width, this.e.renderer.height, q.far * 1.5); this.view.quality(q); this.shadowsAll(q.shadows); }
  begin() { if (!this.intro) return; this.intro = false; this.e.cameras.set("iso", { dist: 14.5, high: 7.2, look: 1.1, move: 10, fov: 44, yaw: this.yaw }); this.e.audio.engine(true); }
  step(dt) {
    const { input, audio, cameras } = this.e, b = this.b, go = this.running && !this.finished; this.prev = { s: b.s, d: b.d, y: b.y, pitch: b.pitch }; this.time += dt; this.spin = Math.max(0, this.spin - dt); let up = input.take("up"), down = input.take("down"); if (steerNow() === "gyro") { const t = input.steer(); if (Math.abs(t) < 0.22) this.armed = true; else if (this.armed && b.onGround && Math.abs(t) > 0.42) { this.armed = false; if (t < 0) up = true; else down = true; } } /* satu kemiringan = satu pindah jalur; tegakkan dulu untuk pindah lagi */ const turbo = input.held("turbo");
    stepTrail(b, { gas: this.running && (this.finished ? b.v < 6 : this.gasAuto || input.held("gas")), turbo: go && turbo, up: go && up, down: go && down, nose: (input.held("up") ? 1 : 0) - (input.held("down") ? 1 : 0) || -input.steer() }, this.C, dt, this.spec, this.pull); this.sync();
    if (go) for (const o of this.live()) { if (Math.hypot(o.s.x - b.x, o.s.z - b.z) > 1.7 || Math.abs(o.s.y - b.y) > 1) continue; const q = this.track.nearMain(o.s.x, o.s.z), ds = ((q.s - b.s) % this.track.length + this.track.length * 1.5) % this.track.length - this.track.length / 2; if (ds > 0 && Math.abs(q.d - b.d) < 0.9) { b.v = Math.min(b.v, Math.max(4, o.s.v - 0.5)); audio.play("tap", { gap: 600 }); } }
    for (const ev of b.ev) { if (SOUND[ev]) audio.play(SOUND[ev], { gap: 160 }); if (SAY[ev] && go) this.p.onEvent(SAY[ev], ev === "hot" ? 2200 : 900); if (ev === "fall") { this.spin = TRAIL.FALL_S; cameras.shake(0.4); } if (["land", "perfect", "fall"].includes(ev)) this.sparks.burst(b.x, b.y + 0.2, b.z, ev === "land" ? 7 : 16, ev === "perfect" ? ["#ffd23f", "#ffffff"] : ["#e0935a", "#ffd9a8"], 2.6); }
    if (!go) return; const ev = advance(this.track, this.pr, ((b.s % this.track.length) + this.track.length) % this.track.length); if (ev) this.p.onGate(ev);
  }
  frame(alpha, dt) {
    const p = this.prev, b = this.b, L = (k) => p[k] + (b[k] - p[k]) * alpha, w = this.track.at(L("s"), L("d")), me = { x: w.x, y: L("y"), z: w.z, a: w.a, v: b.v, pitch: -L("pitch") + (this.spin ? -(1 - this.spin / TRAIL.FALL_S) * Math.PI * 2 : 0), lean: 0, steer: 0 }, { audio, cameras } = this.e; this.me.cheer(this.finished && b.v < 8); this.me.place(me, dt); this.me.root.position.y += this.spin ? 0.5 : 0; audio.setEngine(b.v * 14 + (this.e.input.held("turbo") ? 60 : 0), this.running); this.p.onFrame?.(dt);
    this.blobs.begin(); this.shadeAt(me, 0.62); this.drawOthers(dt, (s) => this.shadeAt(s, 0.62), 3, 7); this.blobs.end(); if ((this.e.input.held("turbo") && b.v > 12 || b.hot) && Math.random() < dt * 30) this.sparks.burst(me.x - Math.sin(me.a), me.y + 0.5, me.z - Math.cos(me.a), 1, b.hot ? ["#8a90a8", "#c4c9da"] : ["#ffd23f", "#ff6f5e"], 1.4);
    this.crowd(this.time); this.sparks.update(dt); this.view.frame(this.time, dt, (this.pr.n + 1) % MOTO.GATES, me);
    if (this.intro) return cameras.update(me, dt); const look = this.track.at(L("s") + 6.5, 0), want = look.a + TURN; this.yaw += Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)) * Math.min(1, dt * 4); cameras.yaw = this.yaw; cameras.update({ x: look.x, y: me.y * 0.35, z: look.z, a: 0, v: 0 }, dt);
  }
}
export const preload = () => preloadFiles(FILES);
export class GameSession extends RaceSession {
  constructor(room) {
    const o = room.data.options; super(room, { game: "trail", Scene: TrailScene, track: trailTrack(o.track), params: { id: o.track, level: o.level, theme: TRAIL_TRACKS[o.track].theme } }); $("r3Gauge").hidden = false; $("r3GaugeL").textContent = "🌡️ Suhu";
    $("r3Assist").onclick = () => { prefs.setGas(prefs.gas === "auto" ? "manual" : "auto"); this.paintAssist(); this.engine?.audio.play("tap"); };
  }
  paintAssist(on = prefs.gas === "auto") { this.auto = on; if (this.scene) this.scene.gasAuto = on; $("r3Assist").textContent = on ? "Gas otomatis" : "Gas manual"; }
  ready(s, live) { super.ready(s, live); s.gasAuto = this.auto; }
  hint() { return "Pindah jalur untuk menghindari lumpur. Turbo jangan sampai kepanasan!"; }
  extraFrame() { const t = this.scene.b.temp, hot = this.scene.b.hot; $("r3GaugeB").style.transform = `scaleX(${hot ? 1 : t})`; $("r3Gauge").classList.toggle("hot", hot > 0 || t > 0.75); }
}
