// Dasar adegan semua game 3D multiplayer: pemain lain, bayangan, percikan, dan pembersihan.
import { CircleGeometry, InstancedMesh, MeshBasicMaterial, MeshLambertMaterial, Scene, SphereGeometry } from "../../../vendor/three.js";
import { BlobShadows, Sparks, setInstance } from "../../core/scenery.js";

export class MatchScene {
  constructor(engine, p) { this.e = engine; this.p = p; this.root = new Scene(); this.others = new Map(); this.running = false; this.finished = false; this.time = 0; this.trash = []; }
  own(x) { this.trash.push(x); return x; }
  add(m) { this.root.add(m); return this.own(m); }
  setupFx(blobs = 120) { this.blobs = this.own(new BlobShadows(blobs)); this.root.add(this.blobs.mesh); this.sparks = this.own(new Sparks()); this.root.add(this.sparks.mesh); }
  /** Gelembung tembus pandang (perisai) untuk siapa pun yang memakainya. */
  setupBubbles(r = 1.25, color = 0x7fe9ff) { const g = this.own(new SphereGeometry(r, 16, 10)), m = this.own(new MeshLambertMaterial({ color, transparent: true, opacity: 0.34, depthWrite: false })); this.bubbles = this.add(new InstancedMesh(g, m, 8)); this.bubbles.frustumCulled = false; this.bubbles.count = 0; }
  drawBubbles(list) { list.slice(0, 8).forEach((p, i) => setInstance(this.bubbles, i, { x: p.x, y: p.y + 0.8, z: p.z, s: 1 + Math.sin(this.time * 6) * 0.03 })); this.bubbles.count = Math.min(8, list.length); this.bubbles.instanceMatrix.needsUpdate = true; }
  /** Cakram datar di tanah (genangan, zona, tanda). */
  discs(n, color, opacity = 0.75) { const g = this.own(new CircleGeometry(1, 28)); g.rotateX(-Math.PI / 2); const m = this.add(new InstancedMesh(g, this.own(new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })), n)); m.frustumCulled = false; m.count = 0; return m; }

  /** Anak kelas membuat wujud pemain: { root, tag, place(s, dt), destroy(), shadows(on) }. */
  makeBody() { throw new Error("makeBody belum dibuat"); }
  addOther(id, info) { const body = this.makeBody(info); body.shadows(this.e.perf.spec.shadows); body.root.visible = false; this.root.add(body.root); const o = { rider: body, s: null, info }; this.others.set(id, o); return o; }
  removeOther(id) { this.others.get(id)?.rider.destroy(); this.others.delete(id); }
  setOther(id, s, online) { const o = this.others.get(id); if (o) { o.s = s; o.online = online; } }
  live() { return [...this.others.values()].filter((o) => o.s && o.online); }
  /** near: pemain yang tepat di depan kamera disembunyikan; tag: jarak tampil papan nama. */
  drawOthers(dt, shade, near = 4.3, tag = 6.5) {
    if (this.e.cameras.mine) near = 1.1; const cam = this.e.cameras.camera.position; for (const o of this.others.values()) { const on = !!o.s && o.online; o.rider.root.visible = on; if (!on) continue; o.rider.place(o.s, dt); shade?.(o.s); const d = cam.distanceTo(o.rider.root.position); o.rider.root.visible = d > near; if (o.rider.tag) o.rider.tag.visible = d > tag || this.intro; }
  }
  shadeAt(p, r, world = this.world) { const g = world.ground(p.x, p.z, p.y + 0.1).y; this.blobs.add(p.x, g, p.z, Math.max(r * 0.35, r * (1 - (p.y - g) / 9))); }
  shadowsAll(on) { this.me.shadows(on); for (const o of this.others.values()) o.rider.shadows(on); }
  destroy() { for (const id of [...this.others.keys()]) this.removeOther(id); this.me?.destroy(); this.view?.destroy(); for (const t of this.trash) t.destroy ? t.destroy() : t.dispose?.(); this.root.clear(); }
}
