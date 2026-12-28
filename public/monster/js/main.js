// Monster Pals 3D: memuat simpanan dan pulau pribadi, lalu menghubungkan adegan, aturan, dan antarmuka.
import { $, toast } from "../../js/ui/dom.js";
import { autoFullscreen, guardTouch } from "../../js/ui/touch-guard.js";
import { Engine3D } from "../../js/core/engine3d.js";
import { QUALITY } from "../../js/core/performance-manager.js";
import { tilt } from "../../js/core/tilt.js";
import * as audio from "../../js/audio/audio.js";
audio.register("gosok", ({ noise }) => noise(0.11, 2600, 1500, 0.13));
audio.register("bilas", ({ noise }) => noise(0.2, 900, 2400, 0.15));
import { AREAS } from "./data/island.js";
import { IslandScene, VIEWS } from "./scenes/island.js";
import { SaveStore } from "./net/save-store.js";
import { BattleScene } from "./scenes/battle.js";
import { LEVELS } from "./data/battle.js";
import { DOCK } from "./data/island.js";
import { reward, supportsOf, toggleSupport, upgrade, wildFoe } from "./systems/reward.js";
import { endFight, openDuel, openResult, paintFight, startFight } from "./ui/battle-ui.js";
import { addExp, newMonster } from "./systems/monster.js";
import { startSave } from "./systems/save.js";
import { care, careNow, expBonus, fruitsNow, pickFruit, tire, wants } from "./systems/care.js";
import { FOODS, FOOD_MAX, NEEDS } from "./data/care.js";
import { serverNow } from "../../js/firebase/client.js";
import { SKILLS } from "./data/skills.js";
import { MAIN_IDS } from "./data/species.js";
import { DUMMY } from "./data/island.js";
import { askSave, openCard, paintArea, paintBath, paintChip, paintNeeds, paintStatus, paintTraining, pickMain, pop } from "./ui/panels.js";
import { FpsLog } from "./fps-log.js";

// Alamat situs dipakai bersama Family Game Hub, jadi kunci simpanan game ini selalu berawalan "mp.".
const store = { get: (k) => { try { return localStorage.getItem(`mp.${k}`); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(`mp.${k}`, v); } catch { /* penyimpanan diblokir */ } } };
let engine = null, scene = null, battle = null, saves = null, opening = 0; const log = new FpsLog();

/** Setiap perubahan simpanan lewat sini: ditulis ke HP, dikirim ke akun, lalu tampilannya diperbarui. */
function change(next, soon) { const s = saves.save(next, soon); if (!saves.kept) toast("Penyimpanan HP penuh atau diblokir. Progres bisa hilang."); show(s); return s; }
function show(s) { paintChip(s.main); paintNeeds(careNow(s.main, serverNow())); area(); return scene?.setMonsters(s).catch((e) => { console.warn("monster", e.message); toast("Monster belum termuat. Periksa sinyal, lalu muat ulang."); }); }
/** Menambah EXP pada hewan utama; `edit` = perubahan lain yang ikut disimpan. */
function grow(m, exp, edit = {}) {
  const s = saves.data, r = addExp(m, exp); change({ ...s, ...edit, main: r.m }, r.ups > 0); if (r.ups) { engine.audio.play("mission"); scene.cheer(); toast(`${r.m.name} naik ke level ${r.m.lv}!${r.opened.length ? ` Skill baru: ${r.opened.map((k) => SKILLS[k].name).join(", ")}.` : ""}`); } return r;
}
function gain(raw) {
  const s = saves.data, now = serverNow(), exp = Math.round(raw * expBonus(careNow(s.main, now))), r = grow(tire(s.main, now), exp, { prog: { ...s.prog, ko: s.prog.ko + 1 } }); if (!r.ups) scene.cheer(false); pop(scene.screen(DUMMY.x, 2.3, DUMMY.z), `+${exp} EXP`, "good"); engine.audio.play("coin");
}
// ---- Perawatan -----------------------------------------------------------------
let busy = null;
const area = () => { if (scene && !scene.training) paintArea(scene.area, saves?.data, busy, tapAct); };
function tapAct(act, data) { engine.audio.play("tap"); if (act === "stop") return scene.care.stop(); if (act === "sail") return duel(); if (act === "feed" && !saves.data.inv[data.food]) return; scene.care.start(act, data ?? {}); }
function acting(kind) { busy = kind; $("scrub").hidden = kind !== "bath"; paintBath(kind === "bath", scene?.care.bath); if (scene) scene.e.input.root.classList.toggle("sibuk", !!kind && kind !== "play"); scene?.e.input.root.classList.toggle("mandi", kind === "bath"); area(); }
/** Satu bagian aktivitas selesai: nilai kebutuhan, bond, dan EXP bertambah. */
function acted(kind, data = {}) {
  const s = saves.data, r = care(s.main, kind, serverNow(), data), b = scene.pals.main.f.b, up = (t, cls, y = 1.5) => pop(scene.screen(b.x, b.y + y, b.z), t, cls); grow(r.m, r.exp, kind === "feed" ? { inv: { ...s.inv, [data.food]: s.inv[data.food] - 1 } } : {});
  if (kind === "pet") { up(r.bond ? "❤️ +1" : "❤️"); engine.audio.play("gem"); return; } if (r.add > 0) up(`${NEEDS[{ feed: "h", play: "j", rest: "e", bath: "c" }[kind]].icon} +${Math.round(r.add)}`, "good");
  if (kind === "feed") { scene.pals.main.view.once("happy"); engine.audio.play("coin"); toast(r.fav ? `${s.main.name} suka sekali ${FOODS[data.food].name}!` : r.add > 0 ? `${s.main.name} makan dengan lahap.` : `${s.main.name} sudah kenyang.`); } if (kind === "play") { scene.pals.main.view.once("happy", 2); engine.audio.play("coin"); }
  const c = careNow(saves.data.main, serverNow()); if ((kind === "rest" && c.e >= 100) || (kind === "bath" && data.part === 1)) { scene.care.stop(); scene.cheer(false); engine.audio.play("mission"); toast(kind === "rest" ? `${s.main.name} sudah segar!` : `${s.main.name} bersih dan wangi!`); }
}
function fruit(f) { const s = saves.data; if (!s) return; const n = s.inv[f.food] ?? 0, item = FOODS[f.food]; engine.audio.play("coin"); change({ ...s, inv: { ...s.inv, [f.food]: Math.min(FOOD_MAX, n + 1) }, prog: { ...s.prog, fruit: pickFruit(s.prog.fruit, f.i, serverNow()) } }); toast(n >= FOOD_MAX ? `Keranjang ${item.name} sudah penuh.` : `Dapat ${item.icon} ${item.name}!`); }
/** Dipanggil tiap 10 detik: kebutuhan turun pelan dan buah tumbuh lagi. */
function clock() { const s = saves?.data; if (!s || !scene) return; paintNeeds(careNow(s.main, serverNow())); scene.setFruits(fruitsNow(s.prog.fruit, serverNow()).list); }
const HELP = { h: "lapar. Ajak ke Area Makan, ya", j: "ingin bermain. Ajak ke Area Bermain, ya", e: "mengantuk. Ajak pulang ke Rumah Monster, ya", c: "perlu mandi. Ajak ke Taman Hias, ya" };
function greet() { const s = saves.data, w = wants(careNow(s.main, serverNow())); if (w) toast(`${s.main.name} ${HELP[w]}.`); }
const WHY = { energi: "Energi belum cukup. Tunggu sebentar.", terkunci: "Skill ini belum terbuka." };
function training(t, ev) { if (t) $("area").hidden = true; else if (!ev) area(); paintTraining(t, engine.input); if (ev?.why && WHY[ev.why]) toast(WHY[ev.why]); if (ev?.hit) pop(scene.screen(DUMMY.x + (Math.random() - 0.5) * 0.7, 2, DUMMY.z), String(ev.hit)); }
/** Pemain baru memilih hewan utama; simpanan baru dibuat setelah tombol Mulai ditekan. */
async function welcome() {
  const look = (g) => scene.setMonsters({ main: { ...newMonster(MAIN_IDS[0], { gender: g }), id: "m_222222" }, forest: {} }); await look("m"); scene.showcase(true); $("w3Load").hidden = true;
  pickMain({ onGender: (g) => { look(g); scene.cheer(false); engine.audio.play("tap"); }, onDone: (c) => { scene.showcase(false); change(startSave({ ...c, now: Date.now() }), true); clock(); scene.cheer(); engine.audio.play("mission"); toast(`${c.name} siap menemanimu. Ajak ke Area Latihan, ya!`); } });
}

// ---- Pertarungan -----------------------------------------------------------------
const EVENTS = { onArea: showArea, onTrain: training, onExp: gain, onAct: acted, onCare: acting, onFruit: fruit }, loading = (on) => { $("w3Load").hidden = !on; $("w3Bar").style.transform = "scaleX(0)"; }, bar = (p) => { $("w3Bar").style.transform = `scaleX(${p})`; };
function duel(fresh = true) {
  let s = saves.data; if (fresh && !s.prog.win && !s.prog.lose && !supportsOf(s).length && s.forest.s0) s = change(toggleSupport(s, "s0") ?? s); // pertama kali: teman pertama langsung ikut
  openDuel(s, { onToggle: (slot) => { const n = toggleSupport(saves.data, slot); if (n) { change(n); duel(false); } }, onStart: fight });
}
async function fight(level) {
  const turn = opening, save = saves.data, foe = wildFoe(save.main, level); scene?.care.stop(); scene = null; loading(true); for (const id of ["mon", "area", "trainBox", "scrub", "bathBox"]) $(id).hidden = true;
  try { const s = await engine.start(BattleScene, { save, supports: supportsOf(save).map(([, m]) => m), foe, hard: LEVELS[level], onEvent: (ev) => fought(ev, level, foe) }, bar); if (turn !== opening || !s) return; battle = s; loading(false); startFight(s.b); paintFight(s.b, engine.input); log.reset(); count(); } catch (e) { console.warn("arena", e); toast("Arena belum termuat. Periksa sinyal, lalu coba lagi."); await home(); }
}
function count() { const r = $("ready"), say = (t, ms) => setTimeout(() => { if (!battle) return; r.textContent = t; r.classList.remove("on"); void r.offsetWidth; r.classList.add("on"); engine.audio.play(t === "Mulai!" ? "gem" : "tap"); }, ms); say("Siap…", 200); say("Mulai!", 1900); }
function fought(ev, level, foe) {
  const u = ev.on, up = (t, cls, y = 1.3) => pop(battle?.screen(u.x + (Math.random() - 0.5) * 0.5, y, u.z), t, cls); if (ev.type === "hit") up(String(ev.n), u.side === "foe" ? (ev.quiet ? "" : "warm") : "bad"); if (ev.type === "heal") up(`+${ev.n}`, "good"); if (ev.type === "miss") pop(battle?.screen(ev.by.x, 1.4, ev.by.z), "Meleset"); if (ev.type === "dodged" && ev.near) pop(battle?.screen(battle.b.main.x, 1.5, battle.b.main.z), "Hindar!", "good");
  if (ev.type === "no" && WHY[ev.why]) toast(WHY[ev.why]); if (ev.type === "over") { const won = ev.result === "menang", b = battle, r = reward(saves.data, { won, foe, level, now: serverNow() }); saves.save(r.save, true); setTimeout(async () => { if (battle !== b) return; endFight(); const next = await openResult(won, r.save.main.name, r); if (battle !== b) return; battle = null; if (r.opened.length) toast(`Skill baru: ${r.opened.map((k) => SKILLS[k].name).join(", ")}!`); if (next === "lagi") { loading(true); await home(true); duel(); } else await home(true); }, 2300); }
}
/** Kembali ke pulau, tepat di dermaga. */
async function home(dock = true) {
  const turn = opening; battle = null; endFight(); $("ready").classList.remove("on"); loading(true); const s = await engine.start(IslandScene, { ...EVENTS, ...(dock ? { start: { x: 0, z: DOCK.z + 1.2, a: Math.PI } } : {}) }, bar); if (turn !== opening || !s) return; scene = s; scene.setView(store.get("kamera")); await show(saves.data); clock(); log.reset(); loading(false);
}
$("duelClose").onclick = () => $("duel").close();
$("leave").onclick = (e) => { if (!battle) return; e.preventDefault(); if (battle.b.over) return; toast("Kabur dari pertarungan. Tidak ada yang hilang."); home(); };
setInterval(() => { if (battle) paintFight(battle.b, engine.input); }, 100);
document.addEventListener("visibilitychange", () => { if (battle) battle.paused = document.hidden; });

async function open() {
  const turn = ++opening; battle = null; endFight(); saves?.close(); $("pick").hidden = $("mon").hidden = $("trainBox").hidden = true;
  engine?.destroy(); engine = scene = null; $("w3Load").hidden = false; $("w3Error").hidden = true; $("w3Bar").style.transform = "scaleX(0)";
  try {
    engine = new Engine3D($("w3View"), { onNotice: toast }); engine.onQuality = () => { log.reset(); paint(); };
    scene = await engine.start(IslandScene, EVENTS, bar); scene.setView(store.get("kamera")); log.reset(); paint();
    saves = new SaveStore({ onState: (s) => paintStatus(s, saves?.account), ask: askSave, onReplace: (s) => show(s) }); const data = await saves.open(); if (turn !== opening || !scene) return; paintStatus(saves.status, saves.account); if (saves.notice) toast(saves.notice);
    if (data) { await show(data); clock(); greet(); } else await welcome(); $("w3Load").hidden = true;
  } catch (e) { if (turn !== opening) return; console.warn("pulau", e); engine?.destroy(); engine = scene = null; $("w3Load").hidden = true; $("w3Error").hidden = false; $("w3ErrorText").textContent = ["GraphicsError", "AssetError", "NeedNet"].includes(e.name) ? e.message : "Pulau belum bisa dibuka. Coba lagi ya."; }
}
const seen = new Set();
function showArea(a) {
  area(); if (!a || !AREAS.includes(a)) return;
  if (!seen.has(a.id)) { seen.add(a.id); engine.audio.play("coin"); if (seen.size === AREAS.length) toast("Hebat! Semua area di pulaumu sudah kamu kunjungi."); }
}
function paint() {
  if (!engine) return; const s = engine.stats(); $("w3Quality").textContent = `Grafis ${QUALITY[s.quality].name}`; $("w3Fps").textContent = s.fps ? `${Math.round(s.fps)} FPS` : "… FPS"; if ($("fpsBox").hidden) return;
  const r = log.report(); $("fpsText").textContent = r ? `${r.minutes} menit berjalan. Rata-rata ${r.average} FPS, terendah ${r.lowest} FPS. ${r.under}% waktu di bawah 30 FPS.` : "Mengukur…"; $("fpsMore").textContent = `Resolusi ${Math.round(s.scale * 100)}%, ${s.calls} draw call, ${Math.round(s.triangles / 1000)} ribu segitiga.`;
}
setInterval(() => { if (engine && scene && !document.hidden) log.add(engine.perf.fps); paint(); }, 1000);

$("w3Retry").onclick = open;
$("mon").onclick = () => { engine.audio.play("tap"); openCard(saves.data, (slot, name) => { const s = saves.data; return change(slot === "main" ? { ...s, main: { ...s.main, name } } : { ...s, forest: { ...s.forest, [slot]: { ...s.forest[slot], name } } }, true); }, undefined, careNow(saves.data.main, serverNow()), (slot, id) => { const n = upgrade(saves.data, slot, id); if (!n) return null; engine.audio.play("gem"); return change(n, true); }); }; $("cardClose").onclick = () => $("card").close();
setInterval(() => { if (scene?.training) paintTraining(scene.train, engine.input); }, 120);
setInterval(clock, 10000);
$("bathStop").onclick = () => tapAct("stop");
{ // Menggosok saat mandi: spons mengikuti jari, dan hanya gosokan di badan monster yang dihitung.
  let last = null; const s = $("scrub"), sponge = $("sponge"), move = (e) => { sponge.style.left = `${e.clientX}px`; sponge.style.top = `${e.clientY - s.getBoundingClientRect().top}px`; };
  s.onpointerdown = (e) => { last = [e.clientX, e.clientY]; try { s.setPointerCapture(e.pointerId); } catch { /* penunjuk hilang */ } sponge.hidden = false; move(e); e.preventDefault(); };
  s.onpointermove = (e) => {
    if (!last || !scene) return; const d = Math.hypot(e.clientX - last[0], e.clientY - last[1]); last = [e.clientX, e.clientY]; move(e); if (!d) return; const box = $("w3View").getBoundingClientRect(), r = scene.care.scrub({ x: e.clientX - box.left, y: e.clientY - box.top }, d); if (!r) return;
    engine.audio.play(r.phase === "sabun" ? "gosok" : "bilas", { gap: 130 }); if (r.changed === "bilas") { engine.audio.play("gem"); navigator.vibrate?.(40); toast("Sudah berbusa semua! Sekarang bilas."); } if (r.changed !== "selesai") paintBath(true, r);
  };
  s.onpointerup = s.onpointercancel = () => { last = null; sponge.hidden = true; };
}
addEventListener("online", () => saves?.push());
document.addEventListener("visibilitychange", () => { if (document.hidden) saves?.push(); });
$("w3Quality").onclick = () => { if (!engine) return; const k = Object.keys(QUALITY); engine.setQuality(k[(k.indexOf(engine.perf.quality) + 1) % k.length]); engine.audio.play("tap"); };
$("camera").onclick = () => { if (!scene || scene.training || scene.posing || scene.care.still) return; const k = Object.keys(VIEWS), v = k[(k.indexOf(scene.view) + 1) % k.length]; scene.setView(v); store.set("kamera", v); engine.audio.play("tap"); toast(`Kamera: ${VIEWS[v].name}`); };
$("w3Fps").onclick = () => { $("fpsBox").hidden = !$("fpsBox").hidden; paint(); }; $("fpsReset").onclick = () => { log.reset(); paint(); }; $("fpsClose").onclick = () => { $("fpsBox").hidden = true; };
const mute = () => { $("mute").textContent = audio.isMuted() ? "🔇" : "🔊"; $("mute").setAttribute("aria-label", audio.isMuted() ? "Nyalakan suara" : "Matikan suara"); }; $("mute").onclick = () => { audio.setMuted(!audio.isMuted()); mute(); }; mute();
const paintTilt = () => { $("tilt").hidden = !tilt.mode || !tilt.supported; $("tilt").classList.toggle("live", tilt.on); $("tilt").setAttribute("aria-pressed", String(tilt.on)); }; tilt.listeners.add(paintTilt); paintTilt();
$("tilt").onclick = async () => { const on = !tilt.on, why = await tilt.toggle(); toast(why || (on ? "Miringkan HP ke arah yang dituju. Kunci rotasi layar supaya tidak berputar." : "Sensor gerak dimatikan.")); };

guardTouch();
document.addEventListener("pointerup", (e) => { audio.unlock(); engine?.audio.resume(); if (e.isPrimary && autoFullscreen()) document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {}); }, { capture: true });
addEventListener("pagehide", () => { engine?.destroy(); engine = scene = null; }); addEventListener("pageshow", (e) => { if (e.persisted) open(); });
open();
if (location.port === "5050") window.__mp = { get engine() { return engine; }, get scene() { return scene; }, get saves() { return saves; }, get battle() { return battle; }, gain, clock, log }; // hanya untuk uji otomatis
