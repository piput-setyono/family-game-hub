// Sesi bersama semua game 3D: memuat adegan, hitung mundur, posisi pemain, pesan, dan laporan skor.
import { $, el, show, toast } from "../../ui/dom.js";
import { uid as cloudUid, serverNow } from "../../firebase/client.js";
import { call as cloudCall } from "../../backend/index.js";
import { Engine3D } from "../../core/engine3d.js";
import { packAvatar, savedAvatar } from "../../core/avatar.js";
import { SLOT_COLORS } from "../../core/rider.js";
import { RemoteTrack3D, Sender3D } from "../../net/track3d.js";
import { isBot } from "../../shared/bots.js";
import { GAME_CAMERAS, prefs } from "../../core/prefs.js";
import { tilt } from "../../core/tilt.js";
import { steerKey } from "./race-layout.js";
import { BotCrew } from "./bot-crew.js";

/** Mengunduh model selagi menunggu di lobby; browser menyimpannya di cache. */
export const preloadFiles = (files) => Promise.all(files.map((f) => fetch(new URL(`../../../assets/models/${f}`, import.meta.url)).then((r) => r.arrayBuffer())));
export const TEAM_COLORS = ["#ff5a4d", "#2f7df6"], TEAM_NAMES = ["Merah", "Biru"];
export const colorOf = (sc) => (sc?.team !== undefined ? TEAM_COLORS[sc.team] : SLOT_COLORS[(sc?.slot ?? 0) % SLOT_COLORS.length]);

export class Session3D {
  constructor(room) {
    const { data } = room; this.room = room; this.round = data.meta.round; this.race = data.race; this.opt = data.options; this.alive = true; this.tracks = {}; this.wait = null; this.pend = null;
    show("race3d"); $("race3d").dataset.game = data.meta.game; $("r3Load").hidden = false; $("r3Bar").style.transform = "scaleX(0)"; $("r3Error").hidden = true; $("r3Msg").replaceChildren(); $("r3Assist").hidden = $("r3Map").hidden = $("r3Dash").hidden = $("r3Gauge").hidden = true; $("r3Gauge").className = ""; $("r3Info").textContent = "";
    $("r3Retry").onclick = () => this.open(); $("r3Cam").hidden = true; $("r3Cam").onclick = () => this.nextCamera(); this.offPrefs = () => { prefs.listeners.delete(this.heard); tilt.listeners.delete(this.sensor); }; this.heard = () => this.onPrefs(); prefs.listeners.add(this.heard); this.key = steerKey(); this.sensor = () => { if (this.key === steerKey()) return; this.key = steerKey(); this.scene?.relayout?.(); }; tilt.listeners.add(this.sensor);
  }
  get camGame() { const g = this.room.data.meta.game; return g === "olahraga" && this.opt.sport === "bisbol" ? "bisbol" : g; }
  /** Kamera pilihan pemain: diingat per game, bawaannya dari Pengaturan. */
  setCamera(view) { const s = this.scene, C = this.engine?.cameras, list = GAME_CAMERAS[this.camGame]; $("r3Cam").hidden = !list; if (!s || !C || !list) return; if (C.scene !== s) C.player(s, this.camGame, view); else C.look(view); if (this.camGame === "trail") s.relayout(); }
  nextCamera() { const list = GAME_CAMERAS[this.camGame], k = Object.keys(list ?? {}); if (!k.length) return; const v = k[(k.indexOf(prefs.camOf(this.camGame)) + 1) % k.length]; prefs.setCamOf(this.camGame, v); toast(`Kamera: ${list[v]}`); this.engine?.audio.play("tap"); }
  /** Pengaturan diganti saat bermain. */
  onPrefs() { this.key = steerKey(); this.setCamera(prefs.camOf(this.camGame)); this.scene?.relayout?.(); this.paintAssist?.(); }
  /** Dipanggil anak kelas setelah siap. */
  begin() { if (BotCrew.has(this.live)) this.crew = new BotCrew(this, this.call); this.offPos = this.room.onPos3((all) => this.onPositions(all)); this.timer = setInterval(() => this.tick(), 250); this.open(); this.tick(); }
  labels(a, b) { $("r3PlaceL").textContent = a; $("r3LapL").textContent = b; }
  get live() { return this.room.data.live ?? {}; }
  get mine() { return this.live.scores?.[this.uid]; }
  get uid() { return this.room.me ?? cloudUid; }
  /** Room di HP sendiri (tanpa internet) menjawab panggilannya sendiri. */
  get call() { return this.room.call ?? cloudCall; }
  now() { return serverNow(); }
  /** Detik sejak permainan dimulai, sama di semua HP. */
  clock() { return (serverNow() - this.race.startAt) / 1000; }
  async open() {
    $("r3Error").hidden = true; $("r3Load").hidden = false; const me = this.room.data.players[this.uid];
    try {
      this.engine?.destroy(); this.engine = new Engine3D($("r3View"), { onNotice: toast }); const { Scene, params } = this.sceneSpec();
      const s = await this.engine.start(Scene, { ...params, slot: this.mine?.slot ?? 0, team: this.mine?.team, color: colorOf(this.mine), look: packAvatar(savedAvatar()), name: me.name, ride: me.ride, clock: () => this.clock(), onFrame: (dt) => this.frame(dt), onEvent: (t, ms = 900) => this.msg(t, ms) }, (p) => { if (this.alive) $("r3Bar").style.transform = `scaleX(${p})`; });
      if (!this.alive || !s) return; this.scene = s; this.setCamera(prefs.camOf(this.camGame));
    } catch (e) { console.warn("game 3D", e); if (!this.alive) return; this.engine?.destroy(); this.engine = null; $("r3Load").hidden = true; $("r3Error").hidden = false; $("r3ErrorText").textContent = ["GraphicsError", "AssetError"].includes(e.name) ? e.message : "Permainan belum bisa dibuka. Coba lagi ya."; return; }
    $("r3Load").hidden = true; this.room.sceneReady?.(); this.sender = new Sender3D((p) => this.room.writePos3(p)); const live = this.mine ?? {}, late = serverNow() > this.race.startAt + 1500;
    if (this.selfPos && late) this.scene.restore(this.selfPos, live); this.ready?.(this.scene, live, late); if (serverNow() > this.race.startAt - 3400) this.scene.begin();
  }
  onPositions(all) {
    const now = serverNow(); this.selfPos ??= all[this.uid] ?? null;
    for (const [id, p] of Object.entries(all)) if (id !== this.uid) (this.tracks[id] ??= new RemoteTrack3D()).push(p, now); for (const id of Object.keys(this.tracks)) if (!all[id]) { delete this.tracks[id]; this.scene?.removeOther(id); }
  }
  update(key) { this.onLive?.(key); }
  otherInfo(p, sc) { return { look: p.look, name: p.name, slot: sc.slot, color: colorOf(sc) }; }
  flags() { return this.scene.finished ? 1 : 0; }
  /** Bentuk posisi yang dikirim ke pemain lain. */
  wire(b) { return b; }
  hint() { return null; }
  /** Dipanggil tiap bingkai oleh adegan. */
  frame(dt) {
    const s = this.scene, now = serverNow(); if (!s || !this.alive) return; const { players, live } = this.room.data; s.running = now >= this.race.startAt && now < this.race.endAt; if (now > this.race.startAt - 3400) s.begin();
    for (const [id, t] of Object.entries(this.tracks)) { const p = players?.[id], sc = live?.scores?.[id]; if (!p || !sc) continue; if (!s.others.has(id)) s.addOther(id, this.otherInfo(p, sc)); if (this.crew?.list && isBot(id)) continue; const v = t.sample(now, dt); if (v) s.setOther(id, v, this.room.isOnline(id)); }
    this.crew?.frame(dt, now);
    if (now > this.race.startAt - 400) this.sender.tick(this.wire(s.b), this.flags(), performance.now());
    const wait = Math.ceil((this.race.startAt - now) / 1000); if (wait !== this.wait) { const was = this.wait; this.wait = wait; if (wait > 0 && wait <= 3) { this.msg(String(wait), 900, true); this.engine.audio.play("count"); } else if (wait === 0 && was === 1) { this.msg("Mulai!", 1100, true); this.engine.audio.play("go"); } else if (was === null && wait > 3) { const h = this.hint(); if (h) this.msg(h, 3000); } }
    this.extraFrame?.(dt, now);
  }
  tick() { if (!this.alive || !this.room.data.live) return; if (this.pend) this.push(); this.hud?.(serverNow()); }
  /** Laporan berupa nilai mutlak; bila gagal cukup dikirim ulang. Yang belum terkirim digabung. */
  report(set) { this.pend = { ...(this.pend ?? {}), ...set }; this.push(); }
  async push() {
    if (this.pushing || !this.pend || !this.alive) return; this.pushing = true; const set = this.pend; this.pend = null;
    try { await this.call("g3Report", { code: this.room.code, round: this.round, set }); } catch (e) { if (e.code !== "game/failed-precondition") this.pend = { ...set, ...(this.pend ?? {}) }; } this.pushing = false;
  }
  claim(kind, id, n) { return this.call("g3Claim", { code: this.room.code, round: this.round, kind, id, n }).then((r) => r.ok, () => false); }
  put(kind, value, id) { return this.call("g3Put", { code: this.room.code, round: this.round, kind, id, value }).catch((e) => console.warn(kind, e.message)); }
  next(kind, id, value) { return this.call("g3Next", { code: this.room.code, round: this.round, kind, id, value }).then((r) => r.ok, () => false); }
  msg(text, ms = 2200, big = false) { const p = el("p", { textContent: text, class: big ? "big" : "" }), box = $("r3Msg"); if (big) for (const o of box.querySelectorAll(".big")) o.remove(); box.append(p); while (box.children.length > 2) box.firstChild.remove(); setTimeout(() => p.remove(), ms); }
  /** rows: [{ id, me, name, color, note }] sudah terurut. */
  board(rows) { $("r3Board").replaceChildren(...rows.slice(0, 8).map((r) => { const dot = el("i"); dot.style.background = r.color; return el("li", { class: `${r.me ? "me" : ""}${r.me || this.room.isOnline(r.id) ? "" : " off"}` }, dot, el("b", { textContent: r.name }), el("span", { textContent: r.note ?? "" })); })); }
  time(text, low = false) { $("r3Time").textContent = text; $("r3Time").classList.toggle("low", low); }
  resumeAudio() { this.engine?.audio.resume(); }
  destroy() { this.alive = false; this.offPrefs?.(); clearInterval(this.timer); this.offPos?.(); this.engine?.destroy(); this.engine = null; this.scene = null; $("r3Msg").replaceChildren(); }
}
