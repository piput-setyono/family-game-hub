// Pengaturan awal (nama dan karakter, sekali saja) dan panduan sebelum bermain.
import { $, el } from "./dom.js";
import { characterPicker, markPicked } from "./lobby.js";
import { show3d, styleRows } from "./avatar-view.js";
import { speak, hush } from "./speak.js";
import { packAvatar, randomAvatar, savedAvatar, saveAvatar } from "../core/avatar.js";
import { playName } from "../shared/catalog.js";
import { guideFor, guideKey } from "../shared/guides.js";
import * as audio from "../audio/audio.js";

/** io: { store, getChar(), setChar(id), randomName() }. Selesai ketika pemain menekan "Siap main". */
export function firstSetup({ store, getChar, setChar, randomName, login }) {
  if (store.get("setup")) return Promise.resolve(false);
  const d = $("setupDialog"), step = (n) => { $("setup1").hidden = n !== 1; $("setup2").hidden = n !== 2; };
  const paint = (a) => { styleRows($("setupRows"), a, change); show3d($("setupFace"), packAvatar(a)); }, change = (a) => { saveAvatar(a); audio.play("tap"); paint(a); };
  $("setupName").value = store.get("name") ?? randomName(); $("setupDice").onclick = () => { audio.play("tap"); $("setupName").value = randomName(); };
  characterPicker($("setupChars"), (id) => { setChar(id); markPicked($("setupChars"), id); audio.play("tap"); }); markPicked($("setupChars"), getChar());
  $("setupNext").onclick = () => { audio.play("tap"); if (!$("setupName").value.trim()) $("setupName").value = randomName(); step(2); paint(savedAvatar()); }; $("setupBack").onclick = () => step(1); $("setupRandom").onclick = () => change(randomAvatar());
  $("setupName").onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); $("setupNext").click(); } };
  d.oncancel = (e) => e.preventDefault(); step(1); d.showModal(); $("setupTitle").focus();
  return new Promise((ok) => { $("setupLogin").onclick = () => login().then((a) => { if (a) { store.set("setup", "1"); d.close(); ok(a.name); } }); $("setupDone").onclick = () => { audio.play("coin"); store.set("setup", "1"); d.close(); ok($("setupName").value.trim()); }; });
}

let text = "";
export function openGuide(game, options) {
  const steps = guideFor(game, options); if (!steps || $("guideDialog").open) return;
  $("guideTitle").textContent = `Cara main ${playName(game, options)}`; text = `${playName(game, options)}. ${steps.map((s) => s.d).join(" ")}`;
  $("guideSteps").replaceChildren(...steps.map((s) => el("li", {}, el("div", { class: "gart" }, ...s.i.map((x) => el("i", { class: /^[A-Z]/.test(x) ? "word" : "", textContent: x }))), el("b", { textContent: s.t }), el("p", { textContent: s.d }))));
  $("guideSay").onclick = () => speak(text); $("guideDialog").showModal(); speak(text);
}
/** Otomatis sekali per game di tiap HP; sesudahnya lewat tombol "Cara main". */
export function guideOnce(store, game, options) { const k = `guide.${guideKey(game, options)}`; if (store.get(k) || document.querySelector("dialog[open]")) return; store.set(k, "1"); openGuide(game, options); }
export function closeGuide() { hush(); if ($("guideDialog").open) $("guideDialog").close(); }
