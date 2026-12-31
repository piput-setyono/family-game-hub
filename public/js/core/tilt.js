// Menyetir dengan memiringkan perangkat. Dihitung dari sikap perangkat terhadap gravitasi, jadi tidak melenceng lama-lama,
// dan tandanya sama di Android maupun iPhone/iPad. Dipakai bersama semua game; pilihan nyala/mati diingat di perangkat.
import { prefs } from "./prefs.js";
import { gyroAim } from "../shared/panah.js";

const KEY = "fk.tilt", RAD = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), LOCK = 27, DEAD = 3;
/** Sikap layar: roll = miring seperti setir (kanan positif), lean = rebah ke depan; keduanya derajat. angle = sudut putar layar. */
export function attitude(beta, gamma, angle) {
  const b = beta * RAD, g = gamma * RAD, q = angle * RAD, x = -Math.cos(b) * Math.sin(g), y = Math.sin(b), z = Math.cos(b) * Math.cos(g), right = x * Math.cos(q) - y * Math.sin(q), up = x * Math.sin(q) + y * Math.cos(q);
  return { roll: Math.asin(clamp(-right, -1, 1)) / RAD, lean: Math.atan2(z, up) / RAD };
}
/** Derajat menjadi -1..1, dengan daerah mati di tengah supaya mobil tetap lurus saat tangan sedikit goyah. */
export const curve = (deg, lock = LOCK) => { const d = Math.max(0, Math.abs(deg) - DEAD); return Math.sign(deg) * Math.min(1, d / (lock - DEAD)); };

class Tilt {
  constructor() { this.on = false; this.mode = null; this.x = this.y = 0; this.look = { yaw: 0, pitch: 0 }; this.listeners = new Set(); this.wanted = (() => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } })(); this.turn = (e) => this.read(e); this.spin = (e) => this.rate(e); }
  get supported() { return typeof DeviceOrientationEvent !== "undefined" && matchMedia("(pointer: coarse)").matches; }
  get active() { return this.on && !!this.mode; }
  /** Game memberi tahu cara memakainya: "steer" (setir), "stick" (menggelinding), "fly" (pesawat), "look" (menoleh), atau null. */
  use(mode) { this.mode = mode ?? null; this.zero = null; this.x = this.y = 0; this.look = { yaw: 0, pitch: 0 }; this.notify(); if (this.mode && !this.asked && this.on) this.stop(); else if (this.asked && !this.on && this.supported) this.resume(); }
  /** Balapan memakai sensor hanya bila cara menyetirnya "Miringkan HP"; game lain memakai pilihannya sendiri. */
  get asked() { return !!this.mode && (this.mode === "steer" ? prefs.steer === "gyro" : this.wanted); }
  resume() { // iPhone/iPad hanya memberi izin sesudah ketukan, jadi tunggu ketukan pertama
    if (!DeviceOrientationEvent.requestPermission) return void this.start(); if (this.waiting) return; this.waiting = () => { removeEventListener("pointerup", this.waiting, true); this.waiting = null; if (this.asked && !this.on) this.start(); }; addEventListener("pointerup", this.waiting, true);
  }
  /** Mengembalikan pesan kesalahan, atau null bila sensornya terbaca. */
  async start() {
    if (this.on) return null; if (!this.supported) return "Perangkat ini tidak punya sensor gerak.";
    try { const ask = [DeviceOrientationEvent, globalThis.DeviceMotionEvent].filter((E) => E?.requestPermission).map((E) => E.requestPermission()); if ((await Promise.all(ask)).some((r) => r !== "granted")) return "Izin sensor gerak belum diberikan."; } catch { return "Izin sensor gerak belum diberikan."; }
    this.seen = false; this.zero = null; addEventListener("deviceorientation", this.turn); addEventListener("devicemotion", this.spin); this.on = true; this.notify(); await new Promise((ok) => setTimeout(ok, 900)); if (!this.seen && this.on) { this.stop(); return "Sensor gerak tidak terbaca. Pakai tombol di layar ya."; } return null;
  }
  stop() { removeEventListener("deviceorientation", this.turn); removeEventListener("devicemotion", this.spin); this.on = false; this.x = this.y = 0; this.look = { yaw: 0, pitch: 0 }; this.last = undefined; this.notify(); }
  async toggle() { if (this.on) { this.stop(); this.want(false); return null; } const why = await this.start(); if (!why) this.want(true); return why; }
  want(v) { if (this.mode === "steer") return prefs.setSteer(v ? "gyro" : prefs.btn); this.wanted = v; try { localStorage.setItem(KEY, v ? "1" : "0"); } catch { /* penyimpanan diblokir */ } }
  read(e) {
    if (e.beta === null || e.gamma === null) return; this.seen = true; const a = attitude(e.beta, e.gamma, screen.orientation?.angle ?? window.orientation ?? 0); this.zero ??= { roll: Math.abs(a.roll) < 20 ? a.roll : 0, lean: a.lean }; const k = 0.45, dl = ((a.lean - this.zero.lean + 540) % 360) - 180;
    this.x += (curve(a.roll - this.zero.roll) - this.x) * k; this.y += (curve(dl, 22) - this.y) * k; if (Math.abs(this.x) < 0.02) this.x = 0; if (Math.abs(this.y) < 0.02) this.y = 0;
  }
  rate(e) { const r = e.rotationRate, now = performance.now(), dt = Math.min(0.05, (now - (this.last ?? now)) / 1000); this.last = now; if (this.mode !== "look" || !r || r.alpha === null) return; const d = gyroAim(r, screen.orientation?.angle ?? window.orientation ?? 0, dt); this.look.yaw += d.yaw; this.look.pitch += d.pitch; }
  takeLook() { const l = this.look; this.look = { yaw: 0, pitch: 0 }; return l; }
  notify() { for (const f of this.listeners) f(); }
}
export const tilt = new Tilt();
