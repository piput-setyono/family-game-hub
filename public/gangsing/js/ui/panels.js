// Panel Dunia Gangsing: bengkel, pilihan lawan, tampilan tanding, dan hasil.
import { $, el } from "../../../js/ui/dom.js";
import { BLADES, CORES, FAMILIES, FEET, LAUNCHERS, POWER_NAMES, SLOTS, SLOT_IDS, power } from "../data/parts.js";
import { LEVELS } from "../systems/ai.js";
import { HOW, RULE, greenOf } from "../systems/battle.js";
import { emblemUrl, partUrl } from "../entities/emblem.js";
import { EVOS, MISSIONS, PAY, PRICE, TOP_LEVEL, bonus, evoOf, has, levelCost, levelOf, missionsOf, nextEvo, owned } from "../systems/growth.js";

const famOf = (kit) => BLADES[kit.blade].fam;
export function paintMine(kit, evo = 0) { $("mineIcon").src = partUrl("blade", kit.blade, evo); $("mineName").textContent = BLADES[kit.blade].name; $("mineParts").textContent = `${CORES[kit.core].name}, ${FEET[kit.foot].name}, ${LAUNCHERS[kit.launcher].name}`; }
export function paintArea(p) { $("area").hidden = !p; if (!p) return; $("areaIcon").textContent = p.icon; $("areaName").textContent = p.name; $("areaNote").textContent = p.note; $("areaGo").textContent = p.act; $("areaGo").disabled = !!p.wait; $("areaMore").hidden = !p.more; $("areaMore").textContent = p.more ?? ""; }

/** Bengkel, Toko, dan Balai Koleksi memakai panel yang sama. */
const TITLE = { toko: "Toko", balai: "Balai Koleksi" }, stars = (e) => "⭐".repeat(e);
export class Shop {
  /** c: { save(), show(kit, evo), equip(slot, id), buy(slot, id), train(slot, id), evolve(id) } */
  constructor(c) { this.c = c; this.mode = "bengkel"; this.tab = "blade"; }
  open(mode) { this.mode = mode; this.sel = null; this.form = null; this.old = null; this.paint(); }
  get list() { const S = SLOTS[this.tab].list, s = this.c.save(); return Object.keys(S).filter((id) => (this.mode === "bengkel" ? has(s, this.tab, id) : this.mode === "toko" ? !has(s, this.tab, id) : true)); }
  /** Rakitan yang sedang dilihat di meja. */
  get view() { const s = this.c.save(), id = this.sel, kit = id ? { ...s.kit, [this.tab]: id } : s.kit; return { kit, evo: this.form ?? evoOf(s, kit.blade) }; }
  look() { const v = this.view; this.c.show(v.kit, v.evo); }
  tap(id) { this.form = null; if (this.mode === "bengkel") this.c.equip(this.tab, id); else { this.sel = id; this.look(); } this.paint(); }
  paint() {
    const s = this.c.save(), { mode, tab } = this, list = this.list, S = SLOTS[tab].list; if (this.sel && !list.includes(this.sel)) this.sel = null; const cur = mode === "bengkel" ? s.kit[tab] : this.sel;
    $("shop").dataset.mode = mode; $("shopName").textContent = TITLE[mode] ?? BLADES[s.kit.blade].name; $("shopCoin").textContent = `🪙 ${s.coin}  💎 ${s.gem}`;
    $("shopTabs").replaceChildren(...SLOT_IDS.map((k) => el("button", { type: "button", "data-tab": k, "aria-pressed": String(k === tab), textContent: SLOTS[k].name, onclick: () => { this.tab = k; this.sel = this.form = null; this.look(); this.paint(); } })));
    const sub = (id) => { const lv = levelOf(s, tab, id); return !lv ? (mode === "balai" ? "Belum dimiliki" : `🪙 ${PRICE[tab]}`) : `Level ${lv}`; };
    $("shopCards").replaceChildren(...list.map((id) => el("button", { type: "button", "data-part": id, class: `${has(s, tab, id) ? "" : mode === "balai" ? "belum" : s.coin < PRICE[tab] ? "mahal" : ""}`, "aria-pressed": String(cur === id), onclick: () => this.tap(id) }, el("img", { src: partUrl(tab, id, tab === "blade" ? evoOf(s, id) : 0), alt: "" }), el("b", { textContent: S[id].name }), el("small", { textContent: sub(id) }), tab === "blade" && evoOf(s, id) ? el("em", { textContent: stars(evoOf(s, id)) }) : null)), ...(list.length ? [] : [el("p", { textContent: `Semua ${SLOTS[tab].name} sudah kamu miliki! 🎉` })]));
    this.act(s, cur); this.stats(s, cur);
  }
  act(s, id) {
    const { tab, mode } = this, out = [], btn = (key, text, small, ok, go, look = "go") => el("button", { type: "button", class: `btn ${look}`, "data-do": key, disabled: !ok, onclick: go }, text, el("small", { textContent: small }));
    if (mode === "bengkel") { const lv = levelOf(s, tab, id), c = levelCost(lv); out.push(lv >= TOP_LEVEL ? btn("level", "Level tertinggi", "Level 10", false) : btn("level", `Naik ke level ${lv + 1}`, s.coin < c ? `Perlu 🪙 ${c}, kurang ${c - s.coin}` : `🪙 ${c}`, s.coin >= c, () => this.c.train(tab, id))); if (tab === "blade") { const n = nextEvo(s, id); out.push(n ? btn("evolusi", `Evolusi: ${n.name}`, lv < n.level ? `Perlu Bilah level ${n.level}` : s.gem < n.gem ? `Perlu 💎 ${n.gem}, kurang ${n.gem - s.gem}` : `💎 ${n.gem}`, lv >= n.level && s.gem >= n.gem, () => this.c.evolve(id), "alt") : btn("evolusi", "Legenda ⭐⭐⭐", "Evolusi tertinggi", false, null, "alt")); } }
    if (mode === "toko") { const c = PRICE[tab]; out.push(id ? btn("beli", `Beli ${SLOTS[tab].list[id].name}`, s.coin < c ? `🪙 ${c}, kurang ${c - s.coin}` : `🪙 ${c}`, s.coin >= c, () => this.c.buy(tab, id)) : el("p", { textContent: this.list.length ? "Ketuk komponen untuk melihatnya di meja." : "" })); }
    if (mode === "balai") { const [a, b] = owned(s); out.push(el("div", { class: "maju" }, el("i", { style: `transform:scaleX(${a / b})` }), el("span", { textContent: `${a} dari ${b} komponen` }))); if (tab === "blade" && id) { const now = this.form ?? evoOf(s, id); out.push(el("div", { class: "evos" }, ...EVOS.map((e, i) => el("button", { type: "button", "data-form": i, "aria-pressed": String(i === now), textContent: `${e.name}${i && evoOf(s, id) < i ? " 🔒" : ""}`, onclick: () => { this.form = i; this.look(); this.paint(); } })))); } }
    $("shopAct").replaceChildren(...out);
  }
  stats(s, id) {
    const { tab, mode } = this, { kit } = this.view, P = SLOTS[tab].list[id ?? kit[tab]], F = FAMILIES[BLADES[id ?? kit.blade]?.fam ?? famOf(kit)], more = bonus(s, s.kit);
    $("shopAbout").textContent = `${tab === "blade" ? `Roh ${F.name}, ${F.spirit}. ${F.skill}: ${F.about}` : tab === "launcher" ? `${P.name}: ${P.about}.` : `${P.name}: ${P.about}.`}${mode === "bengkel" && more ? ` Level dan evolusi menambah ${(more * 100).toFixed(1).replace(".", ",")}% kekuatan melawan komputer.` : ""}`;
    const now = power(kit), old = mode === "bengkel" ? this.old ?? now : power(s.kit), rows = tab === "launcher" ? Object.entries({ power: "Tenaga", aim: "Arah", steady: "Ajek", ease: "Mudah" }).map(([k, n]) => [k, n, P[k], mode === "bengkel" ? P[k] : LAUNCHERS[s.kit.launcher][k]]) : Object.entries(POWER_NAMES).map(([k, n]) => [k, n, now[k], old[k]]);
    $("shopStats").replaceChildren(...rows.map(([k, name, a, b]) => { const v = Math.round(a), d = v - Math.round(b); return el("div", { class: "stat2", "data-stat": k }, el("span", { textContent: name }), el("u", {}, el("i", { style: `transform:scaleX(${Math.min(1, v / 110)})` })), el("em", { class: d > 0 ? "naik" : d < 0 ? "turun" : "", textContent: `${v}${d ? (d > 0 ? "▲" : "▼") : ""}` })); })); this.old = now;
  }
}
// ---- Dompet dan misi harian ----
export function paintWallet(s) { $("coin").textContent = s.coin; $("gem").textContent = s.gem; $("misiN").textContent = `${s.day.done.length}/3`; }
const SAVED = { hp: "Kemajuan tersimpan di HP ini saja. Simpan akun lewat Profil di beranda supaya tidak hilang saat ganti HP.", aman: "✅ Kemajuan tersimpan di akunmu.", kirim: "Menyimpan ke akunmu…", tunda: "Tersimpan di HP. Dikirim ke akunmu saat ada sinyal." };
export function paintMissions(s, status) {
  $("misiList").replaceChildren(...missionsOf(s.day.k).map((id) => { const m = MISSIONS[id], ok = s.day.done.includes(id), n = ok ? m.need : Math.min(m.need, s.day.n[m.kind]); return el("li", { class: ok ? "beres" : "", "data-misi": id }, el("span", { textContent: `${ok ? "✅ " : ""}${m.text}` }), el("b", { textContent: `${n}/${m.need}` }), el("div", { class: "maju" }, el("i", { style: `transform:scaleX(${n / m.need})` }))); }));
  $("misiPay").textContent = `Tiap misi memberi 🪙 ${PAY.mission} dan 💎 ${PAY.missionGem}. Misi baru muncul setiap hari. Melawan teman memberi 🪙 ${PAY.duel}, paling banyak ${PAY.duels} kali sehari.`; $("misiSave").textContent = SAVED[status] ?? "";
}
export const payText = (coin, gem, done) => [coin || gem ? `+${coin} 🪙${gem ? `  +${gem} 💎` : ""}` : "", ...done.map((id) => `📜 ${MISSIONS[id].text}: +${PAY.mission} 🪙 +${PAY.missionGem} 💎`)].filter(Boolean).join("\n");
export const TRAIN = { name: "Latihan", icon: "🎯", note: "Lawan diam, dengan petunjuk" };
const NOTES = { mudah: "Santai, jarang menekan tombol", sedang: "Mulai memilih waktu", sulit: "Cepat dan tepat", ahli: "Hampir tanpa salah" };
export function openVersus(save, go) {
  $("versusList").replaceChildren(...[["latihan", TRAIN], ...Object.entries(LEVELS)].map(([id, L]) => el("button", { type: "button", "data-level": id, onclick: () => { $("versus").close(); go(id); } }, el("i", { textContent: L.icon }), el("b", { textContent: L.name }), el("small", { textContent: L.note ?? `${NOTES[id]}${save.win[id] ? ` · ${save.win[id]} menang` : ""}` })))); $("versus").showModal();
}
/** Tampilan tanding. */
export function startFight(sides) { $("fight").hidden = false; const l = sides[0].spec.launcher, g = greenOf(l); $("green").style.left = `${(0.5 - g) * 100}%`; $("green").style.right = `${(0.5 - g) * 100}%`; for (const [i, id] of ["me", "foe"].entries()) { $(`${id}Icon`).src = partUrl("blade", sides[i].spec.kit.blade, sides[i].evo ?? 0); $(`${id}Name`).textContent = sides[i].name; } }
export function paintPips(win, need = RULE.WINS) { for (const [i, id] of ["me", "foe"].entries()) $(`${id}Pips`).textContent = "🏆".repeat(win[i]) + "⚪".repeat(Math.max(0, need - win[i])); }
export function paintFight(scene) {
  const R = scene.round; if (scene.phase === "bidik") { $("needle").style.left = `${scene.at * 100}%`; }
  for (const [i, id] of ["me", "foe"].entries()) { const t = R?.tops[i], k = t ? Math.max(0, t.spin / 100) : 1; $(`${id}Spin`).style.transform = `scaleX(${Math.min(1, k)})`; const box = $(`${id}Spin`).parentElement; box.classList.toggle("low", k < 0.3); box.classList.toggle("pulih", !!t && t.heal > 0); box.lastElementChild.textContent = `Putaran ${t ? Math.max(0, Math.round(t.spin)) : ""}`; $(`${id}Lock`).style.transform = `scaleX(${t ? Math.max(0, t.lock / t.lockFull) : 1})`; $(`${id}Soul`).style.transform = `scaleX(${t ? t.en / RULE.MAX : 0})`; }
  const root = scene.e.input.root, push = root.querySelector('[data-key="push"]'), skill = root.querySelector('[data-key="skill"]'); if (R && push) { const a = R.canPush(0), b = R.canSkill(0); push.classList.toggle("wait", !a); skill.classList.toggle("wait", !b); skill.classList.toggle("siap", b); }
}
export function shout(text, small = "", soft = false) { const n = $("ready"); n.classList.toggle("kecil", soft); n.replaceChildren(text, ...(small ? [el("small", { textContent: small })] : [])); n.classList.remove("on"); void n.offsetWidth; n.classList.add("on"); }
export function openResult({ win, score, log, train, title = "", note = "", again = "Main lagi", pay = "" }) { $("resPay").replaceChildren(...pay.split("\n").filter(Boolean).flatMap((t) => [t, el("br")]).slice(0, -1)); $("resNote").textContent = note; $("resAgain").textContent = again; $("resAgain").disabled = false; $("resTitle").textContent = title ? title : train ? "Latihan selesai!" : win ? "Kamu menang! 🏆" : "Kali ini lawan menang"; $("resList").replaceChildren(...(train ? [] : [el("li", { textContent: `Skor ${score[0]} : ${score[1]}` })]), ...log.map((r, i) => el("li", { textContent: `Ronde ${i + 1}: ${r.win === 0 ? "kamu" : "lawan"} menang, ${r.win === 0 ? "lawan" : "kamu"} ${LOSS[r.how]} (${Math.round(r.t)} detik)` }))); $("result").showModal(); }
const LOSS = { habis: "habis putaran", terlempar: "terlempar", terlepas: "terlepas", waktu: "kalah putaran saat waktu habis" };
export { HOW };

// ---- Kampung bersama ----
export function paintCrowd(text, on) { $("crowdText").textContent = text; $("crowd").hidden = !text; $("emoteBtn").hidden = !on; if (!on) $("emotes").hidden = true; }
export function paintEmotes(list, say) { $("emotes").replaceChildren(...list.map(([icon, text], i) => el("button", { type: "button", "data-emote": i, "aria-label": text, title: text, textContent: icon, onclick: () => { $("emotes").hidden = true; $("emoteBtn").setAttribute("aria-expanded", "false"); say(i); } }))); $("emoteBtn").onclick = () => { const h = ($("emotes").hidden = !$("emotes").hidden); $("emoteBtn").setAttribute("aria-expanded", String(!h)); }; }
const STATE = ["Di kampung", "Sedang bertanding", "Sedang merakit"];
export function paintBoard({ people, solo, note, asked }, ask) {
  // Digambar ulang hanya bila isinya berubah, supaya ketukan tidak hilang saat kabar posisi terus datang.
  const sig = JSON.stringify([people, solo, note, asked]); if (paintBoard.sig === sig && $("hadirList").childElementCount) return; paintBoard.sig = sig;
  $("hadirNote").textContent = note; $("hadirSolo").textContent = solo ? "Main bersama" : "Main sendiri"; $("hadirList").replaceChildren(...people.map((p) => { const b = p.card ? BLADES[p.card.kit.blade] : null; return el("li", { "data-peer": p.me ? "aku" : p.id }, el("img", { src: b ? partUrl("blade", p.card.kit.blade, p.card.evo) : emblemUrl("naga"), alt: "" }), el("b", { textContent: p.me ? `${p.name} (kamu)` : p.name }), el("small", { textContent: `${STATE[p.f] ?? STATE[0]}${b ? ` · ${b.name}${stars(p.card.evo)}` : ""}${p.card?.w ? ` · ${p.card.w} menang` : ""}` }), p.me ? null : el("button", { type: "button", class: "btn go sm", "data-ask": p.id, disabled: !!asked || p.f !== 0, textContent: asked === p.id ? "Menunggu…" : "Ajak", onclick: () => ask(p.id) })); }));
}
/** Pertanyaan ya atau tidak; menjawab "tidak" sendiri sesudah `wait` milidetik. */
export function askYes(title, text, yes, no, wait = 0) { const d = $("ask"); $("askTitle").textContent = title; $("askText").textContent = text; $("askYes").textContent = yes; $("askNo").textContent = no; return new Promise((done) => { let timer = 0; const end = (v) => { clearTimeout(timer); d.onclose = null; if (d.open) d.close(); done(v); }; $("askYes").onclick = () => end(true); $("askNo").onclick = () => end(false); d.onclose = () => end(false); if (wait) timer = setTimeout(() => end(false), wait); d.showModal(); }); }
export function hold(text) { $("hold").hidden = !text; if ($("hold").textContent !== text) $("hold").textContent = text; }
