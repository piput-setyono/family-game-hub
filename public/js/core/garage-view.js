// Mobil berputar di bengkel. Satu konteks WebGL kecil; dilepas begitu bengkel ditutup.
import { CircleGeometry, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, PerspectiveCamera, SRGBColorSpace, Scene, WebGLRenderer } from "../../vendor/three.js";
import { AssetManager } from "./asset-manager.js";
import { packAvatar, savedAvatar } from "./avatar.js";
import { CHARACTER_FILE } from "./character.js";
import { KIT_FILE, Rider, clearKits, kitOptions } from "./kit-car.js";

export class GarageView {
  constructor(canvas) { this.canvas = canvas; this.assets = new AssetManager(); this.kits = new Map(); this.alive = true; this.turn = 0.7; this.pop = 0; }
  async open(kit) {
    this.want = kit; const g = await this.assets.loadAll([KIT_FILE, CHARACTER_FILE]); if (!this.alive) return; this.opt = kitOptions(g[KIT_FILE], g[CHARACTER_FILE], this.kits);
    this.gl = new WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true }); this.gl.outputColorSpace = SRGBColorSpace; this.gl.setPixelRatio(Math.min(2, devicePixelRatio)); this.scene = new Scene(); const sun = new DirectionalLight(0xfff0d2, 2.2); sun.position.set(3, 6, 4); this.scene.add(new HemisphereLight(0xffffff, 0xb9c8ee, 2), sun); this.cam = new PerspectiveCamera(30, 1, 0.1, 40);
    this.disc = new Mesh(new CircleGeometry(1.75, 48), new MeshBasicMaterial({ color: 0x2fa8e0, transparent: true, opacity: 0.2 })); this.disc.rotation.x = -Math.PI / 2; this.scene.add(this.disc); this.show(this.want); this.watch = new ResizeObserver(() => this.fit()); this.watch.observe(this.canvas); this.fit(); this.last = performance.now(); const loop = () => { if (!this.alive) return; this.raf = requestAnimationFrame(loop); this.frame(); }; loop();
    let x = null; this.canvas.onpointerdown = (e) => { x = e.clientX; this.canvas.setPointerCapture(e.pointerId); }; this.canvas.onpointermove = (e) => { if (x !== null) { this.turn += (e.clientX - x) * 0.012; x = e.clientX; this.hold = 1.5; } }; this.canvas.onpointerup = this.canvas.onpointercancel = () => (x = null);
  }
  /** tab: suku cadang yang sedang dipilih; mobil berputar ke sisi yang menampilkannya. */
  look(tab) { this.open_ = ["rangka", "mesin", "suspensi"].includes(tab); const to = { mesin: 3.7, turbo: 3.7, sayap: 3.5, ban: 1.15, suspensi: 0.75 }[tab] ?? 0.6; this.turn = to; this.hold = 2.5; this.show(this.want); }
  show(kit) { this.want = kit; if (!this.opt || !this.scene) return; this.car?.destroy(); this.car = new Rider(this.opt, { look: packAvatar(savedAvatar()), name: "", slot: 0, tag: false, part: this.open_ ? `${kit}!` : kit }); this.car.char.root.visible = !this.open_; this.scene.add(this.car.root); this.pop = 1; }
  fit() { const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return; this.gl.setSize(w, h, false); this.cam.aspect = w / h; const d = 7.4 * Math.max(1, 1.25 / this.cam.aspect); this.cam.position.set(0, d * 0.36, d * 0.93); this.cam.lookAt(0, this.cam.aspect < 1.3 ? 0.2 : 0.62, 0); this.cam.updateProjectionMatrix(); }
  frame() { const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; this.hold = Math.max(0, (this.hold ?? 0) - dt); if (!this.hold) this.turn += dt * 0.5; this.pop = Math.max(0, this.pop - dt * 3.2); this.car.place({ x: 0, y: Math.sin(this.pop * 3.14) * 0.22, z: 0, a: this.turn, v: 1.2, pitch: 0, lean: 0, steer: 0 }, dt); this.gl.render(this.scene, this.cam); }
  close() { this.alive = false; cancelAnimationFrame(this.raf); this.watch?.disconnect(); this.car?.destroy(); clearKits(this.kits); this.disc?.geometry.dispose(); this.disc?.material.dispose(); this.assets.destroy(); this.gl?.dispose(); this.gl?.forceContextLoss(); const c = this.canvas.cloneNode(); this.canvas.replaceWith(c); }
}
