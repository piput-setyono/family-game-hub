// Tameria: Forest Companions: memuat simpanan dan pulau pribadi, lalu menghubungkan adegan, aturan, dan antarmuka.
import { $, toast } from "../../js/ui/dom.js";
import { autoFullscreen, guardTouch } from "../../js/ui/touch-guard.js";
import { startScreenTime } from "../../js/ui/screentime.js";
import { Engine3D } from "../../js/core/engine3d.js";
import { QUALITY } from "../../js/core/performance-manager.js";
import { tilt } from "../../js/core/tilt.js";
import * as audio from "../../js/audio/audio.js";
audio.register("gosok", ({ noise }) => noise(0.11, 2600, 1500, 0.13));
audio.register("siul", ({ tone }) => tone(1100, { type: "sine", dur: 0.36, to: 1950, vol: 0.24 }));
audio.register("bilas", ({ noise }) => noise(0.2, 900, 2400, 0.15));
import { AREAS } from "./data/island.js";
import { IslandScene, VIEWS } from "./scenes/island.js";
import { SaveStore } from "./net/save-store.js";
import { BattleScene } from "./scenes/battle.js";
import { ForestScene } from "./scenes/forest.js";
import { BUBBLE, START as WOODS, WILD_HARD } from "./data/forest.js";
import { SONGS } from "./data/songs.js";
import { GUARD, ZONES } from "./data/zones.js";
import { foeGone, foesNow, goodsNow, takeGoods, zoneOpen } from "./systems/zones.js";
import { SPECIES } from "./data/species.js";
import { addItem, catchChance, freeSlot, itemOf, keep, release } from "./systems/forest.js";
import { DOCK } from "./data/island.js";
import { eggLeft, eggOf, hatch, lay, mendEgg, whyNot } from "./systems/breed.js";
import { BREED_TIME, HATCH_TAPS } from "./data/breed.js";
import { clockNow, serverTime } from "./net/clock.js";
import { openBorn, openBreed } from "./ui/breed-ui.js";
import { evolve, fuse, nextStage, unfuse, repick } from "./systems/growth.js";
import { modelOf } from "./entities/monster-view.js";
import { openEvo, openFusion, openGrown } from "./ui/growth-ui.js";
import { hardFor, reward, supportsOf, toggleSupport, upgrade, wildFoe } from "./systems/reward.js";
import { endFight, openDuel, openResult, paintCatch, paintFight, startFight } from "./ui/battle-ui.js";
import { newId, addExp, newMonster } from "./systems/monster.js";
import { startSave } from "./systems/save.js";
import { bloodFor, care, careNow, wound, expBonus, fruitsNow, pickFruit, tire, wants } from "./systems/care.js";
import { BLOOD, FOODS, FOOD_MAX, NEEDS } from "./data/care.js";
import { serverNow } from "../../js/firebase/client.js";
import { SKILLS } from "./data/skills.js";
import { MAIN_IDS } from "./data/species.js";
import { TOILET } from "./data/island.js";
import { DUMMY } from "./data/island.js";
import { paintMap, askSave, askYes, openCard, paintArea, paintBath, paintChip, paintNeeds, paintStatus, paintTraining, pickMain, pop } from "./ui/panels.js";
import { Feelings } from "./feelings.js";
import { feelOf, addPoop, ate, cheered, did, heartLevel, moodFactor, worked } from "./systems/mood.js";
import { CURE, LOAD } from "./data/mood.js";
import { matchup, shownLevel } from "./systems/monster.js";
import { Dreams, openGuide } from "./dream.js";
import { FpsLog } from "./fps-log.js";
import { Social } from "./social.js";

// Alamat situs dipakai bersama Family Game Hub, jadi kunci simpanan game ini selalu berawalan "mp.".
const store = { get: (k) => { try { return localStorage.getItem(`mp.${k}`); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(`mp.${k}`, v); } catch { /* penyimpanan diblokir */ } } };
let engine = null, scene = null, battle = null, saves = null, opening = 0; const log = new FpsLog();

const feel = new Feelings({ scene: () => scene, saves: () => saves, battle: () => battle, change: (s, soon) => change(s, soon), area: () => area(), pop: (...a) => pop(...a), play: (n) => engine?.audio.play(n), first: (go) => dreams.offer("rasa", go) }); setInterval(() => { if (!dreams.on) feel.tick(); }, 1000);
/** Mimpi menukar `saves` dengan salinan sementara; markah "sudah ditawarkan" selalu ditulis ke simpanan asli. */
const dreams = new Dreams({ saves: () => saves, use: (s) => { saves = s; feel.wish = null; told = false; }, scene: () => scene, battle: () => battle, save: (s) => change(s), ask: askYes, mark: (bit) => { const s = saves.data; if (bit && !((s.prog.dream ?? 0) & bit)) saves.save({ ...s, prog: { ...s.prog, dream: (s.prog.dream ?? 0) | bit } }); },
  home: (start) => home(true, start), where: () => (scene && !scene.wild ? { x: scene.b.x, z: scene.b.z, a: scene.b.a } : null), breed: () => breed(), evo: () => evoPanel(), fusion: () => fusePanel(),
  fight: (kind) => { zone = "hutan"; if (kind === "hutan") hunt = { w: { i: 0, m: { ...newMonster("volt_chick", { level: saves.data.main.lv > 20 ? 20 : saves.data.main.lv }), st: undefined }, freed: -1 }, food: 0, fails: 0, at: WOODS }; return fight(kind); } });
/** Bermain bersama. Adegan yang sama dipakai; pemain lain ditambahkan di atasnya. */
const social = new Social({ scene: () => scene, battle: () => battle, saves: () => saves, change: (s, soon) => change(s, soon), dreaming: () => dreams.on, ask: askYes, pop: (...a) => pop(...a), play: (n) => engine?.audio.play(n), refresh: () => area(), explore: (at, id) => explore(at, id), map: () => openMap(true), home: (at) => home(!at, at ?? null), busy: () => !!battle || !scene || !!scene.posing || !!scene.atNest || !!scene.care?.kind || !!scene.training || !!document.querySelector("dialog[open]"),
  start: (Scene, o, text) => place(Scene, o, text), setBattle: (b) => { battle = b; }, hide: () => endFight(), show: (ev) => fought(ev, "tanding"), arena: (Scene, o, text) => arena(Scene, o, text), countdown: (ms) => count(ms) });
/** Setiap perubahan simpanan lewat sini: ditulis ke HP, dikirim ke akun, lalu tampilannya diperbarui. */
function change(next, soon) { const s = saves.save(next, soon); if (!saves.kept) toast("Penyimpanan HP penuh atau diblokir. Progres bisa hilang."); show(s); return s; }
let hinted = -1; // tahap evolusi yang sudah diberitahukan
function hint(s) { const n = nextStage(s); $("mon").classList.toggle("siap", !!n?.ready); if (n?.ready && !dreams.on && hinted !== n.stage) { hinted = n.stage; setTimeout(() => toast(`${s.main.name} siap berevolusi! Buka kartunya${scene?.wild ? " di pulau" : ""}.`), 2600); } }
function show(s) { paintChip(s.main); hint(s); paintNeeds(careNow(s.main, serverNow())); area(); return scene?.setMonsters(s).catch((e) => { console.warn("monster", e.message); toast("Monster belum termuat. Periksa sinyal, lalu muat ulang."); }); }
/** Menambah EXP pada hewan utama; `edit` = perubahan lain yang ikut disimpan. */
function grow(m, exp, edit = {}) {
  const s = saves.data, r = addExp(m, exp); change({ ...s, ...edit, main: r.m }, r.ups > 0); if (r.ups) { engine.audio.play("mission"); scene.cheer(); toast(`${r.m.name} naik ke level ${shownLevel(r.m)}!${r.opened.length ? ` Skill baru: ${r.opened.map((k) => SKILLS[k].name).join(", ")}.` : ""}`); } return r;
}
function gain(raw) {
  const s = saves.data, now = serverNow(), exp = Math.round(raw * expBonus(careNow(s.main, now))), r = grow(worked(tire(s.main, now), LOAD.ko), exp, { prog: { ...s.prog, ko: s.prog.ko + 1 } }); if (!r.ups) scene.cheer(false); pop(scene.screen(DUMMY.x, 2.3, DUMMY.z), `+${exp} EXP`, "good"); engine.audio.play("coin");
}
// ---- Perawatan -----------------------------------------------------------------
let busy = null;
const blood = (m = saves?.data?.main) => (m ? careNow(m, serverNow()).p : 100);
/** Darah sesudah bertarung: berkurang sebanyak yang hilang di arena. */
const hurt = (s, b) => { const now = serverNow(), had = blood(s.main); return { ...s, main: wound(s.main, (had - (bloodFor(s.main, now) - b.main.hp / b.main.max) * 100) / 100, now) }; };
const weak = () => { const p = blood(); if (p < BLOOD.low) toast(`Darah ${saves.data.main.name} tinggal ${Math.floor(p)}%. ${scene?.wild ? "Pulang, lalu tidurkan" : "Tidurkan"} di Rumah Monster, ya.`); };
/** Pemain memanggil hewannya dari jauh. */
function called(woke) { const n = saves.data.main.name; engine.audio.play("siul"); toast(woke ? `${n} bangun dan berlari ke sini!` : `${n}! Sini!`); }
const area = () => { if (scene && saves?.data && !scene.posing && !scene.atNest && social.area(scene.area)) return; if (scene?.atNest || scene?.posing) { $("area").hidden = true; return; } if (scene && !scene.training) paintArea(scene.area, saves?.data, scene.care.away && scene.area?.id !== "rumah" ? null : busy, tapAct, clockNow(), { wish: feel.wish, cure: feel.cure, blood: blood(), away: scene.care.away }); };
function tapAct(act, data) { engine.audio.play("tap"); if (act === "stop") return scene.care.stop(); if (scene.care.away && ["feed", "play", "bath", "toilet", "cure"].includes(act)) toast(`${saves.data.main.name} bangun dan datang.`); if (act === "clean") return feel.clean(); if (act === "stroke") return feel.pal(data.slot, "elus"); if (act === "treat") return feel.pal(data.slot, data.food); if (/^cure\d$/.test(act)) return nurse(Number(act[4])); if (act === "cure") feel.cure = 0; if (act === "rest") feel.nap = 0; if (act === "sail") return dreams.offer("tarung", duel); if (act === "forest") return dreams.offer("tangkap", () => explore()); if (act === "map") return openMap(false); if (act === "home") return home(); if (act === "social") return social.open(); if (act === "breed") return dreams.offer("telur", breed); if (act === "hatch") return crack(); if (act === "cards") return cards(Object.entries(saves.data.forest).find(([, m]) => m.st !== "egg")?.[0]); if (act === "meet") return meet(data); if (act === "feed" && !saves.data.inv[data.food]) return; scene.care.start(act, data ?? {}); }
function acting(kind) { busy = kind; $("scrub").hidden = kind !== "bath"; paintBath(kind === "bath", scene?.care.bath); if (scene) scene.e.input.root.classList.toggle("sibuk", !!scene.care.still); if (kind === "rest" && scene?.care.away) toast(`${saves.data.main.name} tidur di rumah. Kamu boleh jalan-jalan.`); scene?.e.input.root.classList.toggle("mandi", kind === "bath"); area(); }
/** Merawat hewan sakit: obat, selimut, lalu elus. */
function nurse(n) { if (n !== feel.cure || scene.care.kind !== "cure" || !scene.care.there) return; feel.cure++; const b = scene.pals.main.f.b; scene.sparks.burst(b.x, b.y + 0.7, b.z, 12, [["#8df0b1", "#ffffff"], ["#ff8fb0", "#ffffff"], ["#ff9fb6", "#ffd23f"]][n], 1.8); engine.audio.play("gem"); pop(scene.screen(b.x, b.y + 1.3, b.z), CURE[n][0]); if (n === 1) scene.care.cover(); if (feel.cure === CURE.length) { const at = scene; setTimeout(() => { if (scene !== at) return; at.care.stop(); feel.help("sakit"); }, 900); } area(); }
/** Satu bagian aktivitas selesai: nilai kebutuhan, bond, dan EXP bertambah. */
function acted(kind, data = {}) {
  if (kind === "toilet") { if (feel.help("mules")) { const s = saves.data; change({ ...s, main: addPoop(s.main, { x: TOILET.x + Math.sin(TOILET.a) * 1.9 + 0.7, z: TOILET.z + Math.cos(TOILET.a) * 1.9 }) }, true); } return; }
  const s = saves.data, r = care(s.main, kind, serverNow(), data), b = scene.pals.main.f.b, up = (t, cls, y = 1.5) => pop(scene.screen(b.x, b.y + y, b.z), t, cls), habit = { feed: ate, play: (m) => did(m, "main"), rest: (m) => did(m, "tidur", 0.12), bath: (m) => did(m, "mandi", data.part ?? 1), pet: (m) => did(m, "sayang", 0.5) }[kind], fond = cheered(habit(r.m), kind, r.bond > 0, data.part ?? 1), was = heartLevel(s.main), is = heartLevel(fond); if (is !== was) setTimeout(() => feel.mood(fond, was, is), 900); grow(fond, r.exp, kind === "feed" ? { inv: { ...s.inv, [data.food]: s.inv[data.food] - 1 } } : {});
  if (kind === "play") feel.help("bosan"); if (kind === "pet") { if (feel.help("kangen")) return; up(r.bond ? "❤️ +1" : "❤️"); engine.audio.play("gem"); return; } if (kind === "rest" && r.blood > 0) up(`🩸 +${r.blood}`, "good"); else if (r.add > 0) up(`${NEEDS[{ feed: "h", play: "j", rest: "e", bath: "c" }[kind]].icon} +${Math.round(r.add)}`, "good");
  if (kind === "feed") { scene.pals.main.view.once("happy"); engine.audio.play("coin"); toast(r.fav ? `${s.main.name} suka sekali ${FOODS[data.food].name}!` : r.add > 0 ? `${s.main.name} makan dengan lahap.` : `${s.main.name} sudah kenyang.`); } if (kind === "play") { scene.pals.main.view.once("happy", 2); engine.audio.play("coin"); }
  const c = careNow(saves.data.main, serverNow()); const more = kind === "rest" && feel.sleep(); if ((kind === "rest" && c.e >= 100 && c.p >= 100 && !more) || (kind === "bath" && data.part === 1)) { scene.care.stop(); scene.cheer(false); engine.audio.play("mission"); toast(kind === "rest" ? `${s.main.name} bangun! Darahnya penuh dan badannya segar.` : `${s.main.name} bersih dan wangi!`); }
}
function fruit(f) { const s = saves.data; if (!s) return; const n = s.inv[f.food] ?? 0, item = FOODS[f.food]; engine.audio.play("coin"); change({ ...s, inv: { ...s.inv, [f.food]: Math.min(FOOD_MAX, n + 1) }, prog: { ...s.prog, fruit: pickFruit(s.prog.fruit, f.i, serverNow()) } }); toast(n >= FOOD_MAX ? `Keranjang ${item.name} sudah penuh.` : `Dapat ${item.icon} ${item.name}!`); }
// ---- Sarang telur ---------------------------------------------------------------
const signal = () => dreams.on || social.net ? Promise.resolve(serverNow()) : serverTime((job) => saves.online(job)).catch((e) => { console.warn("jam", e.message); toast("Perlu sinyal sebentar untuk mencocokkan waktu telur. Coba lagi ya."); return null; });
let picked = [], waiting = false;
function breed() { picked = []; openBreed(saves.data, picked, { onPick: pickParent, onStart: layEgg }); }
function pickParent(slot) {
  let s = saves.data; const m = s.forest[slot]; if (m.st === "support") { s = change(toggleSupport(s, slot)); toast(`${m.name} berhenti mendampingi dulu.`); }
  picked = picked.includes(slot) ? picked.filter((k) => k !== slot) : [...picked, slot].slice(-2); engine.audio.play("tap"); openBreed(s, picked, { onPick: pickParent, onStart: layEgg });
}
async function layEgg() {
  if (waiting || whyNot(saves.data, ...picked)) return; waiting = true; $("breedGo").disabled = true; $("breedNote").textContent = "Menyiapkan sarang…"; const now = await signal(); waiting = false; if (!now) { if ($("breed").open) openBreed(saves.data, picked, { onPick: pickParent, onStart: layEgg }); return; }
  const r = lay(saves.data, ...picked, now); $("breed").close(); if (!r) return; change(r.save, true); told = false; engine.audio.play("mission"); scene?.sparks.burst(scene.egg?.position.x ?? 0, 1, scene.egg?.position.z ?? 0, 18); toast(`Ada telur di sarang! Menetas dalam ${BREED_TIME / 60000} menit. Kamu boleh bermain dulu.`);
}
/** Waktunya dicocokkan dengan jam server, lalu pemain mengetuk telur sampai menetas. */
async function crack() {
  if (waiting || !scene || scene.wild) return; waiting = true; const at = scene, now = await signal(); waiting = false; if (!now || scene !== at) return; const fixed = mendEgg(saves.data, now); if (fixed !== saves.data) change(fixed, true); const egg = eggOf(saves.data)?.[1]; if (!egg) return;
  if (eggLeft(egg, now) > 0) { area(); toast("Telurnya belum siap. Sabar sebentar, ya."); return; } let n = 0; const dots = () => { $("hatchDots").textContent = "●".repeat(n) + "○".repeat(HATCH_TAPS - n); }; dots(); scene.nesting(true); $("area").hidden = true; $("hatchTap").hidden = false;
  $("hatchTap").onclick = async () => {
    if (n >= HATCH_TAPS || scene !== at) return; n++; dots(); at.tapEgg(n); if (n < HATCH_TAPS) return; $("hatchTap").hidden = true; const r = hatch(saves.data, now); if (!r) return at.nesting(false); await new Promise((ok) => setTimeout(ok, 450)); if (scene !== at) { saves.save(r.save, true); return; }
    at.born(r.slot); saves.save(r.save, true); await show(r.save); at.pals[r.slot]?.view.once("happy", 3); await new Promise((ok) => setTimeout(ok, 1900)); const name = await openBorn(r.save.forest[r.slot], r.first); const s = saves.data; if (s.forest[r.slot]) change({ ...s, forest: { ...s.forest, [r.slot]: { ...s.forest[r.slot], name } } }, true); if (scene !== at) return; at.nesting(false); at.newborn = null; toast(`Selamat datang, ${name}!`); area();
  };
}
let told = false;
/** Memberi tahu sekali saat telur siap, dan memperbarui hitungan mundur di sarang. */
function eggTick() { const s = saves?.data, egg = s && scene && eggOf(s)?.[1]; if (!egg) return; const ready = eggLeft(egg, clockNow()) === 0; if (!scene.wild) scene.eggReady = ready; if (scene.area?.id === "sarang" && !scene.atNest && !waiting) area(); if (ready && !told && !battle && !dreams.on) { told = true; engine.audio.play("gem"); toast(scene.wild ? "Telurmu di pulau siap menetas!" : "Telurnya siap menetas! Datang ke Sarang Telur."); } }
setInterval(eggTick, 1000);
$("breedClose").onclick = () => $("breed").close();
// ---- Tumbuh ---------------------------------------------------------------------
const evoPanel = () => { if (nextStage(saves.data)) openEvo(saves.data, grown); };
const fusePanel = () => openFusion(saves.data, { onFuse: (k) => { const n = fuse(saves.data, k); if (!n) return null; engine.audio.play("mission"); scene?.cheer(false); return change(n, true); }, onReset: () => { engine.audio.play("tap"); return change(unfuse(saves.data), true); } });
/** Simpanan ditulis lebih dulu, jadi evolusi tidak hilang walau halaman ditutup di tengah animasi. */
async function grown() {
  $("card").close(); if (!scene || scene.wild) return toast("Pulang dulu ke pulau untuk berevolusi, ya."); const at = scene, before = saves.data.main, next = evolve(saves.data); if (!next || at.posing || at.atNest) return;
  try { await at.e.assets.load(modelOf(next.main)); } catch (e) { console.warn("evolusi", e.message); return toast("Bentuk barunya belum termuat. Periksa sinyal, lalu coba lagi."); } if (scene !== at) return;
  at.care.stop(); saves.save(next, true); at.evolving(true); area(); engine.audio.play("spring"); await new Promise((ok) => setTimeout(ok, 2100)); if (scene !== at) return; await show(saves.data); at.bloom(saves.data.main); await new Promise((ok) => setTimeout(ok, 2600)); if (scene !== at) return; await openGrown(saves.data.main, before); if (scene !== at) return; at.evolving(false); area();
}
$("evoClose").onclick = () => $("evo").close(); $("fuseClose").onclick = () => { $("fusion").close(); if ($("card").open && !dreams.on) cards("main"); };
/** Dipanggil tiap 10 detik: kebutuhan turun pelan dan buah tumbuh lagi. */
function clock() { const s = saves?.data; if (!s || !scene) return; paintNeeds(careNow(s.main, serverNow())); if (scene.visit) return; if (scene.wild) return woods(); scene.setFruits(fruitsNow(s.prog.fruit, serverNow()).list); }
const HELP = { h: "lapar. Ajak ke Area Makan, ya", j: "ingin bermain. Ajak ke Area Bermain, ya", e: "mengantuk. Ajak pulang ke Rumah Monster, ya", c: "perlu mandi. Ajak ke Taman Hias, ya" };
function greet() { if (feel.welcome()) return; const s = saves.data, w = wants(careNow(s.main, serverNow())); if (w) toast(`${s.main.name} ${HELP[w]}.`); }
const WHY = { energi: "Energi belum cukup. Tunggu sebentar.", terkunci: "Skill ini belum terbuka." };
function training(t, ev) { if (t) $("area").hidden = true; else if (!ev) area(); paintTraining(t, engine.input); if (ev?.why && WHY[ev.why]) toast(WHY[ev.why]); if (ev?.hit) pop(scene.screen(DUMMY.x + (Math.random() - 0.5) * 0.7, 2, DUMMY.z), String(ev.hit)); }
/** Pemain baru memilih hewan utama; simpanan baru dibuat setelah tombol Mulai ditekan. */
async function welcome() {
  const look = (sp, g) => scene.setMonsters({ main: { ...newMonster(sp, { gender: g }), id: "m_222222" }, forest: {} }); await look(MAIN_IDS[0], "m"); scene.showcase(true); $("w3Load").hidden = true;
  pickMain({ onLook: async (sp, g) => { engine.audio.play("tap"); await look(sp, g).catch((e) => { console.warn("pilih", e.message); toast("Hewannya belum termuat. Periksa sinyal."); }); scene?.cheer(false); }, onDone: (c) => { scene.showcase(false); change(startSave({ ...c, now: Date.now() }), true); clock(); scene.cheer(); engine.audio.play("mission"); toast(`${c.name} siap menemanimu. Ajak ke Area Latihan, ya!`); } });
}

/** Mengganti hewan utama satu kali. Pilihannya dilihat dulu di pulau; simpanan baru berubah setelah dikonfirmasi. */
async function reselect() {
  if (!scene || scene.wild || scene.posing || saves.data.prog.re) return; $("card").close(); scene.care.stop(); const at = scene, m = saves.data.main; if (feelOf(m).k) toast(`Tolong ${m.name} dulu, ya. Sesudah itu baru memilih ulang.`); if (feelOf(m).k) return;
  const look = (sp, g) => at.setMonsters({ main: { ...newMonster(sp, { gender: g }), stage: m.stage, tr: m.tr, id: "m_222222" }, forest: saves.data.forest }), back = async () => { await show(saves.data); if (scene === at) { at.showcase(false); area(); } }, first = MAIN_IDS.find((id) => id !== m.sp);
  at.showcase(true); area(); $("mon").hidden = true; await look(first, m.g).catch(() => {}); if (scene !== at) return;
  const open = (from) => pickMain({ from, onLook: async (sp, g) => { engine.audio.play("tap"); await look(sp, g).catch(() => toast("Hewannya belum termuat. Periksa sinyal.")); }, onCancel: back, onDone: async (c) => {
    if (!(await askYes(`${m.name} menjadi ${SPECIES[c.sp].stages[m.stage ?? 0]}?`, "Level, bond, dan Power Fusion ikut pindah. Ini hanya bisa satu kali dan tidak bisa dibatalkan.", "Ya, ganti", "Tidak jadi"))) return back();
    const next = repick(saves.data, c, newId()); if (!next) return back(); saves.save(next, true); await back(); scene?.cheer(); engine.audio.play("mission"); toast(`${c.name} siap menemanimu!`); } }); open(m);
}
// ---- Pertarungan -----------------------------------------------------------------
const EVENTS = { onArea: showArea, onTrain: training, onExp: gain, onAct: acted, onCare: acting, onFruit: fruit, onCall: called }, tune = () => engine.audio.music(true, SONGS[battle ? "tanding" : scene?.wild && !scene.visit ? zone : "pulau"]), loading = (on, what = "Menyiapkan pulaumu…") => { $("w3Load").hidden = !on; if (!on) tune(); $("w3What").textContent = what; $("w3Bar").style.transform = "scaleX(0)"; }, bar = (p) => { $("w3Bar").style.transform = `scaleX(${p})`; };
/** Pertama kali bertarung: teman pertama langsung ikut. */
function team() { const s = saves.data; return !s.prog.win && !s.prog.lose && !s.prog.got && !supportsOf(s).length && s.forest.s0 ? change(toggleSupport(s, "s0") ?? s) : s; }
function duel(fresh = true) {
  const s = fresh ? team() : saves.data;
  openDuel(s, { onToggle: (slot) => { const n = toggleSupport(saves.data, slot); if (n) { change(n); duel(false); } }, onStart: fight, blood: blood(s.main) });
}
async function fight(level) {
  const turn = opening, save = saves.data, wild = level === "hutan", guard = hunt?.w.guard, foe = hunt ? hunt.w.m : wildFoe(save.main, level); scene?.care.stop(); scene = null; loading(true, hunt ? `Mendekati ${foe.name}…` : "Menuju Padang Liar…"); for (const id of ["mon", "area", "trainBox", "scrub", "bathBox", "hatchTap"]) $(id).hidden = true;
  try { const s = await engine.start(BattleScene, { save, blood: dreams.on ? 1 : bloodFor(save.main, serverNow()), supports: supportsOf(save).map(([, m]) => m), foe, wild, guard, theme: hunt ? ZONES[zone].theme : undefined, mood: moodFactor(save.main), hard: wild ? WILD_HARD : hardFor(save.main, level), onEvent: (ev) => fought(ev, level, foe) }, bar); if (turn !== opening || !s) return; battle = s; loading(false); startFight(s.b); paintFight(s.b, engine.input); log.reset(); count(); } catch (e) { console.warn("arena", e); toast("Arena belum termuat. Periksa sinyal, lalu coba lagi."); await (hunt ? explore(hunt.at) : home()); }
}
function count(ms = 1900) { const r = $("ready"), say = (t, ms) => setTimeout(() => { if (!battle) return; r.textContent = t; r.classList.remove("on"); void r.offsetWidth; r.classList.add("on"); engine.audio.play(t === "Mulai!" ? "gem" : "tap"); }, ms); say("Siap…", Math.max(0, ms - 1700)); say("Mulai!", ms); }
const left = (s) => `🩸 Darah tersisa ${Math.floor(blood(s.main))}%`;
/** Tulisan saat elemen berpengaruh; tidak diulang terus-menerus selama menyerang beruntun. */
let spoke = 0; function effective(ev, u) { const k = matchup(ev.s.element, u.elements), t = battle.time; if (!k || (t >= spoke && t - spoke < 1.6)) return; spoke = t; pop(battle.screen(u.x, 2.05, u.z), k === "unggul" ? "Ampuh! 💥" : "Kurang mempan", k === "unggul" ? "ampuh" : "tumpul"); }
function fought(ev, level, foe) {
  if (dreams.on && ["over", "caught"].includes(ev.type)) return; // di mimpi tidak ada hasil dan hadiah
  const u = ev.on, up = (t, cls, y = 1.3) => pop(battle?.screen(u.x + (Math.random() - 0.5) * 0.5, y, u.z), t, cls); if (ev.type === "hit") { up(String(ev.n), u.side === "foe" ? (ev.quiet ? "" : "warm") : "bad"); if (u.side === "foe" && ev.s && !ev.quiet) effective(ev, u); } if (ev.type === "heal") up(`+${ev.n}`, "good"); if (ev.type === "miss") pop(battle?.screen(ev.by.x, 1.4, ev.by.z), "Meleset"); if (ev.type === "dodged" && ev.near) pop(battle?.screen(battle.b.main.x, 1.5, battle.b.main.z), "Hindar!", "good");
  if (ev.type === "tired") toast(freeSlot(saves.data) ? `${foe.name} lelah. Sekarang tangkap!` : `${foe.name} lelah.`); if (ev.type === "free") { hunt.fails++; toast("Lepas! Coba lagi, peluangnya bertambah."); } if (ev.type === "caught") return huntOver("tangkap"); if (ev.type === "over" && hunt) return huntOver(ev.result);
  if (ev.type === "no" && WHY[ev.why]) toast(WHY[ev.why]); if (level === "tanding") return; if (ev.type === "over") { const won = ev.result === "menang", b = battle, r = reward(hurt(saves.data, b.b), { won, foe, level, now: serverNow() }); saves.save(r.save, true); setTimeout(async () => { if (battle !== b) return; endFight(); const next = await openResult(won, r.save.main.name, r, { extra: [left(r.save)] }); if (battle !== b) return; battle = null; if (r.opened.length) toast(`Skill baru: ${r.opened.map((k) => SKILLS[k].name).join(", ")}!`); if (next === "lagi") { loading(true); await home(true); duel(); } else { await home(true); weak(); } }, 2300); }
}
// ---- Hutan ---------------------------------------------------------------------
let zone = "hutan"; // tempat yang sedang dijelajahi
let hunt = null; // monster liar yang sedang dihadapi: { w, food, fails, at }
const woods = () => { const s = saves.data, now = serverNow(); scene.setLoot(goodsNow(s, zone, now).list); return scene.setWild(foesNow(s, zone, now)).catch((e) => { console.warn("liar", e.message); toast("Monster hutan belum termuat. Periksa sinyal."); }); };
function loot(q) { const s = saves.data, item = itemOf(q.item), full = (s.inv[q.item] ?? 0) >= item.max; change(takeGoods(s, zone, q, serverNow())); engine.audio.play("coin"); toast(full ? `${item.name} sudah penuh.` : `Dapat ${item.icon} ${item.name}!`); }
const been = new Set(); function found(h) { if (been.has(h.id)) return; been.add(h.id); engine.audio.play("gem"); toast(`${h.icon} ${h.name}. ${h.note}`); if (ZONES[zone].HABITATS.every((q) => been.has(q.id))) setTimeout(() => toast(`Hebat! Semua tempat di ${ZONES[zone].name} sudah kamu temukan.`), 3500); }
/** start = null: tiba dengan perahu. id kosong = tempat yang sama seperti sebelumnya bila kembali ke suatu titik. */
async function explore(start = null, id = start ? zone : "hutan") {
  zone = Object.hasOwn(ZONES, id) && zoneOpen(saves.data, id) ? id : "hutan"; const land = ZONES[zone];
  const turn = opening; scene?.care.stop(); scene = battle = hunt = null; endFight(); $("ready").classList.remove("on"); loading(true, `Berlayar ke ${land.name}…`); for (const id of ["area", "trainBox", "scrub", "bathBox", "hatchTap"]) $(id).hidden = true;
  try { const s = await engine.start(ForestScene, { onArea: showArea, onLoot: loot, onPlace: found, onScared: (q) => { if (!been.has("lari")) { been.add("lari"); toast(`${q.m.name} kaget! Dekati sambil berjalan pelan.`); } }, zone, start: start ?? land.START }, bar); if (turn !== opening || !s) return; scene = s; s.after = () => feel.draw(); scene.setView(store.get("kamera")); await Promise.all([show(saves.data), woods()]); clock(); social.attach(s); log.reset(); loading(false); if (!start && !land.HABITATS.some((q) => been.has(q.id))) toast(land.hello); }
  catch (e) { if (turn !== opening) return; console.warn("hutan", e); toast("Tempatnya belum termuat. Periksa sinyal, lalu coba lagi."); await home(); }
}
function meet(q) { team(); const b = scene.b; hunt = { w: { i: q.i, m: q.m, freed: q.freed, guard: q.guard }, food: 0, fails: 0, at: { x: b.x, z: b.z, a: b.a } }; engine.audio.play("tap"); fight(q.guard ? GUARD[q.guard].level : "hutan"); }
const chance = () => catchChance(hunt.w.m, battle.b.foe.hp / battle.b.foe.max, hunt);
function paintHunt() { if (!hunt || hunt.w.guard || !battle || battle.b.over) return paintCatch(null); const s = saves.data, food = SPECIES[hunt.w.m.sp].favorite; paintCatch({ chance: chance(), bubbles: s.inv[BUBBLE.id] ?? 0, food, have: s.inv[food] ?? 0, given: hunt.food, full: !freeSlot(s), busy: !!battle.toss || battle.held > 0 }); }
$("catchGo").onclick = () => { const s = saves.data; if (!hunt || hunt.w.guard || !battle || !(s.inv[BUBBLE.id] > 0) || !freeSlot(s) || !battle.throwBubble(!!dreams.on || Math.random() < chance())) return; saves.save(addItem(s, BUBBLE.id, -1)); paintHunt(); };
$("catchFood").onclick = () => { const s = saves.data, food = hunt && SPECIES[hunt.w.m.sp].favorite; if (!hunt || hunt.w.guard || !battle || battle.b.over || battle.toss || battle.held > 0 || !freeSlot(s) || !(s.inv[food] > 0)) return; saves.save(addItem(s, food, -1)); hunt.food++; battle.b.soothe(); battle.views.get(battle.b.foe).once("eat"); engine.audio.play("coin"); toast(`${hunt.w.m.name} suka ${itemOf(food).name}! Jadi lebih mudah diajak berteman.`); paintHunt(); };
/** Akhir pertemuan di hutan: kembali ke tempat semula, atau pulang. */
async function huntOver(result) {
  const b = battle, h = hunt, now = serverNow(), won = result !== "kalah"; let s = hurt(saves.data, b.b), title, extra = [];
  if (result === "tangkap") { const k = keep(s, h.w, now); s = k.save; title = `${h.w.m.name} jadi temanmu!`; extra = [`${SPECIES[h.w.m.sp].icon} Level ${h.w.m.lv}, koleksi ${Object.keys(s.forest).length}/10`]; } else if (won) { s = foeGone(s, zone, h.w.i, now); title = "Menang!"; extra = [h.w.guard ? `${h.w.m.name} senang bertanding denganmu.` : `${h.w.m.name} pulang ke semak-semak.`]; }
  const r = reward(s, { won, foe: h.w.m, level: h.w.guard ? GUARD[h.w.guard].level : "hutan", now, loot: result === "menang" }); saves.save(r.save, true); await new Promise((ok) => setTimeout(ok, 2200)); if (battle !== b) return; endFight();
  const next = await openResult(won, r.save.main.name, r, { title, extra: [...extra, left(r.save)], again: "Lanjut menjelajah" }); if (battle !== b) return; battle = null; if (r.opened.length) toast(`Skill baru: ${r.opened.map((k) => SKILLS[k].name).join(", ")}!`); if (next === "lagi") await explore(h.at); else await home(true); weak();
}
/** Peta tempat jelajah. together = bersama pemain lain. */
function openMap(together) { paintMap(saves.data, together, (id) => { $("map").close(); if (together) social.world(id); else explore(null, id); }); if (!$("map").open) $("map").showModal(); }
$("mapClose").onclick = () => $("map").close();
/** Kembali ke pulau, tepat di dermaga. */
async function home(dock = true, start = null) {
  const turn = opening; scene = battle = hunt = null; endFight(); $("ready").classList.remove("on"); $("area").hidden = true; loading(true); const s = await engine.start(IslandScene, { ...EVENTS, ...(start ? { start } : dock ? { start: { x: 0, z: DOCK.z + 1.2, a: Math.PI } } : {}) }, bar); if (turn !== opening || !s) return; scene = s; s.after = () => feel.draw(); scene.setView(store.get("kamera")); await show(saves.data); clock(); social.attach(s); log.reset(); loading(false);
}
/** Membuka adegan bersama, misalnya pulau teman. null = gagal, dan pemain sudah kembali ke pulaunya. */
async function place(Scene, o, text) {
  const turn = opening; scene?.care.stop(); scene = battle = hunt = null; endFight(); $("ready").classList.remove("on"); loading(true, text); for (const id of ["area", "trainBox", "scrub", "bathBox", "hatchTap"]) $(id).hidden = true;
  try { const s = await engine.start(Scene, { onArea: showArea, ...o }, bar); if (turn !== opening || !s) return null; scene = s; s.after = () => feel.draw(); scene.setView(store.get("kamera")); await show(saves.data); clock(); social.attach(s); log.reset(); loading(false); return s; } catch (e) { if (turn !== opening) return null; console.warn("tempat", e); toast("Tempatnya belum termuat. Periksa sinyal, lalu coba lagi."); await home(); return null; }
}
async function arena(Scene, o, text) {
  const turn = opening; scene?.care.stop(); scene = hunt = null; loading(true, text); for (const id of ["mon", "area", "trainBox", "scrub", "bathBox", "hatchTap"]) $(id).hidden = true;
  try { const s = await engine.start(Scene, o, bar); if (turn !== opening || !s) return null; battle = s; loading(false); startFight(s.b); paintFight(s.b, engine.input); log.reset(); return s; } catch (e) { console.warn("tanding", e); toast("Arena belum termuat. Periksa sinyal, lalu coba lagi."); return null; }
}
$("duelClose").onclick = () => $("duel").close();
$("coachWake").onclick = () => dreams.wake(); $("guideClose").onclick = () => $("guide").close();
$("leave").onclick = (e) => { if (dreams.on) { e.preventDefault(); return dreams.wake(); } if (social.duel) { e.preventDefault(); return void social.quit(); } if (!battle && !scene?.wild) return; e.preventDefault(); if (!battle) return home(); if (battle.b.over || battle.toss) return; saves.save(hurt(saves.data, battle.b), true); toast(hunt ? `Sampai jumpa, ${hunt.w.m.name}!` : "Kabur dari pertarungan. Hadiah dan level tidak berkurang."); hunt ? explore(hunt.at) : home(); };
setInterval(() => { if (battle) { paintFight(battle.b, engine.input); paintHunt(); } }, 100);
document.addEventListener("visibilitychange", () => { if (battle && !battle.duel) battle.paused = document.hidden; });

async function open() {
  const turn = ++opening; if (social.net) social.drop(); battle = null; endFight(); saves?.close(); $("hatchTap").hidden = $("pick").hidden = $("mon").hidden = $("trainBox").hidden = true;
  engine?.destroy(); engine = scene = null; $("w3Load").hidden = false; $("w3Error").hidden = true; $("w3Bar").style.transform = "scaleX(0)";
  try {
    engine = new Engine3D($("w3View"), { onNotice: toast, quality: "medium" }); engine.onQuality = () => { log.reset(); paint(); };
    scene = await engine.start(IslandScene, EVENTS, bar); scene.after = () => feel.draw(); scene.setView(store.get("kamera")); log.reset(); paint();
    saves = new SaveStore({ onState: (s) => { paintStatus(s, saves?.account); if (s === "aman") social.share(); }, ask: askSave, onReplace: (s) => show(s) }); const data = await saves.open(); if (turn !== opening || !scene) return; paintStatus(saves.status, saves.account); if (saves.notice) toast(saves.notice);
    if (data) { await show(data); clock(); greet(); } else await welcome(); loading(false);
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
function cards(slot) {
  if (scene?.posing || scene?.atNest) return;
  engine.audio.play("tap"); openCard(saves.data, (k, name) => { const s = saves.data; return change(k === "main" ? { ...s, main: { ...s.main, name } } : { ...s, forest: { ...s.forest, [k]: { ...s.forest[k], name } } }, true); }, slot, careNow(saves.data.main, serverNow()), (k, id) => { const n = upgrade(saves.data, k, id); if (!n) return null; engine.audio.play("gem"); return change(n, true); },
    { onEvo: () => dreams.offer("evolusi", evoPanel), onFusion: () => dreams.offer("fusion", fusePanel), onGuide: () => openGuide(dreams, saves.data), onRepick: reselect, onSupport: (k) => { const n = toggleSupport(saves.data, k); return n && change(n, true); }, onRelease: (k) => { const m = saves.data.forest[k], n = release(saves.data, k); if (!n) return null; toast(`${m.name} kembali ke hutan. Dadah!`); return change(n, true); } });
}
$("mon").onclick = () => cards(); $("cardClose").onclick = () => $("card").close();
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
$("camera").onclick = () => { if (!scene || scene.training || scene.posing || scene.atNest || scene.care.still) return; const k = Object.keys(VIEWS), v = k[(k.indexOf(scene.view) + 1) % k.length]; scene.setView(v); store.set("kamera", v); engine.audio.play("tap"); toast(`Kamera: ${VIEWS[v].name}`); };
$("w3Fps").onclick = () => { $("fpsBox").hidden = !$("fpsBox").hidden; paint(); }; $("fpsReset").onclick = () => { log.reset(); paint(); }; $("fpsClose").onclick = () => { $("fpsBox").hidden = true; };
const mute = () => { $("mute").textContent = audio.isMuted() ? "🔇" : "🔊"; $("mute").setAttribute("aria-label", audio.isMuted() ? "Nyalakan suara" : "Matikan suara"); }; $("mute").onclick = () => { audio.setMuted(!audio.isMuted()); mute(); }; mute();
const paintTilt = () => { $("tilt").hidden = !tilt.mode || !tilt.supported; $("tilt").classList.toggle("live", tilt.on); $("tilt").setAttribute("aria-pressed", String(tilt.on)); }; tilt.listeners.add(paintTilt); paintTilt();
$("tilt").onclick = async () => { const on = !tilt.on, why = await tilt.toggle(); toast(why || (on ? "Miringkan HP ke arah yang dituju. Kunci rotasi layar supaya tidak berputar." : "Sensor gerak dimatikan.")); };

let resting = false; startScreenTime({ onLock: () => { if (!resting) { resting = true; location.replace("../"); } } });
guardTouch();
document.addEventListener("pointerup", (e) => { audio.unlock(); engine?.audio.resume(); if (e.isPrimary && autoFullscreen()) document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {}); }, { capture: true });
addEventListener("pagehide", () => { social.net?.leave(); engine?.destroy(); engine = scene = null; }); addEventListener("pageshow", (e) => { if (e.persisted) open(); });
open();
if (location.port === "5050") window.__mp = { get engine() { return engine; }, get scene() { return scene; }, get saves() { return saves; }, get battle() { return battle; }, gain, clock, log, feel, dreams, social }; // hanya untuk uji otomatis
