// Aktivitas perawatan di pulau: makan, tidur, mandi, dan lempar-tangkap bola. Nilainya dihitung systems/care.js lewat onAct.
import { InstancedMesh, Mesh, MeshLambertMaterial, SphereGeometry } from "../../../vendor/three.js";
import { wrapAngle } from "../../../js/core/arcade-physics.js";
import { setInstance } from "../../../js/core/scenery.js";
import { FOAM } from "../data/care.js";
import { Bath } from "../systems/bath.js";
import { AREAS, TOILET } from "../data/island.js";

/** Titik di sebuah area: u ke samping, w ke arah alun-alun. Arah hadap a dihitung dari area. */
const at = (id, u, w, turn = 0) => { const s = AREAS.find((x) => x.id === id), c = Math.cos(s.a), n = Math.sin(s.a); return { x: s.x + u * c + w * n, z: s.z - u * n + w * c, a: wrapAngle(s.a + turn) }; };
export const SPOTS = { feed: at("makan", 0.75, 2.15, Math.PI), rest: at("rumah", 1.35, 2.5, 0.35), bath: at("hias", 2.4, 0.95), cure: at("rumah", 1.35, 2.5, 0.35), toilet: { x: TOILET.x, z: TOILET.z, a: TOILET.a } };

/** Titik sabun dipilih dari kulit model yang menghadap kamera, berjauhan satu sama lain. */
const CUB = 1.42, EYE = [Math.sin(0.65) * 0.92, 0.38, Math.cos(0.65) * 0.92];
function foamOn(view) {
  const { p, n, height } = view.skin(); const seen = p.filter((q, i) => n[i][0] * EYE[0] + n[i][1] * EYE[1] + n[i][2] * EYE[2] > 0.35 && q[1] > height * 0.1 && q[1] < height * 0.86), out = [seen.reduce((a, b) => (b[1] > a[1] ? b : a))], gap = seen.map(() => Infinity);
  while (out.length < FOAM) { const last = out.at(-1); let best = 0; seen.forEach((q, i) => { gap[i] = Math.min(gap[i], Math.hypot(q[0] - last[0], q[1] - last[1], q[2] - last[2])); if (gap[i] > gap[best]) best = i; }); out.push(seen[best]); } return out;
}
export class CareActs {
  /** onAct(kind, data): satu bagian aktivitas selesai. onChange(kind|null): aktivitas mulai atau berhenti. */
  constructor(scene, { onAct, onChange }) { this.s = scene; this.onAct = onAct; this.onChange = onChange; this.kind = null; this.ball = new Mesh(new SphereGeometry(0.17, 14, 10), new MeshLambertMaterial({ color: 0xff5a4d })); this.bubble = new SphereGeometry(1, 9, 7); this.white = new MeshLambertMaterial({ color: 0xffffff, emissive: 0x8fa9b8 }); this.ball.visible = false; this.ball.castShadow = true; scene.root.add(this.ball); }
  get still() { return this.kind && this.kind !== "play" && !this.away; }
  /** Hewan tidur sendiri di rumahnya sementara pemain berjalan-jalan. */
  leave() { this.away = true; this.s.setView(this.s.view); this.onChange(this.kind); }
  start(kind, data = {}) {
    if (this.kind) this.stop(); this.away = false; this.kind = kind; this.data = data; this.t = 0; this.there = false; this.trip = 0;
    if (kind === "play") { const b = this.s.b, a = Math.atan2(-b.x, -b.z) + (Math.random() - 0.5) * 1.1, d = 6 + Math.random() * 2; this.from = { x: b.x + Math.sin(a) * 0.4, y: b.y + 1, z: b.z + Math.cos(a) * 0.4 }; this.to = { x: b.x + Math.sin(a) * d, z: b.z + Math.cos(a) * d }; this.phase = "fly"; this.ball.visible = true; b.a = a; this.s.e.audio.play("whoosh"); }
    else { const p = SPOTS[kind], big = Math.max(1, this.s.pals.main.view.skin().height / CUB); this.s.e.cameras.set("iso", { ...(kind === "bath" ? { dist: 2.75 * big, high: 1.25 * big, look: 0.5 * big } : { dist: 4.7 * big, high: 2.1, look: 0.3 * big }), fov: 46, move: 6, yaw: p.a + (kind === "feed" ? 1.75 : 0.65) + Math.PI }); this.s.me.root.visible = true; }
    this.onChange(kind);
  }
  stop() { if (!this.kind) return; this.pushed = null; this.s.pals.main?.view.root.scale.setScalar(1); this.quilt?.removeFromParent(); const still = this.still, washed = this.bath?.total ?? 0; this.kind = null; this.away = false; this.rinseOff(); this.ball.visible = false; this.s.pals.main?.view.play("idle"); if (still) this.s.setView(this.s.view); this.onChange(null); if (washed > 0.05) this.onAct("bath", { part: washed }); }
  /** Titik tengah kamera selama aktivitas di tempat. */
  focus() { const f = this.still && this.s.pals.main?.f.b; return f ? { x: f.x, y: f.y, z: f.z, a: 0 } : null; }
  mood() { return !this.kind || !this.there ? null : { feed: "eat", rest: "sleep", cure: "sleep" }[this.kind] ?? null; }
  step(dt, p, push) {
    this.trip += dt; if (this.kind === "play") return this.fetch(dt, p); if (push && this.kind === "rest") { if (!this.away) this.leave(); } else if (push) return this.stop();
    const q = SPOTS[this.kind]; this.there = p.f.toward(q.x, q.z, dt, { gap: this.there ? 0.6 : 0.3, face: q.a, warp: 30 }); if (!this.there && this.trip > 7 && !this.t) { Object.assign(p.f.b, { x: q.x, z: q.z }); this.there = true; } if (!this.there) return; this.t += dt; if (this.kind === "bath") { if (!this.bath) { this.lather(); this.onChange("bath"); } this.wiggle = Math.max(0, (this.wiggle ?? 0) - dt); p.view.root.rotation.z = Math.sin(this.t * 34) * this.wiggle * 0.22; }
    if (this.kind === "feed" && this.t > 2.4) { const d = this.data; this.stop(); this.onAct("feed", d); }
    if (this.kind === "toilet") { const k = Math.min(1, this.t / 0.4) * (this.t > 2.6 ? Math.max(0, 1 - (this.t - 2.6) * 4) : 1); p.view.root.scale.set(1 + k * 0.05, 1 - k * 0.13 + Math.sin(this.t * 30) * 0.012 * k, 1 + k * 0.05); if (this.t > 1.2 && !this.pushed) { this.pushed = true; this.s.e.audio.play("tap"); } if (this.t > 2.6 && this.pushed !== 2) { this.pushed = 2; this.s.e.audio.play("land"); this.s.sparks.burst(q.x, 0.4, q.z, 10, ["#c79a63", "#ffffff"], 1.6); } if (this.t > 3.3) { this.stop(); this.onAct("toilet"); } }
    if (this.kind === "rest" && this.t >= 1) { this.t -= 1; this.onAct("rest"); }
  }
  /** Selimut hangat untuk hewan yang sakit. */
  cover() { const v = this.s.pals.main.view, b = v.skin(); this.quilt ??= new Mesh(this.bubble, new MeshLambertMaterial({ color: 0xff8fb0 })); this.quilt.scale.set(0.46, b.height * 0.27, 0.62); this.quilt.position.set(0, b.height * 0.16, -0.22); v.root.add(this.quilt); }
  // ---- Mandi: busa menempel di bagian badan yang digosok, lalu hilang saat dibilas ----
  lather() {
    const view = this.s.pals.main.view; this.spots = foamOn(view); this.bath = new Bath(FOAM); this.suds = new InstancedMesh(this.bubble, this.white, FOAM * 3); this.suds.frustumCulled = false; view.root.add(this.suds); this.drawFoam();
  }
  rinseOff() { this.suds?.removeFromParent(); this.suds?.dispose(); this.suds = this.bath = null; }
  drawFoam() { this.spots.forEach(([x, y, z], i) => { const v = this.bath.foam[i], k = v ? 0.35 + v * 0.65 : 0; for (let n = 0; n < 3; n++) { const a = i * 1.9 + n * 2.1; setInstance(this.suds, i * 3 + n, { x: x + Math.sin(a) * 0.075 * n * k, y: y + Math.cos(a) * 0.06 * n * k, z: z + Math.cos(a * 1.3) * 0.06 * n * k, s: [0.125, 0.09, 0.075][n] * k }); } }); this.suds.instanceMatrix.needsUpdate = true; }
  /** Gerakan jari sejauh dist piksel di titik `at`. Hasil: { hit, phase, part, changed } atau null bila tidak mengenai badan. */
  scrub(at, dist) {
    if (this.kind !== "bath" || !this.there || !this.bath) return null; const S = this.s, root = S.pals.main.view.root, v = (this.v3 ??= S.e.cameras.camera.position.clone()), world = this.spots.map((p) => { v.set(...p); root.localToWorld(v); return [v.x, v.y, v.z]; }), spots = world.map((w) => S.screen(...w)), radius = Math.max(40, S.e.renderer.height * 0.1);
    const soap = this.bath.phase === "sabun", r = this.bath.rub(at, dist, spots, radius); if (!r.hit.length && !r.changed) return null; this.drawFoam(); this.wiggle = 0.22;
    if ((this.froth = (this.froth ?? 0) + dist) > 26) { this.froth = 0; const w = world[r.hit[0] ?? 0]; S.sparks.burst(w[0], w[1], w[2], soap ? 3 : 5, soap ? ["#ffffff", "#e6f8ff"] : ["#8fe3ff", "#45b9e6", "#ffffff"], soap ? 1.1 : 2); }
    const out = { phase: this.bath.phase, part: this.bath.part, changed: r.changed }; if (r.changed === "selesai") { this.stop(); } return out;
  }
  fetch(dt, p) {
    const S = this.s, f = p.f.b, ball = this.ball.position; this.t += dt; if (this.trip > 14 || Math.hypot(S.b.x - this.from.x, S.b.z - this.from.z) > 9) return this.stop();
    if (this.phase === "fly") { const k = Math.min(1, this.t / 0.95), g = S.world.ground(this.to.x, this.to.z).y + 0.17; ball.set(this.from.x + (this.to.x - this.from.x) * k, this.from.y + (g - this.from.y) * k + Math.sin(k * Math.PI) * 2.3, this.from.z + (this.to.z - this.from.z) * k); if (k === 1) { this.phase = "chase"; S.e.audio.play("land"); } if (this.t > 0.35) p.f.toward(this.to.x, this.to.z, dt, { gap: 0.5 }); else p.f.toward(f.x, f.z, dt); return; }
    if (this.phase === "chase") { if (p.f.toward(this.to.x, this.to.z, dt, { gap: 0.55 }) || this.trip > 7) { this.phase = "back"; S.e.audio.play("tap"); } return; }
    const near = p.f.toward(S.b.x, S.b.z, dt, { gap: 1.15 }); ball.set(f.x + Math.sin(f.a) * 0.62, f.y + 0.62, f.z + Math.cos(f.a) * 0.62); if (near) { this.stop(); this.onAct("play"); }
  }
  destroy() { this.rinseOff(); this.quilt?.material.dispose(); this.bubble.dispose(); this.white.dispose(); this.ball.geometry.dispose(); this.ball.material.dispose(); }
}
