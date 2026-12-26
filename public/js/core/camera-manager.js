// Satu kamera, empat gaya: chase (kendaraan), follow (karakter/pesawat), iso (arena), orbit (pajangan).
// Arah hadap `a`: depan = (sin a, cos a), sama dengan rotation.y model.
import { PerspectiveCamera } from "../../vendor/three.js";

export const CAMERAS = {
  chase:  { dist: 5.2, high: 2.5, look: 1.0, ahead: 2.6, turn: 5.5, move: 11, fov: 62, speedFov: 0.55 },
  follow: { dist: 5.4, high: 2.9, look: 1.15, ahead: 0.6, turn: 2.2, move: 9, fov: 58, speedFov: 0 },
  iso:    { dist: 13,  high: 13,  look: 0.6, ahead: 0, turn: 0, move: 7, fov: 40, speedFov: 0, yaw: Math.PI * 0.75 },
  orbit:  { dist: 3.1, high: 1.35, look: 0.86, ahead: 0, turn: 0, move: 12, fov: 42, speedFov: 0, swing: 0.95 },
};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (k, dt) => 1 - Math.exp(-k * dt);

export class CameraManager {
  constructor() { this.camera = new PerspectiveCamera(60, 1, 0.1, 200); this.yaw = 0; this.offset = 0; this.pos = { x: 0, y: 0, z: 0 }; this.shakeT = 0; this.set("follow"); }
  /** over: ubah sebagian angka, misalnya { dist: 9 } untuk pesawat. */
  set(mode, over = {}) { this.mode = mode; this.spec = { ...CAMERAS[mode], ...over }; this.fresh = true; this.offset = 0; this.t = 0; this.shift(); if (this.spec.yaw !== undefined) this.yaw = this.spec.yaw; }
  resize(w, h, far) { this.aspect = w / h; this.camera.aspect = this.aspect; if (far) this.camera.far = far; this.camera.updateProjectionMatrix(); }
  /** Menggeser gambar (pecahan layar) agar sasaran tidak tertutup panel. */
  shift(x = 0, y = 0) { this.sx = x; this.sy = y; if (x || y) this.camera.setViewOffset(1000, 1000, x * 1000, y * 1000, 1000, 1000); else this.camera.clearViewOffset(); if (this.aspect) { this.camera.aspect = this.aspect; this.camera.updateProjectionMatrix(); } }
  shake(power = 0.25) { this.shakeT = Math.max(this.shakeT, power); }
  /** Geser jari di area kosong memutar kamera; kembali sendiri saat pemain bergerak. */
  drag(dx) { this.offset = wrap(this.offset - dx * 0.006); }
  /** t: { x, y, z, a, v } posisi sasaran; ground(x, z): tinggi tanah supaya kamera tidak menembusnya. */
  update(t, dt, ground) {
    const s = this.spec, snap = this.fresh; this.fresh = false;
    this.t += dt; if (s.swing) this.yaw = t.a + Math.PI + Math.sin(this.t * 0.6) * s.swing; // berayun di depan wajah
    else if (s.turn) { if (snap) this.yaw = t.a; this.yaw = wrap(this.yaw + wrap(t.a - this.yaw) * ease(s.turn * Math.min(1, 0.15 + Math.abs(t.v ?? 0) / 5), dt)); if (Math.abs(t.v ?? 0) > 1) this.offset *= 1 - ease(1.4, dt); }
    // Layar tegak lebih sempit, jadi kamera sedikit mundur agar sekitar pemain tetap terlihat.
    const wide = this.aspect < 1 ? 1.28 : 1, k = snap ? 1 : ease(s.move, dt), yaw = this.yaw + this.offset, fx = Math.sin(yaw), fz = Math.cos(yaw), p = this.pos;
    const flat = s.yaw !== undefined ? 1 : 0; // iso memandang dari sudut tetap
    p.x += (t.x - p.x) * k; p.z += (t.z - p.z) * k; p.y += (t.y - p.y) * (snap ? 1 : ease(s.move * 0.7, dt));
    const c = this.camera, d = s.dist * wide; let y = p.y + s.high * wide;
    const cx = p.x - fx * d, cz = p.z - fz * d; if (ground) y = Math.max(y, ground(cx, cz) + 0.7);
    this.shakeT = Math.max(0, this.shakeT - dt); const q = this.shakeT * 0.5, r = () => (Math.random() - 0.5) * q;
    c.position.set(cx + r(), y + r(), cz + r()); c.lookAt(p.x + (flat ? 0 : fx * s.ahead), p.y + s.look, p.z + (flat ? 0 : fz * s.ahead));
    const fov = (s.fov + Math.min(14, Math.abs(t.v ?? 0) * s.speedFov)) * (this.aspect < 1 ? 1.12 : 1);
    if (Math.abs(fov - c.fov) > 0.05) { c.fov += (fov - c.fov) * (snap ? 1 : ease(4, dt)); c.updateProjectionMatrix(); }
  }
  /** Arah joystick di layar menjadi arah di dunia. */
  toWorld(x, y) { const a = this.yaw + this.offset, s = Math.sin(a), c = Math.cos(a); return { x: y * s - x * c, z: y * c + x * s }; }
}
