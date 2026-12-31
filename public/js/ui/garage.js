// Bengkel Balap Mobil Rakitan: memilih suku cadang, lalu mode balapan.
import { $, el, show, toast } from "./dom.js";
import { AI_LEVEL } from "../shared/rakit-ai.js";
import { CIRCUITS, PARTS, PART_KEYS, PRESETS, RAKIT, SPRINTS, TRACKS, TYPES, kitBars, kitName, kitType } from "../shared/rakit.js";
import { lapMax } from "../shared/games.js";
import { MODES, SOLO, medalOf, planRace } from "../shared/rakit-mode.js";
import { bestOf, lastPlan, myKit, saveKit, savePlan } from "../games/rakit/store.js";
import { clockText } from "../shared/naga.js";
import * as audio from "../audio/audio.js";

let view = null, io = null, kit = "", tab = "mobil";
const setKit = (code) => { audio.play("tap"); kit = code; saveKit(code); paint(); view?.show(code); }, setTab = (t) => { audio.play("tap"); tab = t; paint(); view?.look(t); };
const EFFECT = { top: "Laju", accel: "Tarikan", turn: "Belok", rough: "Tanah", wet: "Air", tough: "Kokoh", power: "Turbo", len: "Turbo", fill: "Isi turbo" };
/** Paling banyak tiga kelebihan dan kekurangan, kelebihan lebih dulu. */
const effects = (mod) => { const seen = new Set(); return Object.entries(mod).filter(([k]) => EFFECT[k]).sort((a, b) => b[1] - a[1]).filter(([k]) => !seen.has(EFFECT[k]) && seen.add(EFFECT[k])).slice(0, 3).map(([k, v]) => el("i", { class: v > 0 ? "up" : "down", textContent: `${EFFECT[k]} ${v > 0 ? "▲" : "▼"}` })); };
function card(type, name, tag, photo, on, pick, extra = [], attr = {}) { const t = TYPES[type], b = el("button", { type: "button", class: "partcard", "aria-pressed": String(on), onclick: pick, ...attr }, el("em", { textContent: t.name }), el("img", { src: `./assets/parts/${photo}.webp`, alt: "", width: 300, height: 184 }), el("b", { textContent: name }), el("small", { textContent: tag }), extra.length ? el("span", { class: "fx" }, ...extra) : null); b.style.setProperty("--t", t.color); return b; }
function paint() {
  $("kitName").textContent = kitName(kit); const i = PART_KEYS.indexOf(tab), now = kitType(kit);
  $("kitTabs").replaceChildren(...[["mobil", "🏁", "Jenis"], ...PART_KEYS.map((k) => [k, PARTS[k].icon, PARTS[k].label])].map(([k, icon, label]) => el("button", { type: "button", "data-tab": k, "aria-pressed": String(k === tab), onclick: () => setTab(k) }, el("i", { textContent: icon }), el("span", { textContent: label }))));
  $("kitCards").dataset.of = tab; $("kitCards").replaceChildren(...(tab === "mobil" ? Object.entries(PRESETS).map(([t, code]) => card(t, PARTS.bodi.items[Number(code[1])].name, TYPES[t].tag, `mobil_${code[1]}`, now.pure && now.type === t, () => setKit(code), [], { "data-preset": t }))
    : tab === "cat" ? PARTS.cat.items.map((p, n) => { const b = el("button", { type: "button", class: "paint", "aria-label": p.name, "aria-pressed": String(Number(kit[i]) === n), "data-item": String(n), onclick: () => setKit(kit.slice(0, i) + n + kit.slice(i + 1)) }); b.style.background = p.color; return b; })
      : PARTS[tab].items.map((p, n) => card(p.type, p.name, p.tag, `${tab}_${n}`, Number(kit[i]) === n, () => setKit(kit.slice(0, i) + n + kit.slice(i + 1)), effects(p.mod), { "data-item": String(n) }))));
  $("kitBars").replaceChildren(...Object.entries(kitBars(kit)).map(([name, v]) => { const x = el("i"); x.style.transform = `scaleX(${v.toFixed(3)})`; return el("li", {}, el("span", { textContent: name }), el("b", {}, x)); }));
}
/** act: { onLocal(plan), onRoom(options), onDone(), onBack() }. inRoom: dibuka dari lobby, hanya untuk mengganti rakitan. */
export async function openGarage(act, { inRoom = false } = {}) {
  closeGarage(); io = act; kit = myKit(); tab = "mobil"; show("garage"); paint(); $("kitModes").hidden = inRoom; $("kitDone").hidden = !inRoom; $("garageBack").hidden = inRoom;
  $("kitModes").replaceChildren(...Object.entries(MODES).map(([id, m]) => el("button", { type: "button", class: `btn ${id === "bareng" ? "alt" : "go"}`, "data-mode": id, onclick: () => { audio.play("tap"); openPlan(id); } }, el("i", { textContent: m.icon }), el("span", { textContent: m.name }))));
  $("garageBack").onclick = () => { audio.play("tap"); io.onBack(); }; $("kitDone").onclick = () => { audio.play("tap"); io.onDone(); };
  $("kitRandom").onclick = () => { setKit(PART_KEYS.map((k) => Math.floor(Math.random() * PARTS[k].items.length)).join("")); };
  try { const { GarageView } = await import("../core/garage-view.js"); if (document.body.dataset.screen !== "garage") return; view = new GarageView($("kitView")); await view.open(kit); view?.look(tab); } catch (e) { console.warn("bengkel", e); view = null; toast("Gambar mobil belum bisa ditampilkan, tetapi kamu tetap bisa merakit."); }
}
export function closeGarage() { view?.close(); view = null; if ($("planDialog").open) $("planDialog").close(); }

// ---- Pilihan balapan
function openPlan(mode) {
  if (mode === "bareng") return io.onRoom({ ...lastPlan() });
  const p = { sub: "latihan", format: "sirkuit", track: "langit", jalur: "aksi", laps: 2, total: 4, aiLevel: "mudah", ...lastPlan(), mode }, d = $("planDialog"), set = (k, v) => { p[k] = v; p.laps = Math.min(p.laps, lapMax(p)); audio.play("tap"); draw(); };
  const chips = (label, key, list) => el("fieldset", {}, el("legend", { textContent: label }), el("div", { class: "chips" }, ...list.map(([v, t, sub]) => el("button", { type: "button", "data-pick": `${key}:${v}`, "aria-pressed": String(String(p[key]) === String(v)), onclick: () => set(key, v) }, el("b", { textContent: t }), sub && el("small", { textContent: sub })))));
  function draw() {
    const plan = planRace(p), sprint = p.format === "sprint", best = plan.free ? null : bestOf(plan.key), medal = best && medalOf(plan.options, best.ms); $("planTitle").textContent = `${MODES[mode].icon} ${MODES[mode].name}`;
    $("planBody").replaceChildren(...[
      mode === "solo" && chips("Mau apa?", "sub", Object.entries(SOLO).map(([id, s]) => [id, `${s.icon} ${s.name}`, s.say])),
      mode === "ai" && chips("Jumlah mobil, termasuk kamu", "total", Array.from({ length: RAKIT.MAX - 1 }, (_, i) => [i + 2, String(i + 2)])),
      mode === "ai" && chips("Kepintaran komputer", "aiLevel", Object.entries(AI_LEVEL).map(([id, l]) => [id, l.name])),
      chips("Jenis balapan", "format", [["sirkuit", "🔁 Sirkuit", "Berputar beberapa kali"], ["sprint", "➡️ Sprint", "Sekali jalan sampai finis"]]),
      ...(sprint ? [["Jalur", "jalur", SPRINTS]] : [["Sirkuit pendek", "track", CIRCUITS.filter((t) => !TRACKS[t].km)], ["Sirkuit panjang", "track", CIRCUITS.filter((t) => TRACKS[t].km)]]).map(([name, key, ids]) => chips(name, key, ids.map((t) => [t, `${TRACKS[t].stunt ? "🎢 " : ""}${TRACKS[t].name}`, TRACKS[t].len]))),
      !sprint && !plan.free && chips("Putaran", "laps", [1, 2, 3, 5].filter((n) => n <= lapMax(p)).map((n) => [n, String(n)])),
    ].filter(Boolean)); $("planBest").textContent = best ? `Waktu terbaikmu ${clockText(best.ms, true)} ${medal?.[1] ?? ""} dengan ${kitName(best.kit)}` : plan.free ? "Tanpa hasil dan peringkat." : "Belum ada waktu terbaik di balapan ini.";
  }
  draw(); $("planGo").onclick = () => { savePlan(p); d.close(); io.onLocal(planRace(p)); }; $("planNo").onclick = () => d.close(); d.showModal(); $("planBody").scrollTop = 0;
}
