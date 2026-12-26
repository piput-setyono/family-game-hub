// Karakter yang berjalan kaki (Crazy Runner, Hero Arena): animasi dipilih dari keadaan fisika atau dari tanda jaringan.
import { Group } from "../../vendor/three.js";
import { Character } from "./character.js";
import { nameTag } from "./rider.js";
import { unpackAvatar } from "./avatar.js";

export const FLAG = { DONE: 1, SLIDE: 2, AIR: 4, STUN: 8, POWER: 16 };
export class Actor {
  constructor(gltf, { look, name, color, tag = true }) { this.color = color; this.root = new Group(); this.char = new Character(gltf, unpackAvatar(look)); this.root.add(this.char.root); if (tag) { this.tag = nameTag(name, color); this.tag.position.y = 2.15; this.root.add(this.tag); } }
  /** p: { x, y, z, a, v, f } */
  place(p, dt) {
    this.root.position.set(p.x, p.y, p.z); this.root.rotation.y = p.a; const f = p.f ?? 0; this.char.root.rotation.x = f & FLAG.STUN ? this.char.root.rotation.x - dt * 9 : 0;
    if (f & FLAG.DONE && p.v < 0.6 && !(f & FLAG.AIR)) this.char.play("cheer"); else this.char.pose({ slide: f & FLAG.SLIDE, onGround: !(f & (FLAG.AIR | FLAG.STUN)), v: p.v }); this.char.update(dt);
  }
  shadows(on) { this.char.shadows(on); }
  destroy() { this.char.destroy(); if (this.tag) { this.tag.material.map.dispose(); this.tag.material.dispose(); } this.root.removeFromParent(); }
}
