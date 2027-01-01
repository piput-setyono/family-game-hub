// Dunia Gangsing: kampung bersama, bengkel, bertanding melawan komputer (juga tanpa internet), dan duel dua HP.
import { $, el, toast } from "../../js/ui/dom.js";
import { autoFullscreen, guardTouch } from "../../js/ui/touch-guard.js";
import { startScreenTime } from "../../js/ui/screentime.js";
import { Engine3D } from "../../js/core/engine3d.js";
import { QUALITY } from "../../js/core/performance-manager.js";
import { packAvatar, randomAvatar } from "../../js/core/avatar.js";
import * as audio from "../../js/audio/audio.js";
import { BLADES, FAMILIES, SLOTS, titleOf } from "./data/parts.js";
import { ArenaScene } from "./scenes/arena.js";
import { VillageScene } from "./scenes/village.js";
import { LEVELS } from "./systems/ai.js";
import { STAGE, arenaOf, rivalOf, someone } from "./systems/cup.js";
import { ARENAS, ARENA_IDS } from "./scenes/arenas.js";
import { HOW, RULE, rng, spec } from "./systems/battle.js";
import { keepSave, openSave, placeOf } from "./systems/save.js";
import * as grow from "./systems/growth.js";
import { Cloud, pidNow } from "./net/cloud.js";
import { CROWD, DOING, EMOTES } from "./data/village.js";
import { HIAS, buyHias, wearHias } from "./data/hias.js";
import { Crowd } from "./net/crowd.js";
import { League } from "./net/league.js";
import { MODES, TRAIN, openResult, openTour, openVersus, paintGather, paintGathers, paintArea, paintFight, paintLeague, introduce, unintroduce, paintMine, paintPips, paintMissions, paintWallet, payText, Shop, shout, startFight, askYes, hold, paintBoard, paintCrowd, paintEmotes } from "./ui/panels.js";

audio.register("denting", ({ tone }) => { const f = 1500 + Math.random() * 700; tone(f, { type: "triangle", dur: 0.09, to: f * 0.8, vol: 0.13 }); });
audio.register("dentang", ({ tone, noise }) => { const f = 820 + Math.random() * 260; tone(f, { type: "square", dur: 0.2, to: f * 0.72, vol: 0.1 }); tone(f * 2.76, { type: "sine", dur: 0.3, to: f * 2.5, vol: 0.13 }); noise(0.09, 3200, 1400, 0.24); });
audio.register("roh", ({ tone, noise }) => { tone(180, { type: "sawtooth", dur: 0.55, to: 760, vol: 0.12 }); noise(0.6, 500, 3400, 0.26); });
audio.register("roh2", ({ seq }) => seq([523, 659, 784, 1047], 0.08, { dur: 0.22, vol: 0.2 }));

/** Simpanan tamu dipindahkan sekali ke akun pertama yang dipakai di HP ini. */
const pid = pidNow(); try { const guest = pid && !localStorage.getItem(placeOf(pid)) && localStorage.getItem(placeOf(null)); if (guest) { localStorage.setItem(placeOf(pid), guest); localStorage.removeItem(placeOf(null)); } } catch { /* penyimpanan diblokir */ }
let save = grow.today(openSave(localStorageOr(), pid)), engine = null, scene = null, match = null, opening = 0;
function localStorageOr() { try { return globalThis.localStorage; } catch { return undefined; } }
/** Pencapaian yang baru diraih langsung dibayar setiap kali simpanan berubah. */
const award = () => { const f = grow.payFeats(save); if (!f.done.length) return; save = f.save; const one = f.done.length === 1 ? grow.FEATS[f.done[0]].text : `${f.done.length} pencapaian baru`; setTimeout(() => { toast(`🏅 ${one}! +${f.coin} 🪙${f.gem ? ` +${f.gem} 💎` : ""}`); engine?.audio.play("gem"); }, 900); };
const keep = () => { award(); save = { ...save, at: Date.now() }; cloud.soon(); paintWallet(save); if (!keepSave(save, localStorageOr(), pid)) toast("Penyimpanan HP penuh atau diblokir. Rakitan bisa hilang."); }, bar = (p) => { $("w3Bar").style.transform = `scaleX(${p})`; }, loading = (on, what = "") => { $("w3Load").hidden = !on; if (on) { $("w3What").textContent = what; bar(0); } };
const myEvo = () => grow.styleOfSave(save), cloud = new Cloud({ get: () => save, set: (s) => { save = grow.today(s); keepSave(save, localStorageOr(), pid); paintWallet(save); paintMine(save.kit, myEvo()); if (scene?.setKit && !match) { scene.setKit(save.kit, myEvo()); if (scene.shop) shop.paint(); } }, paint: () => { if ($("misi").open) paintMissions(save, cloud.status); } });
const paint = () => { $("w3Quality").textContent = `Grafis ${QUALITY[engine.perf.quality].name}`; $("mute").textContent = audio.isMuted() ? "🔇" : "🔊"; };
async function open(Scene, params, what) {
  const turn = ++opening; loading(true, what); $("w3Error").hidden = true; paintArea(null); $("fight").hidden = $("shop").hidden = true; scene = null;
  try { if (!engine) { engine = new Engine3D($("w3View"), { onNotice: toast, quality: "medium" }); engine.onQuality = paint; } const s = await engine.start(Scene, params, bar); if (!s || turn !== opening) return null; scene = s; paint(); loading(false); hold(""); engine.audio.music(true); return s; }
  catch (e) { if (turn !== opening) return null; console.warn("gangsing", e); engine?.destroy(); engine = scene = null; loading(false); $("w3Error").hidden = false; $("w3ErrorText").textContent = ["GraphicsError", "AssetError"].includes(e.name) ? e.message : "Kampung belum bisa dibuka. Coba lagi ya."; return null; }
}
let place = null, spot;
async function village({ shop: back = false } = {}) { match = null; place = null; unintroduce(); $("back").hidden = true; $("leave").hidden = $("mine").hidden = $("help").hidden = $("wallet").hidden = false; save = grow.today(save); paintWallet(save); paintMine(save.kit, myEvo()); const s = await open(VillageScene, { kit: save.kit, evo: myEvo(), start: spot, onPlace: (p) => { place = p; if (!scene?.shop) paintArea(face(p)); } }, "Membuka kampung…"); if (s) { crowd.attach(); crowd.join(); people(); if (back) openShop(); } return s; }
const where = () => { if (scene?.b) spot = { x: scene.b.x, z: scene.b.z, a: scene.b.a }; };
function openShop(mode = "bengkel") { if (!scene?.setShop) return; scene.setShop(true); paintArea(null); $("shop").hidden = false; $("mine").hidden = $("wallet").hidden = true; shop.open(typeof mode === "string" ? mode : "bengkel"); people(); }
function closeShop() { $("shop").hidden = true; $("mine").hidden = $("wallet").hidden = false; scene?.setShop?.(false); scene?.preview?.(save.kit, myEvo()); people(); paintArea(face(place)); }
/** Memakai simpanan baru setelah membeli, menaikkan level, atau berevolusi. */
function apply(next, sound, say) { if (!next) return; save = next; keep(); scene?.setKit?.(save.kit, myEvo()); paintMine(save.kit, myEvo()); engine.audio.play(sound); if (say) toast(say); shop.paint(); }
const shop = new Shop({
  save: () => save, show: (kit, evo, play) => scene?.preview?.(kit, evo, play), equip: (slot, id) => { if (save.kit[slot] !== id) { save = { ...save, kit: { ...save.kit, [slot]: id } }; keep(); scene.setKit(save.kit, myEvo()); engine.audio.play("coin"); paintMine(save.kit, myEvo()); } },
  buy: (slot, id) => { const s = grow.buy(save, slot, id); if (s) apply({ ...s, kit: { ...s.kit, [slot]: id } }, "mission", `${SLOTS[slot].list[id].name} jadi milikmu dan langsung dipasang!`); },
  train: (slot, id) => { const s = grow.train(save, slot, id); if (!s) return; const t = grow.track(s, { level: 1 }), f = slot === "blade" ? grow.formOf(s, id) : 0, up = f > grow.formOf(save, id) && slot === "blade"; apply(t.save, up ? "roh2" : "gem", up ? `Tampilan ${BLADES[id].name} berubah menjadi ${grow.EVOS[f].name}!` : t.done.length ? `Misi selesai: ${grow.MISSIONS[t.done[0]].text}` : ""); scene.sparks?.burst(9.9, 1.4, -5.2, 14, ["#ffd23f", "#ffffff"], 2); },
  hias: (k, id) => { const s = buyHias(save, k, id); if (s) { apply(s, "mission", `${HIAS[k].list[id].name} jadi milikmu dan langsung dipakai!`); shop.look(); } }, wear: (k, id) => { const s = wearHias(save, k, id); if (s) apply(s, "coin", ""); },
  evolve: (id) => { const s = grow.evolve(save, id); if (!s) return; apply(s, "roh2", `Roh ${FAMILIES[id].name} berevolusi menjadi ${grow.EVOS[grow.evoOf(s, id)].name}!`); scene.preview(save.kit, myEvo(), { cast: true }); scene.sparks?.burst(9.9, 1.5, -5.2, 34, [FAMILIES[save.kit.soul].glow, "#ffd23f", "#ffffff"], 3.4); },
});
/** Menutup pertandingan: hadiah dan misi. Mengembalikan tulisan untuk layar hasil. */
function settle(win, duel) { const p = duel ? grow.payDuel(save) : grow.payBot(save, match.level, win), t = grow.track(p.save, { ...match.tally, main: 1, ramai: match.mode === "duel" ? 0 : 1, menang: win ? 1 : 0, pakai: save.kit.blade }); save = t.save; keep(); return payText(p.coin, p.gem, t.done); }

// ---- Kampung bersama --------------------------------------------------------------
const boardOpen = () => $("hadir").open;
/** Berkas lama yang tersisa di simpanan browser diambil ulang semuanya, lalu halaman dimuat lagi. */
async function renew() {
  if (document.querySelector("dialog[open]") || !(await askYes("Perbarui game?", "Versi di HP ini dan HP temanmu berbeda. Perbarui di kedua HP supaya posisi gangsingnya sama. Kemajuanmu aman.", "Perbarui", "Nanti"))) return;
  loading(true, "Memperbarui game…"); const files = performance.getEntriesByType("resource").map((e) => e.name).filter((u) => u.startsWith(location.origin) && /\.(js|css)$/.test(u)); await Promise.allSettled([location.href, ...new Set(files)].map((u) => fetch(u, { cache: "reload" }))); location.reload();
}
const crowd = new Crowd({ renew: () => renew(), league: () => league,
  scene: () => scene, save: () => save, doing: () => (match ? DOING.tanding : scene?.shop ? DOING.bengkel : DOING.jalan), play: (n) => engine?.audio.play(n), ask: askYes, paint: () => people(),
  busy: () => !!match || !scene?.setShop || scene.shop || (!!document.querySelector("dialog[open]") && !boardOpen()), duel: (q) => duel(q), over: (q, r) => duelOver(q, r), left: (q) => { $("resNote").textContent = `${q.name} sudah kembali ke kampung.`; $("resAgain").disabled = true; $("resAgain").textContent = "Tanding lagi"; },
});
const free = () => !match && !!scene?.setShop && !scene.shop, others = () => [...document.querySelectorAll("dialog[open]")].some((d) => d.id !== "turnamen");
const league = new League({ crowd, free: () => free() && !others(), show: () => showLeague(), paint: () => { if ($("turnamen").open && league.shown) { if (league.on) paintLeague(league, crowd.me); else if (!league.over) { league.shown = false; $("turnamen").close(); } } },
  bot: ({ foe, level, key }) => { $("turnamen").close(); fight({ level, foe, cup: { key } }); }, champion: (id) => { const p = grow.payLeague(save, id); save = p.save; keep(); engine?.audio.play("finish"); setTimeout(() => toast(p.coin ? `🏆 Juara! +${p.coin} 🪙 +${p.gem} 💎` : "🏆 Kamu juara lagi!"), 2600); } });
function showLeague() { if (!league.on) return; league.shown = true; if (!$("turnamen").open) $("turnamen").showModal(); paintLeague(league, crowd.me); $("tourGo").onclick = () => { league.ready(); paintLeague(league, crowd.me); }; $("tourQuit").onclick = async () => { $("turnamen").close(); if (await askYes("Keluar dari turnamen?", "Lawanmu akan menang.", "Keluar", "Lanjut")) league.quit(); else showLeague(); }; }
setInterval(() => { if (crowd.on) league.sync(crowd.net.data); }, 1000);
/** Isi kotak tempat: bangunan, atau pemain di dekatmu. */
function face(p) { if (!p?.peer) return p; const q = scene?.peers?.list.get(p.peer); if (!q) return null; const b = q.info ? titleOf(q.info.kit) : null, wait = crowd.asked?.to === q.id; return { icon: "🧒", name: q.name, note: b ? `Memakai ${b}` : "Baru datang", act: wait ? "Menunggu…" : "Ajak tanding", more: "👋", wait: !!crowd.asked }; }
function people() {
  if (match || !scene?.setShop || scene.shop) paintCrowd("", false); else { const n = crowd.people().length; paintCrowd(save.solo ? "👤 Main sendiri" : crowd.on ? `👥 ${n}/${CROWD.SEATS}` : crowd.joining ? "👥 Menyambung…" : "👥 Belum tersambung", crowd.on); if (place?.peer) paintArea(face(place)); }
  if (league.on) $("crowdText").textContent += league.over ? "" : " · 🏆"; const calm = !match && !!scene?.setShop && !scene.shop, G = crowd.on ? crowd.gather : null; paintGathers(calm && crowd.on ? crowd.gathers : [], G, (id) => crowd.joinGather(id)); paintGather(calm ? G : null, (u) => crowd.nameOf(u), G?.id === crowd.me);
  if (boardOpen()) paintBoard({ people: crowd.people(), solo: save.solo, asked: crowd.asked?.to, note: save.solo ? "Kamu sedang main sendiri. Pemain lain tidak melihatmu." : crowd.on ? (crowd.people().length > 1 ? "Ketuk Ajak untuk bertanding." : "Baru kamu di sini. Ajak temanmu membuka Dunia Gangsing.") : crowd.fail ? `${crowd.fail} Kamu tetap bisa merakit dan melawan komputer.` : "Menyambung ke kampung…" }, (id) => { $("hadir").close(); crowd.challenge(id); });
}
const openBoard = () => { if (league.on && !league.over && !league.lost) return showLeague(); $("hadir").showModal(); people(); };
paintEmotes(EMOTES, (i) => { const e = crowd.hello(i); if (e && scene?.setShop) { scene.cheer(); toast(`${e[0]} ${e[1]}`); } });
async function duel(q) {
  where(); for (const d of document.querySelectorAll("dialog[open]")) d.close(); match = { online: q, mode: q.mode, arena: q.arena, level: "online", sides: q.sides, win: [0, 0], log: [], need: q.mode === "ramai" ? 1 : RULE.WINS, done: new Set(), tally: { dorong: 0, jurus: 0, pamungkas: 0, tepat: 0, ronde: 0, lempar: 0 } }; $("mine").hidden = $("wallet").hidden = $("help").hidden = $("leave").hidden = true; $("back").hidden = false; people();
  const s = await open(ArenaScene, { sides: q.sides, level: "online", arena: q.arena, on, online: { now: () => crowd.now(), wait: CROWD.AIM / 1000, released: (n, aim, tap) => crowd.released(n, aim, tap) } }, q.mode === "duel" ? `Menuju arena bersama ${q.name}…` : `Menuju ${ARENAS[q.arena]?.name ?? "arena"}…`); if (!s || crowd.duel !== q || q.over) return; q.scene = s; q.turnAt = crowd.now(); startFight(q.sides); paintPips(match.win, match.need); show(); crowd.news(q.d, crowd.net?.data ?? { players: {} });
}
/** Tanding online selesai, dihentikan, atau terputus. */
function duelOver(q, result) {
  const duelish = q.mode === "duel"; if (match?.online !== q) { if (result === "batal") toast(`${q.name} belum siap. Coba lagi nanti ya.`); return void crowd.clear(); } const win = result.startsWith("menang"), lose = result.startsWith("kalah"); hold(""); let pay = ""; if (win || lose) { if (duelish) save = { ...save, duel: { w: save.duel.w + (win ? 1 : 0), l: save.duel.l + (lose ? 1 : 0) } }; if (result === "menang" || result === "kalah") pay = settle(win, true); else keep(); }
  if (result === "batal") { toast(`${q.name} belum siap. Coba lagi nanti ya.`); crowd.clear(); return void village(); } if (scene) scene.phase = "jeda"; if (win) engine?.audio.play("mission"); $("ask").open && $("ask").close(); const note = { "menang-berhenti": `${q.name} berhenti bertanding.`, "kalah-berhenti": "Kamu berhenti bertanding.", putus: "Sambungan terputus. Pertandingan ini tidak dihitung.", beda: "Versi game di kedua HP berbeda, jadi pertandingan ini tidak dihitung." }[result] ?? "";
  if (!duelish && result === "kalah-berhenti") { crowd.clear(); return void village(); }
  const cup = q.cup && league.id === q.cup.id; if (cup && result !== "beda") { if (win || lose) league.finish(q.cup.key, win, win ? Math.max(match.win[0], 2) : match.win[0], lose ? Math.max(match.win[1], 2) : match.win[1]); else league.put(`k/${crowd.me}`, null); }
  openResult({ win, score: match.win, log: match.log, title: title(win, duelish && lose ? `${q.name} menang. Tadi seru!` : win || lose ? "" : "Pertandingan terhenti"), note, pay, rows: standing(), again: cup ? "Lihat bagan" : duelish ? "Tanding lagi" : "Kumpul lagi" }); if (cup) match.cup = q.cup; else if (!crowd.on || note) { $("resAgain").disabled = true; } if (result === "beda") $("result").addEventListener("close", () => setTimeout(renew, 900), { once: true });
}
const title = (win, other = "") => other || (match.mode === "tim" ? (win ? "Timmu menang! 🏆" : "Tim lawan menang") : match.mode === "ramai" ? (win ? "Kamu bertahan terakhir! 🏆" : `Kamu urutan ke-${(match.ranks?.indexOf(0) ?? 0) + 1}`) : "");
/** Baris hasil untuk ramai-ramai dan 2 lawan 2; duel memakai rincian ronde. */
function standing() { if (match.mode === "ramai" && match.ranks) return match.ranks.map((i, k) => `${["🥇", "🥈", "🥉"][k] ?? `${k + 1}.`} ${match.sides[i].name}`); if (match.mode === "tim") return [`Skor ${match.win[0]} : ${match.win[1]}`, `Timmu: ${match.sides.filter((q, i) => i % 2 === 0).map((q) => q.name).join(" dan ")}`, `Lawan: ${match.sides.filter((q, i) => i % 2).map((q) => q.name).join(" dan ")}`]; return null; }

// ---- Bertanding ----------------------------------------------------------------
const looks = (seed) => packAvatar(randomAvatar(rng(seed)));
/** Melawan komputer. o: { mode, n, arena, level } dan tour bila bagian dari turnamen. */
async function fight(o) {
  const { level, mode = "duel", n = 2, arena = "acak", tour = null, foe = null, cup = null } = typeof o === "string" ? { level: o } : o; where(); const seed = (Math.random() * 2 ** 31) | 0, train = level === "latihan", place3 = arena === "acak" ? ARENA_IDS[Math.floor(Math.random() * ARENA_IDS.length)] : arena, taken = [];
  const foes = Array.from({ length: n - 1 }, (_, k) => { if (train) return { name: "Teman latihan", kit: { blade: "tempurung_kura", soul: "kura", core: "besi", foot: "penjaga", launcher: "tarik" }, face: seed }; const e = foe ? { ...foe, name: `🤖 ${foe.name}` } : tour ? rivalOf(tour) : someone((seed + k * 7177) | 0, taken); taken.push(e.name); return e; }), team = (i) => (mode === "tim" ? i % 2 : i);
  const sides = [{ name: "Kamu", spec: spec(save.kit, grow.bonus(save, save.kit), myEvo().rank), more: grow.bonus(save, save.kit), evo: myEvo(), team: 0 }, ...foes.map((e, k) => ({ name: e.name, spec: spec(e.kit), look: looks(e.face), team: team(k + 1), bot: train ? null : level, evo: tour ? Math.min(3, tour.r + (level === "ahli" ? 1 : 0)) : 0 }))];
  match = { level, mode, n, arena, tour, cup, train, sides, win: [0, 0], log: [], need: train || mode === "ramai" ? 1 : RULE.WINS, done: new Set(), tally: { dorong: 0, jurus: 0, pamungkas: 0, tepat: 0, ronde: 0, lempar: 0 } }; $("mine").hidden = $("wallet").hidden = $("help").hidden = $("leave").hidden = true; $("back").hidden = false; people(); const s = await open(ArenaScene, { sides, level, seed, arena: place3, on }, `Menuju ${ARENAS[place3].name}…`); if (!s) return; startFight(sides); paintPips(match.win, match.need); show(); }
/** Turnamen: tersimpan, jadi bisa dilanjutkan setelah halaman ditutup. */
const tour = {
  start: (c) => { save = { ...save, tour: { c, s: (Math.random() * 2 ** 31) | 0, r: 0 } }; keep(); openTour(save, tour); }, play: () => fight({ level: grow.CUPS[save.tour.c].levels[save.tour.r], arena: arenaOf(save.tour), tour: save.tour }),
  get team() { return crowd.on && !league.on ? () => crowd.openGather({ m: "piala", n: 8, lv: "sedang", ar: "acak" }) : null; },
  quit: async () => { $("turnamen").close(); if (await askYes("Berhenti ikut turnamen?", "Bagan ini hilang, tetapi kamu bisa mendaftar lagi kapan saja.", "Berhenti", "Lanjut")) { save = { ...save, tour: null }; keep(); } openTour(save, tour); },
};
function pop({ x, y, text, kind }) { const n = el("div", { class: `pop on ${kind}`, textContent: text }); n.style.left = `${Math.max(70, Math.min(innerWidth - 70, x))}px`; n.style.top = `${y}px`; $("fight").append(n); setTimeout(() => n.remove(), 1100); }
const grade = (v) => (v >= 1 ? "Sempurna!" : v > 0.7 ? "Bagus!" : v > 0.35 ? "Lumayan!" : "Kurang pas");
/** Kejadian dari adegan arena. */
function on(what, v) {
  if (!match) return; if ((what === "tunggu" || what === "lepas" && !match.online) && v >= 1) match.tally.tepat++; if (what === "tunggu") { unintroduce(); $("needleBox").hidden = true; shout(grade(v)); engine.audio.play(v >= 1 ? "mission" : "go"); return; } if (what === "bidik" && match.online) match.online.turnAt = crowd.now(); if (what === "bidik") { if (scene || v > 1) show(v); else setTimeout(show, 0, v); }
  if (what === "lepas") unintroduce(); if (what === "lepas") { $("needleBox").hidden = true; hold(""); if (match.online) shout("Lepas!"); else { shout(grade(v)); engine.audio.play(v >= 1 ? "mission" : "go"); } tip(""); }
  if (what === "tarung") tip("analog"); if (what === "kejadian") happen(v); if (what === "lanjut") next(); if (what === "tulisan") pop(v);
}
function show(n = scene?.n ?? 1) { $("needleBox").hidden = false; if (match.mode === "ramai" || (match.mode === "tim" && n === 1)) shout(MODES[match.mode], match.mode === "ramai" ? `${match.sides.length} gangsing di ${ARENAS[scene?.theme]?.name ?? "arena"}` : `Bersama ${match.sides[2].name}`); else if (match.need > 1) { if (n === 1) introduce(match.sides, LEVELS[match.level]?.icon ?? "", match.tour ? STAGE[match.tour.r] : match.cup || match.online?.cup ? "Turnamen" : "Ronde 1"); else shout(`Ronde ${n}`); } tip("lepas"); }
const TIPS = { analog: "Geser analog 🕹️ untuk mengelak atau mendekat", lepas: "Tekan LEPAS saat jarum di bagian hijau", dorong: "Tekan 💨 Dorong saat lawan dekat", jurus: "Tenaga Roh cukup. Tekan ✨ Jurus!", bebas: "Hebat! Habiskan putaran lawan" };
function tip(k) { const on = match?.train && k && !match.done.has(k); $("coach").hidden = !on; if (on) $("coach").textContent = TIPS[k]; }
function happen(ev) {
  if (ev.i === 0 && ["dorong", "jurus", "pamungkas"].includes(ev.k)) match.tally[ev.k]++; if (ev.k === "gugur" && match.sides.length > 2 && ev.how !== "waktu") { const q = match.sides[ev.i]; toast(ev.i ? `${q.name}: ${HOW[ev.how].toLowerCase()}` : `Gangsingmu ${HOW[ev.how].toLowerCase()}. Tonton sampai selesai ya!`); }
  if (ev.k === "pamungkas") { shout(FAMILIES[ev.fam].ultra, ev.i ? match.sides[ev.i].name : "Jurus Pamungkas!", true, true); if (ev.i === 0) match.done.add("jurus"); }
  if (ev.k === "selesai" && ev.win === 0) { match.tally.ronde++; if (ev.how === "terlempar") match.tally.lempar++; }
  if (ev.k === "dorong" && ev.i === 0) match.done.add("dorong"); if (ev.k === "jurus") { if (match.sides.length < 5 || !ev.i) shout(FAMILIES[ev.fam][match.sides[ev.i].spec.rank >= 2 ? "grown" : "skill"], ev.i ? match.sides[ev.i].name : "", true); if (ev.i === 0) match.done.add("jurus"); }
  if (ev.k === "selesai") { const won = ev.win === 0; match.win[won ? 0 : 1]++; match.ranks = scene.round.ranks; match.log.push({ ...ev, t: scene.round.t }); paintPips(match.win, match.need); shout(match.mode === "ramai" ? (won ? "Kamu menang!" : `${match.sides[match.ranks[0]].name} menang!`) : `${HOW[ev.how]}!`, match.mode === "ramai" ? "" : won ? "Ronde ini milikmu" : "Ronde ini milik lawan"); engine.audio.play(won ? "mission" : "splash"); tip(""); }
}
function next() {
  if (Math.max(...match.win) < match.need) { scene.start(); if (match.online) crowd.news(match.online.d, crowd.net?.data ?? { players: {} }); return; } const win = match.win[0] > match.win[1]; if (match.online) return crowd.finish(win ? "menang" : "kalah"); let pay = ""; if (!match.train) { if (match.mode === "duel") save = win ? { ...save, win: { ...save.win, [match.level]: save.win[match.level] + 1 } } : { ...save, lose: save.lose + 1 }; pay = settle(win, false); } if (win) engine.audio.play("mission"); if (match.tour) return tourEnd(win, pay); if (match.cup) { league.finish(match.cup.key, win, match.win[0], match.win[1]); return openResult({ win, score: match.win, log: match.log, pay, again: "Lihat bagan" }); } openResult({ win, score: match.win, log: match.log, train: match.train, pay, title: title(win), rows: standing() });
}
/** Hasil satu babak turnamen. */
function tourEnd(win, pay) {
  const t = match.tour, C = grow.CUPS[t.c]; let head = `${STAGE[t.r]}: menang!`, note = "", again = "Babak berikutnya"; if (!win) { save = { ...save, tour: null }; head = `Terhenti di ${STAGE[t.r].toLowerCase()}`; note = "Coba lagi, bagannya selalu baru."; again = "Daftar lagi"; } else if (t.r < 2) save = { ...save, tour: { ...t, r: t.r + 1 } }; else { const p = grow.payCup(save, t.c); save = p.save; pay = `${C.icon} Juara ${C.name}: +${p.coin} 🪙  +${p.gem} 💎\n${pay}`; head = `Juara ${C.name}! ${C.icon}`; again = "Turnamen lagi"; engine.audio.play("finish"); }
  keep(); openResult({ win, score: match.win, log: match.log, pay, title: head, note, again });
}
setInterval(() => { if (scene && match) { paintFight(scene); if (match.online) { const q = match.online, d = q.d?.l?.[scene.n]; const slow = q.others.filter((u) => !q.out.has(u) && !q.d?.l?.[scene.n]?.[u]).map((u) => q.names[u]); hold(scene.phase === "tunggu" ? `Menunggu ${slow.slice(0, 2).join(" dan ") || "yang lain"} melepas…` : q.mute || scene.round?.waiting ? `Menunggu sinyal ${q.names[q.mute] ?? q.name}…` : ""); $("aimHint").textContent = scene.phase === "bidik" && q.mode === "duel" && d?.[q.foe] ? `${q.name} sudah melepas. Giliranmu!` : "↔️ Geser layar untuk mengarahkan"; } if (match.train && scene.phase === "tarung") { if (scene.steer) match.steered = (match.steered ?? 0) + 1; if (match.steered > 12) match.done.add("analog"); tip(!match.done.has("analog") ? "analog" : !match.done.has("dorong") ? "dorong" : scene.round.canSkill(0) ? "jurus" : match.done.has("jurus") ? "bebas" : ""); } } }, 1000 / 30);

$("areaGo").onclick = () => { if (place?.peer) crowd.challenge(place.peer); else if (place?.id === "papan") openBoard(); else if (place?.id === "arena") openVersus(save, fight, crowd.on ? (o) => crowd.openGather({ m: o.mode, n: o.n, lv: o.level, ar: o.arena }) : null); else if (place?.id === "panggung") { if (league.on && !league.over) showLeague(); else { league.shown = false; openTour(save, tour); } } else openShop(place?.id); };
$("wallet").onclick = () => { save = grow.today(save); paintWallet(save); paintMissions(save, cloud.status); $("misi").showModal(); }; $("misiClose").onclick = () => $("misi").close();
$("areaMore").onclick = () => { const e = crowd.hello(0); if (e) scene?.cheer?.(); }; $("crowdText").onclick = openBoard; $("hadirClose").onclick = () => $("hadir").close(); $("hadirSolo").onclick = () => { save = { ...save, solo: !save.solo }; keep(); if (save.solo) crowd.drop(); else crowd.join(); people(); };
$("kumpulGo").onclick = () => crowd.startGather(); $("kumpulOut").onclick = () => crowd.leaveGather(); $("kumpul").oncancel = (e) => { e.preventDefault(); crowd.leaveGather(); }; $("tourClose").onclick = () => { $("turnamen").close(); if (league.shown && league.over) league.close(); league.shown = false; };
$("mine").onclick = () => openShop(); $("shopDone").onclick = closeShop; $("versusClose").onclick = () => $("versus").close(); $("release").onclick = () => scene?.release?.();
$("resAgain").onclick = async () => { if (match.cup) { $("result").close(); if (match.online) crowd.clear(); await village(); return showLeague(); } if (match.tour) { $("result").close(); await village(); return openTour(save, tour); } if (match.online && match.mode !== "duel") { const q = match.online, g = { m: q.mode, n: q.seats.length, lv: q.level, ar: "acak" }; $("result").close(); crowd.clear(); await village(); const there = crowd.gathers.find((k) => q.others.includes(k.id)); if (there) crowd.joinGather(there.id); else if (crowd.on) crowd.openGather(g); return; } if (match.online) { $("resAgain").disabled = true; $("resAgain").textContent = "Menunggu…"; $("resNote").textContent = `Menunggu jawaban ${match.online.name}.`; crowd.rematch(); return; } $("result").close(); fight(match.train ? match.level : { level: match.level, mode: match.mode, n: match.n, arena: match.arena }); }; $("resShop").onclick = () => { $("result").close(); if (match.online) crowd.clear(); village({ shop: true }); }; $("resHome").onclick = () => { $("result").close(); if (match.online) crowd.clear(); village(); }; $("result").oncancel = (e) => e.preventDefault();
$("back").onclick = async () => { const q = match?.online; if (!q && match?.cup) { if (!(await askYes("Berhenti bertanding?", "Lawanmu akan menang.", "Berhenti", "Lanjut"))) return; league.finish(match.cup.key, false, 0, 2); return village(); } if (!q) return village(); if (await askYes("Berhenti bertanding?", q.mode === "duel" ? `${q.name} akan menang.` : "Gangsingmu akan berputar sendiri.", "Berhenti", "Lanjut")) crowd.quit(); }; $("w3Retry").onclick = () => village(); $("help").onclick = () => $("guide").showModal(); $("guideClose").onclick = () => $("guide").close();
$("mute").onclick = () => { audio.setMuted(!audio.isMuted()); paint(); }; $("w3Quality").onclick = () => { const q = Object.keys(QUALITY); engine.setQuality(q[(q.indexOf(engine.perf.quality) + 1) % q.length]); paint(); };
document.addEventListener("pointerup", (e) => { audio.unlock(); engine?.audio.resume(); if (e.isPrimary && autoFullscreen()) document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {}); }, { capture: true });
let resting = false; startScreenTime({ watching: () => !!match && scene?.phase === "tarung", onLock: () => { if (!resting) { resting = true; location.replace("../"); } } });
guardTouch(); window.__dg = { cloud, set: (f) => { save = f(save); keep(); }, get scene() { return scene; }, get match() { return match; }, get save() { return save; }, get engine() { return engine; }, fight, village, TRAIN, crowd, tour, league };
cloud.soon(1500); if (grow.payFeats(save).done.length) keep(); crowd.join(); village().then((s) => { if (s && !save.seen) { save = { ...save, seen: true }; keep(); $("guide").showModal(); } });
