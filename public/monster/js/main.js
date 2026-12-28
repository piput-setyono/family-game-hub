// Monster Pals 3D: memuat simpanan dan pulau pribadi, lalu menghubungkan adegan, aturan, dan antarmuka.
import { $, toast } from "../../js/ui/dom.js";
import { autoFullscreen, guardTouch } from "../../js/ui/touch-guard.js";
import { Engine3D } from "../../js/core/engine3d.js";
import { QUALITY } from "../../js/core/performance-manager.js";
import { tilt } from "../../js/core/tilt.js";
import * as audio from "../../js/audio/audio.js";
import { AREAS } from "./data/island.js";
import { IslandScene, VIEWS } from "./scenes/island.js";
import { SaveStore } from "./net/save-store.js";
import { addExp, newMonster } from "./systems/monster.js";
import { startSave } from "./systems/save.js";
import { SKILLS } from "./data/skills.js";
import { MAIN_IDS } from "./data/species.js";
import { DUMMY } from "./data/island.js";
import { askSave, openCard, paintChip, paintStatus, paintTraining, pickMain, pop } from "./ui/panels.js";
import { FpsLog } from "./fps-log.js";

// Alamat situs dipakai bersama Family Game Hub, jadi kunci simpanan game ini selalu berawalan "mp.".
const store = { get: (k) => { try { return localStorage.getItem(`mp.${k}`); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(`mp.${k}`, v); } catch { /* penyimpanan diblokir */ } } };
let engine = null, scene = null, saves = null, opening = 0; const log = new FpsLog();

/** Setiap perubahan simpanan lewat sini: ditulis ke HP, dikirim ke akun, lalu tampilannya diperbarui. */
function change(next, soon) { const s = saves.save(next, soon); if (!saves.kept) toast("Penyimpanan HP penuh atau diblokir. Progres bisa hilang."); show(s); return s; }
function show(s) { paintChip(s.main); return scene?.setMonsters(s).catch((e) => { console.warn("monster", e.message); toast("Monster belum termuat. Periksa sinyal, lalu muat ulang."); }); }
function gain(exp) {
  const s = saves.data, r = addExp(s.main, exp); change({ ...s, main: r.m, prog: { ...s.prog, ko: s.prog.ko + 1 } }, r.ups > 0); pop(scene.screen(DUMMY.x, 2.3, DUMMY.z), `+${exp} EXP`, "good"); engine.audio.play("coin"); scene.cheer(r.ups > 0);
  if (r.ups) { engine.audio.play("mission"); toast(`${r.m.name} naik ke level ${r.m.lv}!${r.opened.length ? ` Skill baru: ${r.opened.map((k) => SKILLS[k].name).join(", ")}.` : ""}`); }
}
const WHY = { energi: "Energi belum cukup. Tunggu sebentar.", terkunci: "Skill ini belum terbuka." };
function training(t, ev) { if (t) $("area").hidden = true; paintTraining(t, engine.input); if (ev?.why && WHY[ev.why]) toast(WHY[ev.why]); if (ev?.hit) pop(scene.screen(DUMMY.x + (Math.random() - 0.5) * 0.7, 2, DUMMY.z), String(ev.hit)); }
/** Pemain baru memilih hewan utama; simpanan baru dibuat setelah tombol Mulai ditekan. */
async function welcome() {
  const look = (g) => scene.setMonsters({ main: { ...newMonster(MAIN_IDS[0], { gender: g }), id: "m_222222" }, forest: {} }); await look("m"); scene.showcase(true); $("w3Load").hidden = true;
  pickMain({ onGender: (g) => { look(g); scene.cheer(false); engine.audio.play("tap"); }, onDone: (c) => { scene.showcase(false); change(startSave({ ...c, now: Date.now() }), true); scene.cheer(); engine.audio.play("mission"); toast(`${c.name} siap menemanimu. Ajak ke Area Latihan, ya!`); } });
}

async function open() {
  const turn = ++opening; saves?.close(); $("pick").hidden = $("mon").hidden = $("trainBox").hidden = true;
  engine?.destroy(); engine = scene = null; $("w3Load").hidden = false; $("w3Error").hidden = true; $("w3Bar").style.transform = "scaleX(0)";
  try {
    engine = new Engine3D($("w3View"), { onNotice: toast }); engine.onQuality = () => { log.reset(); paint(); };
    scene = await engine.start(IslandScene, { onArea: showArea, onTrain: training, onExp: gain }, (p) => { $("w3Bar").style.transform = `scaleX(${p})`; }); scene.setView(store.get("kamera")); log.reset(); paint();
    saves = new SaveStore({ onState: (s) => paintStatus(s, saves?.account), ask: askSave, onReplace: (s) => show(s) }); const data = await saves.open(); if (turn !== opening || !scene) return; paintStatus(saves.status, saves.account); if (saves.notice) toast(saves.notice);
    if (data) await show(data); else await welcome(); $("w3Load").hidden = true;
  } catch (e) { if (turn !== opening) return; console.warn("pulau", e); engine?.destroy(); engine = scene = null; $("w3Load").hidden = true; $("w3Error").hidden = false; $("w3ErrorText").textContent = ["GraphicsError", "AssetError", "NeedNet"].includes(e.name) ? e.message : "Pulau belum bisa dibuka. Coba lagi ya."; }
}
const seen = new Set();
function showArea(a) {
  $("area").hidden = !a; if (!a) return; $("areaIcon").textContent = a.icon; $("areaName").textContent = a.name; $("areaNote").textContent = a.note;
  if (!seen.has(a.id)) { seen.add(a.id); engine.audio.play("coin"); if (seen.size === AREAS.length) toast("Hebat! Semua area di pulaumu sudah kamu kunjungi."); }
}
function paint() {
  if (!engine) return; const s = engine.stats(); $("w3Quality").textContent = `Grafis ${QUALITY[s.quality].name}`; $("w3Fps").textContent = s.fps ? `${Math.round(s.fps)} FPS` : "… FPS"; if ($("fpsBox").hidden) return;
  const r = log.report(); $("fpsText").textContent = r ? `${r.minutes} menit berjalan. Rata-rata ${r.average} FPS, terendah ${r.lowest} FPS. ${r.under}% waktu di bawah 30 FPS.` : "Mengukur…"; $("fpsMore").textContent = `Resolusi ${Math.round(s.scale * 100)}%, ${s.calls} draw call, ${Math.round(s.triangles / 1000)} ribu segitiga.`;
}
setInterval(() => { if (engine && scene && !document.hidden) log.add(engine.perf.fps); paint(); }, 1000);

$("w3Retry").onclick = open;
$("mon").onclick = () => { engine.audio.play("tap"); openCard(saves.data, (slot, name) => { const s = saves.data; return change(slot === "main" ? { ...s, main: { ...s.main, name } } : { ...s, forest: { ...s.forest, [slot]: { ...s.forest[slot], name } } }, true); }); }; $("cardClose").onclick = () => $("card").close();
setInterval(() => { if (scene?.training) paintTraining(scene.train, engine.input); }, 120);
addEventListener("online", () => saves?.push());
document.addEventListener("visibilitychange", () => { if (document.hidden) saves?.push(); });
$("w3Quality").onclick = () => { if (!engine) return; const k = Object.keys(QUALITY); engine.setQuality(k[(k.indexOf(engine.perf.quality) + 1) % k.length]); engine.audio.play("tap"); };
$("camera").onclick = () => { if (!scene || scene.training || scene.posing) return; const k = Object.keys(VIEWS), v = k[(k.indexOf(scene.view) + 1) % k.length]; scene.setView(v); store.set("kamera", v); engine.audio.play("tap"); toast(`Kamera: ${VIEWS[v].name}`); };
$("w3Fps").onclick = () => { $("fpsBox").hidden = !$("fpsBox").hidden; paint(); }; $("fpsReset").onclick = () => { log.reset(); paint(); }; $("fpsClose").onclick = () => { $("fpsBox").hidden = true; };
const mute = () => { $("mute").textContent = audio.isMuted() ? "🔇" : "🔊"; $("mute").setAttribute("aria-label", audio.isMuted() ? "Nyalakan suara" : "Matikan suara"); }; $("mute").onclick = () => { audio.setMuted(!audio.isMuted()); mute(); }; mute();
const paintTilt = () => { $("tilt").hidden = !tilt.mode || !tilt.supported; $("tilt").classList.toggle("live", tilt.on); $("tilt").setAttribute("aria-pressed", String(tilt.on)); }; tilt.listeners.add(paintTilt); paintTilt();
$("tilt").onclick = async () => { const on = !tilt.on, why = await tilt.toggle(); toast(why || (on ? "Miringkan HP ke arah yang dituju. Kunci rotasi layar supaya tidak berputar." : "Sensor gerak dimatikan.")); };

guardTouch();
document.addEventListener("pointerup", (e) => { audio.unlock(); engine?.audio.resume(); if (e.isPrimary && autoFullscreen()) document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {}); }, { capture: true });
addEventListener("pagehide", () => { engine?.destroy(); engine = scene = null; }); addEventListener("pageshow", (e) => { if (e.persisted) open(); });
open();
if (location.port === "5050") window.__mp = { get engine() { return engine; }, get scene() { return scene; }, get saves() { return saves; }, gain, log }; // hanya untuk uji otomatis
