// Pemuatan GLB dengan cache, kemajuan, dan satu kali percobaan ulang untuk sinyal HP yang buruk.
import { GLTFLoader, cloneSkinned } from "../../vendor/three.js";

const ROOT = new URL("../../assets/models/", import.meta.url);
export class AssetError extends Error { constructor(path) { super("Gambar 3D belum termuat. Periksa sinyal lalu coba lagi."); this.name = "AssetError"; this.path = path; } }

const kept = new Map(); // berkas yang disimpan di memori supaya game tetap terbuka saat sinyal hilang
/** Mengunduh dan menyimpan berkas model; dipakai game yang bisa dimainkan tanpa internet. */
export const keepFiles = (files) => Promise.all(files.map(async (f) => { if (kept.has(f)) return; const r = await fetch(new URL(f, ROOT)); if (r.ok) kept.set(f, await r.arrayBuffer()); }));

export class AssetManager {
  constructor() { this.loader = new GLTFLoader(); this.cache = new Map(); }
  load(path) {
    if (!this.cache.has(path)) {
      const url = new URL(path, ROOT).href, job = (kept.has(path) ? this.loader.parseAsync(kept.get(path), "") : this.loader.loadAsync(url)).catch(() => new Promise((r) => setTimeout(r, 700)).then(() => this.loader.loadAsync(url)))
        .catch((e) => { this.cache.delete(path); console.warn("aset", path, e?.message); throw new AssetError(path); });
      this.cache.set(path, job);
    }
    return this.cache.get(path);
  }
  /** Memuat beberapa model sekaligus; onProgress(0..1). */
  async loadAll(paths, onProgress = () => {}) { let n = 0; onProgress(0); return Object.fromEntries(await Promise.all(paths.map(async (p) => { const g = await this.load(p); onProgress(++n / paths.length); return [p, g]; }))); }
  /** Salinan yang berbagi geometri; rangka animasinya terpisah. */
  static copy(gltf, material) { const o = cloneSkinned(gltf.scene); o.traverse((m) => { if (m.isMesh && material) m.material = material; }); return o; }
  static geometry(gltf, name) { const m = gltf.scene.getObjectByName(name); if (!m?.geometry) throw new Error(`Objek ${name} tidak ada di GLB`); return m.geometry; }
  async destroy() { const jobs = [...this.cache.values()]; this.cache.clear(); for (const j of jobs) { try { (await j).scene.traverse((o) => { o.geometry?.dispose(); if (o.material) o.material.dispose(); o.skeleton?.dispose(); }); } catch { /* gagal dimuat */ } } }
}
