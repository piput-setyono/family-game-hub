// Layar main Naga Kecil: panggung animasi bersama + kartu sesuai peran tiap anak.
import { FRUITS, LANES, MISSION_NAMES, NAGA, PIECES, ROLES, activeRoles, clockText, holders, mine, missionMs, nagaPlan, totalMs } from "../../shared/naga.js";
import { $, el, show, toast } from "../../ui/dom.js";
import { uid, serverNow } from "../../firebase/client.js";
import { call } from "../../backend/index.js";
import * as audio from "../../audio/audio.js";
import * as art from "./art.js";

const STORY = [
  "Naga Kecil tersesat dari ibunya. Bangun jembatan supaya ia bisa menyeberang!",
  "Naga Kecil lapar sekali. Siapkan makanan yang jumlahnya pas!",
  "Ayo terbang pulang ke Ibu Naga. Hindari awan badai!",
];
const CHEER = ["Hore! Jembatannya jadi!", "Kenyang! Naga Kecil senang!", "Naga Kecil sudah pulang!"];
const SFX = { papan: "bounce", palu: "hit", kokoh: "coin", salah: "splash", buah: "tap", saji: "lap", suap: "coin", kenyang: "gem", pompa: "bounce", terbang: "boost", maju: "coin", tekan: "tap", selesai: "mission" };
const calm = matchMedia("(prefers-reduced-motion:reduce)").matches, slow = (navigator.deviceMemory ?? 8) <= 2;
const icon = (html, cls = "") => { const s = el("span", { class: `i ${cls}` }); s.innerHTML = html; return s; }; // hanya SVG dari art.js

export class NagaSession {
  constructor(room) {
    this.room = room; this.round = room.data.meta.round; this.g = room.data.live.naga; this.plan = nagaPlan(this.g.seed, this.g.level);
    this.tapped = 0; this.sent = 0; this.fxSeen = this.g.fx?.n ?? 0; this.timers = new Set(); this.lockUntil = 0;
    show("naga"); $("nagaPanel").dataset.sig = ""; $("nagaTime").hidden = this.g.clock !== "jam";
    $("nagaSay").onclick = () => this.say(this.line, true);
    this.tick(); this.loop = setInterval(() => this.tick(), 200);
  }
  destroy() { clearInterval(this.loop); clearTimeout(this.flushT); for (const t of this.timers) clearTimeout(t); try { speechSynthesis.cancel(); } catch { /* tidak didukung */ } $("nagaStage").replaceChildren(); $("nagaPanel").replaceChildren(); }
  later(ms, fn) { const t = setTimeout(() => { this.timers.delete(t); fn(); }, ms); this.timers.add(t); }
  update(key) { if (["live", "presence", "players"].includes(key)) this.tick(); }
  get online() { return this.room.roster().filter((p) => p.online || p.me).map((p) => p.id); }

  tick() {
    const g = this.room.data.live?.naga, now = serverNow(); if (!g) return;
    this.g = g;
    const cheer = g.cheerAt && now < g.cheerAt + NAGA.CHEER_MS && !g.doneAt, phase = g.doneAt ? "end" : cheer ? "cheer" : now < g.startAt ? "intro" : "play", m = cheer ? g.m - 1 : g.m;
    if (this.scene !== m) { this.scene = m; this.build(m); }
    this.phase = phase; this.paint(g, m, phase);
    if (g.fx && g.fx.n !== this.fxSeen) { this.fxSeen = g.fx.n; this.effect(g.fx, m); }
    $("nagaTitle").textContent = MISSION_NAMES[m - 1];
    [...$("nagaDots").children].forEach((d, i) => (d.className = i + 1 < g.m || g.doneAt ? "ok" : i + 1 === g.m ? "now" : ""));
    $("nagaTime").textContent = clockText(totalMs(g) + missionMs(g, now)); $("nagaTime").classList.toggle("stop", phase !== "play");
    const left = Math.ceil((g.startAt - now) / 1000);
    if (phase === "intro" && left <= 3 && left !== this.left) { this.left = left; if (left > 0) audio.play("count"); }
    if (phase === "play" && this.left) { this.left = 0; audio.play("go"); }
    this.panel(g, m, phase, left);
  }

  // ---- Panggung -------------------------------------------------------------
  build(m) {
    const svg = m === 1 ? art.bridgeScene(this.plan) : m === 2 ? art.feedScene() : art.skyScene(this.plan);
    $("nagaStage").innerHTML = `<svg viewBox="0 0 600 450" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${MISSION_NAMES[m - 1]}">${svg}<g id="nFx"></g></svg>`;
    this.hero = $("nHero"); this.gateAt = null; this.pile = null;
  }
  paint(g, m, phase) {
    const over = phase === "cheer" || phase === "end";
    if (m === 1) {
      for (const p of $("nagaStage").querySelectorAll(".plank")) { const i = Number(p.dataset.p); p.classList.toggle("on", over || i < g.i); p.classList.toggle("loose", !over && i === g.i && !!g.hits); }
      this.hero.parentNode.classList.toggle("cross", over);
    } else if (m === 2) {
      const full = over ? this.plan.meals.length : g.i, sig = JSON.stringify([g.bowl, g.feed, over]);
      this.hero.style.setProperty("--full", (1 + full * 0.09).toFixed(2));
      if (sig !== this.pile) { this.pile = sig; $("nFruits").innerHTML = over ? "" : art.fruitPile(g.bowl); }
      this.hero.classList.toggle("eager", !!g.feed);
    } else {
      const up = g.i / this.plan.sky.length, x = g.land || g.doneAt ? 310 : art.LANE_X[g.lane ?? 1], y = g.doneAt ? 372 : g.land ? 350 : 372 - Math.min(1, up * 4) * 22;
      $("nBalloon").style.transform = `translate(${x}px,${y}px)`; $("nHeight").style.transform = `translateY(${300 - 300 * up}px)`;
      $("nBag").style.transform = `scale(${g.pump ? 0.98 - Math.min(0.34, g.pump * 0.034) : 1})`;
      $("nLand").classList.toggle("on", !!g.land || !!g.doneAt);
      if (this.gateAt === null) { this.gateAt = g.i; $("nGates").innerHTML = g.land || g.doneAt ? "" : art.gates(); }
    }
    this.hero.classList.toggle("happy", over);
  }
  /** Animasi sekali jalan untuk tiap kejadian; dilihat semua HP. */
  effect({ type, v }, m) {
    audio.play(SFX[type] ?? "tap");
    if (this.g.doneAt && type === "selesai") { audio.play("finish"); if (!calm) for (let i = 0; i < (slow ? 3 : 8); i++) this.later(300 + i * 620, () => this.burst(90 + ((i * 173) % 430), 70 + ((i * 61) % 130), 16)); return; }
    if (type === "selesai") return this.burst(300, 200, 22);
    if (type === "salah") { this.mood("sad", 900); $("nagaStage").classList.add("shake"); this.later(450, () => $("nagaStage").classList.remove("shake")); if (this.g.clock === "jam") this.pop("+3 detik"); if (m === 3) { const c = document.querySelector(`#nGates [data-g="${v}"]`); c?.classList.add("storm"); this.later(900, () => c?.classList.remove("storm")); } return; }
    if (m === 1 && ["palu", "kokoh"].includes(type)) { const i = type === "kokoh" ? this.g.i - 1 : this.g.i, x = art.GAP[0] + ((art.GAP[1] - art.GAP[0]) / this.plan.bridge.length) * (i + 0.5); this.hammer(x); if (type === "kokoh") { this.burst(x, 280, 10); this.mood("happy", 900); } }
    if (m === 2 && ["suap", "kenyang"].includes(type)) { this.fly(); this.mood("eat", 420); if (type === "kenyang") { this.burst(300, 180, 14, true); this.mood("happy", 1300); } }
    if (m === 3 && type === "maju") {
      document.querySelector(`#nGates [data-g="${v}"]`)?.classList.add("open"); this.mood("happy", 900);
      this.later(650, () => { $("nGates")?.classList.add("pass"); }); this.later(1150, () => { if (this.scene !== 3 || !$("nGates")) return; $("nGates").classList.remove("pass"); $("nGates").innerHTML = this.g.land || this.g.doneAt ? "" : art.gates(); });
    }
  }
  mood(name, ms) { const h = this.hero; h.classList.add(name); this.later(ms, () => { if (name !== "happy" || this.phase === "play") h.classList.remove(name); }); }
  hammer(x) { const h = $("nHammer"); if (!h) return; h.setAttribute("transform", `translate(${x + 26} 290)`); h.firstElementChild.animate([{ transform: "rotate(50deg)", opacity: 1 }, { transform: "rotate(-14deg)", opacity: 1, offset: 0.55 }, { transform: "rotate(20deg)", opacity: 0 }], { duration: 340, easing: "ease-in" }); }
  fly() {
    const list = Object.keys(FRUITS).filter((f) => this.plan.meals[Math.min(this.g.i, this.plan.meals.length - 1)].some((x) => x.fruit === f)), f = list[this.fxSeen % list.length], n = document.createElementNS("http://www.w3.org/2000/svg", "g");
    n.innerHTML = art.flyingFruit(f); $("nFx")?.append(n);
    n.animate([{ transform: "translate(300px,380px)" }, { transform: "translate(340px,250px)", offset: 0.6 }, { transform: "translate(300px,246px) scale(.3)" }], { duration: 420, easing: "ease-out" }).onfinish = () => n.remove();
  }
  burst(x, y, n, hearts) {
    if (calm || !$("nFx")) return; const col = ["#ffd23f", "#ff6f5e", "#2fd3e6", "#ff8fc0", "#fff"];
    for (let i = 0; i < (slow ? n / 2 : n); i++) {
      const c = document.createElementNS("http://www.w3.org/2000/svg", hearts ? "path" : "circle"), a = (i / n) * 6.283, r = 60 + (i % 4) * 22;
      if (hearts) c.setAttribute("d", "M0 8C-12 0-10-10-4-9-1-9 0-6 0-4 0-6 1-9 4-9 10-10 12 0 0 8z"); else c.setAttribute("r", 4 + (i % 3) * 2);
      c.setAttribute("fill", hearts ? "#ff5a7d" : col[i % 5]); $("nFx").append(c);
      c.animate([{ transform: `translate(${x}px,${y}px) scale(.3)`, opacity: 1 }, { transform: `translate(${x + Math.cos(a) * r}px,${y + Math.sin(a) * r}px) scale(1.2)`, opacity: 1, offset: 0.6 }, { transform: `translate(${x + Math.cos(a) * r * 1.1}px,${y + Math.sin(a) * r + 50}px) scale(.6)`, opacity: 0 }], { duration: 950, easing: "ease-out" }).onfinish = () => c.remove();
    }
  }
  pop(text) { const p = el("b", { class: "npop", textContent: text }); $("nagaStage").append(p); this.later(1000, () => p.remove()); }

  // ---- Suara ----------------------------------------------------------------
  say(text, force) {
    if (!text || audio.isMuted() || !("speechSynthesis" in window) || (!force && text === this.spoken)) return;
    this.spoken = text;
    try { const u = new SpeechSynthesisUtterance(text), v = speechSynthesis.getVoices().find((x) => /^id/i.test(x.lang)); u.lang = "id-ID"; if (v) u.voice = v; u.rate = 0.95; u.pitch = 1.15; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch { /* tidak didukung */ }
  }

  // ---- Aksi -----------------------------------------------------------------
  act(a) { return call("nagaAct", { code: this.room.code, a }).catch((e) => { console.warn("naga", e.message); toast("Belum terkirim. Coba lagi."); }); }
  /** Tombol pilihan: dikunci sebentar supaya ketukan ganda anak tidak dihitung salah. */
  choose(btn, a) { const t = performance.now(); if (t < this.lockUntil || this.phase !== "play") return; this.lockUntil = t + (a.k === "fruit" ? 130 : 850); btn.classList.add("hit"); this.later(200, () => btn.classList.remove("hit")); this.act(a); }
  need() { const g = this.g; return this.phase !== "play" ? 0 : (g.m === 1 ? g.hits : g.m === 2 ? g.feed : g.pump) || 0; }
  /** Ketukan si kecil dikumpulkan 250 ms, jadi hemat kuota dan tetap terasa langsung. */
  tap(btn) {
    btn.classList.remove("hit"); void btn.offsetWidth; btn.classList.add("hit"); navigator.vibrate?.(15);
    if (!this.need()) { audio.play("tap"); this.mood("happy", 500); return; } // tidak pernah salah: naganya tertawa
    this.tapped++; audio.play(this.g.m === 1 ? "hit" : "bounce");
    this.flushT ??= setTimeout(async () => { const n = this.tapped; this.tapped = 0; this.flushT = null; await this.act({ k: "tap", n }); }, 250);
  }

  // ---- Panel sesuai peran ---------------------------------------------------
  panel(g, m, phase, left) {
    const act = activeRoles(g.roles, this.online), mineRoles = act[uid] ?? [], root = $("nagaPanel"), need = this.need();
    const sig = JSON.stringify([phase, m, g.i, mineRoles, phase === "play" && [!!need, g.bowl, !!g.feed, !!g.land, g.land && this.online, g.press], act]);
    const num = root.querySelector(".left"); if (num) num.textContent = need || "";
    const cd = root.querySelector(".cd"); if (cd) cd.textContent = Math.max(1, left);
    if (root.dataset.sig === sig) return;
    root.dataset.sig = sig;
    if (phase === "intro") {
      const own = ROLES[g.roles[uid]]; this.line = `${STORY[m - 1]} ${m === 1 ? `Kamu ${own.name}, tugasmu ${own.job}.` : ""}`; this.say(this.line);
      return root.replaceChildren(el("div", { class: "ncard story" }, el("h2", { textContent: `Misi ${m}: ${MISSION_NAMES[m - 1]}` }), el("p", { textContent: STORY[m - 1] }), el("div", { class: "nroles" }, ...mineRoles.map((r) => el("span", {}, el("i", { textContent: ROLES[r].icon }), el("b", { textContent: ROLES[r].name }), el("small", { textContent: ROLES[r].job })))), el("b", { class: "cd", textContent: Math.max(1, left) })));
    }
    if (phase === "cheer" || phase === "end") {
      this.line = CHEER[m - 1]; this.say(this.line);
      return root.replaceChildren(el("div", { class: "ncard story" }, el("h2", { textContent: CHEER[m - 1] }), g.clock === "jam" && el("p", { class: "split", textContent: clockText(g.splits[`m${m}`]) }), el("p", { textContent: phase === "end" ? "Kalian tim yang hebat!" : "Tos dulu dengan temanmu!" })));
    }
    if (g.land) { this.line = "Semua tekan mendarat bersama-sama!"; this.say(this.line); return root.replaceChildren(this.landCard(g)); }
    // Pemegang beberapa peran hanya melihat kartu yang sedang dibutuhkan.
    const roles = mineRoles.length < 2 ? mineRoles : mineRoles.filter((r) => (r === "kecil") === !!need), cards = (roles.length ? roles : mineRoles).map((r) => this[r](g, m, holders(act, r), need));
    root.replaceChildren(...cards.sort((a, b) => (b.dataset.role === "besar") - (a.dataset.role === "besar"))); this.say(this.line);
  }
  card(role, title, ...kids) { this.line = title; return el("div", { class: `ncard r-${role}`, "data-role": role }, el("h2", {}, el("i", { textContent: ROLES[role].icon }), el("span", { textContent: title })), ...kids); }

  kecil(g, m, ids, need) {
    const [t, ico, wait] = [["Pukul paku!", art.hammerIcon, "Tunggu papan dulu ya"], ["Suapi naga!", art.spoonIcon, "Tunggu mangkuknya ya"], ["Pompa balon!", art.pumpIcon, "Tunggu arah ya"]][m - 1];
    const b = el("button", { class: `bigtap${need ? " ready" : ""}`, type: "button", "data-tap": "1", "aria-label": t }, icon(ico), el("b", { class: "left", textContent: need || "" }));
    b.onpointerdown = (e) => { e.preventDefault(); this.tap(b); }; b.onclick = (e) => { if (e.detail === 0) this.tap(b); };
    return this.card("kecil", need ? t : wait, b);
  }
  tengah(g, m, ids, need) {
    const part = (list) => { const ok = mine(list.length, ids, uid); return list.filter((_, i) => ok[i]); }, tip = ids.length > 1 ? "Yang tidak ada di sini, ada di temanmu." : null;
    const btn = (label, a, html, extra = {}) => { const b = el("button", { class: "npick", type: "button", "aria-label": label, disabled: !!need, ...extra }, icon(html)); b.onclick = () => this.choose(b, a); return b; };
    if (m === 1) return this.card("tengah", need ? "Papannya sedang dipaku" : "Pilih papan yang disebut Pemandu", el("div", { class: `npicks${this.plan.pieces.length === 4 && ids.length < 2 ? " duo" : ""}` }, ...part(this.plan.pieces).map((id) => btn(PIECES[id].name, { k: "piece", id }, art.pieceIcon(id), { "data-piece": id }))), tip && el("p", { class: "ntip", textContent: tip }));
    if (m === 2) {
      const step = (f, d) => { const b = el("button", { class: "round", type: "button", textContent: d > 0 ? "+" : "−", "aria-label": `${d > 0 ? "Tambah" : "Kurangi"} ${f}`, disabled: !!need, "data-fruit": `${f}${d}` }); b.onclick = () => this.choose(b, { k: "fruit", f, d }); return b; };
      const serve = el("button", { class: "btn go", type: "button", id: "nServe", textContent: "Hidangkan!", disabled: !!need || !Object.values(g.bowl ?? {}).some(Boolean) }); serve.onclick = () => this.choose(serve, { k: "serve" });
      return this.card("tengah", need ? "Naga sedang disuapi" : "Isi mangkuk sesuai resep Pemandu", el("div", { class: "nfruits" }, ...part(Object.keys(FRUITS)).map((f) => el("div", {}, icon(art.fruitIcon(f)), step(f, -1), el("b", { textContent: g.bowl?.[f] ?? 0 }), step(f, 1)))), serve, tip && el("p", { class: "ntip", textContent: tip }));
    }
    return this.card("tengah", need ? "Balonnya sedang dipompa" : "Pilih arah yang disebut Pemandu", el("div", { class: "npicks three" }, ...part([0, 1, 2]).map((v) => btn(LANES[v], { k: "lane", v }, art.arrowIcon(v), { "data-lane": String(v) }))), tip && el("p", { class: "ntip", textContent: tip }));
  }
  besar(g, m, ids) {
    const at = ids.indexOf(uid), turn = (k) => ids.length < 2 || k % ids.length === at, solo = holders(activeRoles(g.roles, this.online), "tengah").includes(uid), other = el("p", { class: "ntip", textContent: "Sekarang giliran temanmu. Kamu berikutnya!" });
    if (m === 1) { const id = this.plan.bridge[g.i]; return this.card("besar", !turn(g.i) ? "Dengarkan Pemandu satunya" : solo ? "Cari papan ini" : "Rahasia! Sebutkan papan ini", turn(g.i) ? el("div", { class: "secret" }, icon(art.pieceIcon(id)), el("b", { textContent: PIECES[id].name })) : other, el("p", { class: "ntip", textContent: `Papan ${g.i + 1} dari ${this.plan.bridge.length}` })); }
    if (m === 2) { const items = this.plan.meals[g.i].filter((_, k) => turn(k + g.i)); return this.card("besar", !items.length ? "Dengarkan Pemandu lain" : solo ? "Resep naga" : "Rahasia! Hitung, lalu sebutkan", el("div", { class: "recipe" }, ...items.map((x) => el("div", {}, ...(x.text ? [icon(art.fruitIcon(x.fruit)), el("b", { textContent: `= ${x.text}` })] : Array.from({ length: x.n }, () => icon(art.fruitIcon(x.fruit))))))), !items.length ? other : ids.length > 1 ? el("p", { class: "ntip", textContent: "Pemandu satunya punya resep lain." }) : el("p", { class: "ntip", textContent: `Mangkuk ${g.i + 1} dari ${this.plan.meals.length}. Buah lain tidak perlu.` })); }
    const row = (k) => el("div", { class: `sky${k === g.i ? " now" : ""}` }, ...[0, 1, 2].map((l) => icon(art.skyIcon(l === this.plan.sky[k]))));
    return this.card("besar", !turn(g.i) ? "Dengarkan Pemandu satunya" : solo ? "Terbang ke arah matahari" : "Rahasia! Sebutkan arah matahari", turn(g.i) ? el("div", { class: "skies" }, row(g.i), el("p", { class: "ntip", textContent: `Arah ${g.i + 1} dari ${this.plan.sky.length}` })) : other);
  }
  landCard(g) {
    const now = serverNow(), team = this.room.roster().filter((p) => g.roles[p.id] && (p.online || p.me));
    const b = el("button", { class: "bigtap ready land", type: "button", id: "nLandBtn", "aria-label": "Mendarat" }, icon(art.landIcon)); b.onclick = () => { b.classList.add("hit"); this.later(250, () => b.classList.remove("hit")); this.act({ k: "land" }); };
    for (const t of Object.values(g.press ?? {})) if (now - t < NAGA.PRESS_MS) this.later(NAGA.PRESS_MS - (now - t) + 50, () => { $("nagaPanel").dataset.sig = ""; });
    return el("div", { class: "ncard" }, el("h2", { textContent: "Tekan bersama-sama!" }), b, el("div", { class: "press" }, ...team.map((p) => el("span", { class: now - (g.press?.[p.id] ?? 0) < NAGA.PRESS_MS ? "ok" : "", textContent: p.name }))));
  }
}
