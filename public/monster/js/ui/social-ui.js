// Antarmuka bermain bersama: panel di Dermaga, tombol sapaan, jumlah pemain, dan hasil tanding.
import { $, el } from "../../../js/ui/dom.js";
import { portrait } from "../../../js/game/kart-art.js";
import { HATS, PVP, SEATS } from "../data/social.js";
import { SPECIES } from "../data/species.js";
import { hatsOf } from "../systems/social.js";

export function openSocial(onClose) { const d = $("social"); if (!d.open) d.showModal(); d.onclose = onClose; $("socialClose").onclick = () => d.close(); }
export const closeSocial = () => { if ($("social").open) $("social").close(); };
const RESULT = { w: "Menang", l: "Kalah", d: "Seri" };
/** guests: -1 = pulau tertutup. */
export function paintSocial({ save, isles, guests, account }, on) {
  const so = save.so, open = guests >= 0; $("goWorld").onclick = on.world; $("openIsle").onclick = on.toggle; $("openIsle").className = `btn ${open ? "plain" : "alt"}`; $("openIsle").textContent = open ? "Tutup pulauku" : "Buka pulauku"; $("openNote").textContent = open ? (guests ? `${guests} tamu sedang berkunjung.` : "Terbuka. Temanmu bisa datang sekarang.") : "Temanmu bisa berkunjung selama kamu bermain.";
  $("isleList").replaceChildren(...isles.map((r) => el("li", {}, el("img", { src: portrait(r.char, { head: true, px: 96 }), alt: "" }), el("b", { textContent: `Pulau ${r.name}` }), el("small", { textContent: `${r.n}/${SEATS}` }), el("button", { type: "button", class: "btn go sm", "data-isle": r.code, disabled: r.n >= SEATS, textContent: r.n >= SEATS ? "Penuh" : "Datang", onclick: () => on.join(r) })))); $("isleNone").hidden = !!isles.length;
  $("friendList").replaceChildren(...so.fr.map((f) => el("li", {}, el("b", { textContent: f.n }), el("button", { type: "button", class: "btn alt sm", "data-friend": f.p, textContent: "Kunjungi", onclick: () => on.friend(f) }), el("button", { type: "button", class: "btn plain sm", "aria-label": `Hapus ${f.n}`, textContent: "✕", onclick: () => on.forget(f) })))); $("friendNone").hidden = !!so.fr.length; $("friendForm").onsubmit = (e) => { e.preventDefault(); on.name($("friendName").value); }; $("friendTip").hidden = account;
  const d = so.du, have = hatsOf(so); $("duelSum").textContent = `Tanding: ${d.w} menang, ${d.l} kalah, ${d.d} seri`; $("hatList").replaceChildren(...Object.entries(HATS).map(([k, h]) => { const ok = have.includes(k); return el("button", { type: "button", "data-hat": k, disabled: !ok, "aria-pressed": String(so.hat === k), "aria-label": ok ? h.name : `${h.name}, terbuka setelah ${h.wins} kali menang`, onclick: () => on.hat(k) }, el("i", { textContent: ok ? h.icon : "🔒" }), el("small", { textContent: ok ? h.name : `${h.wins} menang` })); }));
  $("duelLog").replaceChildren(...d.log.map((g) => el("li", { textContent: `${RESULT[g.r]} melawan ${g.n} ${SPECIES[g.s].icon}, ${new Date(g.t).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}` })));
}
export function paintEmotes(list, on) { const box = $("emotes"), shut = () => { box.hidden = true; $("emoteBtn").setAttribute("aria-expanded", "false"); }; box.replaceChildren(...list.map(([i, t], k) => el("button", { type: "button", "data-emote": k, "aria-label": t, title: t, textContent: i, onclick: () => { shut(); on(k); } }))); $("emoteBtn").onclick = () => { box.hidden = !box.hidden; $("emoteBtn").setAttribute("aria-expanded", String(!box.hidden)); }; }
export function paintCrowd(text, talk) { if ($("crowdText").textContent !== text) $("crowdText").textContent = text; $("crowd").hidden = !text; $("emoteBtn").hidden = !talk; if (!talk) $("emotes").hidden = true; }
/** Pemain lain, atau hewan dan tempat di pulau teman. acts: [teks, aksi, id, mati]. */
export function paintMate({ icon, name, note }, acts) { $("area").hidden = false; $("areaIcon").textContent = icon; $("areaName").textContent = name; $("areaNote").textContent = note; $("areaActs").replaceChildren(...acts.map(([t, f, id, off], i) => el("button", { type: "button", class: `btn sm ${i ? "alt" : "go"}`, "data-mate": id, disabled: !!off, textContent: t, onclick: f }))); }
export function showDuel(result, name, r, note = "") {
  const row = (t) => el("li", { textContent: t }), left = PVP.daily - r.save.so.du.n; $("resTitle").textContent = result === "menang" ? "Menang!" : result === "seri" ? "Seri!" : "Tanding yang hebat!"; $("resList").replaceChildren(...(note ? [row(note)] : []), row(result === "menang" ? `Kamu mengalahkan ${name}.` : result === "seri" ? `Kamu dan ${name} sama kuat.` : `${name} menang kali ini. Tidak ada yang hilang.`), ...r.items.map(([i, n]) => row(`${i.icon} ${i.name} ×${n}`)), ...r.hats.map((k) => row(`${HATS[k].icon} Hadiah baru: ${HATS[k].name}!`)), row(r.prize ? (left ? `Hadiah tanding hari ini tersisa ${left} kali.` : "Hadiah tanding hari ini sudah habis.") : "Hadiah hari ini sudah habis, tetapi boleh terus bertanding."));
  $("resAgain").textContent = "Kembali"; $("resHome").hidden = true; $("result").showModal(); $("result").oncancel = (e) => e.preventDefault(); return new Promise((ok) => { $("resAgain").onclick = () => { $("result").close(); $("resHome").hidden = false; ok(); }; });
}
