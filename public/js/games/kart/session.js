// Sesi Kart Racing: menghubungkan room dengan adegan Phaser, HUD, kontrol, dan suara.
// (Kode balapan yang sama seperti sebelumnya, dipindahkan dari main.js.)
import { $, show, toast } from "../../ui/dom.js";
import { Hud, banner } from "../../ui/hud.js";
import { uid, serverNow } from "../../firebase/client.js";
import { StateSender, EventQueue } from "../../net/sync.js";
import { Controls } from "../../game/controls.js";
import { createRace } from "../../game/race-scene.js";
import * as audio from "../../audio/audio.js";

let phaser = null;
export const preload = () => (phaser ??= new Promise((ok, no) => {
  const s = document.createElement("script"); s.src = "./vendor/phaser.min.js"; s.onload = ok; s.onerror = () => { phaser = null; s.remove(); no(new Error("Phaser gagal dimuat")); }; document.head.append(s);
}));

export class KartSession {
  constructor(room) { this.room = room; this.round = room.data.meta.round; this.alive = true; this.begin(); }

  async begin() {
    const { room } = this;
    show("game"); banner("Bersiap…", "small"); $("exitEnd").hidden = !room.isHost;
    try { await Promise.all([preload(), document.fonts.ready]); } catch { toast("Game belum termuat. Muat ulang halaman ya."); return; }
    if (!this.alive) return; // sudah keluar selagi memuat
    const saved = await this.readMyState();
    if (!this.alive) return;
    this.controls = new Controls($("controls")); this.controls.setMode($("controls").dataset.steer);
    this.queue = new EventQueue((ev) => room.submit(ev), (_, res) => { this.game?.scene.settle(res); this.hud?.render(); });
    this.game = createRace($("canvas"), {
      room, uid, serverNow, controls: this.controls, queue: this.queue, resume: serverNow() > room.data.race.startAt + 1500 ? saved : null,
      sender: (this.sender = new StateSender((s) => room.writeState(s))),
      onReady: () => { this.hud = new Hud(room, uid, this.game.scene); this.hud.onMission = () => { audio.play("mission"); this.flash("Misi selesai!"); }; this.hud.render(); },
      onPending: () => this.hud?.render(), onLap: () => this.flash("Putaran selesai! +50"),
      onBoost: () => { $("game").classList.remove("whoosh"); void $("game").offsetWidth; $("game").classList.add("whoosh"); },
      onFrame: (me, remotes) => { if (this.alive) this.frame(me, remotes); },
      onTimeUp: () => { audio.play("finish"); audio.stopRaceAudio(); banner("FINISH!", "finish"); },
    });
    this.resumeAudio();
  }
  resumeAudio() { if (this.controls) { audio.startEngine(); audio.startMusic(); } }

  readMyState() {
    return new Promise((ok) => { let off = null, done = false; const end = (v) => { if (done) return; done = true; queueMicrotask(() => off?.()); ok(v); }; off = this.room.onStates((s) => end(s[uid] ?? null)); setTimeout(end, 2500, null); });
  }
  flash(text) { banner(text, "small pop-in"); clearTimeout(this.timer); this.timer = setTimeout(() => { if (this.alive && serverNow() < (this.room.data.race?.endAt ?? 0)) banner(""); }, 1500); }

  frame(me, remotes) {
    if (!this.hud || !this.room.data.race) return;
    const now = serverNow(), t = this.room.data.race, wait = Math.ceil((t.startAt - now) / 1000);
    if (now < t.startAt) { if (wait !== this.wait) { this.wait = wait; if (wait <= 3) { banner(String(wait), "count"); audio.play("count"); } } }
    else if (this.wait !== 0) { const fresh = now - t.startAt < 1500; this.wait = 0; if (fresh) { banner("GO!", "count go"); audio.play("go"); clearTimeout(this.timer); this.timer = setTimeout(() => banner(""), 900); } else banner(""); }
    const sec = this.hud.tick(now, t);
    if (sec !== null && sec > 0 && sec <= 5 && now > t.startAt) audio.play("count");
    this.hud.drawMap(me, remotes);
    this.queue.tick(now, now >= t.endAt);
  }
  update() { this.hud?.render(); }
  destroy() {
    this.alive = false; clearTimeout(this.timer); audio.stopRaceAudio(); banner("");
    this.game?.scene.stop(); this.controls?.destroy(); this.game?.destroy();
    if ($("exitDialog").open) $("exitDialog").close();
  }
}
