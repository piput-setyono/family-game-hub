import { $, h, status } from "./dom.js";
import { ROOM, missionGoal } from "../shared/config.js";
import { portrait } from "../game/kart-art.js";

const THEMES = [["pulau", "Pulau"], ["hutan", "Hutan jamur"], ["langit", "Langit"], ["laut", "Laguna"], ["permen", "Permen"]];

export function initLobby({ onTheme }) {
  $("missionTools").append("Buat misi baru:", ...THEMES.map(([id, label]) => h("button", { type: "button", onclick: () => onTheme(id) }, label)));
}
export function setMissionBusy(busy) { for (const b of $("missionTools").querySelectorAll("button")) b.disabled = busy; if (busy) $("missionTitle").textContent = "Menulis misi…"; }

export function renderLobby(room, missionBusy) {
  const list = room.roster(), online = list.filter((p) => p.online).length;
  $("lobbyCode").textContent = room.code;
  $("playerCount").textContent = `${list.length}/${ROOM.MAX_PLAYERS}`;
  $("playerList").replaceChildren(
    ...list.map((p) => h("li", { class: `slot${p.me ? " me" : ""}${p.online ? "" : " off"}` },
      p.host && h("span", { class: "tag" }, "Host"), h("img", { src: portrait(p.char), alt: "" }), h("b", {}, p.name), h("small", {}, p.online ? (p.me ? "Kamu" : "Siap") : "Terputus"))),
    ...Array.from({ length: ROOM.MAX_PLAYERS - list.length }, () => h("li", { class: "slot empty" }, "Menunggu pemain")));
  const m = room.data.mission;
  if (m && !missionBusy) { $("missionTitle").textContent = m.title; $("missionStory").textContent = m.story; $("missionGoal").textContent = missionGoal(m); }
  $("missionTools").hidden = !room.isHost;
  $("startRace").hidden = !room.isHost;
  $("startRace").disabled = online < ROOM.MIN_PLAYERS;
  status("lobbyStatus", room.isHost ? (online < ROOM.MIN_PLAYERS ? "Bagikan kode room. Butuh minimal 2 pemain." : "Semua siap? Tekan mulai!") : "Menunggu host memulai balapan…");
}
