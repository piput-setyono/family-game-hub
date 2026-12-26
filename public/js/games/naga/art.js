// Semua gambar Naga Kecil: SVG buatan sendiri. Hanya berisi teks tetap, tidak pernah teks dari pemain.
import { PIECES } from "../../shared/naga.js";

const INK = "#0d1b4c", S = `stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
const SHAPE = {
  bintang: `<path d="M50 8l13 27 30 4-22 21 6 30-27-15-27 15 6-30L7 39l30-4z"/>`,
  matahari: `<g>${Array.from({ length: 8 }, (_, i) => `<path d="M42 20L50 3l8 17z" transform="rotate(${i * 45} 50 50)"/>`).join("")}</g><circle cx="50" cy="50" r="27"/>`,
  daun: `<path d="M14 86C6 40 36 10 90 10c2 54-26 86-68 72M14 90L62 40" />`,
  tetes: `<path d="M50 7c20 28 30 40 30 54a30 30 0 0 1-60 0C20 47 30 35 50 7z"/>`,
  bulan: `<path d="M62 8a43 43 0 1 0 30 58A36 36 0 0 1 62 8z"/>`,
  hati: `<path d="M50 90C10 62 6 44 8 34 12 12 40 10 50 32 60 10 88 12 92 34c2 10-2 28-42 56z"/>`,
};
const FRUIT = {
  apel: `<path d="M50 34c-14-12-38-4-38 22 0 22 16 38 28 38 5 0 6-2 10-2s5 2 10 2c12 0 28-16 28-38 0-26-24-34-38-22z" fill="#ff5a4d"/><path d="M50 34c0-10 3-18 10-24" fill="none"/><path d="M56 20c8-12 20-12 28-8-6 12-18 14-28 8z" fill="#3ecf7a"/>`,
  pisang: `<path d="M22 12c-6 40 14 70 62 72 6 0 8-10 2-12C56 66 40 44 36 12c-2-6-12-6-14 0z" fill="#ffd23f"/><path d="M34 40c8 18 20 28 36 34" fill="none" stroke-width="3" opacity=".5"/>`,
  anggur: `<g fill="#9b6cf0">${[[30, 38], [50, 36], [70, 38], [40, 55], [60, 55], [50, 73]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13"/>`).join("")}</g><path d="M50 26V8" fill="none"/><path d="M52 16c8-10 20-10 26-4-6 10-16 12-26 4z" fill="#3ecf7a"/>`,
};
const wrap = (inner, cls = "") => `<svg class="ico ${cls}" viewBox="0 0 100 100" ${S} aria-hidden="true">${inner}</svg>`;
export const pieceIcon = (id) => wrap(`<g fill="${PIECES[id].color}">${SHAPE[id]}</g>`);
export const fruitIcon = (id) => wrap(FRUIT[id]);
export const skyIcon = (open) => wrap(open ? `<g fill="#ffd23f">${SHAPE.matahari}</g><path d="M40 47v2M60 47v2M40 58q10 9 20 0" fill="none"/>` : `<path d="M24 62a18 18 0 0 1 2-36 24 24 0 0 1 45 2 17 17 0 0 1 5 34z" fill="#6d7596"/><path d="M52 58L38 78h12l-6 18 20-26H52l6-12z" fill="#ffd23f"/>`);
export const hammerIcon = wrap(`<path d="M44 40h14l3 54H41z" fill="#c98a4b"/><path d="M14 12h52c14 0 20 6 22 18l-22 2v8H14z" fill="#b9c4dc"/>`);
export const pumpIcon = wrap(`<path d="M50 6c26 0 38 20 38 36 0 18-20 30-26 40H38C32 72 12 60 12 42 12 26 24 6 50 6z" fill="#ff6f5e"/><path d="M50 6c-14 10-18 54-8 76M50 6c14 10 18 54 8 76" fill="none"/><path d="M38 86h24v10H38z" fill="#c98a4b"/>`);
export const spoonIcon = wrap(`<path d="M46 50h8l3 46H43z" fill="#c98a4b"/><ellipse cx="50" cy="30" rx="24" ry="26" fill="#e8b36d"/><path d="M34 26c4-12 28-12 32 0-4 14-28 14-32 0z" fill="#ff5a4d"/>`);
export const landIcon = wrap(`<path d="M50 8v52M28 42l22 24 22-24" fill="none" stroke-width="12"/><path d="M12 88h76" stroke-width="10"/>`);
export const arrowIcon = (lane) => wrap(`<path d="M50 8L88 48H66v42H34V48H12z" fill="#ffd23f" transform="rotate(${(lane - 1) * 42} 50 50)"/>`);

/** Naga menghadap depan; kaki di (0,0). Bagian bernama digerakkan CSS. */
export function dragon({ body = "#43cfa8", dark = "#23a583", belly = "#fff1c9", wing = "#ff8f80", mama = false } = {}) {
  const W = (s) => `<g transform="scale(${s},1)"><g class="d-wing"><path d="M34-78C62-128 104-126 118-104c-14 0-18 8-18 18-12-6-20 0-22 12-12-6-22-2-30 10z" fill="${wing}" ${S}/></g></g>`;
  return `<g class="d-tail"><path d="M-26-22C-70-6-92-26-86-54c10 14 26 18 56 2z" fill="${body}" ${S}/><path d="M-86-52l-14-12 4 22z" fill="${wing}" ${S}/></g>${W(1)}${W(-1)}
  <g class="d-body"><ellipse cx="-24" cy="-8" rx="20" ry="11" fill="${dark}" ${S}/><ellipse cx="24" cy="-8" rx="20" ry="11" fill="${dark}" ${S}/>
  <g class="d-tummy"><ellipse cx="0" cy="-50" rx="45" ry="44" fill="${body}" ${S}/><ellipse cx="0" cy="-44" rx="29" ry="32" fill="${belly}"/><path d="M-24-54q24 8 48 0M-27-40q27 9 54 0M-23-26q23 8 46 0" fill="none" stroke="#e5c98c" stroke-width="3"/></g>
  <path class="d-armL" d="M-40-62q-20 8-18 26" fill="none" stroke="${INK}" stroke-width="20" stroke-linecap="round"/><path class="d-armL" d="M-40-62q-20 8-18 26" fill="none" stroke="${body}" stroke-width="12" stroke-linecap="round"/>
  <path class="d-armR" d="M40-62q20 8 18 26" fill="none" stroke="${INK}" stroke-width="20" stroke-linecap="round"/><path class="d-armR" d="M40-62q20 8 18 26" fill="none" stroke="${body}" stroke-width="12" stroke-linecap="round"/>
  <g class="d-head"><path d="M-34-158l-10-28 26 14zM34-158l10-28-26 14z" fill="#ffd23f" ${S}/><path d="M-12-166l12-20 12 20z" fill="${wing}" ${S}/>
  <path d="M0-168c40 0 62 20 60 48-2 26-28 38-60 38s-58-12-60-38c-2-28 20-48 60-48z" fill="${body}" ${S}/>
  <ellipse cx="0" cy="-104" rx="34" ry="18" fill="${belly}"/><ellipse cx="-10" cy="-112" rx="3" ry="4" fill="${INK}"/><ellipse cx="10" cy="-112" rx="3" ry="4" fill="${INK}"/>
  <g class="d-eye"><ellipse cx="-28" cy="-132" rx="13" ry="16" fill="#fff" ${S}/><ellipse cx="28" cy="-132" rx="13" ry="16" fill="#fff" ${S}/><circle cx="-25" cy="-130" r="8" fill="${INK}"/><circle cx="25" cy="-130" r="8" fill="${INK}"/><circle cx="-22" cy="-134" r="3" fill="#fff"/><circle cx="28" cy="-134" r="3" fill="#fff"/></g>
  ${mama ? `<path d="M-44-146l-8-6M-38-150l-5-8M44-146l8-6M38-150l5-8" ${S}/>` : ""}
  <ellipse cx="-46" cy="-110" rx="8" ry="5" fill="#ff8fa8" opacity=".8"/><ellipse cx="46" cy="-110" rx="8" ry="5" fill="#ff8fa8" opacity=".8"/>
  <path class="m-smile" d="M-14-101q14 13 28 0" fill="none" ${S}/><path class="m-open" d="M-16-103h32c0 22-32 22-32 0z" fill="#c23b4e" ${S}/><path class="m-sad" d="M-12-94q12-11 24 0" fill="none" ${S}/></g></g>`;
}
const cloud = (x, y, k, o = 1) => `<path transform="translate(${x} ${y}) scale(${k})" d="M-46 18a20 20 0 0 1 2-40 28 28 0 0 1 52-6 22 22 0 0 1 36 18 15 15 0 0 1 0 28z" fill="#fff" opacity="${o}"/>`;
const tree = (x, y, k, c = "#2fae72") => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-6 0h12v-26H-6z" fill="#9a673c" ${S}/><circle cy="-48" r="30" fill="${c}" ${S}/><circle cx="-10" cy="-56" r="8" fill="#fff" opacity=".25"/></g>`;
const sky = (a, b, id) => `<defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect x="-300" width="1200" height="450" fill="url(#${id})"/>`;
const hills = `<path d="M-300 300q140-110 260-30t230-30 250 10 460-20v230H-300z" fill="#a8e6c1"/><path d="M-300 340q180-80 330-20t300-20 570 0v160H-300z" fill="#7fd6a0"/>`;

export const GAP = [170, 430];
export function bridgeScene(plan) {
  const w = (GAP[1] - GAP[0]) / plan.bridge.length, s = Math.min(w - 6, 46);
  return `${sky("#7fd6f5", "#e2f8ff", "nsk")}<g class="drift">${cloud(90, 70, 0.8, 0.9)}${cloud(470, 50, 1, 0.9)}${cloud(300, 100, 0.55, 0.8)}</g>${hills}
  <path d="M150 300h300v170H150z" fill="#3a8fc4"/><g class="river"><path d="M130 392q20-12 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0M150 424q20-10 40 0t40 0 40 0 40 0 40 0 40 0" fill="none" stroke="#bff0ff" stroke-width="6" stroke-linecap="round"/></g>
  <path d="M-300 290h460l14 22-16 40 12 50-14 60H-300z" fill="#b97a4a" ${S}/><path d="M-300 278h462q10 0 10 16-20 14-40 4-20 16-44 2-26 14-50 0-22 12-44 0H-300z" fill="#4fc98a" ${S}/>
  <path d="M900 290H440l-14 22 16 40-12 50 14 60h460z" fill="#b97a4a" ${S}/><path d="M900 278H438q-10 0-10 16 20 14 40 4 20 16 44 2 26 14 50 0 22 12 44 0h300z" fill="#4fc98a" ${S}/>
  ${tree(24, 284, 1)}${tree(-40, 284, 1.2, "#3dbb7f")}${tree(575, 284, 1.1)}
  <path d="M166 292v-54M434 292v-54" stroke="${INK}" stroke-width="14" stroke-linecap="round"/><path d="M166 292v-54M434 292v-54" stroke="#c98a4b" stroke-width="7" stroke-linecap="round"/><path d="M166 244Q300 290 434 244M166 292Q300 306 434 292" fill="none" stroke="#7a5230" stroke-width="5"/>
  ${plan.bridge.map((id, i) => `<g transform="translate(${GAP[0] + w * (i + 0.5)} ${298 + Math.sin(((i + 0.5) / plan.bridge.length) * Math.PI) * 6})"><rect class="slot" x="${-w / 2 + 3}" y="-10" width="${w - 6}" height="24" rx="6" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="6 6"/><g class="plank" data-p="${i}"><rect x="${-w / 2 + 1}" y="-14" width="${w - 2}" height="32" rx="7" fill="#e8b36d" ${S}/><g transform="translate(${-s / 2} ${-14 - s}) scale(${s / 100})" ${S} fill="${PIECES[id].color}">${SHAPE[id]}</g></g></g>`).join("")}
  <g id="nHammer" class="hammer"><g ${S}><path d="M-5-50H9l3 60H-8z" fill="#c98a4b"/><path d="M-34-76h54c12 0 16 6 18 16l-18 2v8h-54z" fill="#b9c4dc"/></g></g>
  <g class="walker" transform="translate(95 284)"><g id="nHero" class="dragon"><g transform="scale(.72)">${dragon()}</g></g></g>`;
}
export function feedScene() {
  return `${sky("#ffd9a8", "#fff3d6", "nsk")}<g class="drift">${cloud(110, 70, 0.8, 0.7)}${cloud(480, 60, 0.9, 0.7)}</g><path d="M-300 330q200-60 400-30t400-10 400 10v160H-300z" fill="#8fdc9d"/>${tree(50, 330, 1.5)}${tree(552, 336, 1.6, "#3dbb7f")}
  <path d="M-300 372q300-30 600-14t600 0v100H-300z" fill="#4fc98a"/>
  <g transform="translate(300 388)"><ellipse rx="110" ry="14" fill="${INK}" opacity=".15"/><g id="nHero" class="dragon"><g transform="scale(1.42)">${dragon()}</g></g></g>
  <g id="nBowl" transform="translate(300 416)"><g id="nFruits"></g><path d="M-92-20H92c0 34-34 48-92 48S-92 14-92-20z" fill="#4f9cff" ${S}/><path d="M-80-8q80 14 160 0" fill="none" stroke="#fff" stroke-width="5" opacity=".6"/></g>`;
}
export const fruitPile = (bowl) => Object.entries(bowl ?? {}).flatMap(([f, n]) => Array(n).fill(f)).map((f, i, a) => { const row = i < 9 ? 0 : 1, col = i % 9, n = Math.min(9, a.length - row * 9); return `<g transform="translate(${(col - (n - 1) / 2) * 19 - 15} ${-52 - row * 20})"><g transform="scale(.32)" ${S}>${FRUIT[f]}</g></g>`; }).join("");
export const flyingFruit = (f) => `<g transform="scale(.42) translate(-50 -50)" ${S}>${FRUIT[f]}</g>`;
export const LANE_X = [160, 300, 440];
export function skyScene(plan) {
  return `${sky("#5b8def", "#ffd3c2", "nsk")}<g class="stars">${Array.from({ length: 16 }, (_, i) => `<circle cx="${(i * 97) % 600}" cy="${(i * 53) % 170}" r="${1.5 + (i % 3)}" fill="#fff"/>`).join("")}</g>
  <g class="fall">${cloud(60, 60, 0.7, 0.5)}${cloud(540, 200, 0.8, 0.5)}${cloud(330, 330, 0.6, 0.4)}${cloud(40, 290, 0.9, 0.5)}</g>
  <g id="nLand"><path d="M-300 392q300-50 600-20t600 0v120H-300z" fill="#4fc98a" ${S}/><g transform="translate(486 392) scale(.9)" ${S}><path d="M-60 0v-90h22v14h20v-14h36v14h20v-14h22V0z" fill="#d7c5f5"/><path d="M-20 0v-34a20 20 0 0 1 40 0V0z" fill="#6b4a8f"/><path d="M0-90v-50l28 12-28 12" fill="#ff6f5e"/></g><g transform="translate(130 408)"><g class="dragon happy"><g transform="scale(1)">${dragon({ body: "#a583f2", dark: "#7d5bd0", wing: "#ffb84d", mama: true })}</g></g></g></g>
  <g id="nGates"></g>
  <g id="nBalloon" style="transform:translate(300px,330px)"><g class="sway"><path d="M-26-22L-44-92M26-22l18-70M0-22v-70" stroke="${INK}" stroke-width="4"/><g id="nBag"><path d="M0-250c62 0 88 44 88 84 0 42-44 62-56 82h-64c-12-20-56-40-56-82 0-40 26-84 88-84z" fill="#ff6f5e" ${S}/><path d="M0-250c-34 20-42 120-16 166h32c26-46 18-146-16-166z" fill="#ffd23f" ${S}/><ellipse cx="-52" cy="-196" rx="12" ry="22" fill="#fff" opacity=".4" transform="rotate(24 -52 -196)"/></g>
  <g id="nHero" class="dragon"><g transform="translate(0 28) scale(.55)">${dragon()}</g></g><path d="M-44-8h88l-8 46h-72z" fill="#c98a4b" ${S}/><path d="M-40 8h80M-37 24h74" stroke="#8a5a2c" stroke-width="4"/></g></g>
  <g transform="translate(26 60)"><path d="M0 0v300" stroke="${INK}" stroke-width="12" stroke-linecap="round"/><path d="M0 0v300" stroke="#fff" stroke-width="6" stroke-linecap="round"/>${plan.sky.map((_, i) => `<circle cy="${300 - (300 * (i + 1)) / plan.sky.length}" r="6" fill="#fff" stroke="${INK}" stroke-width="3"/>`).join("")}<circle id="nHeight" r="12" fill="#43cfa8" ${S} style="transform:translateY(300px)"/></g>`;
}
export const gates = () => LANE_X.map((x, i) => `<g transform="translate(${x} 62)"><g class="gate" data-g="${i}" style="animation-delay:${i * 80}ms"><path d="M-58 24a25 25 0 0 1 2-50 35 35 0 0 1 65-8 28 28 0 0 1 45 23 18 18 0 0 1 0 35z" fill="#eef2ff" ${S}/><text class="q" y="12" text-anchor="middle" font-family="'Baloo 2'" font-weight="800" font-size="40" fill="${INK}">?</text><g class="sun" transform="translate(-34 -40) scale(.68)" ${S} fill="#ffd23f">${SHAPE.matahari}</g><g class="bolt" transform="translate(-30 -6) scale(.6)" ${S}><path d="M52 10L38 40h12l-6 34 26-42H58l8-22z" fill="#ffd23f"/></g></g></g>`).join("");
export const coverSvg = () => `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400"><style>.m-open,.m-sad{display:none}</style>${sky("#7fd6f5", "#fff0d0", "nsk")}<rect width="640" height="400" fill="url(#nsk)"/>${cloud(120, 80, 1.1)}${cloud(530, 60, 1)}${`<path d="M-10 330q160-70 330-30t330-10v120H-10z" fill="#7fd6a0"/>`}${tree(70, 350, 1.5)}${tree(585, 356, 1.6)}<path d="M-10 362q300-30 660 0v50H-10z" fill="#4fc98a"/><g transform="translate(400 372) scale(1.75)">${dragon({ body: "#a583f2", dark: "#7d5bd0", wing: "#ffb84d", mama: true })}</g><g transform="translate(225 384) scale(1.35)">${dragon()}</g></svg>`;
