// Pengatur alur platform: beranda -> lobby -> salah satu game -> hasil -> lobby.
import { $, show, toast, busy, friendly } from "./ui/dom.js";
import { characterPicker, markPicked, renderLobby, drawQr } from "./ui/lobby.js";
import { renderResults, renderHostTools, confetti } from "./ui/results.js";
import { openBoard, openProfile } from "./ui/stats.js";
import { drawCovers } from "./ui/covers.js";
import { portrait } from "./game/kart-art.js";
import { connect, uid, serverNow, isEmulator } from "./firebase/client.js";
import { call } from "./backend/index.js";
import { Room } from "./net/room.js";
import { Voice } from "./net/voice.js";
import { tilt } from "./core/tilt.js";
import { prefs } from "./core/prefs.js";
import { steerNow } from "./games/common/race-layout.js";
import { bindSettings } from "./ui/settings.js";
import { KartSession, preload as preloadKart } from "./games/kart/session.js";
import { FaceSession } from "./games/face/session.js";
import { NagaSession } from "./games/naga/session.js";
import { openBank, bankCounts } from "./games/face/bank.js";
import { CHARACTER_IDS, ROOM } from "./shared/config.js";
import { QUALITY } from "./core/performance-manager.js";
import { packAvatar, randomAvatar, savedAvatar, saveAvatar, unpackAvatar } from "./core/avatar.js";
import { show3d, styleRows } from "./ui/avatar-view.js";
import { closeGuide, firstSetup, guideOnce, openGuide } from "./ui/start.js";
import { autoFullscreen, guardTouch } from "./ui/touch-guard.js";
import { RIDES } from "./shared/rides.js";
import { GAMES } from "./shared/games.js";
import { CARDS } from "./shared/catalog.js";
import { drawCatalog } from "./ui/catalog-view.js";
import { bindAccount, loginFromLink, openLogin, openWho } from "./ui/card-view.js";
import { Listing, watchRooms } from "./net/listing.js";
import { drawRooms } from "./ui/open-rooms.js";
import { closeGarage, openGarage } from "./ui/garage.js";
import { LocalRoom } from "./games/rakit/local-room.js";
import { myKit } from "./games/rakit/store.js";
import { medalOf } from "./shared/rakit-mode.js";
import { clockText } from "./shared/naga.js";
import { openTime, startScreenTime, timeStatus, timeText } from "./ui/screentime.js";
import * as acc from "./ui/account.js";
import * as audio from "./audio/audio.js";

const store = {
  get: (k) => { try { return localStorage.getItem(`fk.${k}`); } catch { return null; } },
  set: (k, v) => { try { v === null ? localStorage.removeItem(`fk.${k}`) : localStorage.setItem(`fk.${k}`, v); } catch { /* penyimpanan diblokir */ } },
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const randomName = () => `${pick(["Rubah", "Panda", "Naga", "Tupai", "Elang", "Koala", "Beruang", "Lumba"])} ${pick(["Kilat", "Ceria", "Turbo", "Pelangi", "Bintang", "Roket", "Awan"])}`.slice(0, ROOM.NAME_MAX);
const loadMaze = () => import("./games/maze/session.js"); // Three.js hanya diunduh bila dimainkan

/** Kelima game 3D memakai pola berkas yang sama: preload() dan kelas GameSession. */
const load3d = (game) => import(`./games/${game}/session.js`);
const loadPark = () => import("./games/taman/session.js"); // begitu juga dunia 3D
let solo = null, room = null, session = null, park = null, bank = null, char = store.get("char");
if (!CHARACTER_IDS.includes(char)) char = pick(CHARACTER_IDS);

// ---- Beranda, profil, peringkat -------------------------------------------------
const paintChip = () => { const saved = acc.current(); $("chipFace").src = portrait(char, { head: true, px: 96 }); $("chipName").textContent = `${$("nickname").value.trim() || "Pemain"}${saved ? " ★" : ""}`; };
$("nickname").value = store.get("name") ?? randomName(); store.set("name", $("nickname").value);
$("nickname").oninput = () => { store.set("name", $("nickname").value.trim() || null); paintChip(); };
$("dice").onclick = () => { audio.play("tap"); $("nickname").value = randomName(); store.set("name", $("nickname").value); paintChip(); };
characterPicker($("homeChars"), (id) => { char = id; store.set("char", id); acc.editSoon({ char: id }); markPicked($("homeChars"), id); paintChip(); audio.play("tap"); });
markPicked($("homeChars"), char); paintChip();
$("roomCode").oninput = (e) => { e.target.value = [...e.target.value.toUpperCase()].filter((c) => ROOM.CODE_ALPHABET.includes(c)).join("").slice(0, ROOM.CODE_LENGTH); };
$("roomCode").onkeydown = (e) => { if (e.key === "Enter") $("joinRoom").click(); };
$("roomCode").value = (new URLSearchParams(location.search).get("room") ?? "").toUpperCase().slice(0, ROOM.CODE_LENGTH);
/** Jenis terakhir yang dimainkan dari tiap kartu diingat di HP ini. */
const lastPlay = (card) => { const n = Number(store.get(`jenis.${card}`)); return CARDS[card].play[n] ?? CARDS[card].play[0]; };
drawCatalog($("catalog"), (card, b) => card === "rakit" ? garage() : busy(b, async () => { const p = lastPlay(card); enter((await call("createRoom", { ...profile(), game: p.game, options: p.set, tutup: store.get("tutup") === "1" })).code); }));
document.fonts.ready.then(drawCovers);

/** Akun tersimpan memakai nama, karakter, dan gaya miliknya; tamu memakai yang terakhir dipakai di perangkat ini. */
function useAccount(a) {
  $("nickname").value = a?.name ?? store.get("name") ?? randomName(); $("nickname").readOnly = !!a; $("dice").hidden = !!a; $("nameHint").textContent = a ? "Nama tersimpan. Ubah lewat tombol Ganti nama." : "Jangan pakai nama lengkap. Nama ini terlihat di peringkat.";
  if (a) { char = a.char; store.set("char", char); markPicked($("homeChars"), char); saveAvatar(unpackAvatar(a.look)); paintMyLook(); } paintChip(); if (document.body.dataset.screen === "profile") openProfile();
}
acc.listeners.add(useAccount);

const PAGES = { home: () => {}, ranks: () => openBoard(), profile: () => { paintMyLook(); openProfile(); } };
function go(page) { show(page); rooms(page === "home"); PAGES[page](); for (const b of document.querySelectorAll("#nav [data-go]")) b.setAttribute("aria-current", b.dataset.go === page ? "page" : "false"); }
for (const b of document.querySelectorAll("[data-go]")) b.onclick = () => { audio.play("tap"); go(b.dataset.go); };
$("chipFace").closest("button").onclick = () => { audio.play("tap"); if (acc.accounts().length) openWho(); else go("profile"); };
window.addEventListener("hashchange", () => { if (/k=/.test(location.hash)) location.reload(); });

const profile = () => { const name = $("nickname").value.trim() || ($("nickname").value = randomName()); const a = acc.current(); if (!a) store.set("name", name); return { name, char, look: packAvatar(savedAvatar()), pid: a?.pid }; };
const joinCode = (code, b) => busy(b, async () => enter((await call("joinRoom", { ...profile(), code })).code));
/** Daftar room hanya dipantau selama beranda terbuka. */
let unwatch = null; const rooms = (on) => { unwatch?.(); unwatch = on ? watchRooms((list) => drawRooms(list, joinCode)) : null; };
$("closeRoom").onclick = (e) => busy(e.currentTarget, async () => { const tutup = !room.data.meta.tutup; store.set("tutup", tutup ? "1" : null); await call("setClosed", { code: room.code, tutup }); toast(tutup ? "Room tidak lagi terlihat di beranda." : "Room terlihat di beranda, jadi teman bisa langsung bergabung."); });
$("joinRoom").onclick = (e) => busy(e.currentTarget, async () => {
  const code = $("roomCode").value;
  if (code.length !== ROOM.CODE_LENGTH) return toast(`Kode room terdiri dari ${ROOM.CODE_LENGTH} huruf/angka.`);
  enter((await call("joinRoom", { ...profile(), code })).code);
});

// ---- Balap Mobil Rakitan: bengkel dan balapan di HP sendiri ----------------------
function garage() { audio.play("tap"); rooms(false); endSolo(); load3d("rakit").then((m) => m.preload()).catch(() => {}); openGarage({ onBack: () => { closeGarage(); go("home"); }, onLocal: startSolo, onRoom: (options) => busy(document.querySelector("#kitModes [data-mode=bareng]"), async () => { const code = (await call("createRoom", { ...profile(), game: "rakit", options, tutup: store.get("tutup") === "1" })).code; closeGarage(); show("home"); enter(code); }) }); guideOnce(store, "rakit", {}); }
function startSolo(plan) { const { name, char: face, look } = profile(); closeGarage(); closeGuide(); solo = new LocalRoom({ plan, me: { name, char: face, look }, kit: myKit(), now: serverNow, onFinish: soloDone }); playSolo(); navigator.wakeLock?.request("screen").catch(() => {}); }
async function playSolo() { endGame(); document.body.classList.add("solo"); await lazy(solo.round, () => load3d("rakit"), "GameSession", () => solo); }
/** Hasil balapan lokal: medali dan waktu terbaik, tanpa poin peringkat. */
function soloDone(r) {
  const { plan, best, data } = r, me = data.results.find((x) => x.uid === r.me), medal = me?.ms && plan.mode === "solo" ? medalOf(plan.options, me.ms) : null, ghost = data.results.find((x) => x.uid === "ghost");
  r.title = !me?.ms ? "Waktu habis" : ghost ? (me.rank === 1 ? "Bayangannya kalah!" : "Bayangannya menang") : medal ? `${medal[1]} Medali ${medal[0]}!` : plan.mode === "solo" ? "Selesai!" : me.rank === 1 ? "Kamu juaranya!" : `Kamu ke-${me.rank}`;
  r.note = !me?.ms ? "Coba lagi, pasti bisa." : best?.record ? (best.old ? `Rekor baru! ${((best.old.ms - me.ms) / 1000).toFixed(2).replace(".", ",")} detik lebih cepat.` : "Waktu terbaik pertamamu tersimpan di HP ini.") : best?.old ? `Waktu terbaikmu ${clockText(best.old.ms, true)}.` : ""; delete r.best;
  endGame(); renderResults(r, r.me); show("results"); confetti($("confetti")); audio.play("mission");
}
function endSolo() { if (!solo) return; solo.destroy(); solo = null; document.body.classList.remove("solo"); endGame(); $("backHome").textContent = "Beranda"; }
$("kitOpen").onclick = () => openGarage({ onDone: () => { closeGarage(); lobby(true); } }, { inRoom: true });

// ---- Taman 3D -----------------------------------------------------------------
async function openPark() {
  closePark(); show("world3d"); $("w3Load").hidden = false; const { ParkSession } = await loadPark(); park = new ParkSession(); await park.open();
}
function closePark() { park?.destroy(); park = null; }
$("openPark").addEventListener("click", () => rooms(false));
$("openPark").onclick = (e) => { audio.play("tap"); busy(e.currentTarget, openPark); };
$("w3Retry").onclick = (e) => busy(e.currentTarget, openPark);
$("w3Back").onclick = () => { closePark(); go("home"); };
$("gfx").replaceChildren(...Object.entries(QUALITY).map(([v, q]) => new Option(q.name, v)));

// ---- Gaya karakter 3D (dipakai semua game 3D) ---------------------------------
function paintLook(avatar) { styleRows($("lookRows"), avatar, setLook); show3d($("lookFace"), packAvatar(avatar)); }
function paintMyLook() { show3d($("editLook").firstElementChild, packAvatar(savedAvatar())); }
function setLook(avatar) { saveAvatar(avatar); acc.editSoon({ look: packAvatar(avatar) }); audio.play("tap"); paintLook(avatar); }
$("editLook").onclick = () => { paintLook(savedAvatar()); $("lookDialog").showModal(); };
$("lookRandom").onclick = () => setLook(randomAvatar());
$("lookDialog").addEventListener("close", paintMyLook);
$("guideBtn").onclick = () => { audio.play("tap"); openGuide(room.game, room.data.options); };
$("guideDialog").addEventListener("close", closeGuide);

// ---- Room --------------------------------------------------------------------
function enter(code) {
  if (!timeStatus().open) { call("leaveRoom", { code }).catch(() => {}); store.set("room", null); return void toast(timeText()); }
  store.set("room", code); document.body.classList.remove("reconnect");
  history.replaceState(null, "", location.pathname);
  room = new Room(code, onRoom, (why) => { exit(); toast(why); });
  rooms(false); listing = new Listing(room); room.open(); voice = new Voice(code, { onChange: paintVoice, onNotice: toast }); paintVoice();
  navigator.wakeLock?.request("screen").catch(() => {});
}
// ---- Setir dengan memiringkan HP ----------------------------------------------
const TILT_TIP = { steer: "Miringkan HP seperti setir.", stick: "Miringkan HP ke arah yang dituju.", fly: "Miringkan HP: kiri-kanan berbelok, tarik ke badan untuk naik.", look: "Putar badan atau HP untuk menoleh." };
function paintTilt() { for (const b of document.querySelectorAll("[data-tilt]")) { b.hidden = !tilt.mode || !tilt.supported; b.classList.toggle("live", tilt.on); b.setAttribute("aria-label", tilt.on ? "Matikan sensor gerak" : "Main dengan memiringkan HP"); b.setAttribute("aria-pressed", String(tilt.on)); } }
tilt.listeners.add(paintTilt); paintTilt();
document.querySelectorAll("[data-tilt]").forEach((b) => (b.onclick = async () => { const on = !tilt.on; if (on) toast(`${TILT_TIP[tilt.mode] ?? ""} Kunci rotasi layar supaya tidak berputar.`); const why = await tilt.toggle(); if (why) toast(why); else if (!on) toast("Sensor gerak dimatikan."); }));

// ---- Obrolan suara ------------------------------------------------------------
let voice = null, listing = null;
function paintVoice() {
  const on = !!voice?.active; for (const b of document.querySelectorAll("[data-mic]")) { b.classList.toggle("live", on && !voice.muted); b.classList.toggle("off", !on || voice.muted); b.setAttribute("aria-label", !on ? "Ikut mengobrol dengan suara" : voice.muted ? "Nyalakan mikrofon" : "Matikan mikrofon sementara"); }
  const n = voice?.count ?? 0; $("voiceBtn").textContent = on ? `🎙️ Keluar obrolan (${n})` : n ? `🎙️ Ikut mengobrol (${n})` : "🎙️ Mengobrol dengan suara"; if (room?.data.meta?.status === "waiting" && document.body.dataset.screen === "lobby") renderLobby(room, act, bank);
}
async function joinVoice() { if (!voice) return; try { await voice.join(); if (voice?.active) toast("Mikrofon menyala. Semua orang di room ini bisa mendengarmu. Suara tidak direkam."); } catch (e) { toast(e.name === "VoiceError" ? e.message : "Obrolan suara belum bisa dibuka."); } }
const micTap = () => { if (!voice) return; if (!voice.active) return joinVoice(); voice.setMuted(!voice.muted); toast(voice.muted ? "Mikrofonmu dimatikan. Kamu tetap bisa mendengar." : "Mikrofonmu menyala lagi."); };
document.querySelectorAll("[data-mic]").forEach((b) => (b.onclick = micTap));
$("voiceBtn").onclick = () => (voice?.active ? voice.leave() : joinVoice());
const act = {
  voice: (id) => (voice?.isTalking(id) ? (voice.isMuted(id) ? "🔇" : "🎙️") : null),
  kick: (id, name) => { $("kickName").textContent = name; $("kickDialog").dataset.id = id; $("kickDialog").showModal(); },
  setRole: (role) => { audio.play("tap"); room.setRole(role).catch(() => toast("Peran belum tersimpan. Pasang aturan database terbaru (README).")); },
  myRide: () => myRide(room.game),
  setRide: (v) => { audio.play("tap"); store.set(`ride.${room.game}`, String(v)); rideSent = ""; sendRide(); renderLobby(room, act, bank); },
  setCard: (card) => { const p = lastPlay(card); return act.setPlay(card, CARDS[card].play.indexOf(p)); },
  setPlay: (card, i) => { const p = CARDS[card].play[i]; store.set(`jenis.${card}`, String(i)); audio.play("tap"); return call("setGame", { code: room.code, game: p.game, options: { ...(p.game === room.game ? room.data.options : {}), ...p.set } }).catch((e) => toast(friendly(e))); },
  setOption: (key, value) => call("setGame", { code: room.code, game: room.game, options: { ...room.data.options, [key]: value } }).catch((e) => { $("options").dataset.sig = ""; toast(friendly(e)); }),
};
$("kickDialog").addEventListener("close", () => { if ($("kickDialog").returnValue === "yes") call("kickPlayer", { code: room.code, player: $("kickDialog").dataset.id }).catch((e) => toast(friendly(e))); $("kickDialog").returnValue = ""; });

async function refreshBank() { bank = await bankCounts().catch(() => null); if (room?.data.meta?.status === "waiting") renderLobby(room, act, bank); }
let lastGame = null, rideSent = "";
const myRide = (game) => { const n = Number(store.get(`ride.${game}`)); return String(Number.isInteger(n) && n >= 0 && n < RIDES[game].items.length ? n : 0); };
/** Kendaraan terakhir di HP ini dipasang otomatis; pemain hanya memilih lagi bila ingin ganti. */
function sendRide() {
  if (!RIDES[room.game]) return; const v = myRide(room.game), key = `${room.code}|${room.game}|${v}`, me = room.data.players[uid];
  if (me.ride === v || rideSent === key) return; rideSent = key; room.setRide(v).catch(() => { /* aturan database lama: kendaraan bawaan dipakai */ });
}
function lobby(force) {
  if (force || !["lobby", "bank", "garage"].includes(document.body.dataset.screen)) show("lobby");
  renderLobby(room, act, bank); sendRide();
  if (document.body.dataset.screen === "lobby") guideOnce(store, room.game, room.data.options);
  if (lastGame !== `${room.game}${room.isHost}`) { // siapkan game yang dipilih selagi menunggu
    lastGame = `${room.game}${room.isHost}`;
    if (room.game === "kart") preloadKart().catch(() => {}); else if (room.game === "maze") loadMaze().catch(() => {}); else if (GAMES[room.game].d3) load3d(room.game).then((m) => m.preload()).catch(() => {}); else if (room.game === "face" && room.isHost) refreshBank();
  }
}
function onRoom(key) {
  if (key === "connected") return $("offline").classList.toggle("on", !room.connected);
  listing?.update(); const { meta, results } = room.data; if (key === "players" || !voice?.members) voice?.setMembers(Object.keys(room.data.players));
  if (meta.status === "waiting") {
    endGame(); lobby();
  } else if (meta.status === "racing" && room.data.live && (room.data.race || room.data.face || room.data.live.naga)) {
    if (!room.playing) { lobby(); $("lobbyHint").textContent = "Permainan sedang berlangsung. Kamu ikut ronde berikutnya!"; return; }
    if (session?.round !== meta.round) beginGame(); else session.update?.(key);
  } else if (meta.status === "finished" && results) {
    if (document.body.dataset.screen !== "results") { endGame(); call("recordResult", { code: room.code, ...acc.recordAs() }).catch((e) => console.warn("profil", e.message)); renderResults(room, uid); show("results"); confetti($("confetti")); audio.play("mission"); } else if (key === "runs" || key === "session") renderResults(room, uid, true); else renderHostTools(room); // dua data itu bisa tiba setelah layar hasil tampil
  }
}
async function beginGame() {
  endGame(); closeGuide(); closeGarage();
  const game = room.game, round = room.data.meta.round;
  if (game === "kart") session = new KartSession(room);
  else if (game === "face") session = new FaceSession(room);
  else if (game === "naga") session = new NagaSession(room);
  else if (GAMES[game].d3) await lazy(round, () => load3d(game), "GameSession");
  else await lazy(round, loadMaze, "MazeSession");
}
/** Game berat dimuat saat diperlukan; dibatalkan bila pemain sudah keluar. */
async function lazy(round, load, name, from = () => room) {
  const hold = (session = { round, destroy() {} });
  try { const m = await load(); if (session === hold && from()) session = new m[name](from()); } catch (e) { console.error(e); toast("Game belum termuat. Muat ulang halaman ya."); }
}
function endGame() { const s = session; session = null; s?.destroy(); }
function exit() { endGame(); closeGarage(); voice?.destroy(); voice = null; listing?.destroy(); listing = null; room = null; lastGame = null; bank = null; store.set("room", null); $("offline").classList.remove("on"); for (const d of document.querySelectorAll("dialog[open]")) d.close(); go("home"); }
async function leave() { const r = room; exit(); await r?.leave(); }

$("leaveLobby").onclick = leave;
$("backHome").onclick = () => (solo ? garage() : leave());
const askExit = () => { $("exitEnd").hidden = !room?.isHost || !!solo; $("exitDialog").showModal(); };
for (const b of document.querySelectorAll("[data-exit]")) b.onclick = askExit;
{ // Naga Kecil: tombol keluar harus ditahan supaya tidak terpencet anak kecil
  const b = $("nagaExit"); let t = null, held = false;
  const stop = () => { clearTimeout(t); t = null; b.classList.remove("hold"); };
  b.onpointerdown = () => { held = false; b.classList.add("hold"); t = setTimeout(() => { held = true; stop(); askExit(); }, 900); };
  b.onpointerup = b.onpointerleave = b.onpointercancel = stop;
  b.onclick = (e) => { if (e.detail === 0) askExit(); else if (!held) toast("Tahan tombolnya untuk keluar."); };
  b.oncontextmenu = (e) => e.preventDefault();
}
$("exitDialog").addEventListener("close", () => {
  if ($("exitDialog").returnValue === "leave") solo ? garage() : leave();
  if ($("exitDialog").returnValue === "end") call("finishRace", { code: room.code }).catch((e) => toast(friendly(e)));
  $("exitDialog").returnValue = "";
});
const inviteUrl = () => `${location.origin}${location.pathname}?room=${room.code}`;
$("shareCode").onclick = () => { drawQr($("qr"), inviteUrl()); $("qrCode").textContent = room.code; $("shareDialog").showModal(); };
$("shareLink").onclick = async () => {
  const text = `Ayo main bareng! Kode room: ${room.code}`;
  try { if (navigator.share) return await navigator.share({ title: "Family Game Hub", text, url: inviteUrl() }); await navigator.clipboard.writeText(`${text}\n${inviteUrl()}`); toast("Undangan disalin!"); } catch (e) { if (e.name !== "AbortError") toast(`Kode room: ${room.code}`); }
};
$("newMission").onclick = (e) => busy(e.currentTarget, () => call("newMission", { code: room.code }));
$("readyBtn").onclick = () => room.setReady(!room.roster().find((p) => p.me)?.ready).catch(() => toast("Belum terkirim. Coba lagi."));
$("openBank").onclick = () => openBank(() => { show("lobby"); refreshBank(); });
let armed = 0;
$("startRace").onclick = (e) => {
  const waiting = renderLobby(room, act, bank);
  if (waiting && Date.now() - armed > 4000) { armed = Date.now(); return toast(`${waiting} pemain belum siap. Tekan sekali lagi untuk tetap mulai.`); }
  armed = 0;
  busy(e.currentTarget, () => call("startRace", { code: room.code })).then(() => room?.data.meta?.status === "waiting" && renderLobby(room, act, bank));
};
$("rematch").onclick = (e) => solo ? (solo.start(), playSolo()) : busy(e.currentTarget, () => call("rematch", { code: room.code }));

// ---- Pengaturan, layar, dan pemulihan ----------------------------------------
const paintMute = () => document.querySelectorAll("[data-mute]").forEach((b) => { b.textContent = audio.isMuted() ? "🔇" : "🔊"; b.setAttribute("aria-label", audio.isMuted() ? "Nyalakan suara" : "Matikan suara"); });
document.querySelectorAll("[data-mute]").forEach((b) => (b.onclick = () => { audio.setMuted(!audio.isMuted()); paintMute(); }));
paintMute();
const paintSteer = () => { const how = steerNow(), d = $("controls").dataset; d.setir = how; d.gas = prefs.gas; d.steer = how === "kiri" && store.get("steer") === "stick" ? "stick" : "buttons"; $("steerMode").hidden = how !== "kiri"; }; paintSteer(); tilt.listeners.add(paintSteer); prefs.listeners.add(paintSteer); bindSettings({ audio, paintMute });
$("steerMode").onclick = () => { const m = $("controls").dataset.steer === "stick" ? "buttons" : "stick"; store.set("steer", m); session?.controls ? session.controls.setMode(m) : ($("controls").dataset.steer = m); };

guardTouch();
document.addEventListener("pointerdown", () => { audio.unlock(); }, { capture: true });
// Layar penuh diminta saat jari diangkat: bila diminta selagi menekan, sebagian HP membatalkan tekanan pada tombol gas.
document.addEventListener("pointerup", (e) => {
  audio.unlock(); session?.resumeAudio?.(); park?.resumeAudio();
  // Layar penuh + kunci landscape (Android). iPhone tidak mendukungnya; di sana tampil layar "putar HP".
  if (["game", "maze", "race3d"].includes(document.body.dataset.screen) && e.isPrimary && autoFullscreen()) document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).then(() => screen.orientation?.lock?.("landscape")).catch(() => {});
}, { capture: true });
document.addEventListener("visibilitychange", () => { if (!document.hidden && room) navigator.wakeLock?.request("screen").catch(() => {}); });

// ---- Screentime: hanya layar bermain yang dihitung; saat waktunya habis, pemain keluar dari permainannya.
const PLAYING = ["game", "maze", "face", "naga", "race3d", "world3d", "garage"];
$("openTime").onclick = () => { audio.play("tap"); $("settings").close(); openTime(); };
/** Balapan yang melaju sendiri (gas otomatis atau bantuan penuh): anak boleh jadi hanya menonton tanpa menekan apa pun. */
const SELF = ["kart", "moto", "superkart", "trail", "traffic", "rakit"];
function watching() { const game = (room ?? solo)?.game; if (!SELF.includes(game)) return false; if (game === "kart") { const s = session?.game?.scene, me = s?.me; return prefs.gas === "auto" && !!me && !s.finished && Math.abs(me.speed) > 5; } const s = session?.scene; return !!s?.running && !s.finished && Math.abs(s.b?.v ?? 0) > 1 && (prefs.gas === "auto" || s.assist === "penuh"); }
startScreenTime({ watching, counts: () => PLAYING.includes(document.body.dataset.screen), onLock: () => { if (room) leave(); else if (document.body.dataset.screen !== "home" && PLAYING.includes(document.body.dataset.screen)) { closePark(); if (solo) endSolo(); closeGarage(); go("home"); } } });

async function boot() {
  // Tautan Kunci Akun: kuncinya langsung dihapus dari alamat supaya tidak ikut tersalin atau tersimpan di riwayat.
  const card = /k=/.test(location.hash) ? location.hash : null; if (card) history.replaceState(null, "", location.pathname + location.search);
  const toProfile = location.hash === "#profil"; if (toProfile) history.replaceState(null, "", location.pathname);
  bindAccount({ profile }); useAccount(acc.current()); go(toProfile ? "profile" : "home");
  if (card) { try { if (await loginFromLink(card)) store.set("setup", "1"); } catch (e) { toast(friendly(e)); } }
  const setup = firstSetup({ store, getChar: () => char, setChar: (id) => { char = id; store.set("char", id); markPicked($("homeChars"), id); }, randomName, login: openLogin }).then((name) => { if (name && !acc.current()) { $("nickname").value = name; store.set("name", name); } paintChip(); return !!name; });
  const saved = store.get("room");
  const locked = !timeStatus().open; if (locked) store.set("room", null); if (saved && !locked && !$("roomCode").value) document.body.classList.add("reconnect");
  try {
    await connect();
    $("homeStatus").textContent = isEmulator ? "Mode emulator lokal" : "";
    // Halaman termuat ulang atau sinyal putus: masuk lagi ke room yang sama.
    if (saved && !locked && !$("roomCode").value) { try { enter((await call("joinRoom", { ...profile(), code: saved })).code); } catch { store.set("room", null); } }
    acc.refresh().then((r) => r === "mati" && toast("Kartu akunmu sudah diganti. Masuk lagi dengan kartu yang baru."), () => { /* sinyal lemah atau aturan lama: akun tetap dipakai */ });
  } catch (e) { $("homeStatus").textContent = friendly(e); $("homeStatus").classList.add("warn"); }
  document.body.classList.remove("reconnect");
  // Datang lewat tautan atau QR undangan: setelah nama dan karakter siap, langsung masuk ke room.
  if ((await setup) && $("roomCode").value.length === ROOM.CODE_LENGTH && !room && timeStatus().open) $("joinRoom").click();
}
boot();
if (isEmulator) window.__fk = { get room() { return room ?? solo; }, get race() { return session; }, acc, get park() { return park; }, serverNow }; // hanya untuk uji otomatis
