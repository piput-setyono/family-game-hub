// Antarmuka pertarungan: pilihan lawan dan pendamping, batang HP, tombol, dan hasil.
import { $, el } from "../../../js/ui/dom.js";
import { FX, LEVELS, SUPPORT_MAX } from "../data/battle.js";
import { ELEMENTS } from "../data/elements.js";
import { BUBBLE, CATCH } from "../data/forest.js";
import { BLOOD, FOODS } from "../data/care.js";
import { heartLevel } from "../systems/mood.js";
import { levelText, matchup, shownLevel, speciesOf } from "../systems/monster.js";
import { supportsOf } from "../systems/reward.js";

/** Panel sebelum bertarung. */
export function openDuel(save, { onToggle, onStart, blood = 100 }) {
  const mood = heartLevel(save.main), pct = Math.round((mood.f - 1) * 100); $("duelMain").textContent = `${speciesOf(save.main).icon} ${save.main.name}, ${levelText(save.main)}. ${mood.icon} ${mood.name}${pct ? ` (${pct > 0 ? "+" : ""}${pct}%)` : ""}`; $("duelMain").textContent += ` 🩸 Darah ${Math.floor(blood)}%.${blood < BLOOD.low ? " Lebih baik tidur dulu di Rumah Monster." : ""}`; $("duelMain").classList.toggle("lesu", pct < 0); const n = supportsOf(save).length;
  $("duelTeam").replaceChildren(...Object.entries(save.forest).filter(([, m]) => ["owned", "support"].includes(m.st)).map(([slot, m]) => el("button", { type: "button", "data-slot": slot, "aria-pressed": String(m.st === "support"), disabled: m.st !== "support" && n >= SUPPORT_MAX, textContent: `${speciesOf(m).icon} ${m.name} Lv ${m.lv}`, onclick: () => onToggle(slot) }))); $("duelNote").textContent = n ? "Pendamping membantu sendiri. Kamu mengendalikan hewan utama." : "Tanpa pendamping, tidak ada yang menyembuhkan.";
  $("duelLevels").replaceChildren(...Object.entries(LEVELS).map(([id, l]) => el("button", { type: "button", class: `btn ${id === "setara" ? "go" : "alt"}`, "data-level": id, onclick: () => { $("duel").close(); onStart(id); } }, el("b", { textContent: l.name }), el("small", { textContent: `${l.note}, hadiah ${l.shards} ✨` })))); if (!$("duel").open) $("duel").showModal();
}
const effects = (b, u) => b.effects(u).map((k) => FX[k].icon).join("");
export function startFight(b) { const f = b.foe; $("fight").hidden = false; $("foeName").textContent = `${speciesOf(f.m).icon} ${f.m.name} ${f.elements.map((e) => ELEMENTS[e].icon).join("")}`; const vs = matchup(b.main.elements[0], f.elements); if (vs) $("foeName").append(el("i", { class: `vs ${vs}`, role: "img", "aria-label": vs === "unggul" ? "Elemenmu unggul" : "Elemenmu lemah", textContent: vs === "unggul" ? "👍" : "👎" })); $("meName").textContent = `${speciesOf(b.main.m).icon} ${b.main.m.name} ${levelText(b.main.m)}`; $("helpers").replaceChildren(...b.supports.map((u) => el("span", { textContent: `${speciesOf(u.m).icon} ${u.m.name}` }))); }
export function paintFight(b, input) {
  $("foeHp").style.width = `${(b.foe.hp / b.foe.max) * 100}%`; $("foeText").textContent = `${b.foe.hp}/${b.foe.max}`; $("foeFx").textContent = effects(b, b.foe); $("meHp").style.width = `${(b.main.hp / b.main.max) * 100}%`; $("meHp").classList.toggle("low", b.main.hp / b.main.max < 0.3); $("meText").textContent = `${b.main.hp}/${b.main.max}`; $("meFx").textContent = effects(b, b.main); $("meEn").style.width = `${(b.main.energy / b.main.st.energy) * 100}%`;
  const label = (id, w, name, low) => { const n = input.root.querySelector(`[data-key="${id}"]`); if (!n) return; n.classList.toggle("wait", w > 0.8 || low); const t = w > 0.8 ? `${Math.ceil(w)} dtk` : name; if (n.lastElementChild.textContent !== t) n.lastElementChild.textContent = t; }; b.main.skills.forEach((s, i) => s.open && label(`s${i}`, b.wait(s.id), s.name, b.main.energy < s.energy)); label("dodge", b.wait("dodge"), "Hindar", false);
}
/** Tombol tangkap dan makanan kesukaan. st = { chance 0-1, bubbles, food, given, full, busy }. */
export function paintCatch(st) {
  $("catchBox").hidden = !st; if (!st) return; const go = $("catchGo"), p = Math.round(st.chance * 100); go.disabled = st.busy || !st.bubbles || st.full; go.className = p >= 60 ? "good" : p >= 35 ? "mid" : "low"; $("catchText").textContent = st.full ? "Koleksi penuh" : st.bubbles ? `Tangkap ${p}%` : "Gelembung habis"; $("catchLeft").textContent = `${BUBBLE.icon} ${st.bubbles}`;
  const f = FOODS[st.food], n = st.have; $("catchFood").disabled = st.busy || st.full || !n || st.given >= CATCH.foodMax; $("catchFood").textContent = `${f.icon} Kasih ${f.name} (${n})`;
}
export function endFight() { $("fight").hidden = true; $("catchBox").hidden = true; }
/** r = hasil dari systems/reward.js. Pilihan: "lagi" atau "pulang". */
export function openResult(won, name, r, { title, again = "Bertarung lagi", extra = [] } = {}) {
  $("resAgain").textContent = again; $("resTitle").textContent = title ?? (won ? "Menang!" : `${name} perlu istirahat`); const row = (t) => el("li", { textContent: t });
  $("resList").replaceChildren(...extra.map(row), row(`${name}: +${r.exp} EXP${r.ups ? `, naik ke level ${shownLevel(r.save.main)}!` : ""}`), ...r.helpers.map((h) => row(`${h.name}: +${h.exp} EXP${h.ups ? `, naik ke level ${h.lv}!` : ""}`)), ...r.items.map(([i, n]) => row(`${i.icon} ${i.name} ×${n}`)), ...(won ? [] : [row("Hadiah dan level tidak berkurang. Coba hindari lingkaran merah.")])); $("result").showModal(); $("result").oncancel = (e) => e.preventDefault();
  return new Promise((ok) => { for (const [id, v] of [["resAgain", "lagi"], ["resHome", "pulang"]]) $(id).onclick = () => { $("result").close(); ok(v); }; });
}
