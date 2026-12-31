// Dunia Gangsing: kampung bersama, bengkel, bertanding melawan komputer (juga tanpa internet), dan duel dua HP.
import { $, el, toast } from "../../js/ui/dom.js";
import { autoFullscreen, guardTouch } from "../../js/ui/touch-guard.js";
import { Engine3D } from "../../js/core/engine3d.js";
import { QUALITY } from "../../js/core/performance-manager.js";
import { packAvatar, randomAvatar } from "../../js/core/avatar.js";
import * as audio from "../../js/audio/audio.js";
import { BLADES, FAMILIES } from "./data/parts.js";
import { ArenaScene } from "./scenes/arena.js";
import { VillageScene } from "./scenes/village.js";
import { LEVELS, Rival, randomKit } from "./systems/ai.js";
import { HOW, RULE, rng, spec } from "./systems/battle.js";
import { keepSave, openSave } from "./systems/save.js";
import { CROWD, DOING, EMOTES } from "./data/village.js";
import { Crowd } from "./net/crowd.js";
import { TRAIN, openResult, openVersus, paintArea, paintFight, paintMine, paintPips, paintShop, shout, startFight, askYes, hold, paintBoard, paintCrowd, paintEmotes } from "./ui/panels.js";

audio.register("denting", ({ tone }) => { const f = 1500 + Math.random() * 700; tone(f, { type: "triangle", dur: 0.09, to: f * 0.8, vol: 0.13 }); });
audio.register("dentang", ({ tone, noise }) => { const f = 820 + Math.random() * 260; tone(f, { type: "square", dur: 0.2, to: f * 0.72, vol: 0.1 }); tone(f * 2.76, { type: "sine", dur: 0.3, to: f * 2.5, vol: 0.13 }); noise(0.09, 3200, 1400, 0.24); });
audio.register("roh", ({ tone, noise }) => { tone(180, { type: "sawtooth", dur: 0.55, to: 760, vol: 0.12 }); noise(0.6, 500, 3400, 0.26); });
audio.register("roh2", ({ seq }) => seq([523, 659, 784, 1047], 0.08, { dur: 0.22, vol: 0.2 }));

let save = openSave(), engine = null, scene = null, match = null, opening = 0;
const keep = () => { if (!keepSave(save)) toast("Penyimpanan HP penuh atau diblokir. Rakitan bisa hilang."); }, bar = (p) => { $("w3Bar").style.transform = `scaleX(${p})`; }, loading = (on, what = "") => { $("w3Load").hidden = !on; if (on) { $("w3What").textContent = what; bar(0); } };
const paint = () => { $("w3Quality").textContent = `Grafis ${QUALITY[engine.perf.quality].name}`; $("mute").textContent = audio.isMuted() ? "🔇" : "🔊"; };
async function open(Scene, params, what) {
  const turn = ++opening; loading(true, what); $("w3Error").hidden = true; paintArea(null); $("fight").hidden = $("shop").hidden = true; scene = null;
  try { if (!engine) { engine = new Engine3D($("w3View"), { onNotice: toast, quality: "medium" }); engine.onQuality = paint; } const s = await engine.start(Scene, params, bar); if (!s || turn !== opening) return null; scene = s; paint(); loading(false); hold(""); engine.audio.music(true); return s; }
  catch (e) { if (turn !== opening) return null; console.warn("gangsing", e); engine?.destroy(); engine = scene = null; loading(false); $("w3Error").hidden = false; $("w3ErrorText").textContent = ["GraphicsError", "AssetError"].includes(e.name) ? e.message : "Kampung belum bisa dibuka. Coba lagi ya."; return null; }
}
let place = null, spot;
async function village({ shop = false } = {}) { match = null; place = null; $("back").hidden = true; $("leave").hidden = $("mine").hidden = $("help").hidden = false; paintMine(save.kit); const s = await open(VillageScene, { kit: save.kit, start: spot, onPlace: (p) => { place = p; if (!scene?.shop) paintArea(face(p)); } }, "Membuka kampung…"); if (s) { crowd.attach(); crowd.join(); people(); if (shop) openShop(); } return s; }
const where = () => { if (scene?.b) spot = { x: scene.b.x, z: scene.b.z, a: scene.b.a }; };
function openShop() { if (!scene?.setShop) return; scene.setShop(true); paintArea(null); $("shop").hidden = false; $("mine").hidden = true; paintShop.old = null; paintShop(save.kit, pick); }
function closeShop() { $("shop").hidden = true; $("mine").hidden = false; scene?.setShop?.(false); paintArea(face(place)); }
function pick(slot, id) { if (save.kit[slot] !== id) { save = { ...save, kit: { ...save.kit, [slot]: id } }; keep(); scene.setKit(save.kit); engine.audio.play("coin"); paintMine(save.kit); } paintShop(save.kit, pick); }

// ---- Kampung bersama --------------------------------------------------------------
const boardOpen = () => $("hadir").open;
const crowd = new Crowd({
  scene: () => scene, save: () => save, doing: () => (match ? DOING.tanding : scene?.shop ? DOING.bengkel : DOING.jalan), play: (n) => engine?.audio.play(n), ask: askYes, paint: () => people(),
  busy: () => !!match || !scene?.setShop || scene.shop || (!!document.querySelector("dialog[open]") && !boardOpen()), duel: (q) => duel(q), over: (q, r) => duelOver(q, r), left: (q) => { $("resNote").textContent = `${q.name} sudah kembali ke kampung.`; $("resAgain").disabled = true; $("resAgain").textContent = "Tanding lagi"; },
});
/** Isi kotak tempat: bangunan, atau pemain di dekatmu. */
function face(p) { if (!p?.peer) return p; const q = scene?.peers?.list.get(p.peer); if (!q) return null; const b = q.info ? BLADES[q.info.kit.blade] : null, wait = crowd.asked?.to === q.id; return { icon: "🧒", name: q.name, note: b ? `Memakai ${b.name}` : "Baru datang", act: wait ? "Menunggu…" : "Ajak tanding", more: "👋", wait: !!crowd.asked }; }
function people() {
  if (match || !scene?.setShop || scene.shop) paintCrowd("", false); else { const n = crowd.people().length; paintCrowd(save.solo ? "👤 Main sendiri" : crowd.on ? `👥 ${n}/${CROWD.SEATS}` : crowd.joining ? "👥 Menyambung…" : "👥 Belum tersambung", crowd.on); if (place?.peer) paintArea(face(place)); }
  if (boardOpen()) paintBoard({ people: crowd.people(), solo: save.solo, asked: crowd.asked?.to, note: save.solo ? "Kamu sedang main sendiri. Pemain lain tidak melihatmu." : crowd.on ? (crowd.people().length > 1 ? "Ketuk Ajak untuk bertanding." : "Baru kamu di sini. Ajak temanmu membuka Dunia Gangsing.") : crowd.fail ? `${crowd.fail} Kamu tetap bisa merakit dan melawan komputer.` : "Menyambung ke kampung…" }, (id) => { $("hadir").close(); crowd.challenge(id); });
}
const openBoard = () => { $("hadir").showModal(); people(); };
paintEmotes(EMOTES, (i) => { const e = crowd.hello(i); if (e && scene?.setShop) { scene.cheer(); toast(`${e[0]} ${e[1]}`); } });
async function duel(q) {
  where(); for (const d of document.querySelectorAll("dialog[open]")) d.close(); match = { online: q, level: "online", sides: q.sides, win: [0, 0], log: [], need: RULE.WINS, done: new Set() }; $("mine").hidden = $("help").hidden = $("leave").hidden = true; $("back").hidden = false; people();
  const s = await open(ArenaScene, { sides: q.sides, level: "online", on, online: { now: () => crowd.now(), wait: CROWD.AIM / 1000, released: (n, aim, tap) => crowd.released(n, aim, tap) } }, `Menuju arena bersama ${q.name}…`); if (!s || crowd.duel !== q || q.over) return; q.scene = s; q.turnAt = crowd.now(); startFight(q.sides); paintPips(match.win, match.need); show(); crowd.news(q.d, crowd.net?.data ?? { players: {} });
}
/** Duel selesai, dihentikan, atau terputus. */
function duelOver(q, result) {
  if (match?.online !== q) { if (result === "batal") toast(`${q.name} belum siap. Coba lagi nanti ya.`); return void crowd.clear(); } const win = result.startsWith("menang"), lose = result.startsWith("kalah"); hold(""); if (win || lose) { save = { ...save, duel: { w: save.duel.w + (win ? 1 : 0), l: save.duel.l + (lose ? 1 : 0) } }; keep(); }
  if (result === "batal") { toast(`${q.name} belum siap. Coba lagi nanti ya.`); crowd.clear(); return void village(); } if (scene) scene.phase = "jeda"; if (win) engine?.audio.play("mission"); $("ask").open && $("ask").close(); const note = { "menang-berhenti": `${q.name} berhenti bertanding.`, "kalah-berhenti": "Kamu berhenti bertanding.", putus: "Sambungan terputus. Pertandingan ini tidak dihitung." }[result] ?? "";
  openResult({ win, score: match.win, log: match.log, title: win ? "Kamu menang! 🏆" : lose ? `${q.name} menang. Tadi seru!` : "Duel terhenti", note, again: "Tanding lagi" }); if (!crowd.on || note) { $("resAgain").disabled = true; }
}

// ---- Bertanding ----------------------------------------------------------------
const NAMES = ["Rimba", "Bayu", "Sekar", "Guntur", "Laras", "Jaka", "Melati", "Surya"];
async function fight(level) {
  where(); const seed = (Math.random() * 2 ** 31) | 0, r = rng(seed), train = level === "latihan", foe = train ? { blade: "tempurung_kura", core: "besi", foot: "penjaga", launcher: "tarik" } : randomKit(r), name = NAMES[Math.floor(r() * NAMES.length)];
  const sides = [{ name: "Kamu", spec: spec(save.kit) }, { name: train ? "Teman latihan" : name, spec: spec(foe), look: packAvatar(randomAvatar(r)) }], rival = train ? { launch: () => ({ aim: 0, q: 0.5 }), think: () => ({}) } : new Rival(level, seed);
  match = { level, train, sides, win: [0, 0], log: [], need: train ? 1 : RULE.WINS, done: new Set() }; $("mine").hidden = $("help").hidden = $("leave").hidden = true; $("back").hidden = false; const s = await open(ArenaScene, { sides, rival, level, seed, on }, "Menyiapkan arena…"); if (!s) return; startFight(sides); paintPips(match.win, match.need); show(); }
function pop({ x, y, text, kind }) { const n = el("div", { class: `pop on ${kind}`, textContent: text }); n.style.left = `${Math.max(70, Math.min(innerWidth - 70, x))}px`; n.style.top = `${y}px`; $("fight").append(n); setTimeout(() => n.remove(), 1100); }
const grade = (v) => (v >= 1 ? "Sempurna!" : v > 0.7 ? "Bagus!" : v > 0.35 ? "Lumayan!" : "Kurang pas");
/** Kejadian dari adegan arena. */
function on(what, v) {
  if (!match) return; if (what === "tunggu") { $("needleBox").hidden = true; shout(grade(v)); engine.audio.play(v >= 1 ? "mission" : "go"); return; } if (what === "bidik" && match.online) match.online.turnAt = crowd.now(); if (what === "bidik") { if (scene || v > 1) show(v); else setTimeout(show, 0, v); }
  if (what === "lepas") { $("needleBox").hidden = true; hold(""); if (match.online) shout("Lepas!"); else { shout(grade(v)); engine.audio.play(v >= 1 ? "mission" : "go"); } tip(""); }
  if (what === "tarung") tip("analog"); if (what === "kejadian") happen(v); if (what === "lanjut") next(); if (what === "tulisan") pop(v);
}
function show(n = scene?.n ?? 1) { $("needleBox").hidden = false; if (match.need > 1) shout(`Ronde ${n}`, n === 1 ? `${LEVELS[match.level]?.icon ?? "⚔️"} ${match.sides[1].name}: ${BLADES[match.sides[1].spec.kit.blade].name}` : ""); tip("lepas"); }
const TIPS = { analog: "Geser analog 🕹️ untuk mengelak atau mendekat", lepas: "Tekan LEPAS saat jarum di bagian hijau", dorong: "Tekan 💨 Dorong saat lawan dekat", jurus: "Tenaga Roh cukup. Tekan ✨ Jurus!", bebas: "Hebat! Habiskan putaran lawan" };
function tip(k) { const on = match?.train && k && !match.done.has(k); $("coach").hidden = !on; if (on) $("coach").textContent = TIPS[k]; }
function happen(ev) {
  if (ev.k === "dorong" && ev.i === 0) match.done.add("dorong"); if (ev.k === "jurus") { shout(FAMILIES[ev.fam].skill, ev.i ? match.sides[1].name : "", true); if (ev.i === 0) match.done.add("jurus"); }
  if (ev.k === "selesai") { const won = ev.win === 0; match.win[ev.win]++; match.log.push({ ...ev, t: scene.round.t }); paintPips(match.win, match.need); shout(`${HOW[ev.how]}!`, won ? "Ronde ini milikmu" : "Ronde ini milik lawan"); engine.audio.play(won ? "mission" : "splash"); tip(""); }
}
function next() {
  if (Math.max(...match.win) < match.need) { scene.start(); if (match.online) crowd.news(match.online.d, crowd.net?.data ?? { players: {} }); return; } const win = match.win[0] > match.win[1]; if (match.online) return crowd.finish(win ? "menang" : "kalah"); if (!match.train) { save = win ? { ...save, win: { ...save.win, [match.level]: save.win[match.level] + 1 } } : { ...save, lose: save.lose + 1 }; keep(); } if (win) engine.audio.play("mission"); openResult({ win, score: match.win, log: match.log, train: match.train });
}
setInterval(() => { if (scene && match) { paintFight(scene); if (match.online) { const q = match.online, d = q.d?.l?.[scene.n]; hold(scene.phase === "tunggu" ? `Menunggu ${q.name} melepas…` : q.mute || scene.round?.waiting ? `Menunggu sinyal ${q.name}…` : ""); $("aimHint").textContent = scene.phase === "bidik" && d?.[q.foe] ? `${q.name} sudah melepas. Giliranmu!` : "↔️ Geser layar untuk mengarahkan"; } if (match.train && scene.phase === "tarung") { if (scene.steer) match.steered = (match.steered ?? 0) + 1; if (match.steered > 12) match.done.add("analog"); tip(!match.done.has("analog") ? "analog" : !match.done.has("dorong") ? "dorong" : scene.round.canSkill(0) ? "jurus" : match.done.has("jurus") ? "bebas" : ""); } } }, 1000 / 30);

$("areaGo").onclick = () => { if (place?.peer) crowd.challenge(place.peer); else if (place?.id === "papan") openBoard(); else if (place?.id === "arena") openVersus(save, fight); else openShop(); };
$("areaMore").onclick = () => { const e = crowd.hello(0); if (e) scene?.cheer?.(); }; $("crowdText").onclick = openBoard; $("hadirClose").onclick = () => $("hadir").close(); $("hadirSolo").onclick = () => { save = { ...save, solo: !save.solo }; keep(); if (save.solo) crowd.drop(); else crowd.join(); people(); };
$("mine").onclick = openShop; $("shopDone").onclick = closeShop; $("versusClose").onclick = () => $("versus").close(); $("release").onclick = () => scene?.release?.();
$("resAgain").onclick = () => { if (match.online) { $("resAgain").disabled = true; $("resAgain").textContent = "Menunggu…"; $("resNote").textContent = `Menunggu jawaban ${match.online.name}.`; crowd.rematch(); return; } $("result").close(); fight(match.level); }; $("resShop").onclick = () => { $("result").close(); if (match.online) crowd.clear(); village({ shop: true }); }; $("resHome").onclick = () => { $("result").close(); if (match.online) crowd.clear(); village(); }; $("result").oncancel = (e) => e.preventDefault();
$("back").onclick = async () => { const q = match?.online; if (!q) return village(); if (await askYes("Berhenti bertanding?", `${q.name} akan menang.`, "Berhenti", "Lanjut")) crowd.quit(); }; $("w3Retry").onclick = () => village(); $("help").onclick = () => $("guide").showModal(); $("guideClose").onclick = () => $("guide").close();
$("mute").onclick = () => { audio.setMuted(!audio.isMuted()); paint(); }; $("w3Quality").onclick = () => { const q = Object.keys(QUALITY); engine.setQuality(q[(q.indexOf(engine.perf.quality) + 1) % q.length]); paint(); };
document.addEventListener("pointerup", (e) => { audio.unlock(); engine?.audio.resume(); if (e.isPrimary && autoFullscreen()) document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {}); }, { capture: true });
guardTouch(); window.__dg = { get scene() { return scene; }, get match() { return match; }, get save() { return save; }, get engine() { return engine; }, fight, village, TRAIN, crowd };
crowd.join(); village().then((s) => { if (s && !save.seen) { save = { ...save, seen: true }; keep(); $("guide").showModal(); } });
