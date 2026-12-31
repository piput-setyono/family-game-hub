// Masukan pemain: joystick atau tombol kiri/kanan di layar sentuh, dan keyboard.
import { TILT } from "./kart-art.js";
import { tilt } from "../core/tilt.js";
import { prefs } from "../core/prefs.js";
const KEYS = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "gas", KeyW: "gas", ArrowDown: "brake", KeyS: "brake", Space: "drift", ShiftLeft: "drift", ShiftRight: "drift" };

export class Controls {
  constructor(root) {
    tilt.use("steer"); this.root = root; this.keys = new Set(); this.touch = { left: 0, right: 0, gas: 0, brake: 0, drift: 0 };
    this.stick = null; this.abort = new AbortController(); this.enabled = true;
    const on = (el, type, fn) => el.addEventListener(type, fn, { signal: this.abort.signal, passive: false });
    on(window, "keydown", (e) => { if (KEYS[e.code] && this.enabled) { e.preventDefault(); this.keys.add(KEYS[e.code]); } });
    on(window, "keyup", (e) => { if (KEYS[e.code]) this.keys.delete(KEYS[e.code]); });
    on(window, "blur", () => this.keys.clear()); // jari yang masih menekan tetap berlaku
    on(document, "visibilitychange", () => this.reset());

    // Area pedal: satu ibu jari boleh bergeser dari GAS ke DRIFT tanpa diangkat.
    const pointers = (this.pointers = new Map()), buttons = [...root.querySelectorAll("[data-hold]")];
    const sync = () => {
      const down = new Set(pointers.values()); for (const k of Object.keys(this.touch)) this.touch[k] = false;
      for (const b of buttons) { const held = down.has(b); if (held) this.touch[b.dataset.hold] = true; b.classList.toggle("held", held); }
    };
    this.syncButtons = sync;
    const hit = (e) => buttons.find((b) => { if (!b.offsetParent) return false; const r = b.getBoundingClientRect(), p = 8; return e.clientX > r.left - p && e.clientX < r.right + p && e.clientY > r.top - p && e.clientY < r.bottom + p; }) ?? null;
    on(root, "contextmenu", (e) => e.preventDefault());
    for (const zone of root.querySelectorAll("[data-zone]")) {
      on(zone, "pointerdown", (e) => { e.preventDefault(); zone.setPointerCapture(e.pointerId); pointers.set(e.pointerId, hit(e)); sync(); });
      on(zone, "pointermove", (e) => { if (pointers.has(e.pointerId)) { pointers.set(e.pointerId, hit(e)); sync(); } });
      for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) on(zone, t, (e) => { if (pointers.delete(e.pointerId)) sync(); });
    }

    const base = root.querySelector(".stick"), knob = root.querySelector(".stick-knob");
    this.knob = knob;
    let id = null;
    const move = (e) => {
      const r = base.getBoundingClientRect(), max = r.width / 2;
      let dx = e.clientX - (r.left + max), dy = e.clientY - (r.top + max); const d = Math.hypot(dx, dy), k = Math.min(1, max * 0.62 / (d || 1));
      knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      this.stick = d > max * 0.2 ? Math.atan2(dy / TILT, dx) : null;
    };
    on(base, "pointerdown", (e) => { e.preventDefault(); id = e.pointerId; base.setPointerCapture(id); move(e); });
    on(base, "pointermove", (e) => { if (e.pointerId === id) move(e); });
    for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) on(base, t, (e) => { if (e.pointerId === id) { id = null; this.stick = null; knob.style.transform = ""; } });
  }
  setMode(mode) { this.root.dataset.steer = mode; this.stick = null; }
  read() {
    if (!this.enabled) return { steer: 0, target: null, gas: false, brake: false, drift: false };
    const on = (k) => this.keys.has(k) || !!this.touch[k];
    const own = (on("right") ? 1 : 0) - (on("left") ? 1 : 0);
    return { steer: own || (tilt.active && this.stick === null ? tilt.x : 0), target: this.stick, gas: on("gas") || (prefs.gas === "auto" && !on("brake")), brake: on("brake"), drift: on("drift") };
  }
  reset() { this.keys.clear(); this.pointers.clear(); this.syncButtons(); this.stick = null; this.knob.style.transform = ""; }
  destroy() { tilt.use(null); this.reset(); this.abort.abort(); }
}
