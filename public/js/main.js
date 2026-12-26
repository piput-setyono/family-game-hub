// Pengatur alur: beranda -> lobby -> balapan -> hasil -> lobby.
import { $, show, current, toast, status } from "./ui/dom.js";
import { charPicker, drawIsland, randomName } from "./ui/home.js";
import { initLobby, renderLobby, setMissionBusy } from "./ui/lobby.js";
import { Hud, pop, bigText } from "./ui/hud.js";
import { renderResults, updateRematch } from "./ui/results.js";
import * as audio from "./audio/audio.js";
import { connect, call, uid, serverNow, isEmulator, fb, db, ConfigError } from "./firebase/client.js";
import { Room } from "./net/room.js";
import { Controls } from "./game/controls.js";
import { createRace, loadPhaser } from "./game/race-scene.js";
import { ROOM, CHARACTERS, CHARACTER_IDS } from "./shared/config.js";

const store = {
  get(k) { try { return localStorage.getItem(`fk.${k}`); } catch { return null; } },
  set(k, v) { try { v === null ? localStorage.removeItem(`fk.${k}`) : localStorage.setItem(`fk.${k}`, v); } catch { /* mode privat */ } },
};
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
let room = null, race = null, busy = false, missionBusy = false, wake = null;
let char = CHARACTERS[store.get("char")] ? store.get("char") : CHARACTER_IDS[Math.floor(Math.random() * CHARACTER_IDS.length)];

const MESSAGES = {
  "functions/internal": "Server sedang bermasalah. Coba lagi sebentar.", "functions/unavailable": "Tidak ada koneksi. Periksa internetmu.",
  "functions/deadline-exceeded": "Koneksi lambat. Coba lagi.", "auth/network-request-failed": "Tidak ada koneksi. Periksa internetmu.",
  "auth/operation-not-allowed": "Login Anonymous belum diaktifkan di Firebase (README langkah 2).", "auth/admin-restricted-operation": "Login Anonymous belum diaktifkan di Firebase (README langkah 2).",
};
const explain = (e) => (e instanceof ConfigError ? e.message : MESSAGES[e.code] ?? (e.code?.startsWith("functions/") ? e.message : "Terjadi kesalahan. Coba lagi."));
/** Jalankan aksi tombol satu per satu dan tampilkan galat dengan bahasa yang jelas. */
async function act(fn, statusId) {
  if (busy) return;
  busy = true; document.body.classList.add("busy");
  try { await fn(); } catch (e) { console.warn(e); const m = explain(e); statusId ? status(statusId, m, true) : toast(m); }
  busy = false; document.body.classList.remove("busy");
}

// ---- Beranda ----
function profile() { const name = $("nickname").value.trim() || randomName(); $("nickname").value = name; store.set("name", name); store.set("char", char); return { name, char }; }
const enter = (fn) => act(async () => { status("homeStatus", "Menyambungkan…"); const { code } = await fn(profile()); status("homeStatus", ""); openRoom(code); }, "homeStatus");
const joinCode = (code) => enter((p) => call("joinRoom", { ...p, code }));

function openRoom(code) {
  store.set("room", code);
  room = new Room(code, onRoom, (reason) => { toast(reason); toHome(); }).open();
  loadPhaser().catch(() => {}); // unduh mesin game selagi menunggu di lobby
  keepAwake();
}
function toHome() {
  store.set("room", null); stopRace(); room = null;
  history.replaceState(null, "", location.pathname);
  wake?.release?.().catch(() => {}); wake = null;
  show("home");
}
async function leave() { const r = room; toHome(); await r?.leave(); }
async function keepAwake() { try { wake = await navigator.wakeLock?.request("screen"); } catch { /* tidak wajib */ } }

// ---- Perubahan data room ----
function onRoom(key) {
  if (!room?.data.meta) return;
  const { status: st } = room.data.meta, screen = current();
  $("netWarn").hidden = room.connected;
  if (key === "connected" && !room.connected && screen !== "game") toast("Koneksi terputus. Menyambung ulang…");
  if (st === "waiting") { stopRace(); renderLobby(room, missionBusy); if (screen !== "lobby") show("lobby"); }
  else if (st === "racing" && room.data.race && room.data.live) { if (room.playing) startRace(); else { show("lobby"); renderLobby(room); status("lobbyStatus", "Balapan sedang berlangsung. Kamu ikut ronde berikutnya."); $("startRace").hidden = true; } }
  else if (st === "finished" && room.data.results) {
    if (screen !== "results") { stopRace(); renderResults(room, uid); show("results"); audio.play("finish"); } else if (key === "results") renderResults(room, uid); else updateRematch(room);
  }
}

// ---- Balapan ----
async function startRace() {
  if (race && race.round === room.data.meta.round) return;
  stopRace();
  const mine = (race = { round: room.data.meta.round, seconds: null, missionDone: !!room.data.live.scores[uid].mission }), r = room;
  show("game"); bigText("…");
  const controls = (mine.controls = new Controls($("game"))); controls.setMode(store.get("steer") ?? "stick");
  const hud = new Hud(r);
  try {
    const saved = (await fb.get(r.base(`state/${uid}`))).val();
    if (race !== mine) return;
    const view = await createRace({
      parent: $("stage"), controls, reducedMotion,
      net: { uid, race: r.data.race, initialState: saved, now: serverNow, players: () => r.data.players ?? {}, live: () => r.data.live, online: (id) => r.isOnline(id), canWrite: () => r.connected, writeState: (s) => r.writeState(s), submit: (ev) => r.submit(ev), onStates: (cb) => r.onStates(cb) },
      hooks: { sfx: audio.play, engine: audio.setEngine, pop, hud: (info) => { hud.update(info, uid); tick(mine, r); } },
    });
    if (race !== mine) { view.destroy(); return; }
    mine.view = view; mine.hud = hud;
    audio.startEngine(); audio.startMusic();
  } catch (e) { console.error(e); if (race === mine) { toast("Game gagal dimuat. Muat ulang halaman."); } }
}
function tick(mine, r) {
  const now = serverNow(), { startAt, endAt } = r.data.race ?? {};
  if (!startAt) return;
  const n = now < startAt ? Math.ceil((startAt - now) / 1000) : now < startAt + 900 ? 0 : now >= endAt ? -2 : -1;
  if (n !== mine.seconds) {
    mine.seconds = n;
    if (n > 3) bigText("Siap?", "ready"); else if (n > 0) { bigText(String(n)); audio.play("count"); } else if (n === 0) { bigText("GAS!", "go"); audio.play("go"); }
    else if (n === -2) { bigText("Finish!"); mine.view?.finish(); audio.stopRaceAudio(); audio.play("finish"); } else bigText("");
  }
  if (!mine.missionDone && r.data.live?.scores?.[uid]?.mission) { mine.missionDone = true; pop("MISI SELESAI +50", "mission-done"); audio.play("mission"); }
}
function stopRace() { if (!race) return; race.controls?.destroy(); race.view?.destroy(); race = null; audio.stopRaceAudio(); bigText(""); $("exitDialog").close(); }

// ---- Tombol ----
const SPEAKER = (on) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>${on ? '<path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>' : '<path d="m17 9.5 5 5m0-5-5 5"/>'}</svg>`;
const drawMute = () => { $("mute").innerHTML = SPEAKER(!audio.isMuted()); $("mute").setAttribute("aria-pressed", audio.isMuted()); $("mute").setAttribute("aria-label", audio.isMuted() ? "Nyalakan suara" : "Matikan suara"); };
$("mute").onclick = () => { audio.setMuted(!audio.isMuted()); drawMute(); };
drawMute();
const drawSteer = () => { $("steerMode").textContent = $("game").dataset.steer === "stick" ? "◀▶" : "◉"; };
$("steerMode").onclick = () => { const m = $("game").dataset.steer === "stick" ? "arrows" : "stick"; store.set("steer", m); race?.controls.setMode(m); drawSteer(); };
$("game").dataset.steer = store.get("steer") ?? "stick"; drawSteer();

addEventListener("pointerdown", (e) => {
  audio.unlock();
  if (race?.view) { audio.startEngine(); if (race.seconds !== -2) audio.startMusic(); }
  if (e.pointerType === "touch" && current() === "game" && !document.fullscreenElement) {
    document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).then(() => screen.orientation?.lock?.("landscape")).catch(() => {});
  }
  if (e.target.closest?.(".btn, .char, .round")) audio.play("tap");
}, { capture: true });
addEventListener("keydown", () => audio.unlock());
document.addEventListener("visibilitychange", () => { if (!document.hidden && room) keepAwake(); });

$("nickname").value = store.get("name") ?? randomName();
$("dice").onclick = () => { $("nickname").value = randomName(); };
$("roomCode").oninput = (e) => { e.target.value = [...e.target.value.toUpperCase()].filter((c) => ROOM.CODE_ALPHABET.includes(c)).join(""); };
$("createRoom").onclick = () => enter((p) => call("createRoom", p));
$("homeForm").onsubmit = (e) => { e.preventDefault(); const c = $("roomCode").value; if (c.length !== ROOM.CODE_LENGTH) { status("homeStatus", "Kode room terdiri dari 5 huruf atau angka.", true); $("roomCode").focus(); return; } joinCode(c); };
charPicker($("charList"), $("charStats"), char, (id) => { char = id; });

initLobby({ onTheme: (theme) => act(async () => {
  missionBusy = true; setMissionBusy(true);
  try { const { mission } = await call("generateMission", { code: room.code, theme }); if (mission.source !== "ai") toast("Misi dari koleksi bawaan"); } finally { missionBusy = false; setMissionBusy(false); if (room?.data.meta?.status === "waiting") renderLobby(room); }
}) });
$("leaveLobby").onclick = () => leave();
$("backHome").onclick = () => leave();
$("shareCode").onclick = async () => {
  const url = `${location.origin}${location.pathname}?room=${room.code}`;
  try { if (navigator.share) await navigator.share({ title: "Fantasy Kart", text: `Ayo balapan! Kode room: ${room.code}`, url }); else { await navigator.clipboard.writeText(url); toast("Tautan room disalin"); } } catch (e) { if (e.name !== "AbortError") toast(`Kode room: ${room.code}`); }
};
$("startRace").onclick = () => act(() => call("startRace", { code: room.code }));
$("rematch").onclick = () => act(() => call("rematch", { code: room.code }));
$("changeChar").onclick = () => {
  charPicker($("charList2"), null, room.data.players[uid].char, (id) => { char = id; store.set("char", id); room.setChar(id).catch(() => toast("Belum bisa ganti kart sekarang.")); });
  $("charDialog").showModal();
};
$("exitRace").onclick = () => { $("endForAll").hidden = !room?.isHost; $("exitDialog").showModal(); };
$("exitDialog").onclose = () => { const v = $("exitDialog").returnValue; $("exitDialog").returnValue = ""; if (v === "exit") leave(); if (v === "end") act(() => call("finishRace", { code: room.code })); };

// ---- Mulai ----
drawIsland($("island"));
const invited = new URLSearchParams(location.search).get("room")?.toUpperCase(), last = store.get("room");
if (invited) $("roomCode").value = invited.slice(0, 5);
if (last && (!invited || invited === last)) { // sambung kembali setelah halaman dimuat ulang / browser tertutup
  status("homeStatus", "Menyambung ke room terakhir…");
  call("joinRoom", { name: $("nickname").value, char, code: last }).then(({ code }) => { status("homeStatus", ""); if (!room) openRoom(code); }).catch((e) => { store.set("room", null); status("homeStatus", e instanceof ConfigError ? e.message : ""); });
} else connect().catch((e) => status("homeStatus", explain(e), true));
if (isEmulator) globalThis.__fk = { get room() { return room; }, get race() { return race; }, uid: () => uid, serverNow, fb, get db() { return db; } }; // kait uji, hanya di emulator
