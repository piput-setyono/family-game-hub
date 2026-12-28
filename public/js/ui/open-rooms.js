// Daftar "Room yang sedang buka" di beranda: masuk dengan satu ketukan, tanpa mengetik kode.
import { $, el } from "./dom.js";
import { CARDS } from "../shared/catalog.js";
import { GAMES } from "../shared/games.js";
import { ROOM } from "../shared/config.js";
import { cleanName } from "../backend/sanitize.js";
import { portrait } from "../game/kart-art.js";

export function drawRooms(list, onJoin) {
  const rows = list.map((r) => { const p = CARDS[r.play?.slice(0, -1)]?.play[Number(r.play.slice(-1))], name = cleanName(r.name, ROOM.NAME_MAX); return p && name ? { ...r, name, p, max: GAMES[p.game].max } : null; }).filter(Boolean).slice(0, 12);
  $("openRooms").hidden = !rows.length;
  $("openList").replaceChildren(...rows.map((r) => { const full = r.n >= r.max, b = el("button", { type: "button", class: `btn sm ${r.main || full ? "plain" : "go"}`, "data-join": r.code, disabled: r.main || full, textContent: r.main ? "Sedang main" : full ? "Penuh" : "Gabung", "aria-label": `Gabung ke room ${r.name}` }); b.onclick = () => onJoin(r.code, b); return el("li", {}, el("img", { src: portrait(r.char, { head: true, px: 96 }), alt: "" }), el("div", {}, el("b", { textContent: `Room ${r.name}${r.saved ? " ★" : ""}` }), el("small", { textContent: `${r.p.name}, ${r.n}/${r.max} pemain` })), b); }));
}
