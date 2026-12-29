// Tampilan 3D seekor monster: model, warna, animasi dasar, dan gerakan sekali jalan (menyerang, senang).
import { AnimationMixer, LoopOnce, LoopRepeat, Vector3 } from "../../../vendor/three.js";
import { makeHat } from "./hats.js";
import { AssetManager } from "../../../js/core/asset-manager.js";
import { disposeMaterial } from "../../../js/core/palette.js";
import { FX_CYCLE, fxAt, glassMaterial, petAura, petMaterial } from "./pet-material.js";
import { strongest } from "../systems/mood.js";
import { TRAITS } from "../data/traits.js";
import { SPECIES } from "../data/species.js";

export const modelOf = (m) => { const s = SPECIES[m.sp]; return s.files[Math.min(m.stage ?? 0, s.files.length - 1)]; };
export class MonsterView {
  constructor(gltf, monster, colors = {}) {
    this.file = modelOf(monster); const sp = SPECIES[monster.sp], stage = monster.stage ?? 0, trait = strongest(monster.tr), ultimate = sp.category === "main" && stage === 2, tall = 1.2 + stage * 0.4;
    const paint = { ...sp.colors, ...sp.stageColors?.[stage], ...colors }; this.mat = petMaterial(paint, { element: sp.elements[0], grain: sp.grain, tall, ultimate, trait, traitColor: trait ? TRAITS[trait].color : null, tint: stage === 1 }); this.root = AssetManager.copy(gltf, this.mat); this.time = Math.random() * FX_CYCLE; this.flare = 0; this.sparks = ultimate ? 0.35 : sp.sparks ? 0.45 : 0; if (ultimate || sp.category === "forest") this.root.add((this.aura = petAura(sp.aura ?? sp.elements[0], tall))); this.root.traverse((o) => { if (o.isMesh && o.name.startsWith("kaca")) { o.material = this.glass ??= glassMaterial(paint); o.renderOrder = 1; } }); this.signed = !!trait; this.ultimate = ultimate; this.mixer = new AnimationMixer(this.root); this.actions = Object.fromEntries(gltf.animations.map((c) => [c.name, this.mixer.clipAction(c)])); this.root.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; }); this.dress(monster); this.play("idle", 0);
  }
  /** Gender hanya mengganti aksesori; kalung menandai Hewan Hutan yang sudah dimiliki. */
  dress(m) { this.root.traverse((o) => { if (o.name === "gender_betina") o.visible = m.g === "f"; if (o.name === "gender_jantan") o.visible = m.g === "m"; if (o.name === "tanda_pendamping") o.visible = !!m.st; }); }
  /** Titik kulit dalam ukuran model: { p, n, height }. */
  skin() { if (this.hull) return this.hull; const p = [], n = []; let height = 0; this.root.traverse((o) => { if (!o.isSkinnedMesh) return; const g = o.geometry.attributes; for (let i = 0; i < g.position.count; i++) { p.push([g.position.getX(i), g.position.getY(i), g.position.getZ(i)]); n.push([g.normal.getX(i), g.normal.getY(i), g.normal.getZ(i)]); height = Math.max(height, g.position.getY(i)); } }); return (this.hull = { p, n, height }); }
  /** Topi hadiah: mengikuti kepala, dan duduk tepat di atas ubun-ubun setiap bentuk hewan. */
  setHat(id) {
    id ??= null; if (id === (this.hat?.id ?? null)) return; this.hat?.destroy(); this.hat = id ? makeHat(id) : null; if (!this.hat) return; this.head ??= this.root.getObjectByName("head"); if (!this.head) { this.hat = null; return; } this.root.add(this.hat.mesh); if (this.crown) return;
    this.root.updateWorldMatrix(true, true); const h = this.root.worldToLocal(this.head.getWorldPosition(new Vector3())), { p } = this.skin(); let top = h.y, z = h.z; const s = this.root.children.length; for (const [x, y, w] of p) if (Math.abs(x) < 0.05 && w - h.z < 0.42 && w - h.z > -0.1 && y > top) { top = y; z = w; } this.crown = { up: Math.min(0.75, top - h.y), z: z - h.z, s };
  }
  shadows(on) { this.root.traverse((o) => { if (o.isMesh && o.material !== this.glass) o.castShadow = on; }); }
  play(name, fade = 0.15, speed = 1) { const next = this.actions[name]; next.timeScale = speed; if (this.now === name) return; const prev = this.actions[this.now]; next.reset().setEffectiveWeight(1).play(); if (prev) fade ? prev.crossFadeTo(next, fade, false) : prev.stop(); this.now = name; }
  /** Gerakan sekali jalan; sesudahnya kembali mengikuti gerak badan. */
  once(name, times = 1) { const a = this.actions[name]; this.now = this.now === name ? null : this.now; if (name === "skill" || name === "victory") this.flare = 1.6; a.setLoop(times > 1 ? LoopRepeat : LoopOnce, times); a.clampWhenFinished = true; this.play(name, 0.08); this.hold = a.getClip().duration * times; }
  /** v = laju; mood = animasi saat diam. */
  pose(v, onGround = true, mood = "idle") { if (this.hold > 0) return; if (v > 3.4 || !onGround) this.play("run", 0.12, 0.6 + v / 9); else if (v > 0.35) this.play("walk", 0.14, 0.5 + v / 2.4); else this.play(mood, 0.22); }
  update(dt) {
    if (this.hold > 0) this.hold -= dt; this.mixer.update(dt); if (this.hat) { const v = this.root.worldToLocal(this.head.getWorldPosition((this.v3 ??= new Vector3()))); this.hat.mesh.position.set(v.x, v.y + this.crown.up - 0.03, v.z + this.crown.z); } this.time += dt; const u = this.mat.pet; u.uTime.value = this.time % 600; if (!this.aura) return;
    this.flare = Math.max(0, this.flare - dt); const [e, s] = fxAt(this.time), boost = Math.min(1, this.flare * 1.4); u.uFx.value = Math.max(this.ultimate ? e : 0, boost); u.uSign.value = this.signed ? s * (1 - boost) : 0; const a = this.aura.material.uniforms; a.uTime.value = this.time; a.uGain.value = this.sparks + (1 - this.sparks) * u.uFx.value; this.aura.visible = a.uGain.value > 0.02; if (this.glass) this.glass.opacity = 0.62 + 0.3 * boost; a.uView.value = innerHeight * Math.min(2, devicePixelRatio || 1) * 0.5;
  }
  destroy() { this.hat?.destroy(); this.aura?.geometry.dispose(); this.aura?.material.dispose(); this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.root); this.root.traverse((o) => o.skeleton?.dispose()); disposeMaterial(this.mat); if (this.glass) disposeMaterial(this.glass); this.root.removeFromParent(); }
}
