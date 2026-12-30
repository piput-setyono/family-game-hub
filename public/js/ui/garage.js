// Bengkel Balap Mobil Rakitan: memilih suku cadang, lalu mode balapan.
import { $, el, show, toast } from "./dom.js";
import { AI_LEVEL } from "../shared/rakit-ai.js";
import { CIRCUITS, PARTS, PART_KEYS, RAKIT, SPRINTS, TRACKS, kitBars, kitName } from "../shared/rakit.js";
import { MODES, SOLO, medalOf, planRace } from "../shared/rakit-mode.js";
import { bestOf, lastPlan, myKit, saveKit, savePlan } from "../games/rakit/store.js";
import { clockText } from "../shared/naga.js";
import * as audio from "../audio/audio.js";

let view = null, io = null, kit = "000000";
const setKit = (code) => { kit = code; saveKit(code); paint(); view?.show(code); };
function paint() {
  $("kitName").textContent = kitName(kit);
  $("kitRows").replaceChildren(...PART_KEYS.map((k, i) => {
    const { label, icon, items } = PARTS[k], n = Number(kit[i]), it = items[n], turn = (d) => { audio.play("tap"); setKit(kit.slice(0, i) + ((n + d + items.length) % items.length) + kit.slice(i + 1)); }, arrow = (d, t, say) => el("button", { type: "button", class: "round sm", textContent: t, "aria-label": `${label} ${say}`, onclick: () => turn(d) });
    const mid = el("div", { class: "partname" }, el("b", { textContent: it.name }), it.tag && el("small", { textContent: it.tag })); if (it.color) { const s = el("i", { class: "swatch" }); s.style.background = it.color; mid.prepend(s); }
    return el("li", { "data-part": k }, el("span", { textContent: icon, title: label }), arrow(-1, "‹", "sebelumnya"), mid, arrow(1, "›", "berikutnya"));
  }));
  $("kitBars").replaceChildren(...Object.entries(kitBars(kit)).map(([name, v]) => { const i = el("i"); i.style.transform = `scaleX(${v.toFixed(3)})`; return el("li", {}, el("span", { textContent: name }), el("b", {}, i)); }));
}
/** act: { onLocal(plan), onRoom(options), onDone(), onBack() }. inRoom: dibuka dari lobby, hanya untuk mengganti rakitan. */
export async function openGarage(act, { inRoom = false } = {}) {
  closeGarage(); io = act; kit = myKit(); show("garage"); paint(); $("kitModes").hidden = inRoom; $("kitDone").hidden = !inRoom; $("garageBack").hidden = inRoom;
  $("kitModes").replaceChildren(...Object.entries(MODES).map(([id, m]) => el("button", { type: "button", class: `btn ${id === "bareng" ? "alt" : "go"}`, "data-mode": id, onclick: () => { audio.play("tap"); openPlan(id); } }, el("i", { textContent: m.icon }), el("span", { textContent: m.name }))));
  $("garageBack").onclick = () => { audio.play("tap"); io.onBack(); }; $("kitDone").onclick = () => { audio.play("tap"); io.onDone(); };
  $("kitRandom").onclick = () => { audio.play("tap"); setKit(PART_KEYS.map((k) => Math.floor(Math.random() * PARTS[k].items.length)).join("")); };
  try { const { GarageView } = await import("../core/garage-view.js"); if (document.body.dataset.screen !== "garage") return; view = new GarageView($("kitView")); await view.open(kit); } catch (e) { console.warn("bengkel", e); view = null; toast("Gambar mobil belum bisa ditampilkan, tetapi kamu tetap bisa merakit."); }
}
export function closeGarage() { view?.close(); view = null; if ($("planDialog").open) $("planDialog").close(); }

// ---- Pilihan balapan
function openPlan(mode) {
  if (mode === "bareng") return io.onRoom({ ...lastPlan() });
  const p = { sub: "latihan", format: "sirkuit", track: "taman", jalur: "desa", laps: 2, total: 4, aiLevel: "mudah", ...lastPlan(), mode }, d = $("planDialog"), set = (k, v) => { p[k] = v; audio.play("tap"); draw(); };
  const chips = (label, key, list) => el("fieldset", {}, el("legend", { textContent: label }), el("div", { class: "chips" }, ...list.map(([v, t, sub]) => el("button", { type: "button", "data-pick": `${key}:${v}`, "aria-pressed": String(String(p[key]) === String(v)), onclick: () => set(key, v) }, el("b", { textContent: t }), sub && el("small", { textContent: sub })))));
  function draw() {
    const plan = planRace(p), sprint = p.format === "sprint", best = plan.free ? null : bestOf(plan.key), medal = best && medalOf(plan.options, best.ms); $("planTitle").textContent = `${MODES[mode].icon} ${MODES[mode].name}`;
    $("planBody").replaceChildren(...[
      mode === "solo" && chips("Mau apa?", "sub", Object.entries(SOLO).map(([id, s]) => [id, `${s.icon} ${s.name}`, s.say])),
      mode === "ai" && chips("Jumlah mobil, termasuk kamu", "total", Array.from({ length: RAKIT.MAX - 1 }, (_, i) => [i + 2, String(i + 2)])),
      mode === "ai" && chips("Kepintaran komputer", "aiLevel", Object.entries(AI_LEVEL).map(([id, l]) => [id, l.name])),
      chips("Jenis balapan", "format", [["sirkuit", "🔁 Sirkuit", "Berputar beberapa kali"], ["sprint", "➡️ Sprint", "Sekali jalan sampai finis"]]),
      chips(sprint ? "Jalur" : "Lintasan", sprint ? "jalur" : "track", (sprint ? SPRINTS : CIRCUITS).map((t) => [t, TRACKS[t].name, TRACKS[t].len])),
      !sprint && !plan.free && chips("Putaran", "laps", [1, 2, 3, 5].map((n) => [n, String(n)])),
    ].filter(Boolean)); $("planBest").textContent = best ? `Waktu terbaikmu ${clockText(best.ms, true)} ${medal?.[1] ?? ""} dengan ${kitName(best.kit)}` : plan.free ? "Tanpa hasil dan peringkat." : "Belum ada waktu terbaik di balapan ini.";
  }
  draw(); $("planGo").onclick = () => { savePlan(p); d.close(); io.onLocal(planRace(p)); }; $("planNo").onclick = () => d.close(); d.showModal(); $("planBody").scrollTop = 0;
}
