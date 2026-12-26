import { $, el, mmss } from "./dom.js";
import { SCORE, MISSION_TYPES, missionGoal } from "../shared/config.js";
import { PATH, LAKE, CHECKPOINTS } from "../shared/track.js";
import { portrait } from "../game/kart-art.js";
import { CHARACTERS } from "../shared/config.js";

export const standings = (room) => room.roster().filter((p) => room.data.live?.scores?.[p.id]).map((p) => ({ ...p, ...room.data.live.scores[p.id] }))
  .sort((a, b) => b.score - a.score || b.laps - a.laps || b.cp - a.cp || b.gems - a.gems || a.lt - b.lt);

const K = 0.05; // skala peta mini
export class Hud {
  constructor(room, uid, scene) {
    this.room = room; this.uid = uid; this.scene = scene; this.map = $("minimap"); this.lastMission = false; this.mapAt = 0; this.sec = null;
    this.map.width = 2600 * K * 2; this.map.height = 1900 * K * 2;
    const bg = (this.bg = document.createElement("canvas")); bg.width = this.map.width; bg.height = this.map.height;
    const c = bg.getContext("2d"); c.scale(K * 2, K * 2); c.lineJoin = "round";
    const path = () => { c.beginPath(); PATH.forEach((p, i) => c[i ? "lineTo" : "moveTo"](p.x, p.y)); c.closePath(); };
    path(); c.strokeStyle = "rgba(255,255,255,.95)"; c.lineWidth = 200; c.stroke(); path(); c.strokeStyle = "#4b56a3"; c.lineWidth = 130; c.stroke();
    c.fillStyle = "#24b9e0"; c.beginPath(); c.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, 7); c.fill();
    const s = CHECKPOINTS[0]; c.fillStyle = "#ffd23f"; c.fillRect(s.x - 25, s.y - 100, 50, 200);
  }
  render() {
    const list = standings(this.room), me = list.find((p) => p.id === this.uid), m = this.room.data.mission;
    if (me) {
      // Poin yang belum dikonfirmasi server ikut ditampilkan agar terasa responsif.
      const wait = Object.values(this.scene.items ?? {}).filter((i) => i.pending && this.room.data.live.items?.[i.id]?.by !== this.uid);
      const coins = me.coins + wait.filter((i) => i.kind === "coin").length, gems = me.gems + wait.filter((i) => i.kind === "gem").length;
      this.set("hudCoins", coins); this.set("hudGems", gems); this.set("hudLaps", me.laps);
      this.set("hudScore", me.score + wait.reduce((a, i) => a + (i.kind === "gem" ? SCORE.GEM : SCORE.COIN), 0));
      this.set("hudPlace", `${list.indexOf(me) + 1}/${list.length}`);
      if (m && MISSION_TYPES[m.type]) {
        this.set("hudMission", me.mission ? "Misi selesai! +50" : `${missionGoal(m)} (${Math.min(me[m.type], m.target)}/${m.target})`);
        $("hudMission").classList.toggle("done", !!me.mission);
      }
      if (me.mission && !this.lastMission) this.onMission?.();
      this.lastMission = !!me.mission;
    }
    const sig = list.map((p) => `${p.id}${p.score}${p.online}${p.char}`).join();
    if (sig !== this.sig) {
      this.sig = sig;
      $("board").replaceChildren(...list.map((p, i) => el("li", { class: `${p.me ? "me" : ""}${p.online ? "" : " off"}` },
        el("em", { textContent: i + 1 }), el("img", { src: portrait(p.char, { head: true, px: 64 }), alt: "" }), el("b", { textContent: p.name }), el("span", { textContent: p.score }))));
    }
  }
  set(id, v) { const e = $(id); v = String(v); if (e.textContent !== v) { e.textContent = v; e.classList.remove("pop"); void e.offsetWidth; e.classList.add("pop"); } }
  tick(now, race) {
    const left = Math.min(race.endAt - race.startAt, race.endAt - now), s = Math.ceil(left / 1000);
    if (s !== this.sec) { this.sec = s; $("timer").textContent = mmss(left); $("timer").classList.toggle("low", s <= 10 && now > race.startAt); return s; }
    return null;
  }
  drawMap(me, remotes) {
    const t = performance.now(); if (t - this.mapAt < 100) return; this.mapAt = t;
    const c = this.map.getContext("2d"); c.clearRect(0, 0, this.map.width, this.map.height); c.drawImage(this.bg, 0, 0);
    const dot = (x, y, char, r) => { c.beginPath(); c.arc(x * K * 2, y * K * 2, r, 0, 7); c.fillStyle = `#${CHARACTERS[char].color.toString(16).padStart(6, "0")}`; c.fill(); c.lineWidth = 3; c.strokeStyle = "#0d1b4c"; c.stroke(); };
    for (const r of Object.values(remotes)) if (r.s) dot(r.s.x, r.s.y, r.v.char, 8);
    dot(me.x, me.y, me.char, 11); c.beginPath(); c.arc(me.x * K * 2, me.y * K * 2, 15, 0, 7); c.lineWidth = 3; c.strokeStyle = "#fff"; c.stroke();
  }
}
export function banner(text, cls = "") {
  const b = $("banner"); b.replaceChildren(el("span", { class: cls, textContent: text }));
}
