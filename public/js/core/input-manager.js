// Sentuhan (multi-jari), keyboard, dan geser kamera. Tiap game cukup memberi tata letak:
//   { stick: true, look: true, buttons: [{ id: "jump", label: "Lompat", icon: "⤴", keys: ["Space"], side: "right", big: true }] }
import { el } from "../ui/dom.js";
import { tilt } from "./tilt.js";

const MOVE = { ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };

export class InputManager {
  constructor(host) {
    this.host = host; this.root = el("div", { class: "pad3d" }); host.append(this.root);
    this.keys = new Set(); this.release = []; this.enabled = true; this.reset();
    const typing = (e) => /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || document.querySelector("dialog[open]");
    this.onKey = (e) => {
      const down = e.type === "keydown"; if (down && (typing(e) || e.ctrlKey || e.metaKey)) return;
      const b = this.layout?.buttons.find((x) => x.keys?.includes(e.code));
      if (b) { this.press(b.id, `key:${e.code}`, down, e.repeat); if (e.target.tagName !== "BUTTON" || e.code !== "Enter") e.preventDefault(); }
      else if (MOVE[e.code]) { down ? this.keys.add(e.code) : this.keys.delete(e.code); e.preventDefault(); }
    };
    // Jendela kehilangan fokus (layar penuh, notifikasi): hanya keyboard yang dilepas; jari yang masih menekan tetap berlaku.
    this.onBlur = () => { this.keys.clear(); for (const id in this.holders) for (const s of [...this.holders[id]]) if (s !== "touch") this.press(id, s, false); };
    this.onHide = () => { if (document.hidden) this.reset(); };
    // Pengaman: bila akhir sentuhan sebuah tombol tidak pernah sampai, tombol dilepas saat tidak ada jari di layar.
    this.onLift = (e) => { if (!e.touches.length) for (const f of this.release) f(); };
    addEventListener("keydown", this.onKey); addEventListener("keyup", this.onKey); addEventListener("blur", this.onBlur); document.addEventListener("visibilitychange", this.onHide);
    for (const t of ["touchend", "touchcancel"]) addEventListener(t, this.onLift, { capture: true, passive: true });
  }
  reset() { this.keys.clear(); this.stick = { x: 0, y: 0 }; this.holders = {}; this.queue = new Set(); this.lookX = this.lookY = 0; this.root?.querySelectorAll(".on").forEach((e) => e.classList.remove("on")); if (this.nub) this.nub.style.transform = ""; }
  setLayout(layout) {
    tilt.use(layout.tilt); this.reset(); this.release = []; this.layout = { buttons: [], ...layout }; this.nub = null; const kids = [];
    if (layout.look) kids.push(this.lookArea());
    if (layout.stick) kids.push(this.stickArea());
    for (const side of ["left", "right"]) { const list = this.layout.buttons.filter((b) => (b.side ?? "right") === side); if (list.length) kids.push(el("div", { class: `keys3d ${side}${layout.stack ? " stack" : ""}` }, ...(layout.stack ? [el("div", { class: "minis" }, ...list.filter((b) => !b.big).map((b) => this.button(b))), ...list.filter((b) => b.big).map((b) => this.button(b))] : list.map((b) => this.button(b))))); }
    this.root.replaceChildren(...kids);
  }
  capture(node, start, move, end) {
    let id = null; this.release.push(() => { if (id !== null) { id = null; end(); } });
    // Sentuhan baru selalu diterima. Dulu tombol bisa terkunci mati bila akhir sentuhan sebelumnya hilang.
    node.addEventListener("pointerdown", (e) => { if (id !== null && id !== e.pointerId) end(); id = e.pointerId; try { node.setPointerCapture(id); } catch { /* penunjuk sudah hilang */ } e.preventDefault(); start(e); });
    node.addEventListener("pointermove", (e) => { if (e.pointerId === id) move(e); });
    const stop = (e) => { if (e.pointerId === id) { id = null; end(e); } };
    for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) node.addEventListener(t, stop);
    node.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  /** Joystick mengambang: pusatnya berada di tempat ibu jari pertama kali menyentuh. */
  stickArea() {
    const nub = (this.nub = el("i")), ring = el("div", { class: "ring3d" }, nub), area = el("div", { class: "stick3d", "aria-label": "Joystick" }, ring); let ox = 0, oy = 0; const R = 46;
    this.capture(area, (e) => { const b = area.getBoundingClientRect(); ox = e.clientX; oy = e.clientY; ring.style.left = `${ox - b.left}px`; ring.style.top = `${oy - b.top}px`; ring.classList.add("on"); },
      (e) => { let x = (e.clientX - ox) / R, y = (e.clientY - oy) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.nub.style.transform = `translate(${x * R}px,${y * R}px)`; const dead = Math.hypot(x, y) < 0.14; this.stick = dead ? { x: 0, y: 0 } : { x, y: -y }; },
      () => { this.stick = { x: 0, y: 0 }; nub.style.transform = ""; ring.classList.remove("on"); ring.style.left = ring.style.top = ""; });
    return area;
  }
  lookArea() { const area = el("div", { class: "look3d" }); let x = 0, y = 0; this.capture(area, (e) => { x = e.clientX; y = e.clientY; }, (e) => { this.lookX += e.clientX - x; this.lookY += e.clientY - y; x = e.clientX; y = e.clientY; }, () => {}); return area; }
  button(b) {
    const node = el("button", { type: "button", class: `key3d${b.big ? " big" : ""}`, "data-key": b.id, "aria-label": b.label }, el("i", { textContent: b.icon }), el("span", { textContent: b.label }));
    this.capture(node, () => this.press(b.id, "touch", true), () => { if (!this.held(b.id)) this.press(b.id, "touch", true, true); }, () => this.press(b.id, "touch", false)); return node;
  }
  press(id, source, down, repeat) {
    const h = (this.holders[id] ??= new Set()); if (down) { if (!repeat && !h.size) this.queue.add(id); h.add(source); } else h.delete(source);
    this.root.querySelector(`[data-key="${id}"]`)?.classList.toggle("on", h.size > 0);
  }
  /** Mengganti gambar/tulisan tombol saat bermain, misalnya item yang didapat. */
  setButton(id, { icon, label, lit }) { const b = this.root.querySelector(`[data-key="${id}"]`); if (!b) return; if (icon) b.firstElementChild.textContent = icon; if (label) b.lastElementChild.textContent = label; b.classList.toggle("lit", !!lit); }
  held(id) { return this.enabled && (this.holders[id]?.size ?? 0) > 0; }
  /** true sekali saja untuk tiap ketukan, walau langkah fisika berjalan beberapa kali per bingkai. */
  take(id) { return this.queue.delete(id) && this.enabled; }
  /** Setir -1..1 (kanan positif): tombol lebih dulu, lalu kemiringan perangkat. */
  steer() { if (!this.enabled) return 0; const b = (this.held("right") ? 1 : 0) - (this.held("left") ? 1 : 0); return b || (tilt.active ? tilt.x : 0); }
  /** Arah gerak -1..1; y positif = maju. */
  move() {
    if (!this.enabled) return { x: 0, y: 0 };
    let { x, y } = this.stick; for (const k of this.keys) { x += MOVE[k][0]; y += MOVE[k][1]; }
    if (!x && !y && tilt.active && this.layout?.tilt !== "steer") { x = tilt.x; y = this.layout.tilt === "fly" ? -tilt.y : tilt.y; } const l = Math.hypot(x, y); return l > 1 ? { x: x / l, y: y / l } : { x, y };
  }
  takeLook() { const v = this.lookX; this.lookX = 0; return v; }
  takeLookY() { const v = this.lookY; this.lookY = 0; return v; }
  destroy() { tilt.use(null); removeEventListener("keydown", this.onKey); removeEventListener("keyup", this.onKey); removeEventListener("blur", this.onBlur); document.removeEventListener("visibilitychange", this.onHide); for (const t of ["touchend", "touchcancel"]) removeEventListener(t, this.onLift, { capture: true }); this.root.remove(); }
}
