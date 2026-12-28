// Catatan kelancaran untuk uji di HP: rata-rata, terendah, dan porsi waktu di bawah 30 FPS (murni).
export class FpsLog {
  constructor() { this.reset(); }
  reset() { this.n = this.sum = this.low = 0; this.min = Infinity; this.skip = 4; } // beberapa detik pertama selalu berat karena persiapan grafis
  add(fps) { if (this.skip-- > 0 || !(fps > 0)) return; this.n++; this.sum += fps; this.min = Math.min(this.min, fps); if (fps < 30) this.low++; }
  report() { return this.n ? { minutes: (this.n / 60).toFixed(1).replace(".", ","), average: Math.round(this.sum / this.n), lowest: Math.round(this.min), under: Math.round((this.low / this.n) * 100) } : null; }
}
