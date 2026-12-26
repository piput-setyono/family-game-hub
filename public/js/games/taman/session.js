// Layar Taman 3D: menghubungkan engine, adegan, dan tombol antarmuka.
import { $, el, show, toast } from "../../ui/dom.js";
import { Engine3D } from "../../core/engine3d.js";
import { QUALITY } from "../../core/performance-manager.js";
import { AVATAR, AVATAR_KEYS, cleanAvatar, randomAvatar, savedAvatar, saveAvatar } from "../../core/avatar.js";
import { MODES, ParkScene } from "./scene.js";

export class ParkSession {
  constructor() { this.alive = true; }
  async open() {
    show("world3d"); $("w3Load").hidden = false; $("w3Error").hidden = true; $("w3Bar").style.transform = "scaleX(0)"; $("w3Style").hidden = true;
    try {
      this.engine = new Engine3D($("w3View"), { onNotice: toast }); this.engine.onQuality = () => this.paint();
      const scene = await this.engine.start(ParkScene, { onChange: () => this.paint() }, (p) => { if (this.alive) $("w3Bar").style.transform = `scaleX(${p})`; });
      if (!this.alive || !scene) return; this.scene = scene;
    } catch (e) {
      console.warn("taman", e); if (!this.alive) return; this.engine?.destroy(); this.engine = null; $("w3Load").hidden = true; $("w3Error").hidden = false; $("w3ErrorText").textContent = ["GraphicsError", "AssetError"].includes(e.name) ? e.message : "Taman 3D belum bisa dibuka. Coba lagi ya."; return;
    }
    $("w3Load").hidden = true;
    $("w3Modes").replaceChildren(...Object.entries(MODES).map(([id, m]) => el("button", { type: "button", "data-mode": id, "aria-pressed": "false", onclick: () => this.setMode(id) }, el("i", { textContent: m.icon }), el("span", { textContent: m.name }))));
    $("w3Quality").onclick = () => { const k = Object.keys(QUALITY), q = k[(k.indexOf(this.engine.perf.quality) + 1) % k.length]; this.engine.setQuality(q); toast(`Grafis ${QUALITY[q].name}`); };
    $("w3Random").onclick = () => this.dress(randomAvatar());
    this.setMode("jalan"); this.onSize = () => this.frameStyle(); addEventListener("resize", this.onSize); this.timer = setInterval(() => this.paint(), 1000);
  }
  setMode(id) { this.scene.setMode(id); $("w3Style").hidden = id !== "gaya"; if (id === "gaya") { this.rows(); this.frameStyle(); } $("w3Tip").textContent = MODES[id].tip; $("w3Tip").classList.remove("on"); void $("w3Tip").offsetWidth; $("w3Tip").classList.add("on"); this.engine.audio.play("tap"); this.paint(); }
  /** Karakter tetap terlihat di samping (mendatar) atau di atas (tegak) panel gaya. */
  frameStyle() { if (this.scene?.mode !== "gaya") return; const wide = innerWidth > innerHeight, c = this.engine.cameras; c.spec.dist = wide ? 3.1 : 4.4; c.shift(wide ? 0.2 : 0, wide ? 0 : 0.17); }
  paint() {
    const s = this.scene; if (!s || !this.engine) return; const st = this.engine.stats();
    for (const b of $("w3Modes").children) b.setAttribute("aria-pressed", String(b.dataset.mode === s.mode));
    $("w3Score").textContent = s.mode === "pesawat" ? `⭕ ${s.ringNo}` : `⭐ ${s.got}`; $("w3Fps").textContent = st.fps ? `${Math.round(st.fps)} FPS` : "… FPS"; $("w3Quality").textContent = QUALITY[st.quality].name;
  }
  dress(a) { this.avatar = cleanAvatar(a); saveAvatar(this.avatar); this.scene.me.dress(this.avatar); this.scene.me.shadows(this.engine.perf.spec.shadows); this.scene.cheer = 0.9; this.engine.audio.play("tap"); this.rows(); }
  rows() {
    const a = (this.avatar ??= savedAvatar()), turn = (k, d) => { const n = AVATAR[k].items.length; this.dress({ ...a, [k]: (a[k] + d + n) % n }); };
    $("w3Rows").replaceChildren(...AVATAR_KEYS.map((k) => { const { label, items } = AVATAR[k], [value, name] = items[a[k]], sw = el("b", { textContent: name ?? "" }); if (!name) { sw.className = "swatch"; sw.style.background = value; } return el("div", { "data-style": k }, el("span", { textContent: label }), el("button", { type: "button", class: "round sm", textContent: "‹", "aria-label": `${label} sebelumnya`, onclick: () => turn(k, -1) }), sw, el("button", { type: "button", class: "round sm", textContent: "›", "aria-label": `${label} berikutnya`, onclick: () => turn(k, 1) })); }));
  }
  resumeAudio() { this.engine?.audio.resume(); }
  destroy() { this.alive = false; clearInterval(this.timer); removeEventListener("resize", this.onSize); this.engine?.destroy(); this.engine = null; this.scene = null; $("w3Modes").replaceChildren(); }
}
