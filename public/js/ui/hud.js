import { $, h } from "./dom.js";
import { CHARACTERS, missionGoal } from "../shared/config.js";
import { PATH, WORLD, CHECKPOINTS } from "../shared/track.js";
import { portrait } from "../game/kart-art.js";

export const ranking = (room, extra = {}) => room.roster().filter((p) => room.data.live?.scores?.[p.id])
  .map((p) => { const s = room.data.live.scores[p.id]; return { ...p, ...s, score: s.score + (extra[p.id] ?? 0) }; })
  .sort((a, b) => b.score - a.score || b.laps - a.laps || b.cp - a.cp || b.gems - a.gems || a.lt - b.lt);

export const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

export class Hud {
  constructor(room) {
    this.room = room; this.shown = null; this.boardKey = "";
    this.map = $("minimap").getContext("2d");
    const base = (this.base = Object.assign(document.createElement("canvas"), { width: 260, height: 190 })), c = base.getContext("2d");
    c.scale(260 / WORLD.W, 190 / WORLD.H); c.lineJoin = "round";
    const path = () => { c.beginPath(); PATH.forEach((p, i) => c[i ? "lineTo" : "moveTo"](p.x, p.y)); c.closePath(); };
    path(); c.strokeStyle = "rgba(13,27,76,.86)"; c.lineWidth = 250; c.stroke(); path(); c.strokeStyle = "#8c97dd"; c.lineWidth = 130; c.stroke();
    const s = CHECKPOINTS[0]; c.fillStyle = "#fff"; c.fillRect(s.x - 16, s.y - 100, 32, 200);
  }
  update({ now, karts, items, charge, pending }, uid) {
    const { race, live, mission } = this.room.data, mine = live?.scores?.[uid];
    if (!race || !mine) return;
    const left = race.endAt - Math.max(now, race.startAt), t = $("timer");
    t.textContent = clock(left); t.classList.toggle("low", left < 10500 && left > 0);
    const score = mine.score + pending.points;
    if (score !== this.shown) { const el = $("hudScore"); el.textContent = score; if (this.shown !== null) { el.parentElement.classList.remove("bump"); void el.offsetWidth; el.parentElement.classList.add("bump"); } this.shown = score; }
    $("hudCoins").textContent = mine.coins + pending.coins; $("hudGems").textContent = mine.gems + pending.gems; $("hudLaps").textContent = mine.laps;
    if (mission) {
      const chip = $("hudMission"), n = Math.min(mission.target, mine[mission.type] ?? 0);
      chip.classList.toggle("done", !!mine.mission); chip.style.setProperty("--p", `${(n / mission.target) * 100}%`);
      chip.firstElementChild.textContent = mine.mission ? "Misi selesai +50" : `Misi: ${missionGoal(mission)} (${n}/${mission.target})`;
    }
    $("charge").style.setProperty("--c", `${Math.min(100, (charge / 1.25) * 100)}%`);
    this.drawBoard(uid, pending.points); this.drawMap(karts, items, uid);
  }
  drawBoard(uid, pending) {
    const rows = ranking(this.room, { [uid]: pending }), key = rows.map((r) => `${r.id}${r.char}${r.score}${r.online}`).join();
    if (key === this.boardKey) return;
    this.boardKey = key;
    $("board").replaceChildren(...rows.map((r, i) => h("li", { class: `${r.me ? "me" : ""}${r.online ? "" : " off"}` }, h("b", {}, String(i + 1)), h("img", { src: portrait(r.char, { head: true, px: 64 }), alt: "" }), h("span", {}, r.name), h("b", {}, String(r.score)))));
  }
  drawMap(karts, items, uid) {
    const c = this.map, kx = 260 / WORLD.W, ky = 190 / WORLD.H;
    c.clearRect(0, 0, 260, 190); c.drawImage(this.base, 0, 0);
    for (const [id, s] of items) if (s.on) { c.fillStyle = id[0] === "g" ? "#5fe0f2" : "#ffd23f"; const r = id[0] === "g" ? 6 : 3.4; c.fillRect(s.sh.x * kx - r / 2, (s.sh.y / 0.72) * ky - r / 2, r, r); }
    for (const k of [...karts.values()].sort((a, b) => a.mine - b.mine)) if (k.view) {
      c.beginPath(); c.arc(k.view.x * kx, k.view.y * ky, k.id === uid ? 9 : 7, 0, 7); c.fillStyle = `#${CHARACTERS[k.char].color.toString(16).padStart(6, "0")}`; c.fill(); c.lineWidth = k.id === uid ? 4 : 2; c.strokeStyle = k.id === uid ? "#fff" : "#0d1b4c"; c.stroke();
    }
  }
}
export function pop(text, cls = "") { const s = h("span", { class: cls }, text); $("pops").replaceChildren(s); setTimeout(() => s.remove(), 1000); }
export function bigText(text, cls = "") { const b = $("bigText"); b.className = `big-text ${cls}`; b.replaceChildren(...(text ? [h("span", {}, text)] : [])); }
