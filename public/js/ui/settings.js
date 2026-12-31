// Pengaturan di beranda: berlaku untuk semua game dan langsung diingat di HP ini.
import { $, toast } from "./dom.js";
import { CAMERAS_OF_PLAYER, prefs } from "../core/prefs.js";
import { savedQuality, saveQuality } from "../core/performance-manager.js";
import { tilt } from "../core/tilt.js";
import { ASSIST } from "../shared/moto.js";

const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch { /* penyimpanan diblokir */ } };
/** Tameria menyimpan kameranya sendiri dengan nama lain. */
const TAMERIA = { bawaan: "belakang", belakang: "belakang", kepala: "mata", atas: "atas" };
export function bindSettings({ audio, paintMute }) {
  $("setCam").replaceChildren(...Object.entries(CAMERAS_OF_PLAYER).map(([v, t]) => new Option(v === "bawaan" ? "Sesuai tiap game" : t, v))); $("setAssist").replaceChildren(...Object.entries(ASSIST).map(([v, t]) => new Option(t, v)));
  const paint = () => {
    for (const r of $("setSteer").querySelectorAll("input")) { r.checked = r.value === prefs.steer; if (r.value === "gyro") r.disabled = !tilt.supported; } $("setGas").checked = prefs.gas === "auto"; $("setCam").value = prefs.cam; const a = get("fk.assist"); $("setAssist").value = Object.hasOwn(ASSIST, a ?? "") ? a : "ringan"; $("gfx").value = savedQuality(); $("setSound").checked = !audio.isMuted();
    $("setTilt").checked = tilt.wanted && tilt.supported; $("setTilt").disabled = !tilt.supported; $("setTiltNote").textContent = tilt.supported ? "Pesawat, bola hamster, panah, dan lainnya" : "Perangkat ini tidak punya sensor gerak"; $("setGyroNote").textContent = tilt.supported ? "Di layar hanya ada Rem dan Drift" : "Perangkat ini tidak punya sensor gerak";
  };
  for (const b of document.querySelectorAll("[data-settings]")) b.onclick = () => { audio.play("tap"); paint(); $("settings").showModal(); };
  $("setGas").onchange = () => { prefs.setGas($("setGas").checked ? "auto" : "manual"); audio.play("tap"); }; $("setCam").onchange = () => { prefs.setCam($("setCam").value); put("mp.kamera", TAMERIA[prefs.cam]); audio.play("tap"); };
  $("setAssist").onchange = () => { put("fk.assist", $("setAssist").value); audio.play("tap"); }; $("gfx").onchange = () => { saveQuality($("gfx").value); audio.play("tap"); };
  $("setSound").onchange = () => { audio.setMuted(!$("setSound").checked); paintMute(); };
  // Izin sensor hanya bisa diminta dari ketukan, jadi dicoba langsung di sini; sensornya baru dipakai saat bermain.
  const tryTilt = async () => { const why = await tilt.start(); if (!tilt.mode) tilt.stop(); if (why) toast(why); return !why; };
  $("setSteer").onchange = async (e) => { const v = e.target.value; audio.play("tap"); if (v === "gyro" && !(await tryTilt())) return paint(); prefs.setSteer(v); };
  $("setTilt").onchange = async () => { const box = $("setTilt"); if (!box.checked) return tilt.want(false); box.disabled = true; const ok = await tryTilt(); box.disabled = false; tilt.want(ok); box.checked = ok; };
}
