// Adegan balapan Phaser: menggambar dunia, menjalankan fisika lokal, menampilkan pemain lain.
import { PHYSICS, ITEM, SCORE } from "../shared/config.js";
import { WORLD, DECOR, BUMPERS, BOOST_PADS, CHECKPOINTS, CHECKPOINT_RADIUS, TRACK_HALF, LAKE, generateItems, spawnPoint } from "../shared/track.js";
import { TILT, KART_DIRS, kartSheet, kartFrame } from "./kart-art.js";
import * as Art from "./world-art.js";
import { createKart, stepKart, wrap } from "./kart-physics.js";
import { RemoteTrack } from "../net/interpolation.js";
import { play, setEngine } from "../audio/audio.js";

const VIEW_H = 630; // tinggi dunia (px layar) yang terlihat, sama di semua HP agar adil
const sy = (y) => y * TILT;
const D = { GROUND: -10, FLAT: -5, SHADOW: -4, TOP: 5000 };
const FIXED = 1 / 60;

export function createRace(parent, deps) {
  const Phaser = globalThis.Phaser;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const size = () => ({ w: Math.max(2, Math.round(parent.clientWidth * dpr)), h: Math.max(2, Math.round(parent.clientHeight * dpr)) });
  const s = size();
  const scene = new (sceneClass(Phaser))(deps);
  const game = new Phaser.Game({
    type: Phaser.AUTO, parent, width: s.w, height: s.h, backgroundColor: "#7fd6f5", banner: false, audio: { noAudio: true },
    scale: { mode: Phaser.Scale.NONE, zoom: 1 / dpr }, render: { antialias: true, powerPreference: "high-performance" },
    input: { mouse: false, touch: false, keyboard: false }, scene,
  });
  // Layar hemat daya: bila pembaruan layar terhenti, timer meneruskan permainan.
  let seen = performance.now(); game.events.on("step", () => { seen = performance.now(); }); const timer = setInterval(() => { if (game.isRunning && !document.hidden && performance.now() - seen > 90) game.loop.step(performance.now()); }, 33); game.events.once("destroy", () => clearInterval(timer));
  const ro = new ResizeObserver(() => { const n = size(); if (game.isBooted && (n.w !== game.scale.width || n.h !== game.scale.height)) game.scale.resize(n.w, n.h); });
  ro.observe(parent);
  return { scene, destroy() { ro.disconnect(); game.destroy(true); } };
}

const sceneClass = (Phaser) => class RaceScene extends Phaser.Scene {
  constructor(deps) { super("race"); this.d = deps; }

  tex(key, art) { if (!this.textures.exists(key)) this.textures.addCanvas(key, art.canvas); return art; }

  create() {
    const { room, uid } = this.d, race = room.data.race;
    this.items = {}; this.remotes = {}; this.pendingCp = null; this.acc = 0; this.finished = false; this.hitCool = 0;
    this.tex("ground", { canvas: Art.paintGround(1) });
    this.add.image(0, -Art.TOP, "ground").setOrigin(0).setDepth(D.GROUND);

    for (const [k, a] of Object.entries(Art.decorTextures())) this.tex(k, a);
    for (const [k, a] of Object.entries(Art.propTextures())) this.tex(k, a);
    this.tex("flag", Art.flagTexture()); this.tex("arch", Art.archTexture(250));
    const coin = Art.coinFrames(), ct = this.textures.addCanvas("coin", coin.canvas);
    for (let i = 0; i < coin.N; i++) ct.add(i, 0, i * coin.size, 0, coin.size, coin.size);
    this.anims.create({ key: "spin", frames: Array.from({ length: coin.N }, (_, frame) => ({ key: "coin", frame })), frameRate: 11, repeat: -1 });

    for (let i = 0; i < 9; i++) {
      const c = this.add.image(((i * 577) % 3400) - 400, -330 + ((i * 397) % 2300), "cloud").setDepth(-20).setAlpha(0.75).setScale(1 + (i % 3) * 0.35);
      this.tweens.add({ targets: c, x: c.x + 260, duration: 26000 + i * 2300, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    }
    this.scatter();
    this.makeEffects();

    for (const it of Object.values(generateItems(race.seed))) {
      const gem = it.kind === "gem";
      const shadow = this.add.image(it.x, sy(it.y), "shadow").setDepth(D.SHADOW).setScale(0.55);
      const sp = gem ? this.add.image(it.x, sy(it.y) - 24, "gem").setScale(1 / 1.7) : this.add.sprite(it.x, sy(it.y) - 22, "coin", 0).setScale(1 / 1.7).play({ key: "spin", startFrame: Math.floor(it.x) % 8 });
      sp.setDepth(sy(it.y));
      if (gem) this.tweens.add({ targets: sp, y: sp.y - 9, duration: 700, yoyo: true, repeat: -1, ease: "Sine.inOut" });
      this.items[it.id] = { ...it, sp, shadow, hiddenUntil: 0, shown: true };
    }

    // Pemain sendiri: lanjut dari posisi terakhir di server bila baru tersambung kembali.
    const slot = Math.max(0, Object.keys(room.data.live?.scores ?? {}).indexOf(uid));
    this.me = createKart(this.d.resume ?? spawnPoint(slot), room.data.players[uid].char);
    this.view = this.makeKart(uid, room.data.players[uid], true);
    this.guide = this.add.image(0, 0, "arrow").setDepth(D.TOP).setScale(0.8).setAlpha(0.95);
    this.place(this.view, this.me, this.me.a, 0);
    this.fitCamera(); this.cam = { x: this.me.x, y: this.me.y };
    this.scale.on("resize", () => this.fitCamera());
    this.offStates = room.onStates((st) => this.onStates(st));
    this.d.onReady?.();
  }

  scatter() {
    const put = (key, x, y, k = 1, foot = 8) => {
      this.add.image(x, sy(y), "shadow").setDepth(D.SHADOW).setScale(1.25 * k, 1.1 * k);
      const o = this.add.image(x, sy(y) + foot * k, key).setOrigin(0.5, 1).setScale(k / 1.7).setDepth(sy(y));
      return o;
    };
    for (const d of DECOR) {
      const o = put(`${d.kind}${d.v}`, d.x, d.y, d.size);
      if (d.kind === "tree" || d.kind === "pine") this.tweens.add({ targets: o, angle: { from: -1.1, to: 1.1 }, duration: 1900 + ((d.x * 7) % 900), yoyo: true, repeat: -1, ease: "Sine.inOut" });
    }
    this.bumperViews = BUMPERS.map((b) => ({ ...b, view: put("bumper", b.x, b.y, 1, 10) }));
    for (const p of BOOST_PADS) {
      this.tex(`pad${p.id}`, Art.boostTexture(p.a));
      const o = this.add.image(p.x, sy(p.y), `pad${p.id}`).setScale(1 / 1.7).setDepth(D.FLAT);
      this.tweens.add({ targets: o, alpha: { from: 1, to: 0.72 }, duration: 420, yoyo: true, repeat: -1 });
    }
    const s = CHECKPOINTS[0], nx = -Math.sin(s.a), ny = Math.cos(s.a), e = TRACK_HALF + 34;
    put("flag", s.x + nx * e, s.y + ny * e, 1, 4); put("flag", s.x - nx * e, s.y - ny * e, 1, 4);
    this.add.image(s.x + 175, sy(s.y - TRACK_HALF - 52), "arch").setOrigin(0.5, 1).setScale(0.52).setDepth(sy(s.y - TRACK_HALF - 52));
    for (let i = 0; i < 9; i++) {
      const g = this.add.ellipse(LAKE.x - 210 + ((i * 97) % 420), sy(LAKE.y - 70 + ((i * 53) % 140)) + 10, 40, 5, 0xffffff, 0.55).setDepth(D.FLAT);
      this.tweens.add({ targets: g, scaleX: 0.3, alpha: 0.1, duration: 1300 + i * 170, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    }
  }

  makeEffects() {
    const p = (key, cfg) => this.add.particles(0, 0, key, { emitting: false, ...cfg }).setDepth(D.TOP - 1);
    this.fx = {
      dust: p("puff", { speed: { min: 10, max: 45 }, scale: { start: 0.45, end: 1 }, alpha: { start: 0.6, end: 0 }, lifespan: 480, tint: 0xd9f7c8 }).setDepth(D.SHADOW + 1),
      smoke: p("puff", { speed: { min: 10, max: 40 }, scale: { start: 0.35, end: 0.95 }, alpha: { start: 0.75, end: 0 }, lifespan: 420 }).setDepth(D.SHADOW + 1),
      flame: p("puff", { speed: { min: 5, max: 40 }, scale: { start: 0.7, end: 0.1 }, alpha: { start: 0.95, end: 0 }, lifespan: 300, tint: [0xffd23f, 0xff8a3d, 0xff5d73] }).setDepth(D.SHADOW + 2),
      coin: p("star", { speed: { min: 60, max: 190 }, scale: { start: 0.8, end: 0 }, rotate: { min: 0, max: 360 }, lifespan: 520, gravityY: 260, tint: [0xffd23f, 0xfff3b0] }),
      gem: p("star", { speed: { min: 80, max: 240 }, scale: { start: 1, end: 0 }, rotate: { min: 0, max: 360 }, lifespan: 650, gravityY: 220, tint: [0x5fe0f2, 0xffffff, 0xb99cff] }),
      hit: p("star", { speed: { min: 80, max: 200 }, scale: { start: 0.9, end: 0.2 }, lifespan: 340, tint: [0xffffff, 0xff8f80] }),
      splash: p("puff", { speed: { min: 50, max: 150 }, scale: { start: 0.5, end: 0.1 }, lifespan: 480, gravityY: 300, tint: 0x9beeff }),
    };
  }

  makeKart(id, p, mine) {
    const key = `kart-${p.char}`;
    if (!this.textures.exists(key)) {
      const sh = kartSheet(p.char), t = this.textures.addCanvas(key, sh.canvas);
      for (let i = 0; i < KART_DIRS; i++) t.add(i, 0, (i % 8) * sh.size, Math.floor(i / 8) * sh.size, sh.size, sh.size);
      this.sheet = sh;
    }
    return {
      char: p.char, hop: 0, squash: 0, trail: 0, f: 0,
      shadow: this.add.image(0, 0, "shadow").setDepth(D.SHADOW + 1).setScale(1.35, 1.3),
      ring: mine ? this.add.ellipse(0, 0, 78, 50).setStrokeStyle(3, 0xffffff, 0.75).setDepth(D.SHADOW) : null,
      body: this.add.image(0, 0, key, 0).setOrigin(0.5, this.sheet.originY).setScale(1 / this.sheet.scale),
      label: this.add.text(0, 0, p.name, { fontFamily: "'Nunito', sans-serif", fontSize: "30px", fontStyle: "900", color: mine ? "#ffe27a" : "#ffffff", stroke: "#0d1b4c", strokeThickness: 9 }).setOrigin(0.5, 1).setScale(0.5).setDepth(D.TOP - 2),
    };
  }

  place(v, s, angle, dt) {
    v.hop = Math.max(0, v.hop - dt * 3.2); v.squash = Math.max(0, v.squash - dt * 4);
    const z = Math.sin(v.hop * Math.PI) * 26, wob = Math.abs(s.speed ?? s.v ?? 0) > 60 ? Math.sin(this.time.now / 42 + s.x) * 0.7 : 0, y = sy(s.y);
    const k = 1 / this.sheet.scale, q = Math.sin(v.squash * Math.PI) * 0.16;
    v.body.setPosition(s.x, y - z + wob).setFrame(kartFrame(angle)).setDepth(y).setScale(k * (1 + q), k * (1 - q));
    v.shadow.setPosition(s.x, y + 1).setAlpha(1 - z / 60);
    v.ring?.setPosition(s.x, y + 1);
    v.label.setPosition(s.x, y - 62 - z);
  }
  dropKart(v) { for (const o of [v.shadow, v.ring, v.body, v.label]) o?.destroy(); }

  trailFx(v, s, dt) {
    const speed = Math.abs(s.speed ?? s.v ?? 0);
    v.trail -= dt;
    if (v.trail > 0 || speed < 90) return;
    v.trail = 0.035;
    const bx = s.x - Math.cos(s.a) * 30, by = sy(s.y - Math.sin(s.a) * 30) - 4;
    if (v.f & 2) this.fx.flame.emitParticleAt(bx, by - 6, 2);
    if (v.f & 1) { this.fx.smoke.setParticleTint(v.charged === 2 ? 0xff8a3d : v.charged === 1 ? 0x8fe9ff : 0xffffff); this.fx.smoke.emitParticleAt(bx, by, 1); }
    else if (s.offroad) this.fx.dust.emitParticleAt(bx, by, 1);
  }

  onStates(states) {
    const { room, uid } = this.d, now = this.d.serverNow();
    for (const [id, s] of Object.entries(states)) {
      if (id === uid || !room.data.players?.[id]) continue;
      const r = (this.remotes[id] ??= { track: new RemoteTrack(), v: this.makeKart(id, room.data.players[id], false), s: null });
      r.track.push(s, now);
    }
    for (const id of Object.keys(this.remotes)) if (!states[id] || !room.data.players?.[id]) { this.dropKart(this.remotes[id].v); delete this.remotes[id]; }
  }

  update(_, ms) {
    const dt = Math.min(0.1, ms / 1000), { room, controls, serverNow } = this.d, race = room.data.race, now = serverNow();
    if (!race) return;
    const running = now >= race.startAt && now < race.endAt && !this.finished;

    for (const r of Object.values(this.remotes)) {
      const s = r.track.sample(now, dt); if (!s) continue;
      r.s = s; r.v.f = s.f & 3; this.place(r.v, s, s.a, dt); this.trailFx(r.v, s, dt);
      r.v.body.setAlpha(1); r.v.label.setAlpha(1);
    }
    for (const [id, r] of Object.entries(this.remotes)) if (!room.isOnline(id)) { r.v.body.setAlpha(0.45); r.v.label.setAlpha(0.5); }

    const inp = controls.read(), me = this.me;
    this.hitCool -= dt;
    if (running) {
      this.acc = Math.min(0.15, this.acc + dt);
      const others = Object.values(this.remotes).map((r) => r.s).filter(Boolean);
      while (this.acc >= FIXED) { this.acc -= FIXED; for (const e of stepKart(me, inp, FIXED, others)) this.react(e); }
      this.collect(now);
      if (this.finished === false) this.d.sender.tick({ x: me.x, y: me.y, a: me.a, v: me.speed, f: (me.drifting ? 1 : 0) | (me.boost > 0 ? 2 : 0) }, performance.now());
    } else if (now >= race.endAt && !this.finished) { this.finished = true; this.d.onTimeUp(); }

    this.view.f = (me.drifting ? 1 : 0) | (me.boost > 0 ? 2 : 0);
    this.view.charged = me.charge > 1.25 ? 2 : me.charge > 0.55 ? 1 : 0;
    this.place(this.view, me, me.a, dt); if (running) this.trailFx(this.view, me, dt);
    setEngine(running ? me.speed : 0, running && (inp.gas || inp.drift));
    this.refreshItems(now);
    this.updateGuide(running);
    this.moveCamera(dt);
    this.d.onFrame(me, this.remotes);
  }

  react(e) {
    const { me, view, fx } = this, y = sy(me.y);
    if (e.type === "pad" || e.type === "turbo") { play("boost"); view.squash = 1; this.cameras.main.shake(140, 0.0025); this.d.onBoost?.(); }
    else if (this.hitCool <= 0) {
      this.hitCool = 0.22;
      if (e.type === "bounce") { play("bounce"); view.hop = 1; const b = this.bumperViews.find((q) => Math.hypot(q.x - me.x, q.y - me.y) < 80); if (b) this.tweens.add({ targets: b.view, scaleY: 0.4, duration: 80, yoyo: true }); }
      else if (e.type === "splash") { play("splash"); fx.splash.emitParticleAt(me.x, y - 6, 12); }
      else { play("hit"); fx.hit.emitParticleAt(me.x, y - 20, 7); if (e.force > 160) this.cameras.main.shake(110, 0.004); }
      view.squash = 1;
      if (e.force > 160) navigator.vibrate?.(25);
    }
  }

  // Koin diambil seketika di layar; skornya baru sah setelah server menerima klaim.
  collect(now) {
    const { me } = this;
    for (const it of Object.values(this.items)) {
      if (!it.shown || Math.hypot(it.x - me.x, it.y - me.y) > ITEM.PICKUP_RADIUS) continue;
      it.hiddenUntil = now + 4000; it.pending = true; this.showItem(it, false);
      const gem = it.kind === "gem";
      play(gem ? "gem" : "coin"); this.fx[it.kind].emitParticleAt(it.x, sy(it.y) - 24, gem ? 16 : 9);
      this.popup(`+${gem ? SCORE.GEM : SCORE.COIN}`, it.x, sy(it.y) - 40, gem ? "#aef4ff" : "#ffe27a");
      this.d.queue.add({ k: "i", id: it.id, t: Math.round(now) });
      this.d.onPending();
    }
    const mine = this.d.room.data.live?.scores?.[this.d.uid];
    if (!mine) return;
    // Checkpoint berikutnya = konfirmasi server + yang masih dalam antrean.
    if (this.pendingCp === null || mine.cp === this.pendingCp) this.pendingCp = mine.cp;
    const next = CHECKPOINTS[(this.pendingCp + 1) % CHECKPOINTS.length];
    if (Math.hypot(next.x - me.x, next.y - me.y) < CHECKPOINT_RADIUS - 20) {
      this.pendingCp = next.id;
      this.d.queue.add({ k: "c", n: next.id, t: Math.round(now) });
      if (next.id === 0) { play("lap"); this.d.onLap(); }
    }
  }
  /** Hasil klaim dari server: yang ditolak dimunculkan kembali. */
  settle(result) {
    for (const r of result.rejected ?? []) {
      if (this.items[r.id]) { this.items[r.id].pending = false; if (r.why !== "taken") this.items[r.id].hiddenUntil = 0; }
      else this.pendingCp = this.d.room.data.live?.scores?.[this.d.uid]?.cp ?? null;
    }
    for (const id of result.accepted ?? []) if (this.items[id]) this.items[id].pending = false;
  }
  showItem(it, on) { it.shown = on; it.sp.setVisible(on); it.shadow.setVisible(on); if (on) { it.sp.setScale(0); this.tweens.add({ targets: it.sp, scale: 1 / 1.7, duration: 260, ease: "Back.out" }); } }
  refreshItems(now) {
    const live = this.d.room.data.live?.items ?? {};
    for (const it of Object.values(this.items)) {
      const until = Math.max(it.hiddenUntil, live[it.id]?.until ?? 0);
      if ((until <= now) !== it.shown) {
        // Diambil pemain lain: beri kilau kecil di tempatnya.
        if (it.shown) this.fx[it.kind].emitParticleAt(it.x, sy(it.y) - 24, 4);
        this.showItem(it, until <= now);
      }
    }
  }
  popup(text, x, y, color) {
    const t = this.add.text(x, y, text, { fontFamily: "'Baloo 2', sans-serif", fontSize: "52px", fontStyle: "800", color, stroke: "#0d1b4c", strokeThickness: 12 }).setOrigin(0.5).setScale(0.3).setDepth(D.TOP);
    this.tweens.add({ targets: t, y: y - 46, scale: 0.55, duration: 260, ease: "Back.out" });
    this.tweens.add({ targets: t, alpha: 0, delay: 460, duration: 240, onComplete: () => t.destroy() });
  }
  updateGuide(on) {
    const n = CHECKPOINTS[((this.pendingCp ?? 0) + 1) % CHECKPOINTS.length], me = this.me, dx = n.x - me.x, dy = n.y - me.y;
    const a = Math.atan2(dy, dx), off = Math.abs(wrap(a - me.a));
    // Hanya tampil bila pemain melenceng atau di luar lintasan supaya layar tetap bersih.
    this.guide.setVisible(on && (me.offroad || off > 1.25) && Math.hypot(dx, dy) > 150);
    this.guide.setPosition(me.x + Math.cos(a) * 74, sy(me.y + Math.sin(a) * 74) - 14).setRotation(Math.atan2(dy * TILT, dx));
  }
  fitCamera() { this.zoom = Math.max(this.scale.height / VIEW_H, this.scale.width / 1500); this.cameras.main.setZoom(this.zoom); }
  moveCamera(dt) {
    const { me, cam } = this, k = 1 - Math.exp(-4.5 * dt), c = this.cameras.main;
    cam.x += (me.x + me.vx * 0.42 - cam.x) * k; cam.y += (me.y + me.vy * 0.42 - cam.y) * k;
    const target = this.zoom * (me.boost > 0 ? 0.94 : 1); c.setZoom(c.zoom + (target - c.zoom) * k);
    c.centerOn(cam.x, sy(cam.y) - 10);
  }
  stop() { this.offStates?.(); }
};
