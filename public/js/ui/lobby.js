import { $, el } from "./dom.js";
import { ROOM, CHARACTERS, CHARACTER_IDS, missionGoal } from "../shared/config.js";
import { portrait } from "../game/kart-art.js";

/** Pilihan karakter dipakai di beranda dan lobby. */
export function characterPicker(root, onPick) {
  root.replaceChildren(...CHARACTER_IDS.map((id) => {
    const c = CHARACTERS[id];
    return el("button", { class: "char", type: "button", "data-char": id, "aria-label": `${c.name} si ${c.animal}`, onclick: () => onPick(id) },
      el("img", { src: portrait(id), alt: "" }), el("span", { textContent: c.name }));
  }));
}
export const markPicked = (root, id) => root.querySelectorAll(".char").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.char === id)));

export function renderLobby(room) {
  const list = room.roster(), online = list.filter((p) => p.online).length;
  $("lobbyCode").textContent = room.code;
  $("playerCount").textContent = `${list.length}/${ROOM.MAX_PLAYERS}`;
  const slots = list.map((p) => el("li", { class: `seat${p.online ? "" : " off"}${p.me ? " me" : ""}` },
    el("img", { src: portrait(p.char), alt: CHARACTERS[p.char].animal }),
    el("b", { textContent: p.name }),
    el("small", { textContent: !p.online ? "Terputus" : p.host ? "Host" : p.me ? "Kamu" : "Siap" }), p.host && el("i", { class: "crown", textContent: "👑" })));
  while (slots.length < ROOM.MAX_PLAYERS) slots.push(el("li", { class: "seat empty" }, el("span", { textContent: "+" }), el("small", { textContent: slots.length < ROOM.MIN_PLAYERS ? "Ajak teman" : "Kosong" })));
  $("seats").replaceChildren(...slots);
  const me = list.find((p) => p.me); if (me) markPicked($("lobbyChars"), me.char);

  const m = room.data.mission;
  $("missionTitle").textContent = m?.title ?? "—"; $("missionStory").textContent = m?.story ?? ""; $("missionGoal").textContent = m ? `${missionGoal(m)} · +50 poin` : "";
  $("startRace").hidden = $("missionTools").hidden = !room.isHost;
  $("startRace").disabled = online < ROOM.MIN_PLAYERS || $("startRace").classList.contains("busy");
  $("lobbyHint").textContent = online < ROOM.MIN_PLAYERS ? "Butuh minimal 2 pemain untuk mulai." : room.isHost ? "Semua siap? Tekan mulai!" : "Menunggu host memulai balapan…";
}
