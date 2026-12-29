// Tampilan 3D seekor monster: model, warna, animasi dasar, dan gerakan sekali jalan (menyerang, senang).
import { AnimationMixer, LoopOnce, LoopRepeat } from "../../../vendor/three.js";
import { AssetManager } from "../../../js/core/asset-manager.js";
import { disposeMaterial, paletteMaterial } from "../../../js/core/palette.js";
import { TRAITS } from "../data/traits.js";
import { SPECIES } from "../data/species.js";

export const modelOf = (m) => { const s = SPECIES[m.sp]; return s.files[Math.min(m.stage ?? 0, s.files.length - 1)]; };
export class MonsterView {
  constructor(gltf, monster, colors = {}) {
    this.file = modelOf(monster); this.root = AssetManager.copy(gltf, (this.mat = paletteMaterial({ ...SPECIES[monster.sp].colors, ...SPECIES[monster.sp].stageColors?.[monster.stage ?? 0], ...(monster.tr?.length ? { gold: TRAITS[monster.tr.at(-1)].color } : {}), ...colors }))); this.mixer = new AnimationMixer(this.root); this.actions = Object.fromEntries(gltf.animations.map((c) => [c.name, this.mixer.clipAction(c)])); this.root.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; }); this.dress(monster); this.play("idle", 0);
  }
  /** Gender hanya mengganti aksesori; kalung menandai Hewan Hutan yang sudah dimiliki. */
  dress(m) { this.root.traverse((o) => { if (o.name === "gender_betina") o.visible = m.g === "f"; if (o.name === "gender_jantan") o.visible = m.g === "m"; if (o.name === "tanda_pendamping") o.visible = !!m.st; }); }
  /** Titik kulit dalam ukuran model: { p, n, height }. */
  skin() { if (this.hull) return this.hull; const p = [], n = []; let height = 0; this.root.traverse((o) => { if (!o.isSkinnedMesh) return; const g = o.geometry.attributes; for (let i = 0; i < g.position.count; i++) { p.push([g.position.getX(i), g.position.getY(i), g.position.getZ(i)]); n.push([g.normal.getX(i), g.normal.getY(i), g.normal.getZ(i)]); height = Math.max(height, g.position.getY(i)); } }); return (this.hull = { p, n, height }); }
  shadows(on) { this.root.traverse((o) => { if (o.isMesh) o.castShadow = on; }); }
  play(name, fade = 0.15, speed = 1) { const next = this.actions[name]; next.timeScale = speed; if (this.now === name) return; const prev = this.actions[this.now]; next.reset().setEffectiveWeight(1).play(); if (prev) fade ? prev.crossFadeTo(next, fade, false) : prev.stop(); this.now = name; }
  /** Gerakan sekali jalan; sesudahnya kembali mengikuti gerak badan. */
  once(name, times = 1) { const a = this.actions[name]; this.now = this.now === name ? null : this.now; a.setLoop(times > 1 ? LoopRepeat : LoopOnce, times); a.clampWhenFinished = true; this.play(name, 0.08); this.hold = a.getClip().duration * times; }
  /** v = laju; mood = animasi saat diam. */
  pose(v, onGround = true, mood = "idle") { if (this.hold > 0) return; if (v > 3.4 || !onGround) this.play("run", 0.12, 0.6 + v / 9); else if (v > 0.35) this.play("walk", 0.14, 0.5 + v / 2.4); else this.play(mood, 0.22); }
  update(dt) { if (this.hold > 0) this.hold -= dt; this.mixer.update(dt); }
  destroy() { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.root); this.root.traverse((o) => o.skeleton?.dispose()); disposeMaterial(this.mat); this.root.removeFromParent(); }
}
