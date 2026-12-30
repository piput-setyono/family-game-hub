// Panel antarmuka Tameria: awal permainan, kartu monster, batang latihan, dan pertanyaan simpanan.
import { ZONES } from "../data/zones.js";
import { zoneOpen } from "../systems/zones.js";
import { $, el } from "../../../js/ui/dom.js";
import { cleanName } from "../../../js/backend/sanitize.js";
import { ELEMENTS, RING, PERSONALITIES, RARITIES, ROLES } from "../data/elements.js";
import { FOODS, NEEDS } from "../data/care.js";
import { expBonus, healthOf, isFavorite } from "../systems/care.js";
import { SHARD } from "../data/battle.js";
import { upgradeCost } from "../systems/reward.js";
import { MAIN_IDS, SPECIES } from "../data/species.js";
import { expNeed, matchup, maxLevel, strongTo, weakTo, shownLevel, skillsOf, speciesOf, stageName, statsOf } from "../systems/monster.js";
import { supportsOf } from "../systems/reward.js";
import { SLOTS } from "../data/balance.js";
import { SUPPORT_MAX } from "../data/battle.js";
import { eggLeft, eggOf, pals } from "../systems/breed.js";
import { growButtons } from "./growth-ui.js";
import { feelOf, heartLevel, heartOf } from "../systems/mood.js";
import { CURE, HEARTS, MISSES } from "../data/mood.js";
import { TRAITS } from "../data/traits.js";
import { STAGE_NAMES } from "../data/growth.js";
import { summary } from "../systems/save.js";

/** Memilih Hewan Utama, gender, dan nama. onGender dipanggil untuk pratinjau 3D. */
export function pickMain({ onLook, onDone, onCancel = null, from = null }) {
  let g = from?.g ?? "m", sp = from ? MAIN_IDS.find((id) => id !== from.sp) : MAIN_IDS[0]; $("pick").classList.toggle("ulang", !!from); $("pickTitle").textContent = from ? "Pilih Ulang Hewan Utama" : "Pilih Hewan Utamamu"; $("pickHint").textContent = from ? "Level, bond, dan Power Fusion ikut pindah. Hanya bisa satu kali." : "Nanti kamu boleh memilih ulang satu kali."; $("pickBack").hidden = !from; $("pickBack").onclick = () => { $("pick").hidden = true; onCancel?.(); }; const mark = () => { const s = SPECIES[sp]; for (const b of $("pickGender").children) b.setAttribute("aria-pressed", String(b.dataset.g === g)); for (const b of $("pickMain").children) b.setAttribute("aria-pressed", String(b.dataset.sp === sp)); $("pickAbout").textContent = `${s.stages[from?.stage ?? 0]}, ${s.elements.map((e) => `${ELEMENTS[e].icon} ${ELEMENTS[e].name}`).join(" dan ")}, ${ROLES[s.role].toLowerCase()}. ${from?.stage ? s.about.replace(/^[^.]+\. /, "") : s.about}`; }, look = () => { mark(); onLook(sp, g); };
  $("pickName").value = from && !SPECIES[from.sp].stages.includes(from.name) ? from.name : ""; $("pickGo").textContent = from ? "Pilih hewan ini" : "Mulai berpetualang"; $("pickNote").textContent = ""; $("pickMain").replaceChildren(...MAIN_IDS.map((id) => el("button", { type: "button", "data-sp": id, disabled: id === from?.sp, onclick: () => { if (sp !== id) { sp = id; look(); } } }, el("i", { textContent: SPECIES[id].icon }), el("b", { textContent: SPECIES[id].name }))));
  $("pickGender").replaceChildren(...[["m", "Jantan"], ["f", "Betina"]].map(([k, t]) => el("button", { type: "button", "data-g": k, textContent: t, onclick: () => { g = k; look(); } }))); mark(); $("pick").hidden = false;
  $("pickGo").onclick = () => { const raw = $("pickName").value.trim(), name = raw ? cleanName(raw, 14) : SPECIES[sp].stages[from?.stage ?? 0]; if (!name) { $("pickNote").textContent = "Coba nama lain, 2-14 huruf."; return; } $("pick").hidden = true; onDone({ sp, gender: g, name }); };
}
const bar = (k, n, max, cls) => el("div", { class: `bar ${cls}`, "aria-label": `${k} ${n} dari ${max}` }, el("i", { style: `width:${Math.min(100, (n / max) * 100)}%` }), el("span", { textContent: `${k} ${n}/${max}` }));
export function paintChip(m) { const need = expNeed(m), top = m.lv >= maxLevel(m); $("monIcon").textContent = speciesOf(m).icon; if (m.fe) { const h = heartLevel(m); $("monHeart").textContent = h.icon; $("monHeart").setAttribute("aria-label", `Hati: ${h.name}`); $("monHeart").classList.toggle("low", h.f < 1); } $("monName").textContent = m.name; $("monLevel").textContent = `Lv ${shownLevel(m)}`; $("monExp").style.width = `${top ? 100 : (m.exp / need) * 100}%`; $("mon").hidden = false; }
/** Empat kebutuhan di bawah nama; yang rendah berkedip. */
export function paintNeeds(c) { $("needs").replaceChildren(...Object.entries({ p: { name: "Darah", icon: "🩸" }, ...NEEDS }).map(([k, n]) => el("span", { class: c[k] < 40 ? "low" : "", "aria-label": `${n.name} ${Math.round(c[k])} dari 100` }, el("i", { textContent: n.icon }), el("u", {}, el("u", { style: `height:${c[k]}%;background:${c[k] < 40 ? "#ff6f5e" : c[k] < 65 ? "#ffd23f" : "#3ecf7a"}` }))))); }
export const clockText = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
/** Mengganti tombol hanya bila isinya berubah, supaya ketukan tidak hilang saat panel diperbarui tiap detik. */
function swap(box, ...list) { const text = list.map((n) => n.outerHTML).join(""); if (box.kept?.text === text && box.kept.first === box.firstChild) return; box.replaceChildren(...list); box.kept = { text, first: box.firstChild }; }
/** Tombol aktivitas di area yang sedang didekati. busy = aktivitas yang berjalan. */
export function paintArea(a, save, busy, on, now = 0, feel = {}) {
  $("area").hidden = !a || busy === "play" || busy === "bath"; if (!a) return; if (a.wild) return paintWild(a.wild, save, on); if (a.id === "teman") return paintPal(a, save, on, feel); const mood = save && feelOf(save.main).k; $("areaIcon").textContent = a.icon; $("areaName").textContent = a.name; const egg = a.id === "sarang" && save ? eggOf(save)?.[1] : null, left = egg ? eggLeft(egg, now) : 0; $("areaNote").textContent = busy === "rest" ? `Ssst, sedang tidur. Darah ${Math.floor(feel.blood ?? 100)}%. Boleh ditinggal main.` : busy === "cure" ? "Rawat pelan-pelan, satu per satu." : busy === "toilet" ? "Hmmm… sebentar ya…" : egg ? (left ? `Telurnya menetas ${clockText(left)} lagi.` : "Telurnya bergerak-gerak!") : a.id === "latihan" && feel.away ? `${save.main.name} masih tidur. Panggil dulu untuk berlatih.` : a.id === "sarang" ? "Dua teman hutan bisa membuat telur." : a.note;
  const b = (t, act, data, off) => el("button", { type: "button", class: "btn go sm", "data-act": act, ...(data ? { "data-food": data.food } : {}), textContent: t, disabled: off, onclick: () => on(act, data) }), stop = () => [el("button", { type: "button", class: "btn plain sm", "data-act": "stop", textContent: "Selesai", onclick: () => on("stop") })];
  swap($("areaActs"), ...(!save ? [] : a.id === "makan" ? Object.entries(FOODS).map(([k, f]) => b(`${f.icon} ${save.inv[k] ?? 0}${isFavorite(save.main, k) ? " ♥" : ""}`, "feed", { food: k }, !!busy || !save.inv[k])) : a.id === "kotoran" ? [b("Bersihkan", "clean")] : a.id === "toilet" ? [b(mood === "mules" ? "Antar ke toilet" : "Belum mulas", "toilet", null, !!busy || mood !== "mules")] : a.id === "rumah" ? (busy === "rest" ? [el("button", { type: "button", class: "btn plain sm", "data-act": "stop", textContent: "Bangunkan", onclick: () => on("stop") })] : busy === "cure" ? CURE.map(([i, t], n) => b(`${n < feel.cure ? "✅" : i} ${t}`, `cure${n}`, null, n !== feel.cure)) : mood === "sakit" ? [b("Rawat", "cure", null, !!busy)] : [b("Tidurkan", "rest", null, !!busy)]) : a.id === "hias" ? [b("Mandikan", "bath", null, !!busy)] : a.id === "dermaga" ? [b("Ke Hutan Hijau", "forest", null, !!busy), b("🗺️ Peta", "map", null, !!busy), b("Bertarung", "sail", null, !!busy), b("Main bersama", "social", null, !!busy)] : a.id === "sarang" ? (egg ? (left ? [] : [b("Tetaskan", "hatch")]) : [b("Buat telur", "breed", null, !!busy)]) : a.id === "perahu" ? [b("Pulang", "home")] : a.id === "panggung" ? [b(`Lihat koleksi ${Object.keys(save.forest).length}/${SLOTS}`, "cards")] : a.id === "bermain" ? [b("Lempar bola", "play", null, !!busy)] : []));
}
/** Teman hutan yang sedang didekati: dielus, atau diberi makanan kesukaannya. */
function paintPal(a, save, on, { wish }) {
  const m = save.forest[a.slot]; if (!m) { $("area").hidden = true; return; } const s = speciesOf(m), w = wish?.slot === a.slot ? wish.kind : null, f = s.favorite, b = (t, act, data, off, hot) => el("button", { type: "button", class: `btn sm ${hot ? "go" : "alt"}`, "data-act": act, textContent: t, disabled: off, onclick: () => on(act, data) });
  $("areaIcon").textContent = s.icon; $("areaName").textContent = `${m.name} Lv ${m.lv}`; $("areaNote").textContent = w ? (w === "elus" ? "Ingin dielus!" : `Ingin ${FOODS[w].icon} ${FOODS[w].name}!`) : `Bond ${Math.floor(m.bond)}/100`; $("areaActs").replaceChildren(b("❤️ Elus", "stroke", a, false, w === "elus"), b(`${FOODS[f].icon} ${save.inv[f] ?? 0}`, "treat", { ...a, food: f }, !save.inv[f], w === f), ...(a.place?.id === "panggung" ? [b("Koleksi", "cards")] : a.place?.id === "sarang" ? [b("Buat telur", "breed")] : []));
}
/** Peta: tempat yang belum terbuka menunjukkan level yang dibutuhkan. */
export function paintMap(save, together, on) {
  $("mapTitle").textContent = together ? "Jelajah bersama" : "Peta jelajah"; $("mapList").replaceChildren(...Object.values(ZONES).map((z) => { const ok = zoneOpen(save, z.id); return el("button", { type: "button", "data-zone": z.id, disabled: !ok, onclick: () => on(z.id) }, el("i", { textContent: ok ? z.icon : "🔒" }), el("span", {}, el("b", { textContent: z.name }), el("small", { textContent: ok ? z.note : `Terbuka saat ${save.main.name} level ${z.need}.` }))); }));
}
/** Monster liar yang sedang didekati. */
function paintWild(w, save, on) {
  if (w.guard) { const q = speciesOf(w.m), top = w.guard === "great"; $("areaIcon").textContent = q.icon; $("areaName").textContent = `${w.m.name} Lv ${w.m.lv}`; $("areaNote").textContent = top ? "Penjaga terkuat saat ini. Hadiahnya paling banyak!" : "Penjaga tidak bisa ditangkap, tetapi senang bertanding."; return $("areaActs").replaceChildren(el("button", { type: "button", class: "btn go sm", "data-act": "meet", textContent: "Tanding!", onclick: () => on("meet", w) })); }
  const s = speciesOf(w.m), full = Object.keys(save.forest).length >= SLOTS; $("areaIcon").textContent = s.icon; $("areaName").textContent = `${w.m.name}${w.freed >= 0 ? "" : " liar"}`; $("areaNote").textContent = full ? "Koleksimu penuh. Kamu bisa bertarung, tetapi belum bisa menangkap." : `${w.freed >= 0 ? "Kalian pernah berteman! " : ""}${{ unggul: "👍 Elemenmu unggul. ", lemah: "👎 Elemenmu lemah. " }[matchup(speciesOf(save.main).elements[0], s.elements)] ?? ""}${RARITIES[s.rarity]}, ${s.elements.map((e) => `${ELEMENTS[e].icon} ${ELEMENTS[e].name}`).join(" ")}. Suka ${FOODS[s.favorite].icon} ${FOODS[s.favorite].name}. ${w.m.lv < save.main.lv - 4 ? "Lebih lemah darimu." : w.m.lv > save.main.lv ? "Sedikit lebih kuat." : "Seimbang denganmu."}`;
  $("areaActs").replaceChildren(el("button", { type: "button", class: "btn go sm", "data-act": "meet", textContent: full ? "Bertarung" : "Ajak berteman", onclick: () => on("meet", w) }));
}
const STATUS = { hp: ["📱", "Tersimpan di HP ini saja"], kirim: ["⏳", "Mengirim ke akun…"], aman: ["✅", "Tersimpan di akun"], offline: ["📴", "Tersimpan di HP, dikirim saat ada sinyal"], aturan: ["⚠️", "Tersimpan di HP. Aturan database terbaru belum dipasang."] };
export function paintStatus(status, account) { const [icon, text] = STATUS[status]; $("saveIcon").textContent = icon; $("saveIcon").setAttribute("aria-label", text); $("saveText").textContent = `${icon} ${text}${account ? ` ${account.name} ★` : ""}`; $("saveCard").hidden = !!account; }

/** Batang kemajuan mandi dan spons yang mengikuti jari. */
export function paintBath(on, r) { $("bathBox").hidden = !on; if (!on) return; const rinse = r?.phase === "bilas"; $("bathBar").style.width = `${(r?.part ?? 0) * 100}%`; $("bathText").textContent = rinse ? "🚿 Bilas busanya sampai hilang" : "🧽 Gosok sampai berbusa semua"; $("sponge").textContent = rinse ? "🚿" : "🧽"; }
const TALENTS = { hp: "HP", attack: "serangan", defense: "pertahanan", speed: "kecepatan" };
let shown = "main";
/** Kartu monster: semua milik pemain, dengan statistik dan skill. onRename(slot, nama). */
/** Hati hewan utama di kartunya: tingkat, pengaruhnya, dan cara memperbaikinya. */
function heartBox(m) {
  const h = heartLevel(m), pct = Math.round((h.f - 1) * 100), left = Math.max(0, HEARTS[0].streak - (feelOf(m).st ?? 0)), tip = h.id === "sayang" ? "Karena kamu selalu menolongnya." : h.id === "bahagia" ? `Tolong ${left} kali lagi untuk bonus terbesar.` : h.f === 1 ? "Sering dirawat akan membuatnya lebih kuat." : "Tolong permintaannya, bersihkan kotorannya, beri makan, ajak main, mandikan, dan elus.";
  return el("div", { class: `heartbox ${h.f < 1 ? "turun" : h.f > 1 ? "naik" : ""}`, "data-heart": h.id }, bar(`${h.icon} Hati: ${h.name}`, Math.round(heartOf(m)), 100, "bond"), el("small", { textContent: `Serang dan Tahan ${pct ? `${pct > 0 ? "+" : ""}${pct}%` : "normal"}. ${tip}` }), el("small", { class: "telat", textContent: `Terlambat ${"●".repeat(feelOf(m).ms ?? 0)}${"○".repeat(MISSES - (feelOf(m).ms ?? 0))} Tiga kali, hatinya turun satu tingkat. Menolongnya menghapus satu.` }));
}
const kinds = (list) => list.map((e) => `${ELEMENTS[e].icon} ${ELEMENTS[e].name}`).join(", ") || "Tidak ada";
/** Lingkaran elemen: panah menunjuk ke elemen yang dikalahkan. mine = elemen hewan utama, diberi tanda. */
export function paintRing(box, mine) {
  const at = (k, r) => { const a = (k / RING.length) * Math.PI * 2; return `left:${50 + Math.sin(a) * r}%;top:${50 - Math.cos(a) * r}%`; }, who = (e) => MAIN_IDS.map((id) => SPECIES[id]).find((s) => s.elements[0] === e);
  box.replaceChildren(...RING.flatMap((e, k) => [el("span", { class: mine.includes(e) ? "mine" : "", "data-el": e, style: at(k, 38) }, el("i", { textContent: `${ELEMENTS[e].icon}${who(e).icon}` }), el("b", { textContent: ELEMENTS[e].name })), el("u", { "aria-hidden": "true", style: `${at(k + 0.5, 35)};rotate:${(k + 0.5) * 60}deg`, textContent: "➜" })]), el("em", { textContent: "Panah menunjuk yang dikalahkan" }));
}
export function openCard(save, onRename, slot = shown, needs = null, onUpgrade = null, acts = {}) {
  const all = { main: save.main, ...pals(save) }; shown = all[slot] ? slot : "main"; const m = all[shown], s = speciesOf(m), st = statsOf(m), top = m.lv >= maxLevel(m), row = (k, v) => el("div", {}, el("small", { textContent: k }), el("b", { textContent: v }));
  $("cardCount").textContent = `Koleksi ${Object.keys(save.forest).length}/${SLOTS}${eggOf(save) ? ", termasuk 1 telur" : ""}`;
  $("cardTabs").replaceChildren(...Object.entries(all).map(([k, x]) => el("button", { type: "button", "data-slot": k, "aria-pressed": String(k === shown), textContent: `${speciesOf(x).icon} ${x.name}${x.b ? ` ${"⭐".repeat(x.b.q)}` : ""}${x.st === "support" ? " 🤝" : ""}`, onclick: () => openCard(save, onRename, k, needs, onUpgrade, acts) })));
  $("cardBody").replaceChildren(el("div", { class: "monhead" }, el("i", { textContent: s.icon }), el("div", {}, el("h2", { textContent: m.name }), el("small", { textContent: `${stageName(m)}, ${s.elements.map((e) => `${ELEMENTS[e].icon} ${ELEMENTS[e].name}`).join(" dan ")}` }))),
    top ? bar("Level", shownLevel(m), shownLevel(m, maxLevel(m)), "exp") : bar(`${m.stage ? `${STAGE_NAMES[m.stage]}, ` : ""}Level ${shownLevel(m)}, EXP`, m.exp, expNeed(m), "exp"),
    ...(shown === "main" && acts.onEvo ? [growButtons(save, acts)] : []),
    el("div", { class: "facts" }, row("Peran", [s.role, s.also].filter(Boolean).map((k) => ROLES[k]).join(" dan ")), row("Kelangkaan", RARITIES[s.rarity]), row("Watak", PERSONALITIES[m.per]), row("👍 Kuat lawan", kinds(strongTo(s.elements))), row("👎 Lemah lawan", kinds(weakTo(s.elements))), ...(m.g ? [row("Gender", m.g === "f" ? "Betina" : "Jantan")] : [row("Bond", `❤️ ${Math.floor(m.bond)}/100`)])),
    ...(shown === "main" ? [heartBox(m)] : []),
    ...(shown === "main" && needs ? [el("div", { class: "carebox" }, bar("🩸 Darah", Math.floor(needs.p), 100, "blood"), ...Object.entries(NEEDS).map(([k, n]) => bar(`${n.icon} ${n.name}`, Math.round(needs[k]), 100, "exp")), bar("❤️ Bond", Math.floor(m.bond), 100, "bond"), el("small", { textContent: `Kesehatan ${healthOf(needs)}. Bonus EXP latihan ${Math.round((expBonus(needs) - 1) * 100)}%.` }))] : []),
    el("div", { class: "facts stats" }, row("HP", st.hp), ...[["Serang", st.attack], ["Tahan", st.defense]].map(([k, v]) => { const f = shown === "main" ? heartLevel(m).f : 1, n = row(k, f === 1 ? v : `${Math.round(v * f)} ${f > 1 ? "▲" : "▼"}`); if (f !== 1) n.classList.add(f > 1 ? "naik" : "turun"); return n; }), row("Cepat", st.speed), row("Energi", st.energy)), ...(m.b ? [el("small", { class: "shards", textContent: `${"⭐".repeat(m.b.q)} Lahir dari telur: lebih kuat dari kedua induknya. Andalannya ${TALENTS[s.talent]}. Tidak bisa menjadi induk.` })] : []),
    ...(m.tr ?? []).map((t) => el("small", { class: "shards trait", textContent: `${TRAITS[t].icon} Sifat ${TRAITS[t].name}: ${TRAITS[t].how}. ${TRAITS[t].gift}.` })),
    el("ul", { class: "skills" }, ...skillsOf(m).map((k) => el("li", { class: k.open ? "" : "shut" }, el("i", { textContent: k.open ? k.icon : "🔒" }), el("b", { textContent: k.name }), el("small", { textContent: k.open ? `Tingkat ${k.tier}, energi ${k.energy}, tunggu ${String(k.cd).replace(".", ",")} dtk` : `Terbuka di level ${shownLevel(m, k.level)}` }), upgradeCost(m, k.id) !== null && onUpgrade ? el("button", { type: "button", class: "btn alt sm", "data-up": k.id, disabled: (save.inv[SHARD.id] ?? 0) < upgradeCost(m, k.id), textContent: `Naikkan ${SHARD.icon}${upgradeCost(m, k.id)}`, onclick: () => { const next = onUpgrade(shown, k.id); if (next) openCard(next, onRename, shown, needs, onUpgrade, acts); } }) : null))), el("small", { class: "shards", textContent: `${SHARD.icon} ${save.inv[SHARD.id] ?? 0} ${SHARD.name}, didapat dari menang bertarung.` }));
  const free = m.st === "owned", support = m.st === "support"; $("palActs").hidden = shown === "main"; if (shown !== "main") {
    $("palSupport").textContent = support ? "Berhenti mendampingi" : "Jadikan pendamping"; $("palSupport").disabled = !support && (!free || supportsOf(save).length >= SUPPORT_MAX); $("palRelease").disabled = !free; $("palNote").textContent = support ? "Sedang mendampingi. Hentikan dulu bila ingin melepasnya." : free ? (supportsOf(save).length >= SUPPORT_MAX ? "Pendamping sudah dua." : "") : "Sedang menjaga telur di sarang.";
    const again = (next) => next && openCard(next, onRename, shown, needs, onUpgrade, acts), slot = shown; $("palSupport").onclick = () => again(acts.onSupport?.(slot)); $("palRelease").onclick = async () => { if (await askRelease(m)) again(acts.onRelease?.(slot)); };
  }
  $("nameEdit").value = m.name; $("nameNote").textContent = ""; $("nameForm").onsubmit = (e) => { e.preventDefault(); const name = cleanName($("nameEdit").value, 14); if (!name) { $("nameNote").textContent = "Coba nama lain, 2-14 huruf."; return; } if (name !== m.name) openCard(onRename(shown, name), onRename, shown, needs, onUpgrade, acts); $("nameEdit").blur(); };
  if (!$("card").open) $("card").showModal();
  $("cardTabs").querySelector("[aria-pressed=true]").scrollIntoView({ block: "nearest", inline: "nearest" });
}
/** Batang HP boneka, energi, dan waktu tunggu tombol. */
export function paintTraining(t, input) {
  $("trainBox").hidden = !t; if (!t) return; $("dummyHp").style.width = `${(t.hp / t.max) * 100}%`; $("dummyText").textContent = t.back ? "Boneka bangun lagi…" : `Boneka ${t.hp}/${t.max}`; $("energy").style.width = `${(t.energy / t.stats.energy) * 100}%`; $("energyText").textContent = `Energi ${Math.floor(t.energy)}`;
  t.skills.forEach((s, i) => { const w = t.wait(s.id), n = input.root.querySelector(`[data-key="s${i}"]`); if (!n || !s.open) return; n.classList.toggle("wait", w > 0.8 || t.energy < s.energy); const label = w > 0.8 ? `${Math.ceil(w)} dtk` : s.name; if (n.lastElementChild.textContent !== label) n.lastElementChild.textContent = label; });
}
const pool = []; let turn = 0;
export function pop(at, text, cls = "") { if (!at) return; const n = (pool[turn] ??= $("world3d").appendChild(el("b", { class: "pop" }))); turn = (turn + 1) % 8; n.className = "pop"; n.textContent = text; n.style.left = `${at.x}px`; n.style.top = `${at.y}px`; void n.offsetWidth; n.className = `pop on ${cls}`; }
/** Pertanyaan ya atau tidak. */
export function askYes(title, text, yes, no) { $("askTitle").textContent = title; $("askText").textContent = text; $("askA").textContent = yes; $("askB").textContent = no; $("ask").showModal(); return new Promise((ok) => { const end = (v) => { $("ask").close(); ok(v); }; $("askA").onclick = () => end(true); $("askB").onclick = () => end(false); $("ask").oncancel = (e) => { e.preventDefault(); end(false); }; }); }
/** Konfirmasi wajib sebelum melepas monster ke hutan. */
export function askRelease(m) {
  const s = speciesOf(m); $("askTitle").textContent = `Lepas ${m.name} ke hutan?`; $("askText").textContent = `${s.name}, level ${m.lv}, ${RARITIES[s.rarity].toLowerCase()}. Skill: ${skillsOf(m).filter((k) => k.open).map((k) => `${k.name} tingkat ${k.tier}`).join(", ")}. Status: tidak sedang bertugas. ${m.name} tidak lagi menjadi milikmu, dan belum tentu bertemu lagi.`;
  $("askA").textContent = "Tidak, tetap bersamaku"; $("askB").textContent = "Ya, lepas"; $("ask").showModal(); return new Promise((ok) => { const end = (v) => { $("ask").close(); ok(v); }; $("askA").onclick = () => end(false); $("askB").onclick = () => end(true); $("ask").oncancel = (e) => { e.preventDefault(); end(false); }; });
}
/** Pertanyaan saat ada dua simpanan, atau progres tamu yang belum masuk akun. Hasil "a" atau "b". */
export function askSave(kind, a, b) {
  const two = kind === "beda"; $("askTitle").textContent = two ? "Ada dua progres" : `Bawa progres tamu ke akun ${b.name}?`; $("askText").textContent = two ? "Akun ini juga dimainkan di perangkat lain. Pilih yang mau diteruskan; yang lain akan ditimpa." : `Di HP ini ada ${summary(a)}.`;
  $("askA").textContent = two ? `HP ini: ${summary(a)}` : "Ya, bawa"; $("askB").textContent = two ? `Akun: ${summary(b)}` : "Tidak, mulai baru"; $("ask").showModal(); $("ask").oncancel = (e) => e.preventDefault();
  return new Promise((ok) => { for (const [id, v] of [["askA", "a"], ["askB", "b"]]) $(id).onclick = () => { $("ask").close(); ok(v); }; });
}
