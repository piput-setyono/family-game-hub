// Panel antarmuka Monster Pals: awal permainan, kartu monster, batang latihan, dan pertanyaan simpanan.
import { $, el } from "../../../js/ui/dom.js";
import { cleanName } from "../../../js/backend/sanitize.js";
import { ELEMENTS, PERSONALITIES, RARITIES, ROLES } from "../data/elements.js";
import { MAIN_IDS, SPECIES } from "../data/species.js";
import { expNeed, maxLevel, skillsOf, speciesOf, stageName, statsOf } from "../systems/monster.js";
import { summary } from "../systems/save.js";

/** Memilih Hewan Utama, gender, dan nama. onGender dipanggil untuk pratinjau 3D. */
export function pickMain({ onGender, onDone }) {
  let g = "m"; const s = SPECIES[MAIN_IDS[0]], mark = () => { for (const b of $("pickGender").children) b.setAttribute("aria-pressed", String(b.dataset.g === g)); };
  $("pickName").value = ""; $("pickNote").textContent = ""; $("pickAbout").textContent = `${s.stages[0]}. ${s.about}`; $("pickMain").replaceChildren(...MAIN_IDS.map((id) => el("button", { type: "button", "aria-pressed": "true", "data-sp": id }, el("i", { textContent: SPECIES[id].icon }), el("b", { textContent: SPECIES[id].name }))));
  $("pickGender").replaceChildren(...[["m", "Jantan"], ["f", "Betina"]].map(([k, t]) => el("button", { type: "button", "data-g": k, textContent: t, onclick: () => { g = k; mark(); onGender(k); } }))); mark(); $("pick").hidden = false;
  $("pickGo").onclick = () => { const raw = $("pickName").value.trim(), name = raw ? cleanName(raw, 14) : s.stages[0]; if (!name) { $("pickNote").textContent = "Coba nama lain, 2-14 huruf."; return; } $("pick").hidden = true; onDone({ sp: MAIN_IDS[0], gender: g, name }); };
}
const bar = (k, n, max, cls) => el("div", { class: `bar ${cls}`, "aria-label": `${k} ${n} dari ${max}` }, el("i", { style: `width:${Math.min(100, (n / max) * 100)}%` }), el("span", { textContent: `${k} ${n}/${max}` }));
export function paintChip(m) { const need = expNeed(m), top = m.lv >= maxLevel(m); $("monIcon").textContent = speciesOf(m).icon; $("monName").textContent = m.name; $("monLevel").textContent = `Lv ${m.lv}`; $("monExp").style.width = `${top ? 100 : (m.exp / need) * 100}%`; $("mon").hidden = false; }
const STATUS = { hp: ["📱", "Tersimpan di HP ini saja"], kirim: ["⏳", "Mengirim ke akun…"], aman: ["✅", "Tersimpan di akun"], offline: ["📴", "Tersimpan di HP, dikirim saat ada sinyal"], aturan: ["⚠️", "Tersimpan di HP. Aturan database terbaru belum dipasang."] };
export function paintStatus(status, account) { const [icon, text] = STATUS[status]; $("saveIcon").textContent = icon; $("saveIcon").setAttribute("aria-label", text); $("saveText").textContent = `${icon} ${text}${account ? ` ${account.name} ★` : ""}`; $("saveCard").hidden = !!account; }

let shown = "main";
/** Kartu monster: semua milik pemain, dengan statistik dan skill. onRename(slot, nama). */
export function openCard(save, onRename, slot = shown) {
  const all = { main: save.main, ...save.forest }; shown = all[slot] ? slot : "main"; const m = all[shown], s = speciesOf(m), st = statsOf(m), top = m.lv >= maxLevel(m), row = (k, v) => el("div", {}, el("small", { textContent: k }), el("b", { textContent: v }));
  $("cardTabs").replaceChildren(...Object.entries(all).map(([k, x]) => el("button", { type: "button", "data-slot": k, "aria-pressed": String(k === shown), textContent: `${speciesOf(x).icon} ${x.name}`, onclick: () => openCard(save, onRename, k) })));
  $("cardBody").replaceChildren(el("div", { class: "monhead" }, el("i", { textContent: s.icon }), el("div", {}, el("h2", { textContent: m.name }), el("small", { textContent: `${stageName(m)}, ${s.elements.map((e) => `${ELEMENTS[e].icon} ${ELEMENTS[e].name}`).join(" dan ")}` }))),
    top ? bar("Level", m.lv, maxLevel(m), "exp") : bar(`Level ${m.lv}, EXP`, m.exp, expNeed(m), "exp"),
    el("div", { class: "facts" }, row("Peran", ROLES[s.role]), row("Kelangkaan", RARITIES[s.rarity]), row("Sifat", PERSONALITIES[m.per]), ...(m.g ? [row("Gender", m.g === "f" ? "Betina" : "Jantan")] : [])),
    el("div", { class: "facts stats" }, row("HP", st.hp), row("Serang", st.attack), row("Tahan", st.defense), row("Cepat", st.speed), row("Energi", st.energy)),
    el("ul", { class: "skills" }, ...skillsOf(m).map((k) => el("li", { class: k.open ? "" : "shut" }, el("i", { textContent: k.open ? k.icon : "🔒" }), el("b", { textContent: k.name }), el("small", { textContent: k.open ? `Tingkat ${k.tier}, energi ${k.energy}, tunggu ${String(k.cd).replace(".", ",")} dtk` : `Terbuka di level ${k.level}` })))));
  $("nameEdit").value = m.name; $("nameNote").textContent = ""; $("nameForm").onsubmit = (e) => { e.preventDefault(); const name = cleanName($("nameEdit").value, 14); if (!name) { $("nameNote").textContent = "Coba nama lain, 2-14 huruf."; return; } if (name !== m.name) openCard(onRename(shown, name), onRename, shown); $("nameEdit").blur(); };
  if (!$("card").open) $("card").showModal();
}
/** Batang HP boneka, energi, dan waktu tunggu tombol. */
export function paintTraining(t, input) {
  $("trainBox").hidden = !t; if (!t) return; $("dummyHp").style.width = `${(t.hp / t.max) * 100}%`; $("dummyText").textContent = t.back ? "Boneka bangun lagi…" : `Boneka ${t.hp}/${t.max}`; $("energy").style.width = `${(t.energy / t.stats.energy) * 100}%`; $("energyText").textContent = `Energi ${Math.floor(t.energy)}`;
  t.skills.forEach((s, i) => { const w = t.wait(s.id), n = input.root.querySelector(`[data-key="s${i}"]`); if (!n || !s.open) return; n.classList.toggle("wait", w > 0.8 || t.energy < s.energy); const label = w > 0.8 ? `${Math.ceil(w)} dtk` : s.name; if (n.lastElementChild.textContent !== label) n.lastElementChild.textContent = label; });
}
const pool = []; let turn = 0;
export function pop(at, text, cls = "") { if (!at) return; const n = (pool[turn] ??= $("world3d").appendChild(el("b", { class: "pop" }))); turn = (turn + 1) % 8; n.className = "pop"; n.textContent = text; n.style.left = `${at.x}px`; n.style.top = `${at.y}px`; void n.offsetWidth; n.className = `pop on ${cls}`; }
/** Pertanyaan saat ada dua simpanan, atau progres tamu yang belum masuk akun. Hasil "a" atau "b". */
export function askSave(kind, a, b) {
  const two = kind === "beda"; $("askTitle").textContent = two ? "Ada dua progres" : `Bawa progres tamu ke akun ${b.name}?`; $("askText").textContent = two ? "Akun ini juga dimainkan di perangkat lain. Pilih yang mau diteruskan; yang lain akan ditimpa." : `Di HP ini ada ${summary(a)}.`;
  $("askA").textContent = two ? `HP ini: ${summary(a)}` : "Ya, bawa"; $("askB").textContent = two ? `Akun: ${summary(b)}` : "Tidak, mulai baru"; $("ask").showModal(); $("ask").oncancel = (e) => e.preventDefault();
  return new Promise((ok) => { for (const [id, v] of [["askA", "a"], ["askB", "b"]]) $(id).onclick = () => { $("ask").close(); ok(v); }; });
}
