// Tingkat grafis dan resolusi adaptif. Tidak bergantung pada Three.js supaya bisa diuji terpisah.
export const QUALITY = {
  low:    { name: "Rendah", pixelRatio: 1,   minScale: 0.6,  antialias: false, shadows: false, density: 0.45, far: 95,  terrain: 48, target: 30 },
  medium: { name: "Sedang", pixelRatio: 1.5, minScale: 0.6,  antialias: true,  shadows: false, density: 0.75, far: 135, terrain: 64, target: 45 },
  high:   { name: "Tinggi", pixelRatio: 2,   minScale: 0.55, antialias: true,  shadows: true,  density: 1,    far: 190, terrain: 88, target: 50 },
};
export const DEFAULT_QUALITY = "low";
const KEY = "fk.quality";
export function savedQuality(first = DEFAULT_QUALITY) { try { const q = localStorage.getItem(KEY); return Object.hasOwn(QUALITY, q ?? "") ? q : first; } catch { return first; } }
export function saveQuality(q) { try { localStorage.setItem(KEY, q); } catch { /* penyimpanan diblokir */ } }

export class PerformanceManager {
  /** onScale(skala): resolusi berubah. onSlow(): tetap berat walau resolusi sudah minimum. */
  constructor({ quality = DEFAULT_QUALITY, onScale = () => {}, onSlow = () => {} } = {}) { this.onScale = onScale; this.onSlow = onSlow; this.setQuality(quality); }
  setQuality(q) { this.quality = Object.hasOwn(QUALITY, q) ? q : DEFAULT_QUALITY; this.spec = QUALITY[this.quality]; this.scale = 1; this.ceiling = 1; this.reset(); }
  /** Dipanggil setelah pemuatan atau jeda: beberapa bingkai pertama selalu lambat (kompilasi shader). */
  reset() { this.warm = 1.5; this.time = 0; this.frames = 0; this.good = 0; this.bad = 0; this.fps = this.fps ?? 0; }
  /** dt = detik sejak bingkai sebelumnya. Keputusan diambil sekali per detik. */
  sample(dt) {
    if (!(dt > 0) || dt > 1) return this.reset(); // tab disembunyikan atau HP tersendat berat
    if ((this.warm -= dt) > 0) return;
    this.time += dt; this.frames++;
    if (this.time < 1) return;
    this.fps = this.frames / this.time; this.time = this.frames = 0;
    const { target, minScale } = this.spec;
    if (this.fps < target * 0.92) {
      this.good = 0;
      if (this.scale > minScale) { this.ceiling = Math.max(minScale, this.scale - 0.05); this.change(Math.max(minScale, this.scale * 0.85)); }
      else if (++this.bad >= 4) { this.bad = 0; this.onSlow(); }
    } else {
      this.bad = 0;
      // Naik perlahan. Skala yang tadi terbukti berat baru dicoba lagi setelah 20 detik lancar.
      if (this.scale >= 1 || this.fps <= Math.max(target * 1.25, 54)) return;
      if (++this.good >= 20) this.ceiling = Math.min(1, this.ceiling + 0.08);
      if (this.good >= 5 && this.scale < this.ceiling) { this.good = 0; this.change(Math.min(this.ceiling, this.scale + 0.08)); }
    }
  }
  change(s) { this.scale = Math.round(s * 100) / 100; this.onScale(this.scale); }
  /** Rasio piksel akhir untuk layar dengan devicePixelRatio tertentu. */
  pixelRatio(device = 1) { return Math.max(0.5, Math.min(this.spec.pixelRatio, device) * this.scale); }
}
