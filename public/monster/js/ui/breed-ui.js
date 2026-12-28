// Panel sarang telur: memilih induk, buku resep, dan menyambut monster yang baru menetas.
import { $, el } from "../../../js/ui/dom.js";
import { cleanName } from "../../../js/backend/sanitize.js";
import { RECIPES, STAR_LEVEL } from "../data/breed.js";
import { ELEMENTS, RARITIES } from "../data/elements.js";
import { SPECIES } from "../data/species.js";
import { canParent, known, recipeOf, whyNot } from "../systems/breed.js";
import { skillsOf, speciesOf, starsFor } from "../systems/monster.js";

const WHY = { kurang: "Pilih dua induk dulu.", penuh: "Koleksimu penuh. Lepas satu monster dulu, karena telur butuh tempat.", resep: "Keduanya tidak bisa menjadi induk.", telur: "Masih ada telur di sarang.", sibuk: "Salah satunya sedang bertugas." };
/** Bintang bayi sudah bisa diketahui sebelum mulai, dan apa yang membuatnya lebih baik. */
function babyNote(save, picked) { const avg = picked.reduce((n, k) => n + save.forest[k].lv, 0) / 2, q = starsFor(avg), next = STAR_LEVEL[q]; return `Menetas dalam 3 menit menjadi bayi level 1 bintang ${"⭐".repeat(q)}.${next ? ` Rata-rata level induk ${next} memberi ${"⭐".repeat(q + 1)}.` : ""}`; }
export function openBreed(save, picked, { onPick, onStart }) {
  const list = Object.entries(save.forest).filter(([, m]) => canParent(m) && ["owned", "support"].includes(m.st)), why = whyNot(save, ...picked), pair = picked.length === 2 && recipeOf(...picked.map((k) => save.forest[k].sp));
  $("breedPals").replaceChildren(...list.map(([slot, m]) => el("button", { type: "button", "data-slot": slot, "aria-pressed": String(picked.includes(slot)), textContent: `${speciesOf(m).icon} ${m.name} Lv ${m.lv}${m.st === "support" ? " 🤝" : ""}`, onclick: () => onPick(slot) })));
  $("breedBook").replaceChildren(...Object.entries(RECIPES).map(([k, sp]) => el("li", { class: pair === sp ? "on" : "" }, el("b", { textContent: `${k.split("+").map((x) => SPECIES[x].icon).join(" + ")} =` }), el("span", { textContent: known(save, sp) ? `${SPECIES[sp].icon} ${SPECIES[sp].name}` : "❓ Belum ditemukan" }))), el("li", { class: pair && !SPECIES[pair].bred ? "on" : "" }, el("b", { textContent: pair && !SPECIES[pair].bred ? `${SPECIES[pair].icon} + ${SPECIES[pair].icon} =` : "Dua sejenis =" }), el("span", { textContent: pair && !SPECIES[pair].bred ? `⭐ ${SPECIES[pair].name} yang lebih kuat` : "⭐ Jenis yang sama, lebih kuat" })));
  $("breedNote").textContent = why === "penuh" ? WHY.penuh : list.length < 2 ? "Kamu butuh dua teman hutan yang ditangkap di alam. Cari lagi di Hutan Hijau." : why ? WHY[why] : babyNote(save, picked); $("breedGo").disabled = !!why; $("breedGo").onclick = onStart; if (!$("breed").open) $("breed").showModal();
}
/** Hasil: nama yang dipilih pemain. */
export function openBorn(m, first) {
  const s = speciesOf(m); $("bornIcon").textContent = s.icon; $("bornTitle").textContent = `${s.name} menetas!`; $("bornText").textContent = `${first ? "Penemuan baru! " : ""}${s.about} ${s.elements.map((e) => `${ELEMENTS[e].icon} ${ELEMENTS[e].name}`).join(" dan ")}, ${RARITIES[s.rarity].toLowerCase()}, level ${m.lv}. Bintang ${"⭐".repeat(m.b?.q ?? 1)}, lebih kuat dari kedua induknya. Skill pertama: ${skillsOf(m)[0].name}.`; $("bornName").value = m.name; $("bornNote").textContent = ""; $("born").showModal(); $("bornGo").focus(); $("born").oncancel = (e) => e.preventDefault();
  return new Promise((ok) => { $("bornGo").onclick = () => { const name = cleanName($("bornName").value.trim() || m.name, 14); if (!name) { $("bornNote").textContent = "Coba nama lain, 2-14 huruf."; return; } $("born").close(); ok(name); }; });
}
