import { $, el } from "./dom.js";
import { CHARACTERS } from "../shared/config.js";
import { GAMES } from "../shared/games.js";
import { portrait } from "../game/kart-art.js";

const DETAIL = {
  kart: (r) => `${r.coins} koin · ${r.gems} kristal · ${r.laps} putaran${r.mission ? " · misi ✓" : ""}`,
  face: (r) => `${r.correct} jawaban benar · ${r.fast} kali tercepat`,
  maze: (r) => `${r.team !== undefined ? `Tim ${r.team ? "Biru" : "Merah"} · ` : ""}${r.crystals} kristal · ${r.goals} misi · ${r.out ? `keluar ke-${r.out}` : "belum keluar"}`,
};
export function renderResults(room, uid) {
  const list = room.data.results ?? [], top = list[0], solo = list.length === 1, game = room.game;
  $("winner").textContent = !top ? "Permainan selesai!" : solo ? "Permainan selesai!" : top.team !== undefined ? `Tim ${top.team ? "Biru" : "Merah"} menang!` : top.uid === uid ? "Kamu juaranya!" : `${top.name} juaranya!`;
  $("podium").replaceChildren(...[1, 0, 2].filter((i) => list[i]).map((i) => el("div", { class: `step s${i + 1}` },
    el("img", { src: portrait(list[i].char), alt: CHARACTERS[list[i].char].animal }), el("b", { textContent: list[i].name }), el("span", { textContent: i + 1 }))));
  const session = Object.entries(room.data.session ?? {}).map(([id, s]) => ({ id, ...s })).sort((a, b) => b.points - a.points || b.wins - a.wins);
  const views = {
    round: list.map((r) => el("li", { class: r.uid === uid ? "me" : "" }, el("em", { textContent: r.rank }), el("b", { textContent: r.name }), el("small", { textContent: `${DETAIL[game](r)}${r.pts ? ` · +${r.pts} poin peringkat` : ""}` }), el("strong", { textContent: r.score }))),
    session: session.map((s, i) => el("li", { class: s.id === uid ? "me" : "" }, el("em", { textContent: i + 1 }), el("b", { textContent: s.name }), el("small", { textContent: `${s.wins} menang dari ${s.games} main · ${Object.keys(s.by ?? {}).map((g) => GAMES[g].name).join(", ")}` }), el("strong", { textContent: s.points }))),
  };
  const tab = (name) => { $("finalBoard").replaceChildren(...views[name]); for (const b of document.querySelectorAll("#resultTabs button")) b.setAttribute("aria-pressed", String(b.dataset.view === name)); };
  for (const b of document.querySelectorAll("#resultTabs button")) b.onclick = () => tab(b.dataset.view);
  tab("round");
  renderHostTools(room);
}
export function renderHostTools(room) {
  $("rematch").hidden = !room.isHost;
  $("resultHint").textContent = room.isHost ? "Kembali ke lobby untuk main lagi atau ganti game." : "Menunggu host mengajak main lagi…";
}
export function confetti(root) {
  const colors = ["#ffd23f", "#ff6f5e", "#2fd3e6", "#3ecf7a", "#ffffff"];
  root.replaceChildren(...Array.from({ length: 46 }, (_, i) => {
    const e = el("i"); e.style.cssText = `left:${(i * 37) % 100}%;background:${colors[i % 5]};animation-delay:${(i % 12) * -0.35}s;animation-duration:${3 + (i % 5) * 0.5}s`;
    return e;
  }));
}
