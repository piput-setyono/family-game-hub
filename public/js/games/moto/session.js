// Sesi Moto Rush 3D: menghubungkan room, adegan 3D, dan papan informasi.
import { $, el, show, toast, mmss } from "../../ui/dom.js";
import { uid, serverNow } from "../../firebase/client.js";
import { call } from "../../backend/index.js";
import { Engine3D } from "../../core/engine3d.js";
import { packAvatar, savedAvatar } from "../../core/avatar.js";
import { SLOT_COLORS } from "../../core/rider.js";
import { RemoteTrack3D, Sender3D } from "../../net/track3d.js";
import { ASSIST, MOTO, distance, motoTrack, standings } from "../../shared/moto.js";
import { rideOf } from "../../shared/rides.js";
import { clockText } from "../../shared/naga.js";
import { FILES, MotoScene } from "./scene.js";

const KEY = "fk.assist", savedAssist = () => { try { const a = localStorage.getItem(KEY); return Object.hasOwn(ASSIST, a ?? "") ? a : "ringan"; } catch { return "ringan"; } };
/** Mengunduh model selagi menunggu di lobby; browser menyimpannya di cache. */
export const preload = () => Promise.all(FILES.map((f) => fetch(new URL(`../../../assets/models/${f}`, import.meta.url)).then((r) => r.arrayBuffer())));

export class MotoSession {
  constructor(room) {
    const { data } = room; this.room = room; this.round = data.meta.round; this.race = data.race; this.laps = data.options.laps; this.track = motoTrack(data.options.track); this.alive = true; this.tracks = {}; this.wait = null; this.sent = 0;
    show("race3d"); $("r3Load").hidden = false; $("r3Bar").style.transform = "scaleX(0)"; $("r3Error").hidden = true; $("r3Msg").replaceChildren(); this.drawMap(); this.paintAssist();
    $("r3Assist").onclick = () => { const k = Object.keys(ASSIST), a = k[(k.indexOf(this.assist) + 1) % k.length]; try { localStorage.setItem(KEY, a); } catch { /* penyimpanan diblokir */ } this.paintAssist(a); this.engine?.audio.play("tap"); };
    $("r3Retry").onclick = () => this.open(); this.offPos = room.onPos3((all) => this.onPositions(all)); this.timer = setInterval(() => this.hud(), 250); this.open(); this.hud();
  }
  get mine() { return this.room.data.live?.scores?.[uid]; }
  paintAssist(a = savedAssist()) { this.assist = a; if (this.scene) this.scene.assist = a; $("r3Assist").textContent = ASSIST[a]; }
  async open() {
    $("r3Error").hidden = true; $("r3Load").hidden = false; const me = this.room.data.players[uid];
    try {
      this.engine?.destroy(); this.engine = new Engine3D($("r3View"), { onNotice: toast });
      const s = await this.engine.start(MotoScene, { trackId: this.room.data.options.track, slot: this.mine?.slot ?? 0, look: packAvatar(savedAvatar()), name: me.name, ride: me.ride, onGate: (e) => this.gate(e), onFrame: (dt) => this.frame(dt), onEvent: () => this.msg("🚀 Melaju!", 800) }, (p) => { if (this.alive) $("r3Bar").style.transform = `scaleX(${p})`; });
      if (!this.alive || !s) return; this.scene = s;
    } catch (e) { console.warn("moto", e); if (!this.alive) return; this.engine?.destroy(); this.engine = null; $("r3Load").hidden = true; $("r3Error").hidden = false; $("r3ErrorText").textContent = ["GraphicsError", "AssetError"].includes(e.name) ? e.message : "Balapan belum bisa dibuka. Coba lagi ya."; return; }
    $("r3Load").hidden = true; this.scene.assist = this.assist; const s = this.scene, live = this.mine ?? {};
    this.sender = new Sender3D((p) => this.room.writePos3(p)); if (this.selfPos && (serverNow() > this.race.startAt + 1500 || live.n)) s.restore(this.selfPos, live.n ?? 0); // lanjut setelah muat ulang
    if (live.fin) { s.finished = true; this.fin = live.fin; } this.lapAt = this.race.startAt; if (serverNow() > this.race.startAt - 3400) s.chase();
  }
  onPositions(all) {
    const now = serverNow(); this.selfPos ??= all[uid] ?? null;
    for (const [id, p] of Object.entries(all)) if (id !== uid) (this.tracks[id] ??= new RemoteTrack3D()).push(p, now); for (const id of Object.keys(this.tracks)) if (!all[id]) { delete this.tracks[id]; this.scene?.removeOther(id); }
  }
  update() { this.hud(); }
  /** Dipanggil tiap bingkai oleh adegan. */
  frame(dt) {
    const s = this.scene, now = serverNow(); if (!s || !this.alive) return; const { players, live } = this.room.data; s.running = now >= this.race.startAt;
    if (now > this.race.startAt - 3400) s.chase();
    for (const [id, t] of Object.entries(this.tracks)) { const p = players?.[id], sc = live?.scores?.[id]; if (!p || !sc) continue; if (!s.others.has(id)) s.addOther(id, { look: p.look, name: p.name, slot: sc.slot, part: rideOf("moto", p.ride).part }); const v = t.sample(now, dt); if (v) s.setOther(id, v, this.room.isOnline(id)); }
    if (now > this.race.startAt - 400) this.sender.tick(s.b, s.finished ? 1 : 0, performance.now());
    const wait = Math.ceil((this.race.startAt - now) / 1000); if (wait !== this.wait) { const was = this.wait; this.wait = wait; if (wait > 0 && wait <= 3) { this.msg(String(wait), 900, true); this.engine.audio.play("count"); } else if (wait === 0 && was === 1) { this.msg("Jalan!", 1100, true); this.engine.audio.play("go"); } else if (was === null && wait > 3) this.msg(ASSIST[this.assist] === ASSIST.penuh ? "Motor berjalan sendiri. Bantu belok ya!" : "Tahan Gas saat hitungan selesai!", 3000); }
    if (s.wrong > 1.1) { s.wrong = -2; this.msg("↩ Balik arah!", 1600); }
  }
  gate(ev) {
    const s = this.scene, now = Math.round(serverNow()), n = ev.n; let lap = this.mine?.lap;
    if (ev.lap) { const t = now - (this.lapAt ?? this.race.startAt), L = n / MOTO.GATES; this.lapAt = now; if (!this.bestLap || t < this.bestLap) this.bestLap = t; lap = lap ? Math.min(lap, this.bestLap) : this.bestLap; if (L >= this.laps) this.finish(now); else { this.msg(L === this.laps - 1 ? "Putaran terakhir!" : `Putaran ${L + 1}`, 1700, true); this.engine.audio.play("lap"); } } else this.engine.audio.play("coin", { gap: 100 });
    this.report = { n, s: s.pr.s, lap, fin: this.fin }; this.push();
  }
  finish(now) { this.fin = now; this.scene.finished = true; this.engine.audio.play("finish"); const place = Object.entries(this.room.data.live?.scores ?? {}).filter(([id, x]) => id !== uid && x.fin && x.fin < now).length + 1; this.msg(`Finis ke-${place}!`, 3200, true); this.scene.sparks.burst(this.scene.b.x, this.scene.b.y + 1.5, this.scene.b.z, 40, undefined, 5); }
  /** Kemajuan berupa nilai mutlak, jadi bila gagal cukup dikirim ulang. */
  async push() { if (this.pushing || !this.report || !this.alive) return; this.pushing = true; const r = this.report; try { await call("motoGate", { code: this.room.code, round: this.round, ...r }); if (this.report === r) this.report = null; } catch (e) { if (e.code === "game/failed-precondition") this.report = null; } this.pushing = false; }
  msg(text, ms = 2200, big = false) { const p = el("p", { textContent: text, class: big ? "big" : "" }), box = $("r3Msg"); if (big) for (const o of box.querySelectorAll(".big")) o.remove(); box.append(p); while (box.children.length > 2) box.firstChild.remove(); setTimeout(() => p.remove(), ms); }

  ranking() {
    const { players, live } = this.room.data, s = this.scene; return standings(Object.entries(live?.scores ?? {}).filter(([id]) => players[id]).map(([id, v]) => { const me = id === uid, pos = me ? s?.b : s?.others.get(id)?.s, n = me ? (s?.pr.n ?? v.n) : v.n, at = me ? (s?.pr.s ?? v.s) : pos ? this.track.near(pos.x, pos.z).s : v.s; return { id, me, name: players[id].name, slot: v.slot, fin: me ? this.fin ?? v.fin : v.fin, dist: distance(this.track, n ?? 0, at ?? 0), pos }; }));
  }
  hud() {
    if (!this.alive || !this.room.data.live) return; const now = serverNow(), list = this.ranking(), s = this.scene, n = s?.pr.n ?? this.mine?.n ?? 0, i = list.findIndex((r) => r.me); if (this.report) this.push();
    $("r3Place").textContent = `${i + 1}/${list.length}`; $("r3Lap").textContent = `${Math.min(this.laps, Math.floor(n / MOTO.GATES) + 1)}/${this.laps}`;
    const first = list.find((r) => r.fin), late = first && !this.fin ? Math.ceil((Math.min(this.race.endAt, first.fin + MOTO.LATE_MS) - now) / 1000) : null; $("r3Time").textContent = late !== null ? `Sisa ${mmss(Math.max(0, late) * 1000)}` : clockText(Math.max(0, (this.fin ?? now) - this.race.startAt)); $("r3Time").classList.toggle("low", late !== null);
    $("r3Speed").textContent = s ? Math.round(Math.max(0, s.b.v) * 4.5) : 0;
    $("r3Board").replaceChildren(...list.map((r) => { const dot = el("i"); dot.style.background = SLOT_COLORS[r.slot]; return el("li", { class: `${r.me ? "me" : ""}${r.me || this.room.isOnline(r.id) ? "" : " off"}` }, dot, el("b", { textContent: r.name }), el("span", { textContent: r.fin ? "🏁" : "" })); }));
    // Yang tertinggal jauh sedikit lebih cepat, supaya adik tetap ikut seru.
    if (s) { const lead = Math.max(...list.filter((r) => !r.fin).map((r) => r.dist), 0), back = lead - (list[i]?.dist ?? 0); s.pull = 1 + 0.08 * Math.max(0, Math.min(1, (back - 40) / 80)); }
    this.dots(list);
  }
  drawMap() {
    const cv = document.createElement("canvas"), W = 220, H = 160, { x0, x1, z0, z1 } = this.track.box, k = Math.min(W / (x1 - x0 - 70), H / (z1 - z0 - 70)); cv.width = W; cv.height = H; this.map = { cv, X: (x) => W / 2 - (x - (x0 + x1) / 2) * k, Y: (z) => H / 2 - (z - (z0 + z1) / 2) * k };
    const c = cv.getContext("2d"); for (const [w, col] of [[15, "#0d1b4c"], [9, "#ffffff"]]) { c.beginPath(); for (const p of this.track.p) c.lineTo(this.map.X(p.x), this.map.Y(p.z)); c.closePath(); c.lineWidth = w; c.strokeStyle = col; c.lineJoin = "round"; c.stroke(); }
    const a = this.track.at(0, 9), b = this.track.at(0, -9); c.beginPath(); c.moveTo(this.map.X(a.x), this.map.Y(a.z)); c.lineTo(this.map.X(b.x), this.map.Y(b.z)); c.lineWidth = 5; c.strokeStyle = "#ff6f5e"; c.stroke();
  }
  dots(list) { const c = $("r3Map").getContext("2d"); c.clearRect(0, 0, 220, 160); c.drawImage(this.map.cv, 0, 0); for (const r of [...list].reverse()) if (r.pos) { c.beginPath(); c.arc(this.map.X(r.pos.x), this.map.Y(r.pos.z), r.me ? 11 : 8, 0, 7); c.fillStyle = SLOT_COLORS[r.slot]; c.fill(); c.lineWidth = r.me ? 4 : 3; c.strokeStyle = r.me ? "#fff" : "#0d1b4c"; c.stroke(); } }
  resumeAudio() { this.engine?.audio.resume(); }
  destroy() { this.alive = false; clearInterval(this.timer); this.offPos?.(); this.engine?.destroy(); this.engine = null; this.scene = null; $("r3Msg").replaceChildren(); }
}
