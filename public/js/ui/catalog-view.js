// Beranda: kartu game yang dikelompokkan menurut jenis permainannya.
import { el } from "./dom.js";
import { CARDS, GROUPS } from "../shared/catalog.js";
import { GAMES } from "../shared/games.js";

const CANVAS = { island: [1040, 624, "k"], coverFace: [640, 400, "f"], coverMaze: [640, 400, "m"], coverNaga: [640, 400, "n"] };
function cover(name) { if (!name.startsWith("canvas:")) return el("img", { class: "cover", src: `./assets/covers/${name}.webp`, alt: "", width: 640, height: 366, loading: "lazy" }); const id = name.slice(7), [width, height] = CANVAS[id]; return el("canvas", { id, width, height, "aria-hidden": "true" }); }
export function drawCatalog(root, onPlay) {
  root.replaceChildren(...GROUPS.map(([title, ids]) => el("section", { class: "cat", style: `--n:${ids.length}` }, el("h2", { class: "cathead", textContent: title }), el("div", { class: "games" }, ...ids.map((id) => {
    const c = CARDS[id], max = Math.max(...c.play.map((p) => GAMES[p.game].max)), min = Math.min(...c.play.map((p) => GAMES[p.game].min)), b = el("button", { class: "btn go", type: "button", "data-create": id, textContent: "Main" }); b.onclick = () => onPlay(id, b);
    return el("article", { class: `gcard${c.cover.startsWith("canvas:") ? ` ${CANVAS[c.cover.slice(7)][2]}` : ""}` }, cover(c.cover), el("h2", { textContent: c.name }), el("p", {}, c.desc, " ", el("span", { class: "nw", textContent: `${min}-${max} pemain.` })), b);
  })))));
}
