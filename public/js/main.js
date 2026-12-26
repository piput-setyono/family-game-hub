// Pengatur alur: beranda -> lobby -> balapan -> hasil -> main lagi.
import { $, show, toast, busy, friendly } from "./ui/dom.js";
import { characterPicker, markPicked, renderLobby } from "./ui/lobby.js";
import { Hud, banner } from "./ui/hud.js";
import { renderResults, renderHostTools, confetti } from "./ui/results.js";
import { connect, call, uid, serverNow, isEmulator } from "./firebase/client.js";
import { Room } from "./net/room.js";
import { StateSender, EventQueue } from "./net/sync.js";
import { Controls } from "./game/controls.js";
import { createRace } from "./game/race-scene.js";
import { paintIsland } from "./game/world-art.js";
import { CHARACTER_IDS, ROOM } from "./shared/config.js";
import * as audio from "./audio/audio.js";

const store = {
  get: (k) => { try { return localStorage.getItem(`fk.${k}`); } catch { return null; } },
  set: (k, v) => { try { v === null ? localStorage.removeItem(`fk.${k}`) : localStorage.setItem(`fk.${k}`, v); } catch { /* penyimpanan diblokir */ } },
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const randomName = () => `${pick(["Rubah", "Panda", "Naga", "Tupai", "Elang", "Koala", "Beruang", "Lumba"])} ${pick(["Kilat", "Ceria", "Turbo", "Pelangi", "Bintang", "Roket", "Awan"])}`.slice(0, ROOM.NAME_MAX);

let room = null, race = null, char = store.get("char");
if (!CHARACTER_IDS.includes(char)) char = pick(CHARACTER_IDS);

// ---- Beranda ---------------------------------------------------------------
$("nickname").value = store.get("name") ?? randomName();
$("dice").onclick = () => { audio.play("tap"); $("nickname").value = randomName(); };
characterPicker($("homeChars"), (id) => { char = id; store.set("char", id); markPicked($("homeChars"), id); audio.play("tap"); });
markPicked($("homeChars"), char);
characterPicker($("lobbyChars"), (id) => { char = id; store.set("char", id); audio.play("tap"); room?.setChar(id).catch(() => toast("Belum bisa ganti karakter.")); });
$("roomCode").oninput = (e) => { e.target.value = [...e.target.value.toUpperCase()].filter((c) => ROOM.CODE_ALPHABET.includes(c)).join("").slice(0, ROOM.CODE_LENGTH); };
$("roomCode").onkeydown = (e) => { if (e.key === "Enter") $("joinRoom").click(); };
$("roomCode").value = (new URLSearchParams(location.search).get("room") ?? "").toUpperCase().slice(0, ROOM.CODE_LENGTH);
$("island").getContext("2d").drawImage(paintIsland(0.4), 0, 0);

const profile = () => { const name = $("nickname").value.trim() || ($("nickname").value = randomName()); store.set("name", name); return { name, char }; };
$("createRoom").onclick = (e) => busy(e.currentTarget, async () => {
  enter((await call("createRoom", profile())).code);
  call("generateMission", { code: room.code, theme: $("theme").value }).catch(() => { /* misi cadangan tetap dipakai */ });
});
$("joinRoom").onclick = (e) => busy(e.currentTarget, async () => {
  const code = $("roomCode").value;
  if (code.length !== ROOM.CODE_LENGTH) return toast(`Kode room terdiri dari ${ROOM.CODE_LENGTH} huruf/angka.`);
  enter((await call("joinRoom", { ...profile(), code })).code);
});

// ---- Room ------------------------------------------------------------------
function enter(code) {
  store.set("room", code); document.body.classList.remove("reconnect");
  history.replaceState(null, "", location.pathname);
  room = new Room(code, onRoom, (why) => { exit(); toast(why); });
  room.open();
  loadPhaser().catch(() => {});
  navigator.wakeLock?.request("screen").catch(() => {});
}
function onRoom(key) {
  if (key === "connected") return $("offline").classList.toggle("on", !room.connected);
  const { meta, results } = room.data;
  if (meta.status === "waiting") {
    if (document.body.dataset.screen !== "lobby") { endRace(); show("lobby"); }
    renderLobby(room);
  } else if (meta.status === "racing" && room.data.race && room.data.live) {
    if (!room.playing) { show("lobby"); renderLobby(room); $("lobbyHint").textContent = "Balapan sedang berlangsung. Kamu ikut ronde berikutnya!"; return; }
    if (race?.round !== meta.round) beginRace(); else race.hud?.render();
  } else if (meta.status === "finished" && results) {
    if (document.body.dataset.screen !== "results") finishScreen(); else renderHostTools(room);
  }
}
function exit() { endRace(); room = null; store.set("room", null); $("offline").classList.remove("on"); show("home"); }
async function leave() { const r = room; exit(); await r?.leave(); }

$("leaveLobby").onclick = leave;
$("backHome").onclick = leave;
$("exitRace").onclick = () => $("exitDialog").showModal();
$("exitDialog").addEventListener("close", () => {
  if ($("exitDialog").returnValue === "leave") leave();
  if ($("exitDialog").returnValue === "end") call("finishRace", { code: room.code }).catch((e) => toast(friendly(e)));
  $("exitDialog").returnValue = "";
});
$("shareCode").onclick = async () => {
  const url = `${location.origin}${location.pathname}?room=${room.code}`, text = `Ayo balapan Fantasy Kart! Kode room: ${room.code}`;
  try { if (navigator.share) return await navigator.share({ title: "Fantasy Kart", text, url }); await navigator.clipboard.writeText(`${text}\n${url}`); toast("Undangan disalin!"); } catch (e) { if (e.name !== "AbortError") toast(`Kode room: ${room.code}`); }
};
$("newMission").onclick = (e) => busy(e.currentTarget, async () => { const { mission } = await call("generateMission", { code: room.code, theme: $("theme").value }); toast(mission.source === "ai" ? "Misi baru dari AI siap!" : "Misi baru siap!"); });
$("startRace").onclick = (e) => busy(e.currentTarget, () => call("startRace", { code: room.code })).then(() => room && room.data.meta?.status === "waiting" && renderLobby(room));
$("rematch").onclick = (e) => busy(e.currentTarget, () => call("rematch", { code: room.code }));

// ---- Balapan ---------------------------------------------------------------
let phaser = null;
const loadPhaser = () => (phaser ??= new Promise((ok, no) => {
  const s = document.createElement("script"); s.src = "./vendor/phaser.min.js"; s.onload = ok; s.onerror = () => { phaser = null; s.remove(); no(new Error("Phaser gagal dimuat")); }; document.head.append(s);
}));

async function beginRace() {
  endRace();
  const r = (race = { round: room.data.meta.round, room });
  show("game"); banner("Bersiap…", "small"); $("exitEnd").hidden = !room.isHost;
  try { await Promise.all([loadPhaser(), document.fonts.ready]); } catch { toast("Game belum termuat. Muat ulang halaman ya."); return; }
  if (race !== r || !room) return; // sudah keluar selagi memuat
  const saved = await readMyState();
  if (race !== r || !room) return;
  const data = room.data;
  r.controls = new Controls($("controls")); r.controls.setMode($("controls").dataset.steer);
  r.queue = new EventQueue((ev) => r.room.submit(ev), (_, res) => { r.game?.scene.settle(res); r.hud?.render(); });
  r.game = createRace($("canvas"), {
    room, uid, serverNow, controls: r.controls, queue: r.queue, resume: serverNow() > data.race.startAt + 1500 ? saved : null,
    sender: (r.sender = new StateSender((s) => r.room.writeState(s))),
    onReady: () => { r.hud = new Hud(room, uid, r.game.scene); r.hud.onMission = () => { audio.play("mission"); flash("Misi selesai!"); }; r.hud.render(); },
    onPending: () => r.hud?.render(), onLap: () => flash("Putaran selesai! +50"),
    onBoost: () => { $("game").classList.remove("whoosh"); void $("game").offsetWidth; $("game").classList.add("whoosh"); },
    onFrame: (me, remotes) => { if (race === r) frame(r, me, remotes); },
    onTimeUp: () => { audio.play("finish"); audio.stopRaceAudio(); banner("FINISH!", "finish"); },
  });
  audio.startEngine(); audio.startMusic();
}
async function readMyState() {
  return new Promise((ok) => { let off = null, done = false; const end = (v) => { if (done) return; done = true; queueMicrotask(() => off?.()); ok(v); }; off = room.onStates((s) => end(s[uid] ?? null)); setTimeout(end, 2500, null); });
}
let flashTimer;
function flash(text) { banner(text, "small pop-in"); clearTimeout(flashTimer); flashTimer = setTimeout(() => { if (race && serverNow() < (room?.data.race?.endAt ?? 0)) banner(""); }, 1500); }

function frame(r, me, remotes) {
  if (!r.hud || !room?.data.race) return;
  const now = serverNow(), t = room.data.race, wait = Math.ceil((t.startAt - now) / 1000);
  if (now < t.startAt) { if (wait !== r.wait) { r.wait = wait; if (wait <= 3) { banner(String(wait), "count"); audio.play("count"); } } }
  else if (r.wait !== 0) { const fresh = now - t.startAt < 1500; r.wait = 0; if (fresh) { banner("GO!", "count go"); audio.play("go"); clearTimeout(flashTimer); flashTimer = setTimeout(() => banner(""), 900); } else banner(""); }
  const sec = r.hud.tick(now, t);
  if (sec !== null && sec > 0 && sec <= 5 && now > t.startAt) audio.play("count");
  r.hud.drawMap(me, remotes);
  r.queue.tick(now, now >= t.endAt);
}
function endRace() {
  if (!race) return;
  const r = race; race = null; clearTimeout(flashTimer); audio.stopRaceAudio(); banner("");
  r.game?.scene.stop(); r.controls?.destroy(); r.game?.destroy();
  if ($("exitDialog").open) $("exitDialog").close();
}
function finishScreen() {
  endRace(); renderResults(room, uid); show("results"); confetti($("confetti")); audio.play("mission");
}

// ---- Pengaturan, layar, dan pemulihan ----------------------------------------
const paintMute = () => document.querySelectorAll("[data-mute]").forEach((b) => { b.textContent = audio.isMuted() ? "🔇" : "🔊"; b.setAttribute("aria-label", audio.isMuted() ? "Nyalakan suara" : "Matikan suara"); });
document.querySelectorAll("[data-mute]").forEach((b) => (b.onclick = () => { audio.setMuted(!audio.isMuted()); paintMute(); }));
paintMute();
const steer = store.get("steer") === "buttons" ? "buttons" : "stick";
$("controls").dataset.steer = steer;
$("steerMode").onclick = () => { const m = $("controls").dataset.steer === "stick" ? "buttons" : "stick"; store.set("steer", m); race?.controls ? race.controls.setMode(m) : ($("controls").dataset.steer = m); };

document.addEventListener("pointerdown", () => {
  audio.unlock();
  if (race?.controls) { audio.startEngine(); audio.startMusic(); }
  // Layar penuh + kunci landscape (Android). iPhone tidak mendukungnya; di sana tampil layar "putar HP".
  if (race && matchMedia("(pointer: coarse)").matches && !document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).then(() => screen.orientation?.lock?.("landscape")).catch(() => {});
}, { capture: true });
document.addEventListener("visibilitychange", () => { if (!document.hidden && room) navigator.wakeLock?.request("screen").catch(() => {}); });

async function boot() {
  show("home");
  const saved = store.get("room");
  if (saved && !$("roomCode").value) document.body.classList.add("reconnect");
  try {
    await connect();
    $("homeStatus").textContent = isEmulator ? "Mode emulator lokal" : "";
    // Halaman termuat ulang atau sinyal putus: masuk lagi ke room yang sama.
    if (saved && !$("roomCode").value) { try { enter((await call("joinRoom", { ...profile(), code: saved })).code); } catch { store.set("room", null); } }
  } catch (e) { $("homeStatus").textContent = friendly(e); $("homeStatus").classList.add("warn"); }
  document.body.classList.remove("reconnect");
}
boot();
if (isEmulator) window.__fk = { get room() { return room; }, get race() { return race; } }; // hanya untuk uji otomatis
