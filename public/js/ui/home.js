import { $, h } from "./dom.js";
import { CHARACTERS, CHARACTER_IDS } from "../shared/config.js";
import { DECOR, WORLD, spawnPoint } from "../shared/track.js";
import { portrait, kartSheet, kartFrame, TILT } from "../game/kart-art.js";
import { paintGround, decorTextures, TOP } from "../game/world-art.js";

const A = ["Rubah", "Panda", "Naga", "Komet", "Bintang", "Awan", "Jeruk", "Petir", "Kancil", "Kiwi", "Mochi", "Robot"], B = ["Kilat", "Ceria", "Super", "Ajaib", "Turbo", "Biru", "Emas", "Lucu", "Hebat", "Gesit"];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export function randomName() { let n; do n = `${pick(A)} ${pick(B)}`; while (n.length > 14); return n; }

/** Pemilih karakter; dipakai di beranda dan dialog lobby. */
export function charPicker(root, stats, value, onPick) {
  const draw = (id) => {
    for (const b of root.children) b.setAttribute("aria-checked", b.dataset.id === id);
    if (!stats) return;
    const c = CHARACTERS[id], bar = (label, v) => h("span", { class: "stat" }, label, h("i", { style: `--v:${Math.round(35 + (v - 0.93) * 380)}%` }));
    stats.replaceChildren(h("b", {}, `${c.name} si ${c.animal}`), bar("Laju", c.speed), bar("Gas", c.accel), bar("Belok", c.turn));
  };
  root.replaceChildren(...CHARACTER_IDS.map((id) => {
    const b = h("button", { type: "button", class: "char", role: "radio", title: CHARACTERS[id].animal, onclick: () => { draw(id); onPick(id); } }, h("img", { src: portrait(id), alt: `${CHARACTERS[id].name} si ${CHARACTERS[id].animal}`, draggable: false }));
    b.dataset.id = id; return b;
  }));
  draw(value);
}

/** Miniatur pulau yang sama dengan arena sebenarnya. */
export function drawIsland(root) {
  const S = 0.5, cv = paintGround(S), out = Object.assign(document.createElement("canvas"), { width: cv.width, height: cv.height + 60 }), c = out.getContext("2d");
  c.drawImage(cv, 0, 60);
  const tex = decorTextures(), jobs = DECOR.map((d) => ({ y: d.y, t: tex[d.kind + d.v], x: d.x, s: d.size * 1.5 }));
  CHARACTER_IDS.forEach((id, i) => { const p = spawnPoint(i), q = { x: p.x + 160 - (i >> 1) * 125, y: p.y }; jobs.push({ y: q.y, x: q.x, kart: kartSheet(id, 1), a: p.a }); });
  for (const j of jobs.sort((a, b) => a.y - b.y)) {
    const X = j.x * S, Y = 60 + (TOP + j.y * TILT) * S;
    if (j.kart) { const k = j.kart, f = kartFrame(j.a), w = k.size * 0.95; c.drawImage(k.canvas, (f % 8) * k.size, (f >> 3) * k.size, k.size, k.size, X - w / 2, Y - w * 0.66, w, w); } else { const w = (j.t.canvas.width / j.t.S) * j.s * S, H = (j.t.canvas.height / j.t.S) * j.s * S; c.drawImage(j.t.canvas, X - w / 2, Y - H * 0.95, w, H); }
  }
  root.replaceChildren(out);
  return WORLD;
}
