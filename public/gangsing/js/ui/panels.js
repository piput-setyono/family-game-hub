// Panel Dunia Gangsing: bengkel, pilihan lawan, tampilan tanding, dan hasil.
import { $, el } from "../../../js/ui/dom.js";
import { BLADES, CORES, FAMILIES, FEET, LAUNCHERS, POWER_NAMES, SLOTS, SLOT_IDS, power } from "../data/parts.js";
import { LEVELS } from "../systems/ai.js";
import { HOW, RULE, ULTRA, greenOf } from "../systems/battle.js";
import { emblemUrl, partUrl } from "../entities/emblem.js";
import { ARENAS } from "../scenes/arenas.js";
import { STAGE, bracket, rivalOf } from "../systems/cup.js";
import { CUPS, EVOS, MISSIONS, PAY, PRICE, TOP_LEVEL, bonus, cupOpen, evoOf, has, levelCost, levelOf, missionsOf, nextEvo, owned } from "../systems/growth.js";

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
    $("shopAbout").textContent = `${tab === "blade" ? `Roh ${F.name}, ${F.spirit}. ✨ ${F.skill} (${RULE.COST[BLADES[id ?? kit.blade]?.fam ?? famOf(kit)]} Tenaga Roh): ${F.about} 🌟 ${F.ultra} (${ULTRA.cost}): ${F.ultraAbout}` : tab === "launcher" ? `${P.name}: ${P.about}.` : `${P.name}: ${P.about}.`}${mode === "bengkel" && more ? ` Level dan evolusi menambah ${(more * 100).toFixed(1).replace(".", ",")}% kekuatan melawan komputer.` : ""}`;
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
/** Pilihan terakhir diingat selama halaman dibuka. */
const pickd = { mode: "duel", n: 4, arena: "acak" };
export const MODES = { duel: "1 lawan 1", tim: "2 lawan 2", ramai: "Ramai-ramai" };
/** go({ mode, n, arena, level }); gather sama, untuk mengumpulkan teman (null bila tidak tersambung). */
export function openVersus(save, go, gather = null) {
  const v = pickd, again = () => openVersus(save, go, gather); if (v.mode !== "duel" && !["mudah", "sedang", "sulit", "ahli"].includes(v.level)) v.level = "sedang";
  $("versusModes").replaceChildren(...Object.entries(MODES).map(([k, t]) => el("button", { type: "button", "data-mode": k, "aria-pressed": String(v.mode === k), textContent: t, onclick: () => { v.mode = k; again(); } })));
  $("versusCount").hidden = v.mode !== "ramai"; $("versusCount").replaceChildren(el("button", { type: "button", "aria-label": "Kurangi", textContent: "−", onclick: () => { v.n = Math.max(3, v.n - 1); again(); } }), el("b", { textContent: `${v.n} gangsing` }), el("button", { type: "button", "aria-label": "Tambah", textContent: "+", onclick: () => { v.n = Math.min(8, v.n + 1); again(); } }));
  $("versusArenas").replaceChildren(...[["acak", { name: "Acak", icon: "🎲" }], ...Object.entries(ARENAS)].map(([k, A]) => el("button", { type: "button", "data-arena": k, "aria-pressed": String(v.arena === k), textContent: `${A.icon} ${A.name}`, onclick: () => { v.arena = k; for (const b of $("versusArenas").children) b.setAttribute("aria-pressed", String(b.dataset.arena === k)); } })));
  const pick = (level) => ({ mode: v.mode, n: v.mode === "tim" ? 4 : v.mode === "ramai" ? v.n : 2, arena: v.arena, level }); $("versusAsk").textContent = v.mode === "duel" ? "Lawan komputer. Untuk melawan teman, dekati ia di kampung lalu tekan Ajak." : v.mode === "tim" ? "Kamu dan satu teman melawan dua lawan. Pilih kepintaran komputer:" : "Semua saling lawan. Yang bertahan terakhir menang. Pilih kepintaran komputer:";
  $("versusList").replaceChildren(...[...(v.mode === "duel" ? [["latihan", TRAIN]] : []), ...Object.entries(LEVELS)].map(([id, L]) => el("button", { type: "button", "data-level": id, onclick: () => { $("versus").close(); v.level = id; go(pick(id)); } }, el("i", { textContent: L.icon }), el("b", { textContent: L.name }), el("small", { textContent: L.note ?? `${NOTES[id]}${v.mode === "duel" && save.win[id] ? ` · ${save.win[id]} menang` : ""}` }))));
  $("versusTeam").hidden = v.mode === "duel"; $("versusTeam").disabled = !gather; $("versusTeam").textContent = gather ? "👥 Kumpulkan teman di kampung" : "👥 Bareng teman: perlu tersambung ke kampung"; $("versusTeam").onclick = () => { $("versus").close(); gather(pick(v.level ?? "sedang")); }; if (!$("versus").open) $("versus").showModal();
}
// ---- Kumpul bareng teman ----
export function paintGathers(list, mine, join) { const show = mine ? [] : list; const sig = JSON.stringify(show); $("kumpulan").hidden = !show.length; if (paintGathers.sig === sig) return; paintGathers.sig = sig; $("kumpulan").replaceChildren(...show.map((g) => el("div", { "data-gather": g.id }, el("span", { textContent: `${g.name}: ${MODES[g.m]} ${g.who.length}/${g.n}` }), el("button", { type: "button", class: "btn go sm", textContent: "Ikut", disabled: g.who.length >= g.n, onclick: () => join(g.id) })))); }
export function paintGather(g, nameOf, host) {
  if (!g) { if ($("kumpul").open) $("kumpul").close(); return; } $("kumpulTitle").textContent = `👥 ${MODES[g.m]}`; $("kumpulNote").textContent = host ? "Tunggu temanmu menekan Ikut, lalu mulai. Kursi kosong diisi komputer." : `Menunggu ${g.name} memulai…`; $("kumpulGo").hidden = !host; $("kumpulOut").textContent = host ? "Batal" : "Keluar";
  const seat = g.m === "tim" ? [0, 2, 1, 3] : null, rows = Array.from({ length: g.n }, (_, i) => { const u = g.who[i], team = seat ? seat[i] % 2 : null; return el("li", { class: u ? "" : "kosong", style: `--c:${team === null ? "#ffd23f" : team ? "#ff5a4d" : "#39b7ff"}` }, u ? nameOf(u) : "🤖 Komputer"); }); $("kumpulList").replaceChildren(...rows); if (!$("kumpul").open) $("kumpul").showModal();
}
// ---- Turnamen ----
export function openTour(save, c) {
  const t = save.tour, C = t && CUPS[t.c]; $("tourTitle").textContent = t ? `${C.icon} ${C.name}` : "🏆 Turnamen"; $("tourCups").hidden = !!t; $("tourMap").replaceChildren(); $("tourGo").hidden = $("tourQuit").hidden = !t;
  if (!t) $("tourCups").replaceChildren(...Object.entries(CUPS).map(([k, q]) => { const open = cupOpen(save, k); return el("button", { type: "button", "data-cup": k, disabled: !open, onclick: () => c.start(k) }, el("i", { textContent: open ? q.icon : "🔒" }), el("b", { textContent: q.name }), el("small", { textContent: open ? `Lawan ${LEVELS[q.levels[0]].name} sampai ${LEVELS[q.levels[2]].name}` : `Juarai ${CUPS[q.need].name} dulu` }), el("small", { textContent: `Juara: 🪙 ${q.coin} 💎 ${q.gem}` }), el("small", { textContent: save.cup[k] ? `${save.cup[k]} kali juara` : "" })); }));
  else {
    const R = bracket(t); $("tourMap").replaceChildren(...STAGE.map((name, k) => el("section", {}, el("h3", { textContent: name }), ...Array.from({ length: 4 >> k }, (_, i) => { const m = R[k]?.[i], line = (e, w, z) => el("span", { class: m.win ? (m.win === e ? "menang" : "kalah") : "" }, el("b", { textContent: e.name }), w ?? ""); return m ? el("div", { class: m.mine ? "aku" : "" }, line(m.a, m.w && k < t.r ? String(m.w[0]) : ""), line(m.b, m.w && k < t.r ? String(m.w[1]) : "")) : el("div", { class: "nanti" }, el("span", { textContent: "?" }), el("span", { textContent: "?" })); }))));
    // Hasil pertandingan lain di babak ini baru terlihat setelah kamu bermain.
    const now = $("tourMap").children[t.r]; for (const s of now?.querySelectorAll("div:not(.aku) span") ?? []) s.className = ""; const foe = rivalOf(t); $("tourGo").textContent = `Lawan ${foe.name}: ${BLADES[foe.kit.blade].name}`; $("tourGo").onclick = () => { $("turnamen").close(); c.play(); }; $("tourQuit").onclick = () => c.quit();
  } if (!$("turnamen").open) $("turnamen").showModal();
}
/** Tampilan tanding. */
const HUE = ["#ffd23f", "#39b7ff", "#ff5a4d"];
export function startFight(sides) { const many = sides.length > 2; $("fight").hidden = false; $("fight").classList.toggle("ramai", many); $("foeBox").hidden = many; $("rank").hidden = !many; $("rank").replaceChildren(...(many ? sides.map((q, i) => el("li", { class: i ? "" : "aku", style: `--c:${HUE[i ? (q.team !== undefined && q.team === sides[0].team ? 1 : 2) : 0]}` }, q.name, el("i"))) : [])); const l = sides[0].spec.launcher, g = greenOf(l); $("green").style.left = `${(0.5 - g) * 100}%`; $("green").style.right = `${(0.5 - g) * 100}%`; for (const [i, id] of ["me", "foe"].entries()) { $(`${id}Icon`).src = partUrl("blade", sides[i].spec.kit.blade, sides[i].evo ?? 0); $(`${id}Name`).textContent = sides[i].name; } }
export function paintPips(win, need = RULE.WINS) { for (const [i, id] of ["me", "foe"].entries()) $(`${id}Pips`).textContent = "🏆".repeat(win[i]) + "⚪".repeat(Math.max(0, need - win[i])); }
export function paintFight(scene) {
  const R = scene.round; if (scene.phase === "bidik") { $("needle").style.left = `${scene.at * 100}%`; }
  for (const [i, id] of ["me", "foe"].entries()) { const t = R?.tops[i], k = t ? Math.max(0, t.spin / 100) : 1; $(`${id}Spin`).style.transform = `scaleX(${Math.min(1, k)})`; const box = $(`${id}Spin`).parentElement; box.classList.toggle("low", k < 0.3); box.classList.toggle("pulih", !!t && t.heal > 0); box.lastElementChild.textContent = `Putaran ${t ? Math.max(0, Math.round(t.spin)) : ""}`; $(`${id}Lock`).style.transform = `scaleX(${t ? Math.max(0, t.lock / t.lockFull) : 1})`; $(`${id}Soul`).style.transform = `scaleX(${t ? t.en / RULE.MAX : 0})`; }
  if (R && scene.many) R.tops.forEach((t, i) => { const n = $("rank").children[i]; if (!n) return; n.classList.toggle("gugur", !!t.out); n.lastElementChild.style.transform = `scaleX(${Math.max(0, Math.min(1, t.spin / 100))})`; }); $("fight").classList.toggle("gelap", !!scene.cine);
  const root = scene.e.input.root, ult = root.querySelector('[data-key="ult"]'), push = root.querySelector('[data-key="push"]'), skill = root.querySelector('[data-key="skill"]'); if (R && push) { const a = R.canPush(0), b = R.canSkill(0); push.classList.toggle("wait", !a); skill.classList.toggle("wait", !b); skill.classList.toggle("siap", b); const c = R.canUlt(0); ult?.classList.toggle("wait", !c); ult?.classList.toggle("siap", c); }
}
export function shout(text, small = "", soft = false, ultra = false) { const n = $("ready"); n.classList.toggle("kecil", soft); n.classList.toggle("ultra", ultra); n.replaceChildren(text, ...(small ? [el("small", { textContent: small })] : [])); n.classList.remove("on"); void n.offsetWidth; n.classList.add("on"); }
export function openResult({ win, score, log, train, title = "", note = "", again = "Main lagi", pay = "", rows = null }) { $("resPay").replaceChildren(...pay.split("\n").filter(Boolean).flatMap((t) => [t, el("br")]).slice(0, -1)); $("resNote").textContent = note; $("resAgain").textContent = again; $("resAgain").disabled = false; $("resTitle").textContent = title ? title : train ? "Latihan selesai!" : win ? "Kamu menang! 🏆" : "Kali ini lawan menang"; $("resList").classList.toggle("rapat", (rows?.length ?? 0) > 4); $("resList").replaceChildren(...(rows ? rows.map((t) => el("li", { textContent: t })) : [...(train ? [] : [el("li", { textContent: `Skor ${score[0]} : ${score[1]}` })]), ...log.map((r, i) => el("li", { textContent: `Ronde ${i + 1}: ${r.win === 0 ? "kamu" : "lawan"} menang, ${r.win === 0 ? "lawan" : "kamu"} ${LOSS[r.how]} (${Math.round(r.t)} detik)` }))])); $("result").showModal(); }
const LOSS = { habis: "habis putaran", terlempar: "terlempar", terlepas: "terlepas", waktu: "kalah putaran saat waktu habis" };
export { HOW };

// ---- Kampung bersama ----
export function paintCrowd(text, on) { $("crowdText").textContent = text; $("crowd").hidden = !text; $("emoteBtn").hidden = !on; if (!on) $("emotes").hidden = true; }
export function paintEmotes(list, say) { $("emotes").replaceChildren(...list.map(([icon, text], i) => el("button", { type: "button", "data-emote": i, "aria-label": text, title: text, textContent: icon, onclick: () => { $("emotes").hidden = true; $("emoteBtn").setAttribute("aria-expanded", "false"); say(i); } }))); $("emoteBtn").onclick = () => { const h = ($("emotes").hidden = !$("emotes").hidden); $("emoteBtn").setAttribute("aria-expanded", String(!h)); }; }
const STATE = ["Di kampung", "Sedang bertanding", "Sedang merakit"];
export function paintBoard({ people, solo, note, asked }, ask) {
  // Digambar ulang hanya bila isinya berubah, supaya ketukan tidak hilang saat kabar posisi terus datang.
  const sig = JSON.stringify([people, solo, note, asked]); if (paintBoard.sig === sig && $("hadirList").childElementCount) return; paintBoard.sig = sig;
  $("hadirNote").textContent = note; $("hadirSolo").textContent = solo ? "Main bersama" : "Main sendiri"; $("hadirList").replaceChildren(...people.map((p) => { const b = p.card ? BLADES[p.card.kit.blade] : null; return el("li", { "data-peer": p.me ? "aku" : p.id }, el("img", { src: b ? partUrl("blade", p.card.kit.blade, p.card.evo) : emblemUrl("naga"), alt: "" }), el("b", { textContent: p.me ? `${p.name} (kamu)` : p.name }), el("small", { textContent: `${STATE[p.f] ?? STATE[0]}${b ? ` · ${b.name}${stars(p.card.evo)}` : ""}${p.card?.w ? ` · ${p.card.w} menang` : ""}${p.card?.cup ? ` · ${CUPS[p.card.cup].icon}` : ""}` }), p.me ? null : el("button", { type: "button", class: "btn go sm", "data-ask": p.id, disabled: !!asked || p.f !== 0, textContent: asked === p.id ? "Menunggu…" : "Ajak", onclick: () => ask(p.id) })); }));
}
/** Pertanyaan ya atau tidak; menjawab "tidak" sendiri sesudah `wait` milidetik. */
export function askYes(title, text, yes, no, wait = 0) { const d = $("ask"); $("askTitle").textContent = title; $("askText").textContent = text; $("askYes").textContent = yes; $("askNo").textContent = no; return new Promise((done) => { let timer = 0; const end = (v) => { clearTimeout(timer); d.onclose = null; if (d.open) d.close(); done(v); }; $("askYes").onclick = () => end(true); $("askNo").onclick = () => end(false); d.onclose = () => end(false); if (wait) timer = setTimeout(() => end(false), wait); d.showModal(); }); }
export function hold(text) { $("hold").hidden = !text; if ($("hold").textContent !== text) $("hold").textContent = text; }
