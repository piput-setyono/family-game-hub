import { $, h, status } from "./dom.js";
import { portrait } from "../game/kart-art.js";

export function renderResults(room, uid) {
  const list = Object.values(room.data.results ?? {}).sort((a, b) => a.rank - b.rank), win = list[0];
  $("winnerText").textContent = !win ? "Balapan selesai" : win.uid === uid ? "Kamu juara!" : `${win.name} juara!`;
  $("podium").replaceChildren(...[[1, "p2"], [0, "p1"], [2, "p3"]].map(([i, cls]) => (list[i] ? h("div", { class: `step ${cls}` }, h("img", { src: portrait(list[i].char), alt: "" }), h("b", {}, list[i].name), h("div", {}, String(i + 1))) : h("span"))));
  $("finalBoard").replaceChildren(...list.map((r) => h("li", { class: r.uid === uid ? "me" : "" }, h("b", {}, String(r.rank)), h("img", { src: portrait(r.char, { head: true, px: 64 }), alt: "" }), h("span", {}, r.name, h("small", {}, `${r.coins} koin, ${r.gems} kristal, ${r.laps} putaran${r.mission ? ", misi selesai" : ""}`)), h("b", {}, String(r.score)))));
  $("confetti").replaceChildren(...Array.from({ length: 34 }, (_, i) => h("i", { style: `left:${(i * 37) % 100}%;background:${["#ffd23f", "#ff6f5e", "#2fd3e6", "#3ecf7a", "#fff"][i % 5]};animation-duration:${3 + (i % 7) * 0.45}s;animation-delay:${-(i % 11) * 0.5}s` })));
  updateRematch(room);
}
export function updateRematch(room) {
  $("rematch").hidden = !room.isHost;
  status("resultStatus", room.isHost ? "Semua pemain akan kembali ke lobby." : "Menunggu host untuk main lagi…");
}
