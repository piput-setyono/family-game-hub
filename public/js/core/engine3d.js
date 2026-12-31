// Mesin bersama semua game 3D: siklus hidup adegan, langkah fisika tetap, dan render.
// Adegan (scene) menyediakan: load(progress), step(dt), frame(alpha, dt), quality?(spec), destroy().
import { Renderer } from "./renderer.js";
import { CameraManager } from "./camera-manager.js";
import { InputManager } from "./input-manager.js";
import { AssetManager } from "./asset-manager.js";
import { AudioManager } from "./audio-manager.js";
import { PerformanceManager, savedQuality, saveQuality } from "./performance-manager.js";

export const DT = 1 / 60;
export class Engine3D {
  constructor(host, { onNotice = () => {}, quality = undefined } = {}) {
    this.host = host; this.notice = onNotice; this.alive = true; this.paused = false; this.acc = 0;
    this.perf = new PerformanceManager({ quality: savedQuality(quality), onScale: () => this.renderer.fit(), onSlow: () => { if (this.perf.quality === "low") return; this.setQuality("low"); onNotice("Grafis diturunkan ke Rendah supaya lancar."); } });
    this.renderer = new Renderer(host, this.perf, { onLost: () => { this.paused = true; onNotice("Grafis terhenti sebentar. Memulihkan…"); }, onRestored: () => { this.paused = false; this.perf.reset(); this.last = 0; } });
    this.cameras = new CameraManager(); this.input = new InputManager(host); this.assets = new AssetManager(); this.audio = new AudioManager();
    this.renderer.onFit = (w, h) => this.cameras.resize(w, h, this.perf.spec.far); this.renderer.fit();
    this.onHide = () => { this.last = 0; this.perf.reset(); }; document.addEventListener("visibilitychange", this.onHide);
    this.loop = this.loop.bind(this); this.timer = setInterval(() => this.backup(), 33);
  }
  async start(SceneClass, params, onProgress) {
    this.cameras.player(null); this.scene?.destroy(); this.scene = null; const s = new SceneClass(this, params);
    try { await s.load(onProgress ?? (() => {})); } catch (e) { s.destroy(); throw e; }
    if (!this.alive) { s.destroy(); return null; } // pemain sudah keluar selagi memuat
    this.scene = s; this.last = 0; this.perf.reset(); cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(this.loop); return s;
  }
  loop() { if (!this.alive) return; this.raf = requestAnimationFrame(this.loop); this.tick(); }
  /** Pengaman: sebagian HP dan iPad hampir menghentikan pembaruan layar saat tidak disentuh (hemat daya). Timer meneruskan permainan. */
  backup() {
    if (!this.alive || document.hidden || !this.scene || this.paused || performance.now() - this.last < 90) return; this.tick(); this.starved = (this.starved ?? 0) + 1;
    if (this.starved === 60) this.notice("Layar perangkat sedang hemat daya. Matikan mode hemat daya supaya gambar lebih halus.");
  }
  tick() {
    const now = performance.now(), raw = this.last ? (now - this.last) / 1000 : DT; this.last = now; if (this.paused || !this.scene) return; if (raw <= 0) return;
    // Waktu permainan mengikuti jam, bukan jumlah bingkai: HP lambat mengejar sampai setengah detik, dengan batas waktu hitung.
    this.perf.sample(raw); this.acc = Math.min(this.acc + raw, 0.5); while (this.acc >= DT) { this.scene.step(DT); this.acc -= DT; if (!this.scene) return; if (performance.now() - now > 40) { this.acc %= DT; break; } }
    const dt = Math.min(raw, 0.1); this.scene.frame(this.acc / DT, dt); this.renderer.render(this.scene.root, this.cameras.camera);
  }
  /** Mengganti tingkat grafis saat bermain. Antialias baru berlaku ketika layar 3D dibuka lagi. */
  setQuality(q) { this.perf.setQuality(q); saveQuality(this.perf.quality); this.renderer.gl.shadowMap.enabled = this.perf.spec.shadows; this.renderer.fit(); this.scene?.quality?.(this.perf.spec); this.onQuality?.(this.perf.quality); }
  stats() { return { fps: this.perf.fps, scale: this.perf.scale, quality: this.perf.quality, ...this.renderer.stats }; }
  destroy() { this.alive = false; clearInterval(this.timer); cancelAnimationFrame(this.raf); document.removeEventListener("visibilitychange", this.onHide); this.scene?.destroy(); this.scene = null; this.input.destroy(); this.audio.destroy(); this.assets.destroy(); this.renderer.destroy(); }
}
