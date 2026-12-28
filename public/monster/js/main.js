// Monster Pals 3D, Tahap 1: memuat pulau pribadi, tombol antarmuka, dan ukuran kelancaran.
import { $, toast } from "../../js/ui/dom.js";
import { autoFullscreen, guardTouch } from "../../js/ui/touch-guard.js";
import { Engine3D } from "../../js/core/engine3d.js";
import { QUALITY } from "../../js/core/performance-manager.js";
import { tilt } from "../../js/core/tilt.js";
import * as audio from "../../js/audio/audio.js";
import { AREAS } from "./data/island.js";
import { IslandScene, VIEWS } from "./scenes/island.js";
import { FpsLog } from "./fps-log.js";

// Alamat situs dipakai bersama Family Game Hub, jadi kunci simpanan game ini selalu berawalan "mp.".
const store = { get: (k) => { try { return localStorage.getItem(`mp.${k}`); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(`mp.${k}`, v); } catch { /* penyimpanan diblokir */ } } };
let engine = null, scene = null; const log = new FpsLog();

async function open() {
  engine?.destroy(); engine = scene = null; $("w3Load").hidden = false; $("w3Error").hidden = true; $("w3Bar").style.transform = "scaleX(0)";
  try {
    engine = new Engine3D($("w3View"), { onNotice: toast }); engine.onQuality = () => { log.reset(); paint(); };
    scene = await engine.start(IslandScene, { onArea: showArea }, (p) => { $("w3Bar").style.transform = `scaleX(${p})`; }); scene.setView(store.get("kamera")); log.reset(); $("w3Load").hidden = true; paint();
  } catch (e) { console.warn("pulau", e); engine?.destroy(); engine = scene = null; $("w3Load").hidden = true; $("w3Error").hidden = false; $("w3ErrorText").textContent = ["GraphicsError", "AssetError"].includes(e.name) ? e.message : "Pulau belum bisa dibuka. Coba lagi ya."; }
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
$("w3Quality").onclick = () => { if (!engine) return; const k = Object.keys(QUALITY); engine.setQuality(k[(k.indexOf(engine.perf.quality) + 1) % k.length]); engine.audio.play("tap"); };
$("camera").onclick = () => { if (!scene) return; const k = Object.keys(VIEWS), v = k[(k.indexOf(scene.view) + 1) % k.length]; scene.setView(v); store.set("kamera", v); engine.audio.play("tap"); toast(`Kamera: ${VIEWS[v].name}`); };
$("w3Fps").onclick = () => { $("fpsBox").hidden = !$("fpsBox").hidden; paint(); }; $("fpsReset").onclick = () => { log.reset(); paint(); }; $("fpsClose").onclick = () => { $("fpsBox").hidden = true; };
const mute = () => { $("mute").textContent = audio.isMuted() ? "🔇" : "🔊"; $("mute").setAttribute("aria-label", audio.isMuted() ? "Nyalakan suara" : "Matikan suara"); }; $("mute").onclick = () => { audio.setMuted(!audio.isMuted()); mute(); }; mute();
const paintTilt = () => { $("tilt").hidden = !tilt.mode || !tilt.supported; $("tilt").classList.toggle("live", tilt.on); $("tilt").setAttribute("aria-pressed", String(tilt.on)); }; tilt.listeners.add(paintTilt); paintTilt();
$("tilt").onclick = async () => { const on = !tilt.on, why = await tilt.toggle(); toast(why || (on ? "Miringkan HP ke arah yang dituju. Kunci rotasi layar supaya tidak berputar." : "Sensor gerak dimatikan.")); };

guardTouch();
document.addEventListener("pointerup", (e) => { audio.unlock(); engine?.audio.resume(); if (e.isPrimary && autoFullscreen()) document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {}); }, { capture: true });
addEventListener("pagehide", () => { engine?.destroy(); engine = scene = null; }); addEventListener("pageshow", (e) => { if (e.persisted) open(); });
open();
if (location.port === "5050") window.__mp = { get engine() { return engine; }, get scene() { return scene; }, log }; // hanya untuk uji otomatis
