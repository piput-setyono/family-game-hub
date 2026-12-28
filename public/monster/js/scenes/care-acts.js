// Aktivitas perawatan di pulau: makan, tidur, mandi, dan lempar-tangkap bola. Nilainya dihitung systems/care.js lewat onAct.
import { Mesh, MeshLambertMaterial, SphereGeometry } from "../../../vendor/three.js";
import { wrapAngle } from "../../../js/core/arcade-physics.js";
import { AREAS } from "../data/island.js";

/** Titik di sebuah area: u ke samping, w ke arah alun-alun. Arah hadap a dihitung dari area. */
const at = (id, u, w, turn = 0) => { const s = AREAS.find((x) => x.id === id), c = Math.cos(s.a), n = Math.sin(s.a); return { x: s.x + u * c + w * n, z: s.z - u * n + w * c, a: wrapAngle(s.a + turn) }; };
export const SPOTS = { feed: at("makan", 0.75, 2.15, Math.PI), rest: at("rumah", 1.35, 2.5, 0.35), bath: at("hias", 2.4, 0.95) };

export class CareActs {
  /** onAct(kind, data): satu bagian aktivitas selesai. onChange(kind|null): aktivitas mulai atau berhenti. */
  constructor(scene, { onAct, onChange }) { this.s = scene; this.onAct = onAct; this.onChange = onChange; this.kind = null; this.ball = new Mesh(new SphereGeometry(0.17, 14, 10), new MeshLambertMaterial({ color: 0xff5a4d })); this.ball.visible = false; this.ball.castShadow = true; scene.root.add(this.ball); }
  get still() { return this.kind && this.kind !== "play"; }
  start(kind, data = {}) {
    if (this.kind) this.stop(); this.kind = kind; this.data = data; this.t = 0; this.there = false; this.trip = 0;
    if (kind === "play") { const b = this.s.b, a = Math.atan2(-b.x, -b.z) + (Math.random() - 0.5) * 1.1, d = 6 + Math.random() * 2; this.from = { x: b.x + Math.sin(a) * 0.4, y: b.y + 1, z: b.z + Math.cos(a) * 0.4 }; this.to = { x: b.x + Math.sin(a) * d, z: b.z + Math.cos(a) * d }; this.phase = "fly"; this.ball.visible = true; b.a = a; this.s.e.audio.play("whoosh"); }
    else { const p = SPOTS[kind]; this.s.e.cameras.set("iso", { dist: 4.7, high: 2.1, look: 0.3, fov: 46, move: 6, yaw: p.a + (kind === "feed" ? 1.75 : 0.65) + Math.PI }); this.s.me.root.visible = true; }
    this.onChange(kind);
  }
  stop() { if (!this.kind) return; const still = this.still; this.kind = null; this.ball.visible = false; this.s.pals.main?.view.play("idle"); if (still) this.s.setView(this.s.view); this.onChange(null); }
  /** Titik tengah kamera selama aktivitas di tempat. */
  focus() { const f = this.still && this.s.pals.main?.f.b; return f ? { x: f.x, y: f.y, z: f.z, a: 0 } : null; }
  mood() { return !this.kind || !this.there ? null : { feed: "eat", rest: "sleep", bath: "happy" }[this.kind] ?? null; }
  step(dt, p, push) {
    this.trip += dt; if (this.kind === "play") return this.fetch(dt, p); if (push) return this.stop();
    const q = SPOTS[this.kind]; this.there = p.f.toward(q.x, q.z, dt, { gap: this.there ? 0.6 : 0.3, face: q.a, warp: 30 }); if (!this.there && this.trip > 7 && !this.t) { Object.assign(p.f.b, { x: q.x, z: q.z }); this.there = true; } if (!this.there) return; this.t += dt;
    if (this.kind === "feed" && this.t > 2.4) { const d = this.data; this.stop(); this.onAct("feed", d); }
    if (this.kind === "rest" && this.t >= 1) { this.t -= 1; this.onAct("rest"); }
  }
  /** Mandi: setiap gosokan jari di layar menambah busa. */
  scrub(n = 1) { if (this.kind !== "bath" || !this.there) return; const b = this.s.pals.main.f.b; for (let i = 0; i < n; i++) { this.s.sparks.burst(b.x + (Math.random() - 0.5) * 0.6, b.y + 0.5 + Math.random() * 0.6, b.z + (Math.random() - 0.5) * 0.6, 5, ["#ffffff", "#bfeeff", "#8fe3ff"], 1.6); this.onAct("bath"); } }
  fetch(dt, p) {
    const S = this.s, f = p.f.b, ball = this.ball.position; this.t += dt; if (this.trip > 14 || Math.hypot(S.b.x - this.from.x, S.b.z - this.from.z) > 9) return this.stop();
    if (this.phase === "fly") { const k = Math.min(1, this.t / 0.95), g = S.world.ground(this.to.x, this.to.z).y + 0.17; ball.set(this.from.x + (this.to.x - this.from.x) * k, this.from.y + (g - this.from.y) * k + Math.sin(k * Math.PI) * 2.3, this.from.z + (this.to.z - this.from.z) * k); if (k === 1) { this.phase = "chase"; S.e.audio.play("land"); } if (this.t > 0.35) p.f.toward(this.to.x, this.to.z, dt, { gap: 0.5 }); else p.f.toward(f.x, f.z, dt); return; }
    if (this.phase === "chase") { if (p.f.toward(this.to.x, this.to.z, dt, { gap: 0.55 }) || this.trip > 7) { this.phase = "back"; S.e.audio.play("tap"); } return; }
    const near = p.f.toward(S.b.x, S.b.z, dt, { gap: 1.15 }); ball.set(f.x + Math.sin(f.a) * 0.62, f.y + 0.62, f.z + Math.cos(f.a) * 0.62); if (near) { this.stop(); this.onAct("play"); }
  }
  destroy() { this.ball.geometry.dispose(); this.ball.material.dispose(); }
}
