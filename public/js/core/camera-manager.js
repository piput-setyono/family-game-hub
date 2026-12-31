// Satu kamera, empat gaya: chase (kendaraan), follow (karakter/pesawat), iso (arena), orbit (pajangan).
// Arah hadap `a`: depan = (sin a, cos a), sama dengan rotation.y model.
import { PerspectiveCamera } from "../../vendor/three.js";

export const CAMERAS = {
  chase:  { dist: 5.2, high: 2.5, look: 1.0, ahead: 2.6, turn: 5.5, move: 11, fov: 62, speedFov: 0.55 },
  follow: { dist: 5.4, high: 2.9, look: 1.15, ahead: 0.6, turn: 2.2, move: 9, fov: 58, speedFov: 0 },
  iso:    { dist: 13,  high: 13,  look: 0.6, ahead: 0, turn: 0, move: 7, fov: 40, speedFov: 0, yaw: Math.PI * 0.75 },
  orbit:  { dist: 3.1, high: 1.35, look: 0.86, ahead: 0, turn: 0, move: 12, fov: 42, speedFov: 0, swing: 0.95 },
};
/** Kamera pilihan pemain. eye: tinggi mata; top: tinggi kamera dari udara; ride: kendaraan tetap terlihat, hanya pengendaranya disembunyikan. */
const EYES = { moto: { eye: 1.62, top: 21, ride: true, back: 0.42, down: 1.25 }, trail: { eye: 1.62, top: 21, ride: true, back: 0.42, down: 1.25 }, traffic: { eye: 1.62, top: 24, ride: true, straight: true }, superkart: { eye: 1.3, top: 21, ride: true }, rakit: { eye: 1.42, top: 21, ride: true }, sky: { eye: 1.35, top: 26, ride: true }, hamster: { eye: 1.55, top: 17 }, olahraga: { eye: 1.5, top: 21 } }, FOOT = { eye: 1.45, top: 16 };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (k, dt) => 1 - Math.exp(-k * dt);

export class CameraManager {
  constructor() { this.camera = new PerspectiveCamera(60, 1, 0.1, 200); this.yaw = 0; this.offset = 0; this.pos = { x: 0, y: 0, z: 0 }; this.shakeT = 0; this.set("follow"); }
  /** over: ubah sebagian angka, misalnya { dist: 9 } untuk pesawat. */
  set(mode, over = {}) { this.mode = mode; this.spec = { ...CAMERAS[mode], ...over }; this.fresh = true; this.offset = 0; this.t = 0; this.shift(); if (this.spec.yaw !== undefined) this.yaw = this.spec.yaw; }
  /** Game yang sedang dimainkan dan pemainnya; view = bawaan, belakang, kepala, atau atas. */
  player(scene, game, view) { this.show(true); this.scene = scene; this.eyes = EYES[game] ?? FOOT; this.view = view; this.fresh = true; }
  look(view) { this.show(true); this.view = view; this.fresh = true; this.offset = 0; }
  /** Pengendara (atau seluruh karakter) disembunyikan saat kamera berada di matanya. */
  show(on) { if (on && !this.hid) return; this.hid = !on; const me = this.scene?.me; if (me) (this.eyes.ride ? me.char.root : me.root).visible = on; }
  /** Arah kamera dari atas: mengikuti jalan, bukan hidung kendaraan, supaya gambar tidak ikut berputar saat menyetir. */
  road(s, a) { const t = s.track, d = t?.at && (s.b.s ?? s.q?.s); return this.eyes.straight ? 0 : Number.isFinite(d) ? t.at(d + 7).a : a; }
  /** true bila kamera pilihan pemain dipakai; perkenalan, garis finis, dan putaran 360° tetap memakai kamera game. */
  own(t, dt) {
    const s = this.scene; if (!s?.me || !this.view || this.view === "bawaan" || s.intro || s.finished || t.hold) { if (this.mine) { this.mine = false; this.fresh = true; if (this.kept !== undefined) this.yaw = this.kept; } this.show(true); return false; }
    const E = this.eyes, r = s.me.root, c = this.camera, a = s.b?.a ?? r.rotation.y, v = Math.abs(s.b?.v ?? 0), first = !this.mine; if (first) { this.mine = true; this.kept = this.spec.yaw ?? (this.spec.turn ? undefined : this.yaw); this.fresh = true; } const snap = this.fresh; this.fresh = false; const head = this.view === "kepala", top = this.view === "atas", rigid = head && E.ride;
    // Dari atas: kendaraan selalu menghadap ke atas layar; pejalan kaki memakai arah tetap supaya joystick tidak berputar.
    // Mata pemain di atas kendaraan menempel pada kendaraannya. Arah ini disimpan sendiri, karena beberapa game mengisi `yaw` untuk kamera bawaannya.
    const stuck = rigid && s.track, want = top ? (E.ride ? this.road(s, a) : this.kept ?? 0) : stuck ? r.rotation.y - (s.twist ?? 0) : !head && E.straight ? 0 : a; if (snap || stuck) this.way = want; this.way = wrap(this.way + wrap(want - this.way) * ease(rigid ? 16 : top ? (E.ride ? (s.track ? 1.8 : 1.3) : 30) : (E.ride ? 5.5 : 2.4) * Math.min(1, 0.15 + v / 5), dt)); this.yaw = this.way; if (v > 1) this.offset *= 1 - ease(1.4, dt);
    const yaw = this.yaw + (top ? 0 : this.offset), fx = Math.sin(yaw), fz = Math.cos(yaw), p = this.pos, k = snap || head ? 1 : ease(11, dt); p.x += (r.position.x - p.x) * k; p.z += (r.position.z - p.z) * k; p.y += (r.position.y - p.y) * (snap ? 1 : ease(head ? 22 : 8, dt));
    this.shakeT = Math.max(0, this.shakeT - dt); const q = this.shakeT * (head ? 0.2 : 0.5), j = () => (Math.random() - 0.5) * q, tall = this.aspect < 1; let fov = 62;
    if (head) { const dip = Math.tan(Math.max(-0.7, Math.min(0.7, E.ride ? r.rotation.x : 0))); const on = 0.12 - (E.back ?? 0); c.position.set(p.x + fx * on + j(), p.y + E.eye + j(), p.z + fz * on + j()); c.lookAt(p.x + fx * 5, p.y + E.eye - (E.down ?? (E.ride ? 0.62 : 0.5)) - dip * 5, p.z + fz * 5); fov = 72; }
    else if (top) { const on = E.ride ? 5.5 : 1.5, h = E.top * (tall ? 1.35 : 1); const jx = j(), jz = j(); c.position.set(p.x + fx * on - fx * 0.05 + jx, p.y + h, p.z + fz * on - fz * 0.05 + jz); c.lookAt(p.x + fx * on + jx, p.y, p.z + fz * on + jz); /* guncangan hanya menggeser, tidak memutar gambar */ fov = 50; }
    else { const w = tall ? 1.28 : 1, d = (E.ride ? 5.6 : 6) * w; c.position.set(p.x - fx * d + j(), p.y + (E.ride ? 2.7 : 3.1) * w + j(), p.z - fz * d + j()); c.lookAt(p.x + fx * 2.4, p.y + 1, p.z + fz * 2.4); }
    fov += E.ride && !top ? Math.min(10, v * 0.4) : 0; if (Math.abs(fov - c.fov) > 0.05) { c.fov += (fov - c.fov) * (snap ? 1 : ease(4, dt)); c.updateProjectionMatrix(); } this.show(!head); return true;
  }
  resize(w, h, far) { this.aspect = w / h; this.camera.aspect = this.aspect; if (far) this.camera.far = far; this.camera.updateProjectionMatrix(); }
  /** Menggeser gambar (pecahan layar) agar sasaran tidak tertutup panel. */
  shift(x = 0, y = 0) { this.sx = x; this.sy = y; if (x || y) this.camera.setViewOffset(1000, 1000, x * 1000, y * 1000, 1000, 1000); else this.camera.clearViewOffset(); if (this.aspect) { this.camera.aspect = this.aspect; this.camera.updateProjectionMatrix(); } }
  shake(power = 0.25) { this.shakeT = Math.max(this.shakeT, power); }
  /** Geser jari di area kosong memutar kamera; kembali sendiri saat pemain bergerak. */
  drag(dx) { this.offset = wrap(this.offset - dx * 0.006); }
  /** t: { x, y, z, a, v } posisi sasaran; ground(x, z): tinggi tanah supaya kamera tidak menembusnya. */
  update(t, dt, ground) {
    if (this.own(t, dt)) return;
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
