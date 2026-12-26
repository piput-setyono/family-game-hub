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
  constructor(host, { onNotice = () => {} } = {}) {
    this.host = host; this.notice = onNotice; this.alive = true; this.paused = false; this.acc = 0;
    this.perf = new PerformanceManager({ quality: savedQuality(), onScale: () => this.renderer.fit(), onSlow: () => { if (this.perf.quality === "low") return; this.setQuality("low"); onNotice("Grafis diturunkan ke Rendah supaya lancar."); } });
    this.renderer = new Renderer(host, this.perf, { onLost: () => { this.paused = true; onNotice("Grafis terhenti sebentar. Memulihkan…"); }, onRestored: () => { this.paused = false; this.perf.reset(); this.last = 0; } });
    this.cameras = new CameraManager(); this.input = new InputManager(host); this.assets = new AssetManager(); this.audio = new AudioManager();
    this.renderer.onFit = (w, h) => this.cameras.resize(w, h, this.perf.spec.far); this.renderer.fit();
    this.onHide = () => { this.last = 0; this.perf.reset(); }; document.addEventListener("visibilitychange", this.onHide);
    this.loop = this.loop.bind(this);
  }
  async start(SceneClass, params, onProgress) {
    this.scene?.destroy(); this.scene = null; const s = new SceneClass(this, params);
    try { await s.load(onProgress ?? (() => {})); } catch (e) { s.destroy(); throw e; }
    if (!this.alive) { s.destroy(); return null; } // pemain sudah keluar selagi memuat
    this.scene = s; this.last = 0; this.perf.reset(); cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(this.loop); return s;
  }
  loop(ts) {
    if (!this.alive) return; this.raf = requestAnimationFrame(this.loop);
    const raw = this.last ? (ts - this.last) / 1000 : DT; this.last = ts; if (this.paused || !this.scene) return;
    this.perf.sample(raw);
    // HP lambat: paling banyak 6 langkah per bingkai, agar tidak semakin tertinggal.
    this.acc = Math.min(this.acc + raw, DT * 6); while (this.acc >= DT) { this.scene.step(DT); this.acc -= DT; }
    const dt = Math.min(raw, 0.1); this.scene.frame(this.acc / DT, dt); this.renderer.render(this.scene.root, this.cameras.camera);
  }
  /** Mengganti tingkat grafis saat bermain. Antialias baru berlaku ketika layar 3D dibuka lagi. */
  setQuality(q) { this.perf.setQuality(q); saveQuality(this.perf.quality); this.renderer.gl.shadowMap.enabled = this.perf.spec.shadows; this.renderer.fit(); this.scene?.quality?.(this.perf.spec); this.onQuality?.(this.perf.quality); }
  stats() { return { fps: this.perf.fps, scale: this.perf.scale, quality: this.perf.quality, ...this.renderer.stats }; }
  destroy() { this.alive = false; cancelAnimationFrame(this.raf); document.removeEventListener("visibilitychange", this.onHide); this.scene?.destroy(); this.scene = null; this.input.destroy(); this.audio.destroy(); this.assets.destroy(); this.renderer.destroy(); }
}
