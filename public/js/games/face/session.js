// Sesi Tebak Wajah: papan wajah kartun (tanya & singkirkan) atau foto yang terbuka bertahap.
import { $, el, show, toast, busy, friendly } from "../../ui/dom.js";
import { uid, serverNow } from "../../firebase/client.js";
import { call } from "../../backend/index.js";
import { FACE, nextDue } from "../../shared/face.js";
import { QUESTIONS, QUESTION_IDS, makeBoard, remaining } from "../../shared/cartoon.js";
import { CATEGORIES } from "../../shared/games.js";
import { portrait } from "../../game/kart-art.js";
import { drawUnknown, faceUrl } from "./face-art.js";
import * as audio from "../../audio/audio.js";

let unknown = null;
const unknownUrl = () => { if (!unknown) { const c = Object.assign(document.createElement("canvas"), { width: 160, height: 160 }); drawUnknown(c.getContext("2d"), 160); unknown = c.toDataURL(); } return unknown; };

export class FaceSession {
  constructor(room) {
    this.room = room; this.round = room.data.meta.round; this.alive = true; this.n = null; this.guessing = false; this.clues = []; this.shown = new Set(); this.imgs = {};
    this.kartun = room.data.options.mode === "kartun";
    show("face"); $("face").classList.toggle("kartun", this.kartun); $("faceRoom").textContent = room.code;
    $("faceBoard").hidden = !this.kartun; $("facePhoto").hidden = this.kartun; $("askBtn").hidden = $("guessBtn").hidden = !this.kartun; $("answerForm").hidden = this.kartun;
    $("askBtn").onclick = () => this.openAsk(); $("guessBtn").onclick = () => this.setGuess(!this.guessing);
    $("hintBtn").onclick = (e) => busy(e.currentTarget, () => this.hint());
    $("answerForm").onsubmit = (e) => { e.preventDefault(); this.answer(); };
    this.timer = setInterval(() => this.tick(), 200);
    audio.startMusic(); this.update();
  }
  resumeAudio() { audio.startMusic(); }
  get face() { return this.room.data.face; }
  get me() { return this.room.data.live?.scores?.[uid]; }
  get solved() { return this.me?.a === this.face?.n; }

  update() {
    const f = this.face; if (!f || !this.alive) return;
    if (f.n !== this.n) this.newRound(f);
    if (f.phase !== this.phase) { this.phase = f.phase; if (f.phase === "reveal" && f.n >= 0) { audio.play(this.me?.gain && this.solved ? "mission" : "lap"); this.setGuess(false); if ($("askDialog").open) $("askDialog").close(); } }
    $("faceRound").textContent = f.n < 0 ? `-/${f.total}` : `${f.n + 1}/${f.total}`;
    if (this.kartun) this.renderBoard(f); else this.renderPhoto(f);
    this.renderCard(f); this.renderPlayers(f); this.renderButtons(f);
  }
  newRound(f) {
    this.n = f.n; this.clues = []; this.shown.clear(); this.imgs = {}; this.sig = null; this.lastAsk = null; this.setGuess(false);
    $("answerInput").value = ""; $("clues").replaceChildren();
    if (f.n >= 0) audio.play("go");
    if (this.kartun) {
      this.board = f.seed ? makeBoard(f.seed) : [];
      $("faceBoard").replaceChildren(...(this.board.length ? this.board.map((p, i) => el("button", { type: "button", class: "card", "data-i": i, "aria-label": p.name, onclick: () => this.pick(i) }, el("img", { src: faceUrl(p), alt: "" }), el("span", { textContent: p.name })))
        : Array.from({ length: 20 }, () => el("div", { class: "card" }, el("img", { src: unknownUrl(), alt: "" })))));
    } else { const c = $("facePhoto"); c.width = c.height = 480; const x = c.getContext("2d"); x.fillStyle = "#1b2f7d"; x.fillRect(0, 0, 480, 480); this.tiles(x, []); }
  }
  renderBoard(f) {
    if (!this.board.length) return;
    const left = new Set(remaining(this.board, f.asked));
    [...$("faceBoard").children].forEach((c, i) => {
      const out = f.phase === "reveal" ? i !== f.pick : !left.has(i);
      if (c.classList.contains("out") !== out) { c.classList.toggle("out", out); c.firstChild.src = out ? unknownUrl() : faceUrl(this.board[i]); c.disabled = out; }
      c.classList.toggle("win", f.phase === "reveal" && i === f.pick);
    });
    if (f.last && f.asked?.[f.last] && f.last !== this.lastAsk) { this.lastAsk = f.last; audio.play(f.asked[f.last].yes ? "coin" : "bounce"); }
  }
  tiles(x, done) {
    for (let i = 0; i < 16; i++) {
      if (done.includes(i)) continue;
      const a = (i % 4) * 120, b = Math.floor(i / 4) * 120; x.fillStyle = ["#2fd3e6", "#ffd23f", "#ff8f80"][(i + Math.floor(i / 4)) % 3]; x.beginPath(); x.roundRect(a + 3, b + 3, 114, 114, 18); x.fill();
      x.fillStyle = "#0d1b4c"; x.font = "800 60px 'Baloo 2'"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("?", a + 60, b + 66);
    }
  }
  renderPhoto(f) {
    const x = $("facePhoto").getContext("2d"), n = f.n, load = (src, fn) => { const im = new Image(); im.onload = () => { if (this.alive && this.n === n) fn(im); }; im.src = src; };
    if (f.low && !f.tiles && this.sig !== f.low) { this.sig = f.low; load(f.low, (im) => { if (this.shown.size) return; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.filter = `blur(${Math.round(260 / im.width)}px)`; x.drawImage(im, -20, -20, 520, 520); x.filter = "none"; }); }
    for (const [k, src] of Object.entries(f.tiles ?? {})) { const i = Number(k.slice(1)); if (this.shown.has(i)) continue; this.shown.add(i); load(src, (im) => x.drawImage(im, (i % 4) * 120, Math.floor(i / 4) * 120, 120, 120)); }
  }
  renderCard(f) {
    const turn = $("faceTurn"), text = $("faceText"), yn = $("yesno"), name = (id) => (id === uid ? "Kamu" : this.room.data.players?.[id]?.name ?? "Pemain");
    yn.hidden = true; $("faceExtra").textContent = "";
    if (f.n < 0) { turn.textContent = "Bersiap"; text.textContent = this.kartun ? "Tanyakan cirinya, lalu tebak siapa tokohnya!" : "Siapa tokoh di foto berikutnya?"; return; }
    if (f.phase === "reveal") {
      turn.textContent = "Jawabannya"; text.textContent = f.answer;
      $("faceExtra").textContent = [this.solved && this.me.gain ? `Kamu dapat +${this.me.gain} poin.` : "", f.explain, f.credit].filter(Boolean).join(" "); return;
    }
    if (!this.kartun) { turn.textContent = CATEGORIES[f.cat] ?? "Tebak"; text.textContent = this.solved ? "Benar! Tunggu yang lain ya." : "Siapa tokoh ini?"; return; }
    turn.textContent = f.turn === uid ? "Giliranmu bertanya!" : f.turn ? `Giliran: ${name(f.turn)}` : "Ayo tebak!";
    turn.classList.toggle("mine", f.turn === uid);
    const a = f.asked?.[f.last];
    if (a) { text.textContent = `Apakah tokohnya ${QUESTIONS[a.q].ask}?`; yn.hidden = false; yn.children[0].classList.toggle("lit", a.yes); yn.children[1].classList.toggle("lit", !a.yes); $("faceExtra").textContent = `Ditanyakan ${name(a.by)} · tersisa ${remaining(this.board, f.asked).length} wajah`; }
    else text.textContent = f.turn === uid ? "Tekan Tanya dan pilih satu ciri." : "Wajah rahasia: siapa dia?";
  }
  renderPlayers(f) {
    const list = this.room.roster().filter((p) => this.room.data.live?.scores?.[p.id]).map((p) => ({ ...p, ...this.room.data.live.scores[p.id] })).sort((a, b) => b.score - a.score), top = list[0]?.score;
    $("facePlayers").replaceChildren(...list.map((p) => el("li", { class: `${p.me ? "me" : ""}${p.online ? "" : " off"}${p.id === f.turn ? " turn" : ""}` }, el("img", { src: portrait(p.char, { head: true, px: 96 }), alt: "" }), el("b", { textContent: p.name }), el("strong", { textContent: p.score ?? 0 }), top > 0 && p.score === top && el("i", { textContent: "👑" }), f.phase === "play" && p.a === f.n && el("em", { textContent: p.gain ? "✓" : "✕", class: p.gain ? "" : "no" }))));
  }
  renderButtons(f) {
    const play = f.phase === "play" && !this.solved, used = this.me?.hn === f.n ? this.me.h ?? 0 : 0;
    $("askBtn").disabled = !play || f.turn !== uid; $("guessBtn").disabled = !play; $("answerInput").disabled = $("answerBtn").disabled = !play;
    $("hintBtn").disabled = !play || !(f.clues > used); $("hintBtn").lastElementChild.textContent = f.clues ? `Petunjuk ${Math.max(0, (f.clues ?? 0) - used)}` : "Petunjuk";
    if (f.turn !== uid && $("askDialog").open) $("askDialog").close();
  }
  openAsk() {
    const f = this.face, left = remaining(this.board, f.asked), groups = {};
    for (const q of QUESTION_IDS) if (!f.asked?.[q]) { const hit = left.filter((i) => QUESTIONS[q].test(this.board[i])).length; if (hit && hit < left.length) (groups[QUESTIONS[q].group] ??= []).push(q); } // hanya yang bisa menyingkirkan wajah
    if (!Object.keys(groups).length) return toast("Tinggal satu wajah. Tekan Tebak!");
    $("askList").replaceChildren(...Object.entries(groups).map(([g, qs]) => el("section", {}, el("h3", { textContent: g }), el("div", { class: "chips" }, ...qs.map((q) => el("button", { type: "button", "data-q": q, textContent: QUESTIONS[q].ask, onclick: () => this.ask(q) }))))));
    $("askDialog").showModal();
  }
  ask(q) { $("askDialog").close(); $("askBtn").disabled = true; call("faceAsk", { code: this.room.code, n: this.n, q }).catch((e) => { toast(friendly(e)); if (this.alive) this.update(); }); }
  setGuess(on) { this.guessing = on && this.kartun; $("face").classList.toggle("guessing", this.guessing); $("guessBtn").lastElementChild.textContent = this.guessing ? "Batal" : "Tebak"; if (this.guessing) toast("Ketuk wajah yang kamu pilih."); }
  async pick(i) {
    if (!this.guessing) return;
    this.setGuess(false);
    await this.send({ pick: i }, this.board[i].name);
  }
  async answer() { const text = $("answerInput").value.trim(); if (text.length < 2) return; await busy($("answerBtn"), () => this.send({ text }, text)); if (this.alive) this.update(); }
  async send(data, label) {
    try {
      const r = await call("faceAnswer", { code: this.room.code, n: this.n, ...data });
      if (!this.alive) return;
      if (r.correct) { audio.play("mission"); if (r.points) toast(`Benar! +${r.points}${r.first ? ", tercepat!" : ""}`); }
      else { audio.play("hit"); $("face").classList.remove("shake"); void $("face").offsetWidth; $("face").classList.add("shake"); toast(r.left === undefined ? `Bukan ${label}. Coba lagi!` : r.left ? `Bukan ${label}. Sisa ${r.left} tebakan.` : "Kesempatan menebak habis."); $("answerInput").select(); }
    } catch (e) { toast(friendly(e)); }
  }
  async hint() {
    const r = await call("faceHint", { code: this.room.code, n: this.n }); if (!this.alive) return;
    this.clues.push(r.clue); $("clues").replaceChildren(...this.clues.map((c) => el("li", { textContent: c }))); audio.play("gem"); this.update();
  }
  tick() {
    const f = this.face; if (!f || !this.alive) return;
    const now = serverNow(), end = f.phase === "play" ? f.endAt : f.until, s = Math.max(0, Math.ceil((end - now) / 1000));
    $("faceTime").textContent = `0${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; $("faceTime").classList.toggle("low", f.phase === "play" && s <= 10);
    if (s !== this.sec) { this.sec = s; if (f.phase === "play" && s > 0 && s <= 5 && !this.solved) audio.play("count"); }
    $("turnBar").style.transform = `scaleX(${f.phase === "play" && f.turn ? Math.max(0, Math.min(1, (f.turnEnds - now) / FACE.TURN_MS)) : 0})`;
    // Server tidak punya jam sendiri: HP mengingatkan saat langkah berikutnya tiba. Host lebih dulu, yang lain cadangan.
    const on = this.room.roster().filter((p) => p.online && this.room.data.live?.scores?.[p.id]), order = [...on].sort((a, b) => b.host - a.host).findIndex((p) => p.me);
    const all = f.phase === "play" && on.length > 0 && on.every((p) => this.room.data.live.scores[p.id].a === f.n);
    if (f.step !== this.step) { this.step = f.step; this.allAt = 0; }
    if (all && !this.allAt) this.allAt = now;
    const due = all ? this.allAt : nextDue(f, this.room.data.options.difficulty, false);
    if (order < 0 || now < due + order * 1200 || this.sending || !this.room.connected) return;
    this.sending = true; call("faceTick", { code: this.room.code, step: f.step }).catch((e) => console.warn("tick", e.code)).finally(() => setTimeout(() => { this.sending = false; }, 350));
  }
  destroy() { this.alive = false; clearInterval(this.timer); audio.stopRaceAudio(); this.setGuess(false); if ($("askDialog").open) $("askDialog").close(); }
}
