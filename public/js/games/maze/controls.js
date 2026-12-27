// Kontrol Maze Room: joystick + geser layar + tombol di HP; WASD + mouse di komputer.
import { tilt } from "../../core/tilt.js";
const KEYS = { KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", KeyD: "right", ArrowLeft: "tl", ArrowRight: "tr", ShiftLeft: "run", ShiftRight: "run" };
export class MazeControls {
  constructor(root, act) {
    tilt.use("look"); this.root = root; this.act = act; this.keys = new Set(); this.stick = { f: 0, s: 0 }; this.run = false; this.look = { x: 0, y: 0 }; this.abort = new AbortController();
    const on = (e, t, f) => e.addEventListener(t, f, { signal: this.abort.signal, passive: false }), $ = (q) => root.querySelector(q);
    on(window, "keydown", (e) => {
      if (document.querySelector("dialog[open]")) return;
      if (KEYS[e.code]) { this.keys.add(KEYS[e.code]); e.preventDefault(); } else if (e.repeat) return;
      else if (e.code === "KeyE") act.use(); else if (e.code === "Tab" || e.code === "KeyM") { e.preventDefault(); act.map(); } else if (/^Digit[1-3]$/.test(e.code)) act.item(Number(e.code[5]) - 1); else if (e.code === "KeyQ") act.item(0);
    });
    on(window, "keyup", (e) => this.keys.delete(KEYS[e.code])); on(window, "blur", () => this.keys.clear()); on(document, "visibilitychange", () => this.reset()); on(root, "contextmenu", (e) => e.preventDefault());
    // Mouse: klik sekali untuk mengunci penunjuk; bila tidak didukung, tahan lalu geser.
    const view = $("#mazeView"); let held = false;
    on(view, "pointerdown", (e) => { if (e.pointerType !== "mouse") return; held = true; view.requestPointerLock?.()?.catch?.(() => {}); });
    on(window, "pointerup", () => { held = false; });
    on(document, "mousemove", (e) => { if (document.pointerLockElement === view || held) this.turn(e.movementX * 0.0024, e.movementY * 0.0024); });
    on(document, "pointerlockchange", () => act.locked(document.pointerLockElement === view));
    // Sentuh
    const area = $(".look"), base = $(".stick"), knob = $(".stick-knob"); this.knob = knob; let lookId = null, last = null, stickId = null;
    on(area, "pointerdown", (e) => { e.preventDefault(); if (lookId === null || e.isPrimary) { lookId = e.pointerId; last = e; area.setPointerCapture(e.pointerId); } });
    on(area, "pointermove", (e) => { if (e.pointerId !== lookId) return; this.turn((e.clientX - last.clientX) * 0.0062, (e.clientY - last.clientY) * 0.0048); last = e; });
    for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) on(area, t, (e) => { if (e.pointerId === lookId) lookId = null; });
    const move = (e) => { const r = base.getBoundingClientRect(), m = r.width / 2, dx = e.clientX - r.left - m, dy = e.clientY - r.top - m, d = Math.hypot(dx, dy), k = Math.min(1, (m * 0.62) / (d || 1)); knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; const g = d < m * 0.16 ? 0 : Math.min(1, d / (m * 0.6)) / (d || 1); this.stick = { f: -dy * g, s: dx * g }; };
    on(base, "pointerdown", (e) => { e.preventDefault(); stickId = e.pointerId; base.setPointerCapture(e.pointerId); move(e); }); on(base, "pointermove", (e) => { if (e.pointerId === stickId) move(e); });
    for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) on(base, t, (e) => { if (e.pointerId === stickId) { stickId = null; this.stick = { f: 0, s: 0 }; knob.style.transform = ""; } });
    const run = $("#mzRun"); on(run, "pointerdown", (e) => { e.preventDefault(); this.run = !this.run; run.classList.toggle("held", this.run); }); // ketuk = lari terus, ketuk lagi = jalan
    on($("#mzAct"), "pointerdown", (e) => { e.preventDefault(); act.use(); }); on($("#mzMapBtn"), "pointerdown", (e) => { e.preventDefault(); act.map(); });
  }
  turn(x, y) { this.look.x += x; this.look.y += y; }
  read(dt) {
    const k = (n) => (this.keys.has(n) ? 1 : 0); this.look.x += (k("tr") - k("tl")) * 2.4 * dt; if (tilt.active) { const g = tilt.takeLook(); this.look.x -= g.yaw * 1.2; this.look.y -= g.pitch; } const look = this.look; this.look = { x: 0, y: 0 };
    return { f: k("up") - k("down") || this.stick.f, s: k("right") - k("left") || this.stick.s, run: this.run || this.keys.has("run"), look };
  }
  reset() { this.keys.clear(); this.stick = { f: 0, s: 0 }; this.knob.style.transform = ""; }
  destroy() { tilt.use(null); this.reset(); this.abort.abort(); this.root.querySelector("#mzRun").classList.remove("held"); if (document.pointerLockElement) document.exitPointerLock(); }
}
