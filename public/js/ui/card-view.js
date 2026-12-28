// Tampilan akun: kotak akun di Profil, simpan profil, masuk dengan kartu, dan Kartu Petualang.
import { $, busy, el, friendly, toast } from "./dom.js";
import { call } from "../backend/index.js";
import { cleanKey } from "../shared/account.js";
import { POSES } from "../core/poses.js";
import { show3d } from "./avatar-view.js";
import * as acc from "./account.js";
import * as audio from "../audio/audio.js";

const art = () => import("./card-art.js"), pose = (look, id) => import("../core/portrait3d.js").then((m) => m.pose3d(look, id));
let io; // { profile(), guest() }
const btn = (textContent, cls, onclick, id) => el("button", { type: "button", class: `btn ${cls}`, textContent, onclick, ...(id ? { id } : {}) });

// ---- Kotak akun di Profil ------------------------------------------------------
export function paintAccount() {
  const a = acc.current(), others = acc.accounts().filter((x) => x.pid !== a?.pid), root = $("accBox");
  const face = a ? show3d(el("img", { alt: "" }), a.look) : null;
  root.replaceChildren(
    a ? el("div", { class: "acchead" }, face, el("div", {}, el("b", { textContent: `${a.name} ★` }), el("small", { textContent: `Petualang #${String(a.no).padStart(4, "0")}, profil tersimpan` }))) : el("div", { class: "acchead" }, el("div", {}, el("b", { textContent: "Main sebagai tamu" }), el("small", { textContent: "Simpan profil supaya poin dan namamu bisa dibawa ke perangkat lain." }))),
    el("div", { class: "accbtns" }, ...(a ? [btn("Kartu Petualang", "go", openCard, "openCard"), btn("Ganti nama", "alt", () => openSave(true), "renameAcc"), btn("Ganti pemain", "alt", openWho, "whoBtn")]
      : [btn("Simpan profil", "go", () => openSave(false), "saveAcc"), btn("Masuk dengan kartu", "alt", openLogin, "loginAcc"), others.length ? btn("Ganti pemain", "alt", openWho, "whoBtn") : null].filter(Boolean))));
}
// ---- Siapa yang main? ------------------------------------------------------------
export function openWho() {
  const a = acc.current(), row = (x) => el("button", { type: "button", class: "who", "aria-pressed": String(x.pid === a?.pid), "data-pid": x.pid, onclick: async () => { audio.play("tap"); acc.playAs(x.pid); $("whoDialog").close(); toast(`Halo, ${x.name}!`); if ((await acc.refresh().catch(() => 0)) === "mati") toast("Kartu akun ini sudah diganti. Masuk lagi dengan kartu yang baru."); } }, show3d(el("img", { alt: "" }), x.look), el("b", { textContent: `${x.name} ★` }));
  $("whoList").replaceChildren(...acc.accounts().sort((x, y) => x.no - y.no).map(row), el("button", { type: "button", class: "who", "data-pid": "", "aria-pressed": String(!a), onclick: () => { audio.play("tap"); acc.playAs(null); $("whoDialog").close(); } }, el("i", { textContent: "👋" }), el("b", { textContent: "Tamu" })));
  $("whoOut").hidden = !a; $("whoOut").textContent = a ? `Hapus ${a.name} dari perangkat ini` : ""; if (!$("whoDialog").open) $("whoDialog").showModal();
}
// ---- Simpan profil dan ganti nama ------------------------------------------------
function openSave(rename) {
  const a = acc.current(), p = io.profile(); audio.play("tap"); $("saveTitle").textContent = rename ? "Ganti nama" : "Simpan profil"; $("saveOk").textContent = rename ? "Ganti nama" : "Simpan"; $("saveHint").textContent = "Pakai nama panggilan, jangan nama lengkap. Nama harus berbeda dari pemain lain.";
  $("saveName").value = rename ? a.name : p.name.replace(/[^A-Za-z0-9 ]/g, ""); $("saveIdeas").replaceChildren(); $("saveNote").textContent = "";
  $("saveOk").onclick = () => busy($("saveOk"), async () => {
    const name = $("saveName").value.trim(), c = await call("checkName", { name, pid: rename ? a.pid : null });
    if (!c.ok) { $("saveNote").textContent = c.why; $("saveIdeas").replaceChildren(...c.ideas.map((s) => btn(s, "plain sm", () => { $("saveName").value = s; $("saveNote").textContent = ""; $("saveIdeas").replaceChildren(); }))); return; }
    if (rename) acc.keep(await call("renameAccount", { acc: a, name })); else acc.keep(await call("saveAccount", { name, char: p.char, look: p.look }));
    audio.play("coin"); $("saveDialog").close(); if (rename) toast(`Namamu sekarang ${c.name}. Unduh kartu baru supaya namanya cocok.`); else openCard();
  });
  $("saveName").onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); $("saveOk").click(); } }; if (!$("saveDialog").open) $("saveDialog").showModal();
}
// ---- Masuk dengan kartu ------------------------------------------------------------
let stopCam = null, trying = "", finish = null;
const camOff = () => { stopCam?.(); stopCam = null; $("scanVideo").hidden = true; };
async function tryKey(text) {
  const key = cleanKey(text); if (!key) { $("scanNote").textContent = /^https?:/.test(text) ? "Ini sisi depan kartu. Pindai sisi belakangnya, yang bertulisan Kunci Akun." : "Kunci belum benar. Isinya 12 huruf dan angka."; return; }
  if (trying === key) return; trying = key; $("scanNote").textContent = "Memeriksa kartu…";
  try { const a = acc.keep(await call("openAccount", { key })); camOff(); audio.play("mission"); $("scanDialog").close(); toast(`Selamat datang lagi, ${a.name}!`); finish?.(a); } catch (e) { $("scanNote").textContent = friendly(e); setTimeout(() => { trying = ""; }, 2500); return; } trying = "";
}
export function openLogin() { audio.play("tap"); $("scanNote").textContent = ""; $("scanKey").value = ""; trying = ""; $("scanVideo").hidden = true; $("scanDialog").showModal(); return new Promise((ok) => { finish = ok; $("scanDialog").addEventListener("close", () => { camOff(); setTimeout(() => ok(null), 0); }, { once: true }); }); }
/** Dibuka dari kamera HP lewat tautan #k=...: tanya dulu, lalu masuk. */
export async function loginFromLink(hash) {
  const key = cleanKey(hash); if (!key) { toast("Tautan kartu tidak lengkap. Pindai lagi ya."); return null; }
  const have = acc.accounts().find((x) => x.key === key), a = have ?? (await call("syncAccount", { key })); if (!a) { toast("Kartu ini sudah tidak berlaku. Mungkin sudah diganti."); return null; }
  $("linkName").textContent = a.name; show3d($("linkFace"), a.look); $("linkDialog").returnValue = ""; $("linkDialog").showModal();
  const yes = await new Promise((ok) => $("linkDialog").addEventListener("close", () => ok($("linkDialog").returnValue === "yes"), { once: true })); if (!yes) return null;
  const got = acc.keep(await call("openAccount", { key })); toast(`Selamat datang lagi, ${got.name}!`); return got;
}
// ---- Kartu Petualang ------------------------------------------------------------------
let side = "depan", drawing = 0, stats = null;
async function drawCard() {
  const a = acc.current(), n = ++drawing; if (!a) return; const { drawFront, drawBack } = await art(), cv = document.createElement("canvas"); $("cardArt").classList.add("busy");
  if (side === "depan") await drawFront(cv, a, stats, await pose(a.look, a.pose).catch((e) => { console.warn("pose", e?.message); return null; })); else await drawBack(cv, a);
  if (n !== drawing) return; const to = $("cardArt"); to.width = cv.width; to.height = cv.height; to.getContext("2d").drawImage(cv, 0, 0); to.dataset.done = `${side}|${a.pose}|${a.name}|${a.key}`; to.classList.remove("busy");
}
function paintCard() {
  const a = acc.current(); for (const b of document.querySelectorAll("#cardDialog [data-side]")) b.setAttribute("aria-pressed", String(b.dataset.side === side));
  $("poseBox").hidden = side !== "depan"; $("keyBox").hidden = side === "depan"; $("cardSave").textContent = side === "depan" ? "Unduh kartu depan" : "Unduh kunci akun"; for (const b of $("poses").children) b.setAttribute("aria-pressed", String(b.dataset.pose === a.pose)); drawCard();
}
export async function openCard() {
  const a = acc.current(); if (!a) return; audio.play("tap"); side = "depan"; $("poses").replaceChildren(...Object.entries(POSES).map(([id, p]) => { const img = el("img", { alt: "" }); pose(a.look, id).then((u) => { img.src = u; }).catch(() => {}); return el("button", { type: "button", "data-pose": id, onclick: () => { audio.play("tap"); acc.editSoon({ pose: id }); paintCard(); } }, img, el("small", { textContent: p.name })); }));
  if (!$("cardDialog").open) $("cardDialog").showModal(); paintCard(); stats = await call("accountStats", { pid: a.pid }).catch(() => null); if (stats && $("cardDialog").open) drawCard();
}
export function bindAccount(hooks) {
  io = hooks; acc.listeners.add(paintAccount); paintAccount();
  $("whoOut").onclick = async () => { const a = acc.current(); $("whoDialog").close(); $("outName").textContent = a.name; $("outDialog").returnValue = ""; $("outDialog").showModal(); };
  $("outDialog").addEventListener("close", () => { const a = acc.current(); if ($("outDialog").returnValue !== "yes" || !a) return; acc.forget(a.pid); call("closeAccount", { acc: a }).catch(() => {}); toast(`${a.name} dihapus dari perangkat ini.`); });
  $("whoLogin").onclick = () => { $("whoDialog").close(); openLogin(); };
  $("scanCam").onclick = () => busy($("scanCam"), async () => { if (stopCam) return camOff(); $("scanVideo").hidden = false; $("scanNote").textContent = "Arahkan kamera ke QR Kunci Akun."; try { const { openCamera } = await import("./scan.js"); const stop = await openCamera($("scanVideo"), tryKey); if ($("scanDialog").open) stopCam = stop; else stop(); } catch (e) { console.warn("kamera", e?.name); camOff(); $("scanNote").textContent = "Kamera tidak bisa dibuka. Pilih gambar kartunya atau ketik kuncinya."; } });
  $("scanFile").onchange = async (e) => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; $("scanNote").textContent = "Membaca gambar…"; try { const t = await (await import("./scan.js")).readImage(f); if (t) await tryKey(t); else $("scanNote").textContent = "QR tidak ditemukan di gambar itu. Pakai gambar Kunci Akun yang utuh."; } catch { $("scanNote").textContent = "Gambar itu tidak bisa dibuka."; } };
  $("scanForm").onsubmit = (e) => { e.preventDefault(); trying = ""; tryKey($("scanKey").value); };
  $("scanKey").oninput = (e) => { const s = [...e.target.value.toUpperCase()].filter((c) => /[A-Z0-9]/.test(c)).join("").slice(0, 12); e.target.value = s.match(/.{1,4}/g)?.join("-") ?? ""; };
  for (const b of document.querySelectorAll("#cardDialog [data-side]")) b.onclick = () => { audio.play("tap"); side = b.dataset.side; paintCard(); };
  $("cardSave").onclick = () => busy($("cardSave"), async () => { const a = acc.current(), { drawFront, drawBack, saveCanvas } = await art(), cv = document.createElement("canvas"); if (side === "depan") await drawFront(cv, a, stats, await pose(a.look, a.pose).catch(() => null)); else await drawBack(cv, a); const how = await saveCanvas(cv, side === "depan" ? `Kartu Petualang ${a.name}` : `Kunci Akun ${a.name}`); if (how === "diunduh") toast(side === "depan" ? "Kartu tersimpan. Boleh dibagikan ke teman." : "Kunci akun tersimpan. Simpan baik-baik, jangan dibagikan."); });
  $("cardRenew").onclick = () => { $("renewDialog").returnValue = ""; $("renewDialog").showModal(); };
  $("renewDialog").addEventListener("close", () => { if ($("renewDialog").returnValue === "yes") busy($("cardRenew"), async () => { acc.keep(await call("renewKey", { acc: acc.current() })); paintCard(); toast("Kartu baru siap. Kartu lama sudah mati, jadi unduh yang baru."); }); });
  for (const b of document.querySelectorAll("dialog [data-close]")) b.onclick = () => b.closest("dialog").close();
}
