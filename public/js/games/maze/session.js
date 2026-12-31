// Sesi Maze Room: menghubungkan room, fisika, dunia 3D, HUD, dan klaim ke server.
import { $, el, show, toast, mmss } from "../../ui/dom.js";
import { uid, serverNow } from "../../firebase/client.js";
import { StateSender, EventQueue } from "../../net/sync.js";
import { RemoteTrack } from "../../net/interpolation.js";
import { CELL, GOALS, ITEMS, MAZE, MAZE_SCORE, Maze, doorOpen } from "../../shared/maze.js";
import { COLORS, EYE, MazeWorld } from "./world.js";
import { stepWalker, blocked } from "./physics.js";
import { MazeControls } from "./controls.js";
import * as audio from "../../audio/audio.js";

const BAD = ["stuck", "reverse", "slow", "fog", "decoy"], SHOWN = { ...ITEMS, stuck: { icon: "🪤", name: "Terjebak" } };

export class MazeSession {
  constructor(room) {
    const { race, options } = room.data; this.room = room; this.round = room.data.meta.round; this.alive = true; this.race = race; this.opt = options;
    this.maze = new Maze(race.seed, options.size, options.difficulty); this.pending = new Set(); this.localDoors = {}; this.trapCool = {}; this.remotes = {}; this.seen = new Set(); this.lastSeen = null; this.wait = null;
    show("maze"); $("mzMsg").replaceChildren(); $("mzMap").hidden = true; $("mzPrompt").hidden = true;
    const coarse = matchMedia("(pointer: coarse)").matches; $("mzStart").hidden = coarse;
    const slot = this.mine?.slot ?? 0, s = this.maze.spawn(slot);
    this.me = { x: s.x, z: s.z, a: s.a, pitch: 0, stamina: 1, walk: 0 };
    this.world = new MazeWorld(this.fresh(), this.maze, { quality: coarse ? 1 : 2 });
    this.sender = new StateSender((p) => room.writePosition({ x: p.x / 100, z: p.y / 100, a: p.a, f: p.f }), 120);
    this.queue = new EventQueue((ev) => room.submit(ev), (batch, res) => this.settle(batch, res), { delay: 40, gap: 380 });
    this.controls = new MazeControls($("maze"), { use: () => this.interact(), item: (i) => this.useItem(i), map: () => this.toggleMap(), locked: (on) => { $("mzStart").hidden = on || coarse || !!this.mine?.out; } });
    this.offPos = room.onPositions((all) => this.onPositions(all));
    this.onResize = () => this.world.resize(); addEventListener("resize", this.onResize);
    audio.startMusic(); this.update(); this.last = performance.now(); this.loop = this.loop.bind(this); requestAnimationFrame(this.loop); this.timer = setInterval(() => { if (this.alive && !document.hidden && performance.now() - this.last > 90) this.tick(); }, 33); // layar hemat daya
  }
  // Kanvas baru tiap ronde: konteks WebGL lama tidak bisa dipakai lagi setelah dibuang.
  fresh() { const old = $("mazeView"), c = old.cloneNode(false); old.replaceWith(c); return c; }
  resumeAudio() { audio.startMusic(); }
  get live() { return this.room.data.live ?? {}; }
  get mine() { return this.room.data.live?.scores?.[uid]; }
  fx(id = uid) { const now = serverNow(), out = {}; for (const [k, t] of Object.entries(this.live.fx?.[id] ?? {})) if (t > now) out[k] = t; return out; }
  doorState() { const d = { ...(this.live.doors ?? {}) }; for (const [id, t] of Object.entries(this.localDoors)) if (t > serverNow()) d[id] = { ...d[id], open: true, until: t, lock: 0 }; return d; }

  onPositions(all) {
    const now = serverNow();
    if (!this.placed && all[uid]) { this.placed = true; if (now > this.race.startAt + 800) Object.assign(this.me, { x: all[uid].x, z: all[uid].z, a: all[uid].a }); } // lanjut setelah reconnect
    for (const [id, p] of Object.entries(all)) { const pl = this.room.data.players?.[id], sc = this.live.scores?.[id]; if (id === uid || !pl || !sc) continue; const r = (this.remotes[id] ??= (this.world.addPlayer(id, pl.char, pl.name, sc.slot ?? 0, sc.team), { track: new RemoteTrack(), s: null })); r.track.push({ x: p.x, y: p.z, a: p.a, v: 0, f: p.f, t: p.t }, now); }
    for (const id of Object.keys(this.remotes)) if (!all[id] || !this.room.data.players?.[id]) { this.world.removePlayer(id); delete this.remotes[id]; }
  }
  settle(batch, res) {
    for (const r of res.rejected ?? []) { this.pending.delete(r.id); if (r.why === "full") this.msg("Tas penuh. Pakai item dulu!"); if (r.why === "target") this.msg("Tidak ada sasaran yang bisa diganggu."); if (r.why === "key") { delete this.localDoors[r.id]; this.msg("Butuh kunci 🔑"); } }
    for (const e of batch) if (e.k === "u") this.using = false;
    if (this.alive) this.update();
  }
  update() {
    const { live, mine } = this; if (!mine) return;
    for (const id of this.pending) if (live.taken?.[id]) this.pending.delete(id); // sudah tercatat, jadi tidak lagi dihitung sebagai isi tas yang menyusul
    for (const id of Object.keys(this.maze.items)) this.world.hideItem(id, !!live.taken?.[id] || this.pending.has(id));
    this.world.setPlaced(live.traps ?? {}, (t) => t.by === uid || (mine.team != null && live.scores[t.by]?.team === mine.team));
    const l = live.last, sig = l && `${l.t}${l.to}${l.type}`;
    if (l && sig !== this.lastSeen) { const first = this.lastSeen === null && serverNow() - l.t > 4000; this.lastSeen = sig; const n = (id) => (id === uid ? "kamu" : this.room.data.players?.[id]?.name ?? "pemain"); if (!first && (l.to === uid || l.from === uid)) { this.msg(l.type === "blocked" ? `Perisai ${n(l.to)} menahan gangguan!` : `${SHOWN[l.type].icon} ${SHOWN[l.type].name}: ${n(l.from)} → ${n(l.to)}`); audio.play(l.to === uid ? "hit" : "boost"); } }
    const goals = Object.keys(mine.goals ?? {}).length; if (this.goals !== undefined && goals > this.goals) { const g = Object.keys(mine.goals).find((k) => !this.had?.[k]); this.msg(`Misi selesai: ${GOALS[g]} +${MAZE_SCORE.goal}`); audio.play("mission"); } this.goals = goals; this.had = { ...(mine.goals ?? {}) };
    if (mine.out && !this.out) { this.out = true; this.msg(`Kamu keluar ke-${mine.out}! Menunggu pemain lain…`, 6000); audio.play("finish"); $("mzStart").hidden = true; if (document.pointerLockElement) document.exitPointerLock(); }
    // HUD
    const list = this.room.roster().filter((p) => live.scores[p.id]).map((p) => ({ ...p, ...live.scores[p.id] })).sort((a, b) => (this.opt.mode === "race" ? (a.out ?? 99) - (b.out ?? 99) : 0) || b.score - a.score);
    $("mzPlace").textContent = `${list.findIndex((p) => p.me) + 1}/${list.length}`; $("mzScore").textContent = mine.score ?? 0; $("mzCrystal").textContent = mine.crystals ?? 0;
    const css = (p) => `#${(p.team != null ? COLORS[p.team] : COLORS[(p.slot ?? 0) % 8]).toString(16).padStart(6, "0")}`;
    $("mzBoard").replaceChildren(...list.slice(0, 8).map((p) => { const dot = el("i"); dot.style.background = css(p); return el("li", { class: `${p.me ? "me" : ""}${p.online ? "" : " off"}` }, dot, el("b", { textContent: `${p.out ? "🚪 " : ""}${p.name}` }), el("span", { textContent: p.score ?? 0 })); }));
    const bag = mine.bag ?? [], key = bag.join(); if (key !== this.bagSig) { this.bagSig = key; $("mzBag").replaceChildren(...Array.from({ length: MAZE.BAG }, (_, i) => el("button", { type: "button", disabled: !bag[i], title: bag[i] ? ITEMS[bag[i]].info : "", onclick: () => this.useItem(i) }, bag[i] ? ITEMS[bag[i]].icon : "", bag[i] && el("small", { textContent: ITEMS[bag[i]].name })))); if (bag.length > (this.bagN ?? 0) && this.bagN !== undefined) { const it = ITEMS[bag.at(-1)]; this.msg(`${it.icon} ${it.name}: ${it.info}`); } this.bagN = bag.length; }
    $("mzGoals").replaceChildren(...Object.entries(GOALS).map(([k, t]) => el("li", { class: mine.goals?.[k] ? "ok" : "", textContent: `${mine.goals?.[k] ? "✓" : "○"} ${t}` })));
  }
  msg(text, ms = 2600, big = false) { const p = el("p", { textContent: text, class: big ? "big" : "" }), box = $("mzMsg"); box.append(p); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => p.remove(), ms); }

  nearDoor() {
    const now = serverNow(), st = this.doorState(); let best = null, d0 = MAZE.REACH - 0.2;
    for (const d of Object.values(this.maze.doors)) { if (doorOpen(d, st[d.id], now) || this.pending.has(d.id)) continue; const dist = Math.hypot(d.x - this.me.x, d.z - this.me.z), facing = Math.cos(this.me.a) * (d.x - this.me.x) + Math.sin(this.me.a) * (d.z - this.me.z); if (dist < d0 && facing > 0) { best = d; d0 = dist; } }
    return best;
  }
  interact() {
    if (!this.running) return; const d = this.nearDoor(); if (!d) { return this.msg("Tidak ada pintu di dekatmu.", 1200); }
    const lock = (this.live.doors?.[d.id]?.lock ?? 0) > serverNow(), key = (this.mine?.bag ?? []).includes("key");
    if ((d.type === "locked" || lock) && !key) { audio.play("hit"); return this.msg(lock ? "Pintu digembok. Tunggu atau pakai kunci 🔑" : "Terkunci. Cari kunci 🔑"); }
    this.localDoors[d.id] = serverNow() + 2500; audio.play(d.type === "secret" ? "gem" : "splash"); this.queue.add({ k: "d", id: d.id, t: Math.round(serverNow()) });
  }
  useItem(i) {
    const item = this.mine?.bag?.[i]; if (!item || this.using || !this.running) return;
    if (item === "key") return this.msg("Kunci dipakai otomatis saat membuka pintu terkunci.");
    this.using = true; audio.play("boost"); this.queue.add({ k: "u", item, t: Math.round(serverNow()) });
  }
  toggleMap() { $("mzMap").hidden = !$("mzMap").hidden; }

  loop() { if (!this.alive) return; requestAnimationFrame(this.loop); this.tick(); }
  tick() {
    const ts = performance.now();
    const dt = Math.min(0.1, Math.max(0.001, (ts - this.last) / 1000)); this.last = ts;
    const now = serverNow(), { me, maze, race } = this, fx = this.fx(), doors = this.doorState();
    this.running = now >= race.startAt && now < race.endAt && !this.mine?.out;
    const inp = this.controls.read(dt), sign = fx.reverse ? -1 : 1; me.a = Math.atan2(Math.sin(me.a + inp.look.x * sign), Math.cos(me.a + inp.look.x * sign)); me.pitch = Math.max(-1.1, Math.min(1.1, me.pitch - inp.look.y * sign));
    if (this.running) {
      stepWalker(maze, me, inp, fx, doors, now, dt, Object.entries(this.remotes).filter(([id, r]) => r.s && !this.live.scores?.[id]?.out).map(([, r]) => r.s)); const v = Math.hypot(me.vx, me.vz), w0 = me.walk; me.walk += v * dt * 2.6; if (Math.floor(w0 / Math.PI) !== Math.floor(me.walk / Math.PI) && v > 1) audio.play("step");
      if (!this.placed) return; // posisi terakhir dari server belum diterima
      this.touch(now, fx); this.sender.tick({ x: me.x * 100, y: me.z * 100, a: me.a, v: 0, f: me.run ? 1 : 0 }, performance.now());
    } else if (this.mine?.out) { me.eye = (me.eye ?? EYE) + (2.3 - (me.eye ?? EYE)) * dt; me.a += dt * 0.15; }
    for (const [id, r] of Object.entries(this.remotes)) { const s = r.track.sample(now, dt); if (!s) continue; r.s = s; const f = this.fx(id); this.world.movePlayer(id, s, { shield: !!f.shield, stuck: !!f.stuck, online: this.room.isOnline(id) && !this.live.scores?.[id]?.out && Math.hypot(s.x - me.x, s.y - me.z) > 0.6 }, dt); }
    this.seen.add(maze.cellAt(me.x, me.z));
    this.world.render(me, { doors, now, dt, sight: fx.fog ? 3.6 : maze.level.sight * (fx.vision ? 1.8 : 1) });
    this.hud(now, fx, dt); this.queue.tick(now, now >= race.endAt);
  }
  touch(now, fx) {
    const { me, maze, live } = this, t = Math.round(now), bag = (this.mine?.bag ?? []).length + [...this.pending].filter((id) => maze.items[id] && !["crystal", "chest"].includes(maze.items[id].kind)).length;
    for (const [id, it] of Object.entries(maze.items)) {
      if (live.taken?.[id] || this.pending.has(id) || Math.hypot(it.x - me.x, it.z - me.z) > MAZE.PICK || !this.canSee(it.x, it.z)) continue;
      const loot = it.kind === "crystal" || it.kind === "chest"; if (!loot && bag >= MAZE.BAG) { if (this.fullAt !== id) { this.fullAt = id; this.msg("Tas penuh. Pakai item dulu!"); } continue; }
      this.pending.add(id); this.world.hideItem(id, true); this.world.burst(it.x, it.z, ITEMS[it.kind].color); audio.play(loot ? (it.kind === "chest" ? "mission" : "coin") : "gem"); if (loot) this.msg(`${ITEMS[it.kind].icon} +${it.kind === "chest" ? MAZE_SCORE.chest : this.opt.mode === "race" ? 2 : MAZE_SCORE.crystal}`, 1000);
      this.queue.add({ k: "i", id, t }); break;
    }
    if (!fx.stuck && !(fx.trapImmune)) for (const [id, tr] of [...Object.entries(maze.traps), ...Object.entries(live.traps ?? {})]) {
      if (!tr || tr.by === uid || (this.trapCool[id] ?? 0) > now || (tr.by && this.mine.team != null && live.scores[tr.by]?.team === this.mine.team) || Math.hypot(tr.x - me.x, tr.z - me.z) > 0.52) continue;
      this.trapCool[id] = now + 6000; audio.play("hit"); navigator.vibrate?.(60); this.msg(fx.shield ? "🛡️ Perisai menahan jebakan!" : `🪤 Kena jebakan! ${MAZE_SCORE.trap}`); this.queue.add({ k: "t", id, t });
    }
    const e = maze.exitPoint; if (!this.leaving && Math.hypot(e.x - me.x, e.z - me.z) < 0.9) { this.leaving = true; this.queue.add({ k: "x", t }); setTimeout(() => { if (!this.mine?.out) this.leaving = false; }, 2500); }
  }
  canSee(x, z) { const a = this.maze.cellAt(this.me.x, this.me.z), b = this.maze.cellAt(x, z); if (a === b) return true; const d = [0, 1, 2, 3].find((k) => this.maze.next(a, k) === b); return d !== undefined && !blocked(this.maze, a, d, this.doorState(), serverNow()); }

  hud(now, fx, dt) {
    const { race } = this, left = Math.ceil((race.endAt - Math.max(now, race.startAt)) / 1000), wait = Math.ceil((race.startAt - now) / 1000);
    if (left !== this.sec) { this.sec = left; $("mzTime").textContent = mmss(Math.max(0, left) * 1000); $("mzTime").classList.toggle("low", left <= 20); if (left <= 5 && left > 0) audio.play("count"); if (left === 0) { audio.play("finish"); this.msg("Waktu habis!", 3000, true); } }
    if (wait !== this.wait) { const was = this.wait; this.wait = wait; if (wait > 0 && wait <= 3) { this.msg(String(wait), 900, true); audio.play("count"); } else if (wait === 0 && was === 1) { this.msg("Cari jalan keluar!", 1600, true); audio.play("go"); } }
    $("mzStamina").firstElementChild.style.transform = `scaleX(${this.me.stamina})`;
    const list = Object.entries(fx).filter(([k]) => SHOWN[k]), sig = list.map(([k, t]) => `${k}${Math.ceil((t - now) / 1000)}`).join(); if (sig !== this.fxSig) { this.fxSig = sig; $("mzEffects").replaceChildren(...list.map(([k, t]) => el("span", { class: BAD.includes(k) ? "bad" : "", textContent: `${SHOWN[k].icon} ${Math.ceil((t - now) / 1000)}` }))); $("mazeFx").className = ["stuck", "reverse", "slow", "shield", "speed"].find((k) => fx[k]) ?? ""; }
    const d = this.running ? this.nearDoor() : null, need = d && (d.type === "locked" || (this.live.doors?.[d.id]?.lock ?? 0) > now), text = !d ? "" : d.type === "secret" ? "Ada yang aneh di dinding ini… (E)" : need ? ((this.mine?.bag ?? []).includes("key") ? "Buka dengan kunci (E)" : "Terkunci 🔑") : "Buka pintu (E)";
    if (text !== this.prompt) { this.prompt = text; $("mzPrompt").hidden = !text; $("mzPrompt").textContent = text; $("mzAct").textContent = !d ? "Aksi" : d.type === "secret" ? "Periksa" : "Buka"; $("mzAct").classList.toggle("lit", !!d); }
    const compass = fx.compass || fx.decoy; $("mzCompass").hidden = !compass || !this.running; if (compass) { const e = this.maze.exitPoint, a = Math.atan2(e.z - this.me.z, e.x - this.me.x) - this.me.a + (fx.decoy ? 2.2 : 0); $("mzCompass").firstElementChild.style.transform = `rotate(${a}rad)`; } // tipuan: arah sengaja salah
    this.mapAt = (this.mapAt ?? 0) - dt; if (!$("mzMap").hidden && this.mapAt <= 0) { this.mapAt = 0.15; this.drawMap(fx, now); }
  }
  /** Peta: lorong yang pernah dilalui; item Peta membuka daerah sekitar. */
  drawMap(fx, now) {
    const cv = $("mzMap").querySelector("canvas"), c = cv.getContext("2d"), { maze, me } = this, n = maze.n, k = 600 / (n * CELL), here = maze.cellAt(me.x, me.z), hx = here % n, hy = Math.floor(here / n), st = this.doorState();
    const vis = (q) => this.seen.has(q) || (fx.map && Math.hypot((q % n) - hx, Math.floor(q / n) - hy) <= 4.2); c.fillStyle = "#171040"; c.fillRect(0, 0, 600, 600);
    for (let q = 0; q < n * n; q++) { if (!vis(q)) continue; const x = (q % n) * CELL * k, y = Math.floor(q / n) * CELL * k, s = CELL * k; c.fillStyle = q === here ? "#4b3f8f" : "#33297a"; c.fillRect(x, y, s + 1, s + 1); }
    for (let q = 0; q < n * n; q++) { if (!vis(q)) continue; const x = (q % n) * CELL * k, y = Math.floor(q / n) * CELL * k, s = CELL * k, L = [[s, 0, s, s], [0, s, s, s], [0, 0, 0, s], [0, 0, s, 0]]; for (let d = 0; d < 4; d++) { const door = maze.doorAt(q, d), hidden = door?.type === "secret" && !st[door.id]?.open; if (maze.open[q][d] && !hidden && (!door || doorOpen(door, st[door.id], now))) continue; c.strokeStyle = door && !hidden ? (door.type === "locked" ? "#ffd23f" : "#c98a5a") : "#cfc6ff"; c.lineWidth = door && !hidden ? 7 : 4; c.beginPath(); c.moveTo(x + L[d][0], y + L[d][1]); c.lineTo(x + L[d][2], y + L[d][3]); c.stroke(); } }
    const dot = (x, z, r, col) => { c.beginPath(); c.arc(x * k, z * k, r, 0, 7); c.fillStyle = col; c.fill(); };
    if (fx.map) for (const [id, it] of Object.entries(maze.items)) if (!this.live.taken?.[id] && vis(it.cell)) dot(it.x, it.z, 5, `#${ITEMS[it.kind].color.toString(16).padStart(6, "0")}`);
    if (vis(maze.exit)) { const e = maze.exitPoint; dot(e.x, e.z, 11, "#5dffc0"); }
    c.save(); c.translate(me.x * k, me.z * k); c.rotate(me.a); c.beginPath(); c.moveTo(15, 0); c.lineTo(-9, -9); c.lineTo(-9, 9); c.fillStyle = "#fff"; c.fill(); c.restore();
  }
  destroy() { this.alive = false; clearInterval(this.timer); this.offPos?.(); removeEventListener("resize", this.onResize); this.controls.destroy(); this.world.destroy(); audio.stopRaceAudio(); $("mzMsg").replaceChildren(); $("mazeFx").className = ""; }
}
