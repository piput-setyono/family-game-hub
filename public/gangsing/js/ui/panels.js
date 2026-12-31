// Panel Dunia Gangsing: bengkel, pilihan lawan, tampilan tanding, dan hasil.
import { $, el } from "../../../js/ui/dom.js";
import { BLADES, CORES, FAMILIES, FEET, LAUNCHERS, POWER_NAMES, SLOTS, SLOT_IDS, power } from "../data/parts.js";
import { LEVELS } from "../systems/ai.js";
import { HOW, RULE, greenOf } from "../systems/battle.js";
import { emblemUrl } from "../entities/emblem.js";

const famOf = (kit) => BLADES[kit.blade].fam;
export function paintMine(kit) { $("mineIcon").src = emblemUrl(famOf(kit)); $("mineName").textContent = BLADES[kit.blade].name; $("mineParts").textContent = `${CORES[kit.core].name}, ${FEET[kit.foot].name}, ${LAUNCHERS[kit.launcher].name}`; }
export function paintArea(p) { $("area").hidden = !p; if (!p) return; $("areaIcon").textContent = p.icon; $("areaName").textContent = p.name; $("areaNote").textContent = p.note; $("areaGo").textContent = p.act; $("areaGo").disabled = !!p.wait; $("areaMore").hidden = !p.more; $("areaMore").textContent = p.more ?? ""; }

let tab = "blade";
/** Bengkel. pick(slot, id) dipanggil saat komponen diganti. */
export function paintShop(kit, pick) {
  $("shopName").textContent = BLADES[kit.blade].name; $("shopTabs").replaceChildren(...SLOT_IDS.map((k) => el("button", { type: "button", "data-tab": k, "aria-pressed": String(k === tab), textContent: SLOTS[k].name, onclick: () => { tab = k; paintShop(kit, pick); } })));
  const sub = (k, v) => (k === "blade" ? FAMILIES[v.fam].skill : k === "launcher" ? v.about : v.about), art = (k, v) => (k === "blade" ? el("img", { src: emblemUrl(v.fam), alt: "" }) : el("i", { style: `background:${v.color}` }));
  $("shopCards").replaceChildren(...Object.entries(SLOTS[tab].list).map(([id, v]) => el("button", { type: "button", "data-part": id, "aria-pressed": String(kit[tab] === id), onclick: () => pick(tab, id) }, art(tab, v), el("b", { textContent: v.name }), el("small", { textContent: sub(tab, v) }))));
  const F = FAMILIES[famOf(kit)], L = LAUNCHERS[kit.launcher]; $("shopAbout").textContent = tab === "blade" ? `Roh ${F.name}, ${F.spirit}. ${F.skill}: ${F.about}` : tab === "launcher" ? `Peluncur menentukan ayunan awal. ${L.about}.` : `${SLOTS[tab].list[kit[tab]].name}: ${SLOTS[tab].list[kit[tab]].about.toLowerCase()}.`;
  const now = power(kit), old = paintShop.old ?? now; $("shopStats").replaceChildren(...Object.entries(POWER_NAMES).map(([k, name]) => { const v = Math.round(now[k]), d = v - Math.round(old[k]), bar = el("i", { style: `transform:scaleX(${Math.min(1, v / 110)})` }); return el("div", { class: "stat2", "data-stat": k }, el("span", { textContent: name }), el("u", {}, bar), el("em", { class: d > 0 ? "naik" : d < 0 ? "turun" : "", textContent: `${v}${d ? (d > 0 ? "▲" : "▼") : ""}` })); })); paintShop.old = now;
}
export const TRAIN = { name: "Latihan", icon: "🎯", note: "Lawan diam, dengan petunjuk" };
const NOTES = { mudah: "Santai, jarang menekan tombol", sedang: "Mulai memilih waktu", sulit: "Cepat dan tepat", ahli: "Hampir tanpa salah" };
export function openVersus(save, go) {
  $("versusList").replaceChildren(...[["latihan", TRAIN], ...Object.entries(LEVELS)].map(([id, L]) => el("button", { type: "button", "data-level": id, onclick: () => { $("versus").close(); go(id); } }, el("i", { textContent: L.icon }), el("b", { textContent: L.name }), el("small", { textContent: L.note ?? `${NOTES[id]}${save.win[id] ? ` · ${save.win[id]} menang` : ""}` })))); $("versus").showModal();
}
/** Tampilan tanding. */
export function startFight(sides) { $("fight").hidden = false; const l = sides[0].spec.launcher, g = greenOf(l); $("green").style.left = `${(0.5 - g) * 100}%`; $("green").style.right = `${(0.5 - g) * 100}%`; for (const [i, id] of ["me", "foe"].entries()) { $(`${id}Icon`).src = emblemUrl(sides[i].spec.fam); $(`${id}Name`).textContent = sides[i].name; } }
export function paintPips(win, need = RULE.WINS) { for (const [i, id] of ["me", "foe"].entries()) $(`${id}Pips`).textContent = "🏆".repeat(win[i]) + "⚪".repeat(Math.max(0, need - win[i])); }
export function paintFight(scene) {
  const R = scene.round; if (scene.phase === "bidik") { $("needle").style.left = `${scene.at * 100}%`; }
  for (const [i, id] of ["me", "foe"].entries()) { const t = R?.tops[i], k = t ? Math.max(0, t.spin / 100) : 1; $(`${id}Spin`).style.transform = `scaleX(${Math.min(1, k)})`; const box = $(`${id}Spin`).parentElement; box.classList.toggle("low", k < 0.3); box.classList.toggle("pulih", !!t && t.heal > 0); box.lastElementChild.textContent = `Putaran ${t ? Math.max(0, Math.round(t.spin)) : ""}`; $(`${id}Lock`).style.transform = `scaleX(${t ? Math.max(0, t.lock / t.lockFull) : 1})`; $(`${id}Soul`).style.transform = `scaleX(${t ? t.en / RULE.MAX : 0})`; }
  const root = scene.e.input.root, push = root.querySelector('[data-key="push"]'), skill = root.querySelector('[data-key="skill"]'); if (R && push) { const a = R.canPush(0), b = R.canSkill(0); push.classList.toggle("wait", !a); skill.classList.toggle("wait", !b); skill.classList.toggle("siap", b); }
}
export function shout(text, small = "", soft = false) { const n = $("ready"); n.classList.toggle("kecil", soft); n.replaceChildren(text, ...(small ? [el("small", { textContent: small })] : [])); n.classList.remove("on"); void n.offsetWidth; n.classList.add("on"); }
export function openResult({ win, score, log, train, title = "", note = "", again = "Main lagi" }) { $("resNote").textContent = note; $("resAgain").textContent = again; $("resAgain").disabled = false; $("resTitle").textContent = title ? title : train ? "Latihan selesai!" : win ? "Kamu menang! 🏆" : "Kali ini lawan menang"; $("resList").replaceChildren(...(train ? [] : [el("li", { textContent: `Skor ${score[0]} : ${score[1]}` })]), ...log.map((r, i) => el("li", { textContent: `Ronde ${i + 1}: ${r.win === 0 ? "kamu" : "lawan"} menang, ${r.win === 0 ? "lawan" : "kamu"} ${LOSS[r.how]} (${Math.round(r.t)} detik)` }))); $("result").showModal(); }
const LOSS = { habis: "habis putaran", terlempar: "terlempar", terlepas: "terlepas", waktu: "kalah putaran saat waktu habis" };
export { HOW };

// ---- Kampung bersama ----
export function paintCrowd(text, on) { $("crowdText").textContent = text; $("crowd").hidden = !text; $("emoteBtn").hidden = !on; if (!on) $("emotes").hidden = true; }
export function paintEmotes(list, say) { $("emotes").replaceChildren(...list.map(([icon, text], i) => el("button", { type: "button", "data-emote": i, "aria-label": text, title: text, textContent: icon, onclick: () => { $("emotes").hidden = true; $("emoteBtn").setAttribute("aria-expanded", "false"); say(i); } }))); $("emoteBtn").onclick = () => { const h = ($("emotes").hidden = !$("emotes").hidden); $("emoteBtn").setAttribute("aria-expanded", String(!h)); }; }
const STATE = ["Di kampung", "Sedang bertanding", "Sedang merakit"];
export function paintBoard({ people, solo, note, asked }, ask) {
  // Digambar ulang hanya bila isinya berubah, supaya ketukan tidak hilang saat kabar posisi terus datang.
  const sig = JSON.stringify([people, solo, note, asked]); if (paintBoard.sig === sig && $("hadirList").childElementCount) return; paintBoard.sig = sig;
  $("hadirNote").textContent = note; $("hadirSolo").textContent = solo ? "Main bersama" : "Main sendiri"; $("hadirList").replaceChildren(...people.map((p) => { const b = p.card ? BLADES[p.card.kit.blade] : null; return el("li", { "data-peer": p.me ? "aku" : p.id }, el("img", { src: emblemUrl(b?.fam ?? "naga"), alt: "" }), el("b", { textContent: p.me ? `${p.name} (kamu)` : p.name }), el("small", { textContent: `${STATE[p.f] ?? STATE[0]}${b ? ` · ${b.name}` : ""}${p.card?.w ? ` · ${p.card.w} menang` : ""}` }), p.me ? null : el("button", { type: "button", class: "btn go sm", "data-ask": p.id, disabled: !!asked || p.f !== 0, textContent: asked === p.id ? "Menunggu…" : "Ajak", onclick: () => ask(p.id) })); }));
}
/** Pertanyaan ya atau tidak; menjawab "tidak" sendiri sesudah `wait` milidetik. */
export function askYes(title, text, yes, no, wait = 0) { const d = $("ask"); $("askTitle").textContent = title; $("askText").textContent = text; $("askYes").textContent = yes; $("askNo").textContent = no; return new Promise((done) => { let timer = 0; const end = (v) => { clearTimeout(timer); d.onclose = null; if (d.open) d.close(); done(v); }; $("askYes").onclick = () => end(true); $("askNo").onclick = () => end(false); d.onclose = () => end(false); if (wait) timer = setTimeout(() => end(false), wait); d.showModal(); }); }
export function hold(text) { $("hold").hidden = !text; if ($("hold").textContent !== text) $("hold").textContent = text; }
