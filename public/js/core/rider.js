// Pengendara: karakter + kendaraan + papan nama. Dipakai semua game balap 3D, untuk diri sendiri maupun pemain lain.
import { CanvasTexture, SRGBColorSpace, Sprite, SpriteMaterial } from "../../vendor/three.js";
import { AssetManager } from "./asset-manager.js";
import { Character } from "./character.js";
import { unpackAvatar } from "./avatar.js";
import { disposeMaterial, paletteMaterial } from "./palette.js";

export const SLOT_COLORS = ["#ff5a4d", "#2fb9e6", "#ffd23f", "#3ecf7a", "#a583f2", "#ff8fc0", "#ff9f43", "#f7f4ea"];

/** Menampilkan satu tipe kendaraan (bagian bernama tipe_*). */
export const showType = (root, part) => root.traverse((o) => { if (o.name.startsWith("tipe_")) o.visible = o.name === part; });

export function nameTag(text, color) {
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 64; const c = cv.getContext("2d"); c.font = "900 34px Nunito, sans-serif"; const w = Math.min(248, c.measureText(text).width + 34);
  c.fillStyle = "#0d1b4ce6"; c.beginPath(); c.roundRect(128 - w / 2, 6, w, 50, 22); c.fill(); c.lineWidth = 5; c.strokeStyle = color; c.stroke(); c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, 128, 33, 224);
  const map = new CanvasTexture(cv); map.colorSpace = SRGBColorSpace; const s = new Sprite(new SpriteMaterial({ map, depthWrite: false, fog: false })); s.scale.set(2.2, 0.55, 1); s.position.y = 2.35; return s;
}
export class Rider {
  /** opt: { vehicle, character } hasil GLB; seat: tinggi duduk; wheel: jari-jari roda. */
  constructor(opt, { look, name, slot = 0, color, tag = true, part = null }) {
    this.color = color ?? SLOT_COLORS[slot % SLOT_COLORS.length]; this.mat = paletteMaterial(opt.paint?.(part) ?? { shirt: this.color, accent: "#ffffff" }, { glossy: true }); this.root = opt.make ? opt.make(part, this.mat) : AssetManager.copy(opt.vehicle, this.mat); this.leanBy = opt.leanBy ?? 1; this.root.rotation.order = "YXZ"; this.wheel = opt.wheel;
    showType(this.root, part); const get = (n) => this.root.getObjectByName(n); this.parts = { front: get("roda_depan"), back: get("roda_belakang"), bar: get("setang"), prop: get("baling") };
    this.char = new Character(opt.character, unpackAvatar(look)); this.char.root.position.y = opt.seat; get("dudukan").add(this.char.root); this.char.play("ride", 0);
    if (tag) { this.tag = nameTag(name, this.color); this.root.add(this.tag); }
  }
  /** p: { x, y, z, a, v, pitch?, lean?, steer? }; pemain lain tidak mengirim kemiringan, jadi ditebak dari arah belok. */
  place(p, dt) {
    if (p.lean === undefined) { const turn = this.a === undefined ? 0 : Math.atan2(Math.sin(p.a - this.a), Math.cos(p.a - this.a)) / Math.max(dt, 0.001), rise = this.y === undefined ? 0 : (p.y - this.y) / Math.max(dt, 0.001), k = Math.min(1, dt * 6); this.lean = (this.lean ?? 0) + (Math.max(-0.5, Math.min(0.5, -turn * 0.32)) - (this.lean ?? 0)) * k; this.tilt = (this.tilt ?? 0) + (-Math.atan2(rise, Math.max(5, Math.abs(p.v))) - (this.tilt ?? 0)) * k; }
    this.a = p.a; this.y = p.y; this.root.position.set(p.x, p.y, p.z); this.root.rotation.set(p.pitch ?? this.tilt, p.a, p.lean ?? this.lean * this.leanBy);
    const spin = (p.v * dt) / this.wheel; if (this.parts.front) this.parts.front.rotation.x += spin; if (this.parts.back) this.parts.back.rotation.x += spin; if (this.parts.bar) this.parts.bar.rotation.y = -(p.steer ?? this.lean * 1.6) * 0.34;
    if (this.parts.prop) this.parts.prop.rotation.z += dt * 26;
    this.char.update(dt);
  }
  cheer(on) { this.char.play(on ? "cheer" : "ride"); }
  shadows(on) { this.root.traverse((o) => { if (o.isMesh) o.castShadow = on; }); }
  destroy() { this.char.destroy(); disposeMaterial(this.mat); if (this.tag) { this.tag.material.map.dispose(); this.tag.material.dispose(); } this.root.removeFromParent(); }
}
