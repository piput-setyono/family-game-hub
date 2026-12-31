// Sesi balapan (Moto Rush, Super Kart): gerbang, putaran, peringkat, peta kecil, dan bantuan mengemudi.
import { isBot } from "../../shared/bots.js";
import { $, mmss } from "../../ui/dom.js";
import { ASSIST, MOTO, distance, lateMs, standings } from "../../shared/moto.js";
import { rideOf } from "../../shared/rides.js";
import { clockText } from "../../shared/naga.js";
import { prefs } from "../../core/prefs.js";
import { Session3D, colorOf } from "./session3d.js";

const KEY = "fk.assist", savedAssist = () => { try { const a = localStorage.getItem(KEY); return Object.hasOwn(ASSIST, a ?? "") ? a : "ringan"; } catch { return "ringan"; } };
export class RaceSession extends Session3D {
  constructor(room, { game, Scene, track, params }) {
    super(room); this.game = game; this.Scene = Scene; this.track = track; this.params = params; this.laps = this.opt.laps; this.labels("Posisi", "Putaran"); $("r3Assist").hidden = $("r3Map").hidden = $("r3Dash").hidden = false; this.drawMap(); this.paintAssist();
    $("r3Assist").onclick = () => { const k = Object.keys(ASSIST), a = k[(k.indexOf(this.assist) + 1) % k.length]; try { localStorage.setItem(KEY, a); } catch { /* penyimpanan diblokir */ } this.paintAssist(a); this.engine?.audio.play("tap"); }; this.begin();
  }
  paintAssist(a = savedAssist()) { this.assist = a; if (this.scene) this.scene.assist = a; $("r3Assist").textContent = ASSIST[a]; }
  sceneSpec() { return { Scene: this.Scene, params: { ...this.params, game: this.game, track: this.track, onGate: (e) => this.gate(e) } }; }
  otherInfo(p, sc) { return { ...super.otherInfo(p, sc), part: rideOf(this.game, p.ride).part }; }
  hint() { return this.assist === "penuh" ? "Berjalan sendiri. Bantu belok ya!" : prefs.gas === "auto" ? "Melaju sendiri. Tinggal belok kiri dan kanan!" : "Tahan Gas saat hitungan selesai!"; }
  ready(s, live) { s.assist = this.assist; if (live.fin) { s.finished = true; this.fin = live.fin; } this.lapAt = this.race.startAt; }
  extraFrame() { const s = this.scene; if (s.wrong > 1.1) { s.wrong = -2; this.msg("↩ Balik arah!", 1600); } }
  gate(ev) {
    const s = this.scene, now = Math.round(this.now()), n = ev.n; let lap = this.mine?.lap;
    if (ev.lap) { const t = now - (this.lapAt ?? this.race.startAt), L = n / MOTO.GATES; this.lapAt = now; if (!this.bestLap || t < this.bestLap) this.bestLap = t; lap = lap ? Math.min(lap, this.bestLap) : this.bestLap; if (L >= this.laps) this.finish(now); else { this.msg(L === this.laps - 1 ? "Putaran terakhir!" : `Putaran ${L + 1}`, 1700, true); this.engine.audio.play("lap"); } } else this.engine.audio.play("coin", { gap: 100 });
    this.report({ n, s: Math.round(s.pr.s * 100) / 100, lap, fin: this.fin });
  }
  finish(now) { this.fin = now; this.scene.finished = true; this.engine.audio.play("finish"); const place = Object.entries(this.live.scores ?? {}).filter(([id, x]) => id !== this.uid && x.fin && x.fin < now).length + 1; this.msg(`Finis ke-${place}!`, 3200, true); this.scene.sparks.burst(this.scene.b.x, this.scene.b.y + 1.5, this.scene.b.z, 40, undefined, 5); }

  ranking() {
    const { players } = this.room.data, s = this.scene; return standings(Object.entries(this.live.scores ?? {}).filter(([id]) => players[id]).map(([id, v]) => { const me = id === this.uid, pos = me ? s?.b : s?.others.get(id)?.s, n = me ? (s?.pr.n ?? v.n) : v.n, at = me ? (s?.pr.s ?? v.s) : pos ? this.track.near(pos.x, pos.z).s : v.s; return { id, me, name: players[id].name, color: colorOf(v), fin: me ? this.fin ?? v.fin : v.fin, dist: distance(this.track, n ?? 0, at ?? 0), pos }; }));
  }
  hud(now) {
    const list = this.ranking(), s = this.scene, n = s?.pr.n ?? this.mine?.n ?? 0, i = list.findIndex((r) => r.me); this.place = { i, of: list.length };
    $("r3Place").textContent = `${i + 1}/${list.length}`; $("r3Lap").textContent = `${Math.min(this.laps, Math.floor(n / MOTO.GATES) + 1)}/${this.laps}`; $("r3Speed").textContent = s ? Math.round(Math.max(0, s.b.v) * 4.5) : 0;
    const first = list.find((r) => r.fin && !isBot(r.id)), late = first && !this.fin ? Math.ceil((Math.min(this.race.endAt, first.fin + lateMs(this.race)) - now) / 1000) : null; this.time(late !== null ? `Sisa ${mmss(Math.max(0, late) * 1000)}` : clockText(Math.max(0, (this.fin ?? now) - this.race.startAt)), late !== null);
    this.board(list.map((r) => ({ ...r, note: r.fin ? "🏁" : "" })));
    // Yang tertinggal jauh sedikit lebih cepat, supaya adik tetap ikut seru.
    if (s) { const lead = Math.max(...list.filter((r) => !r.fin).map((r) => r.dist), 0), back = lead - (list[i]?.dist ?? 0); s.pull = 1 + 0.08 * Math.max(0, Math.min(1, (back - 40) / 80)); }
    this.dots(list);
  }
  drawMap() {
    const cv = document.createElement("canvas"), W = 220, H = 160, { x0, x1, z0, z1 } = this.track.box, k = Math.min(W / (x1 - x0 - 70), H / (z1 - z0 - 70)); cv.width = W; cv.height = H; this.map = { cv, X: (x) => W / 2 - (x - (x0 + x1) / 2) * k, Y: (z) => H / 2 - (z - (z0 + z1) / 2) * k };
    const c = cv.getContext("2d"), draw = (pts, close, w, col) => { c.beginPath(); for (const p of pts) c.lineTo(this.map.X(p.x), this.map.Y(p.z)); if (close) c.closePath(); c.lineWidth = w; c.strokeStyle = col; c.lineJoin = c.lineCap = "round"; c.stroke(); };
    for (const q of this.track.cuts) { draw(q.pts, false, 9, "#0d1b4c"); draw(q.pts, false, 4, "#ffd23f"); } const thin = this.track.length > 4000; draw(this.track.p, true, thin ? 7 : 15, "#0d1b4c"); draw(this.track.p, true, thin ? 3 : 9, "#ffffff"); draw([this.track.at(0, 9), this.track.at(0, -9)], false, 5, "#ff6f5e");
  }
  dots(list) { const c = $("r3Map").getContext("2d"); c.clearRect(0, 0, 220, 160); c.drawImage(this.map.cv, 0, 0); for (const r of [...list].reverse()) if (r.pos) { c.beginPath(); c.arc(this.map.X(r.pos.x), this.map.Y(r.pos.z), r.me ? 11 : 8, 0, 7); c.fillStyle = r.color; c.fill(); c.lineWidth = r.me ? 4 : 3; c.strokeStyle = r.me ? "#fff" : "#0d1b4c"; c.stroke(); } }
}
