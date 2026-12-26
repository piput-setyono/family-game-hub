import { $, el } from "./dom.js";
import { CHARACTERS } from "../shared/config.js";
import { portrait } from "../game/kart-art.js";

export function renderResults(room, uid) {
  const list = room.data.results ?? [], top = list[0];
  $("winner").textContent = !top ? "Balapan selesai!" : top.uid === uid ? "Kamu juaranya!" : `${top.name} juaranya!`;
  $("podium").replaceChildren(...[1, 0, 2].filter((i) => list[i]).map((i) => el("div", { class: `step s${i + 1}` },
    el("img", { src: portrait(list[i].char), alt: CHARACTERS[list[i].char].animal }), el("b", { textContent: list[i].name }), el("span", { textContent: i + 1 }))));
  $("finalBoard").replaceChildren(...list.map((r) => el("li", { class: r.uid === uid ? "me" : "" },
    el("em", { textContent: r.rank }), el("b", { textContent: r.name }),
    el("small", { textContent: `${r.coins} koin · ${r.gems} kristal · ${r.laps} putaran${r.mission ? " · misi ✓" : ""}` }), el("strong", { textContent: r.score }))));
  renderHostTools(room);
}
export function renderHostTools(room) {
  $("rematch").hidden = !room.isHost;
  $("resultHint").textContent = room.isHost ? "" : "Menunggu host mengajak main lagi…";
}
export function confetti(root) {
  const colors = ["#ffd23f", "#ff6f5e", "#2fd3e6", "#3ecf7a", "#ffffff"];
  root.replaceChildren(...Array.from({ length: 46 }, (_, i) => {
    const e = el("i"); e.style.cssText = `left:${(i * 37) % 100}%;background:${colors[i % 5]};animation-delay:${(i % 12) * -0.35}s;animation-duration:${3 + (i % 5) * 0.5}s`;
    return e;
  }));
}
