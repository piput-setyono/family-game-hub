// Adegan Phaser: menggambar arena, menjalankan kart lokal, dan menampilkan pemain lain.
import { WORLD, DECOR, BUMPERS, BOOST_PADS, CHECKPOINTS, CHECKPOINT_RADIUS, LAKE, TRACK_HALF, PATH, generateItems, spawnPoint } from "../shared/track.js";
import { ITEM } from "../shared/config.js";
import { TILT, kartSheet, kartFrame } from "./kart-art.js";
import * as art from "./world-art.js";
import { createKart, stepKart } from "./kart-physics.js";
import { RemoteTrack } from "../net/interpolation.js";
import { StateSender, EventQueue } from "../net/sync.js";

const STEP = 1 / 60;
const sy = (y) => y * TILT;
let ground = null; // tanah dilukis sekali per sesi, dipakai ulang saat rematch

export async function loadPhaser() {
  if (globalThis.Phaser) return;
  await new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = new URL("../../vendor/phaser.min.js", import.meta.url).href; s.onload = ok; s.onerror = () => no(new Error("Gagal memuat mesin game")); document.head.append(s);
  });
}

/**
 * net:  { uid, now(), players(), live(), race, writeState(), submit(), onStates() }
 * hooks: { sfx(name), engine(speed, gas), hud(info), pop(text, cls), shake(force) }
 */
export async function createRace({ parent, net, controls, hooks, reducedMotion }) {
  await loadPhaser();
  const Phaser = globalThis.Phaser;
  const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
  const size = () => ({ w: Math.max(2, Math.round(parent.clientWidth * dpr)), h: Math.max(2, Math.round(parent.clientHeight * dpr)) });

  class RaceScene extends Phaser.Scene {
    constructor() { super("race"); }

    create() {
      const tex = (key, t) => { if (!this.textures.exists(key)) this.textures.addCanvas(key, t.canvas); return key; };
      this.karts = new Map(); this.acc = 0; this.clock = 0; this.done = false;
      this.items = generateItems(net.race.seed); this.sprites = new Map(); this.pending = new Map();

      // --- Latar: langit laut + awan paralaks ---
      this.cameras.main.setBackgroundColor("#6fd0f3");
      for (const [k, t] of Object.entries(art.propTextures())) tex(k, t);
      this.clouds = Array.from({ length: 9 }, (_, i) => this.add.image(((i * 733) % 3600) - 500, ((i * 419) % 2100) - 300, "cloud").setScale(1.3 + (i % 3) * 0.5).setAlpha(0.85).setDepth(-20));
      ground ??= art.paintGround(1);
      tex("ground", { canvas: ground });
      this.add.image(0, -art.TOP, "ground").setOrigin(0).setDepth(-10);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4, r = 0.25 + (i % 4) * 0.17;
        const e = this.add.ellipse(LAKE.x + Math.cos(a) * LAKE.rx * r, sy(LAKE.y + Math.sin(a) * LAKE.ry * r) + 14, 34, 4, 0xffffff, 0.6).setDepth(-9);
        this.tweens.add({ targets: e, scaleX: 0.3, alpha: 0.1, duration: 1300 + i * 170, yoyo: true, repeat: -1 });
      }

      // --- Objek ---
      const stand = (key, x, y, scale, S, depth = sy(y)) => this.add.image(x, sy(y) + 6, key).setOrigin(0.5, 0.95).setScale(scale / S).setDepth(depth);
      const shadow = (x, y, w) => this.add.image(x, sy(y) + 3, "shadow").setDisplaySize(w, w * 0.45).setDepth(-5);
      const decor = art.decorTextures();
      for (const [k, t] of Object.entries(decor)) tex(k, t);
      for (const d of DECOR) {
        shadow(d.x, d.y, d.r * 3.4);
        const o = stand(d.kind + d.v, d.x, d.y, d.size * 1.15, 1.7);
        if (d.kind === "crystal") this.tweens.add({ targets: o, alpha: 0.78, duration: 900 + d.v * 260, yoyo: true, repeat: -1 });
        d.sprite = o;
      }
      this.bumpers = BUMPERS.map((b) => { shadow(b.x, b.y, 84); return { ...b, o: stand("bumper", b.x, b.y, 1, 1.7) }; });
      BOOST_PADS.forEach((b, i) => {
        const o = this.add.image(b.x, sy(b.y), tex(`pad${i}`, art.boostTexture(b.a))).setScale(1 / 1.7).setDepth(-6);
        this.tweens.add({ targets: o, scale: 1.09 / 1.7, duration: 420, yoyo: true, repeat: -1, ease: "Sine.inOut" });
      });
      tex("flag", art.flagTexture()); tex("arch", art.archTexture(230));
      const s = CHECKPOINTS[0];
      for (const side of [-1, 1]) { const f = { x: s.x - Math.sin(s.a) * side * (TRACK_HALF + 30), y: s.y + Math.cos(s.a) * side * (TRACK_HALF + 30) }; stand("flag", f.x + 24, f.y, 1.05, 1.7); }
      stand("arch", s.x, s.y - TRACK_HALF - 72, 1.1, 1.7);

      // --- Koin & kristal ---
      const coin = art.coinFrames();
      if (!this.textures.exists("coin")) this.textures.addSpriteSheet("coin", coin.canvas, { frameWidth: coin.size, frameHeight: coin.size });
      this.anims.create({ key: "spin", frames: this.anims.generateFrameNumbers("coin", { start: 0, end: 7 }), frameRate: 11, repeat: -1 });
      Object.values(this.items).forEach((it, i) => {
        const sh = this.add.image(it.x, sy(it.y) + 2, "shadow").setDisplaySize(36, 16).setDepth(-5);
        const o = it.kind === "gem" ? this.add.image(it.x, sy(it.y) - 24, "gem").setScale(1 / 1.7) : this.add.sprite(it.x, sy(it.y) - 18, "coin").setScale(1 / 1.7).play({ key: "spin", startFrame: i % 8 });
        o.setDepth(sy(it.y) + 1);
        this.tweens.add({ targets: o, y: o.y - 7, duration: 620 + (i % 5) * 50, yoyo: true, repeat: -1, ease: "Sine.inOut" });
        this.sprites.set(it.id, { o, sh, on: true, base: 1 / 1.7 });
      });

      // --- Efek ---
      const emit = (key, cfg) => this.add.particles(0, 0, key, { emitting: false, ...cfg });
      this.fx = {
        dust: emit("puff", { speed: { min: 10, max: 50 }, scale: { start: 0.35, end: 1 }, alpha: { start: 0.55, end: 0 }, lifespan: 480, tint: 0xd8f5c8 }),
        smoke: emit("puff", { speed: { min: 10, max: 45 }, scale: { start: 0.4, end: 1.15 }, alpha: { start: 0.75, end: 0 }, lifespan: 420, tint: 0xffffff }),
        fire: emit("puff", { speed: { min: 10, max: 60 }, scale: { start: 0.75, end: 0.05 }, alpha: { start: 1, end: 0.1 }, lifespan: 300, tint: [0xffd23f, 0xff8a3d, 0xff6f5e, 0x2fd3e6], blendMode: "ADD" }),
        star: emit("star", { speed: { min: 90, max: 240 }, scale: { start: 0.95, end: 0 }, rotate: { min: 0, max: 360 }, lifespan: 560, gravityY: 320, tint: [0xffd23f, 0xfff3b0, 0xffffff] }),
        gem: emit("star", { speed: { min: 110, max: 280 }, scale: { start: 1.2, end: 0 }, rotate: { min: 0, max: 360 }, lifespan: 700, gravityY: 260, tint: [0x5fe0f2, 0xdffcff, 0xb99cff] }),
        hit: emit("star", { speed: { min: 80, max: 200 }, scale: { start: 0.9, end: 0 }, lifespan: 380, tint: [0xffffff, 0xff8f80] }),
        confetti: emit("star", { speed: { min: 160, max: 460 }, angle: { min: 220, max: 320 }, scale: { start: 1.2, end: 0.3 }, rotate: { min: 0, max: 720 }, lifespan: 1700, gravityY: 480, tint: [0xffd23f, 0xff6f5e, 0x2fd3e6, 0x3ecf7a, 0xffffff] }),
      };
      for (const e of Object.values(this.fx)) e.setDepth(5000);
      this.fx.dust.setDepth(-4); this.fx.smoke.setDepth(-3);

      // --- Kart lokal: lanjut dari posisi tersimpan bila habis reconnect ---
      const me = net.players()[net.uid], saved = net.initialState;
      this.me = createKart(saved ?? spawnPoint(0), me.char);
      this.addKart(net.uid, me);
      this.cp = net.live()?.scores?.[net.uid]?.cp ?? 0;
      this.arrow = this.add.image(0, 0, "arrow").setScale(1 / 1.7).setDepth(4000);
      this.sender = new StateSender(net.writeState);
      this.claims = new EventQueue(net.submit, (batch, res) => this.onSubmitted(batch, res));
      this.offStates = net.onStates((all) => this.onStates(all));

      const cam = this.cameras.main;
      this.camPos = { x: this.me.x, y: sy(this.me.y) };
      const fit = () => cam.setZoom(Math.max(this.scale.height / 470, this.scale.width / 1400));
      fit(); this.scale.on("resize", fit); this.fit = fit;
      cam.centerOn(this.camPos.x, this.camPos.y);
    }

    addKart(id, p) {
      const key = `kart-${p.char}`;
      if (!this.textures.exists(key)) { const k = kartSheet(p.char); this.textures.addSpriteSheet(key, k.canvas, { frameWidth: k.size, frameHeight: k.size }); }
      const mine = id === net.uid;
      const ring = mine ? this.add.ellipse(0, 0, 78, 46).setStrokeStyle(4, 0xffd23f, 0.95).setDepth(-4) : null;
      const k = {
        id, char: p.char, mine, ring,
        shadow: this.add.image(0, 0, "shadow").setDisplaySize(86, 42).setDepth(-4),
        body: this.add.image(0, 0, key, 0).setOrigin(0.5, 0.66).setScale(1 / 1.7),
        label: this.add.text(0, 0, p.name, { fontFamily: "'Baloo 2', sans-serif", fontSize: "19px", fontStyle: "bold", color: mine ? "#ffd23f" : "#ffffff", stroke: "#0d1b4c", strokeThickness: 5, resolution: dpr * 1.5 }).setOrigin(0.5, 1).setDepth(4500),
        track: mine ? null : new RemoteTrack(), hop: 0, lean: 0, lastA: 0, puff: 0, view: null,
      };
      this.karts.set(id, k);
      return k;
    }
    removeKart(id) { const k = this.karts.get(id); if (!k) return; for (const o of [k.shadow, k.body, k.label, k.ring]) o?.destroy(); this.karts.delete(id); }

    onStates(all) {
      const players = net.players(), now = net.now();
      for (const [id, s] of Object.entries(all)) {
        if (id === net.uid || !players[id]) continue;
        (this.karts.get(id) ?? this.addKart(id, players[id])).track.push(s, now);
      }
      for (const id of [...this.karts.keys()]) if (!players[id]) this.removeKart(id);
    }

    // Klaim dikonfirmasi server. Yang ditolak dikembalikan tampilannya.
    onSubmitted(batch, { rejected }) {
      for (const r of rejected ?? []) {
        this.pending.delete(r.id);
        if (r.id.startsWith("cp")) this.cp = net.live()?.scores?.[net.uid]?.cp ?? this.cp;
      }
    }
    /** Poin yang sudah diambil tetapi belum dikonfirmasi, agar HUD terasa instan. */
    pendingItems() { const r = { points: 0, coins: 0, gems: 0 }; for (const [id, p] of this.pending) { r.points += p.points; r[id[0] === "g" ? "gems" : "coins"]++; } return r; }

    syncItems(now) {
      const taken = net.live()?.items ?? {};
      for (const [id, p] of this.pending) if (p.points && taken[id]?.by === net.uid && taken[id].until >= p.t) this.pending.delete(id);
      for (const [id, s] of this.sprites) {
        const on = !this.pending.has(id) && !(taken[id]?.until > now);
        if (on === s.on) continue;
        s.on = on; s.sh.setVisible(on);
        if (on) { s.o.setVisible(true).setScale(0); this.tweens.add({ targets: s.o, scale: s.base, duration: 260, ease: "Back.out" }); } else s.o.setVisible(false);
      }
    }

    collect(now) {
      const k = this.me;
      for (const it of Object.values(this.items)) {
        const s = this.sprites.get(it.id);
        if (!s.on || Math.hypot(it.x - k.x, it.y - k.y) > ITEM.PICKUP_RADIUS) continue;
        const gem = it.kind === "gem", points = gem ? 30 : 10;
        this.pending.set(it.id, { points, t: now }); s.on = false; s.o.setVisible(false); s.sh.setVisible(false);
        this.claims.add({ k: "i", id: it.id, t: Math.round(now) });
        this.fx[gem ? "gem" : "star"].explode(gem ? 16 : 9, it.x, sy(it.y) - 20);
        this.float(`+${points}`, it.x, sy(it.y) - 40, gem ? "#a8f5ff" : "#ffd23f");
        hooks.sfx(gem ? "gem" : "coin");
      }
      const next = (this.cp + 1) % CHECKPOINTS.length, c = CHECKPOINTS[next];
      const dx = k.x - c.x, dy = k.y - c.y;
      if (Math.hypot(dx, dy) < CHECKPOINT_RADIUS && dx * Math.cos(c.a) + dy * Math.sin(c.a) > 0) {
        this.cp = next; this.claims.add({ k: "c", n: next, t: Math.round(now) });
        if (next === 0) { hooks.sfx("lap"); hooks.pop("PUTARAN +50", "lap"); this.fx.confetti.explode(22, k.x, sy(k.y) - 30); }
      }
    }
    float(text, x, y, color) {
      const t = this.add.text(x, y, text, { fontFamily: "'Baloo 2', sans-serif", fontSize: "26px", fontStyle: "bold", color, stroke: "#0d1b4c", strokeThickness: 6, resolution: dpr * 1.5 }).setOrigin(0.5).setDepth(4600);
      this.tweens.add({ targets: t, y: y - 46, alpha: { from: 1, to: 0 }, scale: { from: 1.25, to: 0.9 }, duration: 760, ease: "Cubic.out", onComplete: () => t.destroy() });
    }

    react(ev) {
      const k = this.me, kart = this.karts.get(net.uid);
      if (ev.type === "pad" || ev.type === "turbo") { hooks.sfx("boost"); hooks.pop(ev.type === "pad" ? "BOOST!" : ev.level === 2 ? "SUPER TURBO!" : "TURBO!", "boost"); if (!reducedMotion) this.cameras.main.shake(130, 0.003); }
      else {
        hooks.sfx(ev.type === "bounce" ? "bounce" : ev.type === "splash" ? "splash" : "hit");
        this.fx.hit.explode(7, k.x, sy(k.y) - 14); kart.hop = Math.max(kart.hop, ev.type === "bounce" ? 1 : 0.5);
        if (!reducedMotion) this.cameras.main.shake(110, Math.min(0.008, ev.force / 45000));
        try { navigator.vibrate?.(25); } catch { /* tidak didukung */ }
        if (ev.type === "bounce") { const b = this.bumpers.reduce((a, q) => (Math.hypot(q.x - k.x, q.y - k.y) < Math.hypot(a.x - k.x, a.y - k.y) ? q : a)); this.tweens.add({ targets: b.o, scaleY: 0.72 / 1.7, scaleX: 1.2 / 1.7, duration: 90, yoyo: true }); }
      }
    }

    update(_, delta) {
      const dt = Math.min(delta / 1000, 0.25), now = net.now(), running = now >= net.race.startAt && now < net.race.endAt && !this.done;
      const input = running ? controls.read() : { steer: 0, target: null, gas: false, brake: false, drift: false };
      const others = [];
      for (const k of this.karts.values()) if (!k.mine) { k.view = k.track.sample(now, dt); if (k.view) others.push(k.view); }
      if (now >= net.race.startAt) {
        this.acc = Math.min(this.acc + dt, 0.12);
        while (this.acc >= STEP) { for (const e of stepKart(this.me, input, STEP, others)) this.react(e); this.acc -= STEP; }
      }
      const me = this.me, flags = (me.drifting ? 1 : 0) | (me.boost > 0 ? 2 : 0) | (me.offroad ? 4 : 0);
      this.syncItems(now);
      if (running) { this.collect(now); if (net.canWrite()) this.sender.tick({ x: me.x, y: me.y, a: me.a, v: me.speed, f: flags }, performance.now()); }
      this.claims.tick(now, now >= net.race.endAt);
      hooks.engine(me.speed, input.gas || input.drift);

      if (this.karts.has(net.uid)) this.karts.get(net.uid).view = { x: me.x, y: me.y, a: me.a, v: me.speed, f: flags };
      const online = net.online;
      for (const k of this.karts.values()) this.drawKart(k, dt, now, k.mine || online(k.id));

      // Panah penunjuk gerbang berikutnya
      const c = CHECKPOINTS[(this.cp + 1) % CHECKPOINTS.length], i = Math.round(((this.cp + 1) % CHECKPOINTS.length) / CHECKPOINTS.length * PATH.length);
      let guide = c; // arahkan ke titik lintasan di depan pemain, bukan memotong lurus
      let best = Infinity, near = 0;
      for (let j = i - 44; j <= i; j++) { const p = PATH[(j + PATH.length) % PATH.length], d = Math.hypot(p.x - me.x, p.y - me.y); if (d < best) { best = d; near = j; } }
      guide = PATH[(Math.min(i + 4, near + 11) + PATH.length) % PATH.length];
      const ga = Math.atan2(sy(guide.y - me.y), guide.x - me.x);
      this.arrow.setPosition(me.x + Math.cos(ga) * 78, sy(me.y) - 12 + Math.sin(ga) * 60).setRotation(ga).setAlpha(running ? 0.75 + Math.sin(now / 160) * 0.25 : 0);

      this.fade(me);
      const look = reducedMotion ? 0 : 0.34, tx = me.x + me.vx * look, ty = sy(me.y + me.vy * look) - 12, e = 1 - Math.exp(-4.5 * dt), cam = this.cameras.main;
      this.camPos.x += (tx - this.camPos.x) * e; this.camPos.y += (ty - this.camPos.y) * e;
      cam.centerOn(this.camPos.x, this.camPos.y);
      this.clouds.forEach((o, n) => { o.x += dt * (8 + n * 2); if (o.x > 3400) o.x = -800; });

      this.clock += dt;
      if (this.clock > 0.1) { this.clock = 0; hooks.hud({ now, karts: this.karts, me, items: this.sprites, charge: me.charge, pending: this.pendingItems() }); }
    }
    // Pohon di depan kart dibuat tembus pandang agar pemain tidak hilang.
    fade(me) {
      for (const d of DECOR) {
        const hide = d.y > me.y && d.y - me.y < 150 && Math.abs(d.x - me.x) < 62;
        if (hide !== !!d.hidden && d.kind !== "crystal") { d.hidden = hide; this.tweens.add({ targets: d.sprite, alpha: hide ? 0.45 : 1, duration: 140 }); }
      }
    }

    drawKart(k, dt, now, online) {
      const v = k.view, show = !!v;
      for (const o of [k.shadow, k.body, k.label, k.ring]) o?.setVisible(show);
      if (!show) return;
      const x = v.x, y = sy(v.y), turn = Math.atan2(Math.sin(v.a - k.lastA), Math.cos(v.a - k.lastA)) / Math.max(dt, 0.008);
      k.lastA = v.a; k.lean += (Math.max(-1, Math.min(1, turn / 3.5)) - k.lean) * Math.min(1, dt * 9); k.hop = Math.max(0, k.hop - dt * 3);
      const drift = v.f & 1, boost = v.f & 2, off = v.f & 4, bob = Math.abs(v.v) > 25 ? Math.sin(now / (off ? 28 : 45) + x) * (off ? 2 : 0.7) : Math.sin(now / 110) * 0.6;
      const hop = Math.sin(k.hop * Math.PI) * 16;
      k.body.setFrame(kartFrame(v.a + (drift ? k.lean * 0.35 : 0))).setPosition(x, y + 6 - hop + bob).setDepth(y + 8).setAngle(k.lean * (drift ? 7 : 4) * -Math.sign(Math.sin(v.a) || 1) * Math.abs(Math.sin(v.a))).setAlpha(online ? 1 : 0.45);
      k.body.setScale((boost ? 1.06 : 1) / 1.7, (1 + bob * 0.006) / 1.7);
      k.shadow.setPosition(x, y + 5); k.ring?.setPosition(x, y + 4);
      k.label.setPosition(x, y - 58 - hop);
      k.puff -= dt;
      if (k.puff <= 0 && Math.abs(v.v) > 90) {
        const bx = x - Math.cos(v.a) * 28, by = y - Math.sin(v.a) * 28 * TILT - 6;
        if (boost) { this.fx.fire.emitParticleAt(bx, by - 6, 2); k.puff = 0.025; }
        else if (drift) { this.fx.smoke.setParticleTint(k.mine && this.me.charge > 0.55 ? (this.me.charge > 1.25 ? 0xff8f6b : 0x7fe6ff) : 0xffffff); this.fx.smoke.emitParticleAt(bx, by, 1); k.puff = 0.04; }
        else if (off) { this.fx.dust.emitParticleAt(bx, by, 1); k.puff = 0.07; }
        else k.puff = 0.05;
      }
    }

    finish() { // dipanggil sekali ketika waktu habis
      if (this.done) return;
      this.done = true; this.arrow.setVisible(false);
      for (const k of this.karts.values()) if (k.view) this.fx.confetti.explode(14, k.view.x, sy(k.view.y) - 30);
      if (!reducedMotion) this.cameras.main.zoomTo(this.cameras.main.zoom * 1.18, 1200, "Sine.easeOut");
    }
  }

  const { w, h } = size();
  await Promise.all(["700", "800"].map((f) => document.fonts?.load(`${f} 20px 'Baloo 2'`))).catch(() => {});
  const game = new Phaser.Game({
    type: Phaser.AUTO, parent, width: w, height: h, banner: false, disableContextMenu: true, scene: RaceScene,
    audio: { noAudio: true }, input: { keyboard: false, mouse: false, touch: false }, fps: { smoothStep: true },
    render: { antialias: true, powerPreference: "high-performance" }, scale: { mode: Phaser.Scale.NONE },
  });
  const resize = () => { const s = size(); game.scale.resize(s.w, s.h); };
  const ro = new ResizeObserver(resize); ro.observe(parent);
  await new Promise((ok) => game.events.once("ready", ok));
  return {
    get scene() { return game.scene.getScene("race"); },
    finish() { this.scene?.finish(); },
    destroy() { ro.disconnect(); this.scene?.offStates?.(); for (const d of DECOR) { delete d.sprite; delete d.hidden; } game.destroy(true); },
  };
}
