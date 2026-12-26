// Karakter bersama semua game: satu rangka dan geometri, gaya berbeda lewat palet dan bagian yang ditampilkan.
import { AnimationMixer } from "../../vendor/three.js";
import { AssetManager } from "./asset-manager.js";
import { avatarLook } from "./avatar.js";
import { disposeMaterial, paletteMaterial } from "./palette.js";

export const CHARACTER_FILE = "characters/anak.glb";
export class Character {
  constructor(gltf, avatar) {
    this.root = AssetManager.copy(gltf); this.parts = []; this.root.traverse((o) => { if (/^(rambut|topi|aksesori)_/.test(o.name)) this.parts.push(o); if (o.isSkinnedMesh) o.frustumCulled = false; });
    this.head = this.root.getObjectByName("head"); this.mixer = new AnimationMixer(this.root); this.actions = Object.fromEntries(gltf.animations.map((c) => [c.name, this.mixer.clipAction(c)]));
    this.dress(avatar); this.play("idle", 0);
  }
  dress(avatar) {
    const look = avatarLook(avatar), old = this.material; this.material = paletteMaterial(look.colors); for (const p of this.parts) p.visible = look.parts.includes(p.name);
    this.root.traverse((o) => { if (o.isMesh) o.material = this.material; }); if (old) disposeMaterial(old);
  }
  shadows(on) { this.root.traverse((o) => { if (o.isMesh) o.castShadow = on; }); }
  play(name, fade = 0.14, speed = 1) {
    const next = this.actions[name]; if (!next) throw new Error(`Animasi ${name} tidak ada`); next.timeScale = speed; if (this.now === name) return;
    const prev = this.actions[this.now]; next.reset().setEffectiveWeight(1).play(); if (prev) fade ? prev.crossFadeTo(next, fade, false) : prev.stop(); this.now = name;
  }
  /** Pilih animasi dari keadaan fisika karakter. */
  pose(b) { if (b.slide) this.play("slide", 0.08); else if (!b.onGround) this.play("jump", 0.1); else if (b.v > 0.6) this.play("run", 0.12, 0.45 + b.v / 6.5); else this.play("idle", 0.18); }
  update(dt) { this.mixer.update(dt); }
  destroy() { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.root); this.root.traverse((o) => o.skeleton?.dispose()); disposeMaterial(this.material); this.root.removeFromParent(); }
}
