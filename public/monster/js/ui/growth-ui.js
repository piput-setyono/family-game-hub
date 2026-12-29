// Panel evolusi dan Power Fusion Hewan Utama.
import { $, el } from "../../../js/ui/dom.js";
import { CRYSTAL, FUSE_MAX, FUSE_TOTAL, PATHS, STAGE_NAMES } from "../data/growth.js";
import { fuse, fuseCost, fuseOf, fuseTotal, nextStage, spent } from "../systems/growth.js";
import { TRAITS } from "../data/traits.js";
import { traitNow } from "../systems/mood.js";
import { levelText, speciesOf, stageName, statsOf } from "../systems/monster.js";

/** Dua tombol di kartu Hewan Utama. */
export function growButtons(save, acts) {
  const n = nextStage(save), m = save.main, b = (id, text, cls, on) => el("button", { type: "button", class: `btn sm ${cls}`, "data-grow": id, textContent: text, onclick: on });
  return el("div", { class: "row grow2" }, ...(n ? [b("evo", n.ready ? "🌟 Siap berevolusi!" : "🌟 Evolusi", n.ready ? "go pulse" : "alt", acts.onEvo)] : []), b("fuse", `${CRYSTAL.icon} Power Fusion ${fuseTotal(m)}/${FUSE_TOTAL}`, "alt", acts.onFusion), b("guide", "📖 Panduan", "plain", acts.onGuide), ...(save.prog.re ? [] : [b("repick", "🔄 Pilih ulang", "plain", acts.onRepick)]));
}
export function openEvo(save, onGo) {
  const n = nextStage(save), m = save.main, name = speciesOf(m).stages[n.stage]; $("evoTitle").textContent = `${m.name} menuju ${name}`;
  $("evoList").replaceChildren(...n.list.map((x) => el("li", { class: x.now >= x.need ? "done" : "" }, el("b", { textContent: `${x.now >= x.need ? "✅" : "⬜"} ${x.text}` }), el("span", { textContent: `${x.now}/${x.need}` }))));
  $("evoNote").textContent = n.ready ? `${stageName(m)} akan tumbuh menjadi ${name} (${STAGE_NAMES[n.stage].toLowerCase()}). Levelnya mulai lagi dari 1, tetapi semua statusnya tetap dan malah bertambah.` : n.stone ? "Tiga syarat terakhir adalah misi Batu Evolusi. Bond naik saat kamu memberi makan, bermain, memandikan, dan mengelusnya." : "Level naik dari berlatih dan bertarung. Bond naik saat kamu memberi makan, bermain, memandikan, dan mengelusnya.";
  const t = TRAITS[traitNow(m)]; $("evoTrait").replaceChildren(el("b", { textContent: `${t.icon} Bila berevolusi sekarang: sifat ${t.name}` }), el("small", { textContent: `Karena ${m.name} ${t.how}. ${t.gift}, ${n.stage === 1 ? "ujung bulunya berganti warna" : "lambangnya menyala di kulitnya"}. Semua sifat sama kuatnya; caramu merawat yang menentukan.` })); $("evoTrait").style.borderColor = t.color; $("evoGo").disabled = !n.ready; $("evoGo").onclick = () => { $("evo").close(); onGo(); }; if (!$("evo").open) $("evo").showModal();
}
/** onFuse(jalur) dan onReset() mengembalikan simpanan baru, atau null. */
export function openFusion(save, { onFuse, onReset }) {
  const m = save.main, f = fuseOf(m), have = save.inv[CRYSTAL.id] ?? 0, st = statsOf(m), again = (next) => next && openFusion(next, { onFuse, onReset });
  const gain = (k) => { const next = fuse({ ...save, inv: { ...save.inv, [CRYSTAL.id]: 999 } }, k), to = next && statsOf(next.main); return !to ? PATHS[k].note : k === "a" ? `Serang ${st.attack} → ${to.attack}` : k === "d" ? `HP ${st.hp} → ${to.hp}, tahan ${st.defense} → ${to.defense}` : `Skill pendamping +${f.s * 4}% → +${(f.s + 1) * 4}%`; };
  $("fuseHave").textContent = `${CRYSTAL.icon} ${have} ${CRYSTAL.name}. Terpakai ${fuseTotal(m)} dari ${FUSE_TOTAL} tingkat.`;
  $("fuseList").replaceChildren(...Object.entries(PATHS).map(([k, p]) => { const cost = fuseCost(m, k); return el("li", {}, el("i", { textContent: p.icon }), el("b", { textContent: p.name }), el("span", { class: "pips", "aria-label": `Tingkat ${f[k]} dari ${FUSE_MAX}`, textContent: "●".repeat(f[k]) + "○".repeat(FUSE_MAX - f[k]) }), el("small", { textContent: gain(k) }), el("button", { type: "button", class: "btn go sm", "data-fuse": k, disabled: cost === null || have < cost, textContent: cost === null ? "Penuh" : `${CRYSTAL.icon} ${cost}`, onclick: () => again(onFuse(k)) })); }));
  $("fuseNote").textContent = `Kristal didapat dari menang melawan Setara, Menantang, atau monster hutan. Hanya ada ${FUSE_TOTAL} tingkat, jadi pilih arahmu.`; $("fuseReset").hidden = !spent(m); $("fuseReset").textContent = `Ulang, kembali ${CRYSTAL.icon} ${spent(m)}`; $("fuseReset").onclick = () => again(onReset());
  if (!$("fusion").open) $("fusion").showModal();
}
/** Sambutan setelah berevolusi. */
export function openGrown(m, before) {
  const a = statsOf(before), b = statsOf(m); $("grownTitle").textContent = `${m.name} menjadi ${stageName(m)}!`; $("grownText").replaceChildren(...[["HP", "hp"], ["Serang", "attack"], ["Tahan", "defense"]].map(([t, k]) => el("span", { textContent: `${t} ${a[k]} → ${b[k]}` }))); const t = TRAITS[m.tr.at(-1)]; $("grownTrait").textContent = `${t.icon} Sifat baru: ${t.name}, karena ${t.how}. ${t.gift}!`; $("grownLevel").textContent = `${levelText(before)} → ${levelText(m)}. Statusnya tetap, dan lima level pertama naik lebih cepat.`; $("grown").showModal(); $("grown").oncancel = (e) => e.preventDefault(); return new Promise((ok) => { $("grownGo").onclick = () => { $("grown").close(); ok(); }; });
}
