// Membidik dengan menggerakkan HP. iPhone/iPad meminta izin lewat ketukan; perangkat tanpa sensor memakai tombol.
export class Gyro {
  constructor(onTurn) { this.onTurn = onTurn; this.on = false; this.seen = false; this.handle = (e) => { const r = e.rotationRate; if (!r || r.alpha === null) return; const now = performance.now(), dt = Math.min(0.05, (now - (this.last ?? now)) / 1000); this.last = now; this.seen = true; this.onTurn(r, screen.orientation?.angle ?? window.orientation ?? 0, dt); }; }
  /** Mengembalikan pesan kesalahan, atau null bila berhasil. */
  async start() {
    if (typeof DeviceMotionEvent === "undefined") return "Perangkat ini tidak punya sensor gerak."; try { if (DeviceMotionEvent.requestPermission && (await DeviceMotionEvent.requestPermission()) !== "granted") return "Izin sensor gerak belum diberikan."; } catch { return "Izin sensor gerak belum diberikan."; }
    this.stop(); this.seen = false; addEventListener("devicemotion", this.handle); this.on = true; return new Promise((ok) => setTimeout(() => { if (!this.seen && this.on) { this.stop(); ok("Sensor gerak tidak terbaca. Pakai tombol putar ya."); } else ok(null); }, 900));
  }
  stop() { removeEventListener("devicemotion", this.handle); this.on = false; this.last = undefined; }
}
