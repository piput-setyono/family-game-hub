// Screentime di semua halaman (hub, Tameria, Dunia Gangsing). Tersimpan di HP ini; pengaturannya dijaga PIN orang tua.
import { $, el, toast } from "./dom.js";
import { tilt } from "../core/tilt.js";
import { DIAM, INGAT, PILIHAN, TONTON, chipText, cleanCfg, cleanUse, mmss, extra, fresh, okPin, spend, status } from "../shared/screentime.js";

const CFG = "fk.waktu", USE = "fk.waktu.pakai", TRY = "fk.waktu.coba";
const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const cfg = () => cleanCfg(get(CFG)), use = () => cleanUse(get(USE)), now = () => Date.now();
export const timeStatus = () => status(cfg(), use(), now());
const hash = async (pin, salt = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, "0")).join("")) => `${salt}.${[...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${pin}`)))].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
const right = async (pin, saved) => (await hash(pin, saved.split(".")[0])) === saved;
/** Halaman admin memakainya untuk PIN yang lupa. */
export const forgetPin = () => { try { for (const k of [CFG, USE, TRY]) localStorage.removeItem(k); } catch { /* penyimpanan diblokir */ } };

let opt = { counts: () => true, watching: () => false, onLock: () => {} }, last = 0, touched = 0, held = 0, pose = null, warned = 0, box = null, desk = null, chip = null;
const wake = () => { touched = performance.now(); };
/** Memiringkan HP saat menyetir juga dihitung bermain. */
const sway = (e) => { if (!tilt.on || e.beta === null) return; if (!pose || Math.abs(e.beta - pose[0]) + Math.abs(e.gamma - pose[1]) > 5) { pose = [e.beta, e.gamma]; wake(); } };
export const idle = () => performance.now() - touched > (opt.watching() ? TONTON : DIAM) * 1000 && !(held && performance.now() - held < 180000);
const clock = (t) => new Date(t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }), minutes = (s) => (s < 60 ? `${s} detik` : `${Math.ceil(s / 60)} menit`);
export function timeText(s = timeStatus()) { return !s.on ? "" : s.open ? `Sisa ${minutes(s.left)} · main ke-${s.ke} dari ${s.dari}` : s.why === "habis" ? "Jatah hari ini sudah habis" : `Istirahat sampai ${clock(s.until)}`; }

function tick() {
  const t = performance.now(), dt = Math.min(2.5, (t - last) / 1000); last = t; let s = timeStatus(), counting = false; if (!s.on) { paint(s); return; }
  if (s.open && !document.hidden && !idle() && opt.counts()) {
    counting = true; const before = s.left; put(USE, spend(cfg(), use(), dt, now())); s = timeStatus(); for (const w of INGAT) if (s.open && before > w && s.left <= w && warned !== w) { warned = w; toast(`⏳ ${w / 60} menit lagi ${s.sisa > 1 ? `waktunya jeda ${cfg().jeda} menit` : "jatah main hari ini habis"}.`); }
  } paint(s, counting);
}
/** Lencana sisa waktu, menempel di bawah tombol keluar di kiri atas, atau di bawah papan posisi bila tombol keluarnya di kanan. Tidak bisa ditekan, jadi tidak menghalangi tombolnya. */
function badge(s, counting) {
  const see = (q) => [...document.querySelectorAll(q)].map((n) => n.getBoundingClientRect()).find((r) => r.width > 0 && r.left < innerWidth / 3 && r.top < innerHeight / 3), exit = s.on && s.open && see("[data-exit],#leave,#back,#leaveLobby,#bankBack,#nagaExit,#w3Back,#garageBack"), at = exit || (s.on && s.open && (see("#r3Gauge") ?? see(".hud.tl")));
  if (!at) { if (chip) chip.hidden = true; return; } if (!chip) { chip = el("div", { id: "sisaChip", role: "timer" }); document.body.append(chip); }
  const time = chipText(s.left), text = `${counting ? "⏳" : "⏸️"}${exit ? time.replace(" mnt", "m") : time}`; if (chip.textContent !== text) { chip.textContent = text; chip.setAttribute("aria-label", `Sisa waktu main ${minutes(s.left)}`); } chip.dataset.gawat = s.left <= 60 ? "2" : s.left <= 300 ? "1" : "0"; chip.hidden = false; chip.classList.toggle("lega", !exit); chip.style.left = `${Math.max(2, Math.round(exit ? at.left + at.width / 2 - chip.offsetWidth / 2 : at.left))}px`; chip.style.top = `${Math.round(at.bottom + (exit ? -10 : 5))}px`;
}
function paint(s, counting = false) {
  badge(s, counting);
  if (s.open) { if (box?.open) { box.dataset.ok = "1"; box.close(); warned = 0; toast("Boleh main lagi. Selamat bermain!"); } } else { opt.onLock(s); lock(s); }
  for (const n of document.querySelectorAll("[data-sisa]")) { const text = timeText(s); if (n.textContent !== text) n.textContent = text; n.hidden = !text && n.dataset.sisa !== "tetap"; if (!text && n.dataset.sisa === "tetap") n.textContent = "Belum dinyalakan"; }
}
/** Layar terkunci punya dua wajah: "jeda" dengan hitung mundur, dan "habis" untuk hari ini. */
function lock(s) {
  if (!box) { box = el("dialog", { id: "istirahat", class: "panel" }, el("i", { id: "istIkon" }), el("b", { id: "istTanda" }), el("h2", { id: "istJudul" }), el("div", { id: "istHitung", role: "timer" }), el("div", { id: "istBar" }, el("u")), el("p", { id: "istKapan" }), el("div", { id: "istKali" }), el("p", { class: "hint", id: "istSisa" }), el("button", { type: "button", class: "btn plain sm", id: "istOrtu", textContent: "Untuk orang tua", onclick: () => openTime() })); box.addEventListener("cancel", (e) => e.preventDefault()); box.addEventListener("close", () => { if (box.dataset.ok) return void delete box.dataset.ok; setTimeout(tick, 60); }); document.body.append(box); }
  const c = cfg(), out = s.why === "habis", wait = Math.max(0, Math.ceil((s.until - now()) / 1000)), set = (id, v) => { const n = box.querySelector(`#${id}`); if (n.textContent !== v) n.textContent = v; };
  box.dataset.why = s.why; set("istIkon", out ? "🌙" : "⏰"); set("istTanda", out ? "JATAH HARI INI HABIS" : "SEDANG JEDA"); set("istJudul", out ? "Sampai jumpa besok!" : "Istirahat dulu, ya!"); set("istHitung", out ? "" : mmss(wait)); set("istKapan", out ? "Kamu bisa main lagi besok." : `Boleh main lagi pukul ${clock(s.until)}.`);
  set("istSisa", `${out ? `Semua ${c.kali} kali main hari ini sudah dipakai.` : `Hari ini masih bisa main ${s.sisa} kali lagi.`} Kemajuanmu sudah tersimpan.`); box.querySelector("#istBar u").style.width = `${Math.round(100 * Math.min(1, Math.max(0, 1 - wait / (c.jeda * 60))))}%`;
  const dots = box.querySelector("#istKali"), key = `${s.sisa}/${c.kali}`; if (dots.dataset.key !== key) { dots.dataset.key = key; dots.replaceChildren(...Array.from({ length: c.kali }, (_, i) => el("span", { class: i < c.kali - s.sisa ? "pakai" : "" }))); }
  if (!box.open) { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); box.showModal(); }
}

// ---- Pengaturan orang tua ----
const field = (id, label) => { const i = el("input", { id, type: "text", inputMode: "numeric", maxLength: 4, autocomplete: "off", class: "pin", placeholder: "4 angka" }); i.oninput = () => { i.value = i.value.replace(/\D/g, "").slice(0, 4); }; return el("label", {}, label, i); };
const say = (text) => { desk.querySelector(".warnnote").textContent = text; };
function sheet(...kids) { if (!desk) { desk = el("dialog", { id: "waktu", class: "panel" }); document.body.append(desk); } desk.replaceChildren(el("h2", { textContent: "⏳ Screentime" }), ...kids); if (!desk.open) desk.showModal(); }
const button = (id, text, look, go) => el("button", { id, type: "button", class: `btn ${look}`, textContent: text, onclick: go }), close = () => desk.close();
const NOTE = () => el("p", { class: "warnnote", role: "status" });
/** Membuka pengaturan; PIN diminta bila sudah pernah dibuat. */
export function openTime() {
  const c = cfg(); if (!c.pin) return settings(null);
  sheet(field("wkPin", "PIN orang tua"), NOTE(), button("wkMasuk", "Buka", "go", check), button("wkTutup", "Batal", "plain sm", close), el("p", { class: "hint left", textContent: "Lupa PIN? Pemilik game bisa menghapusnya dari halaman Admin di HP ini." })); $w("wkPin").onkeydown = (e) => { if (e.key === "Enter") check(); };
}
const $w = (id) => desk.querySelector(`#${id}`);
async function check() {
  const t = cleanTry(), v = $w("wkPin").value; if (t.until > now()) return say(`Terlalu banyak salah. Tunggu ${minutes(Math.ceil((t.until - now()) / 1000))}.`); if (!okPin(v)) return say("PIN terdiri dari 4 angka.");
  if (await right(v, cfg().pin)) { put(TRY, { n: 0, until: 0 }); return settings(cfg()); } const n = t.n + 1; put(TRY, { n: n >= 5 ? 0 : n, until: n >= 5 ? now() + 5 * 60000 : 0 }); $w("wkPin").value = ""; say(n >= 5 ? "Terlalu banyak salah. Tunggu 5 menit." : `PIN salah. Sisa ${5 - n} kali coba.`);
}
const cleanTry = () => { const t = get(TRY); return { n: Number.isInteger(t?.n) ? t.n : 0, until: Math.min(Number(t?.until) || 0, now() + 5 * 60000) }; };
const pick = (id, label, list, v, unit) => { const s = el("select", { id }); s.append(...list.map((n) => new Option(`${n} ${unit}`, n, n === v, n === v))); return el("label", {}, label, s); };
function settings(c0) {
  const c = c0 ?? cfg(), s = timeStatus(), sw = el("input", { type: "checkbox", id: "wkOn" }); sw.checked = c0 ? c.on : true;
  sheet(el("label", { class: "check" }, sw, el("span", {}, el("b", { textContent: "Batasi waktu main" }), el("small", { textContent: s.on ? timeText(s) : "Berlaku untuk semua game di HP ini" }))),
    ...(c0?.on ? [el("div", { class: "row" }, button("wkTambah", "Tambah 15 menit", "alt sm", () => { put(USE, extra(cfg(), use(), 15, now())); close(); tick(); toast(timeText()); }), button("wkUlang", "Ulangi hari ini", "plain sm", () => { put(USE, fresh(now())); close(); tick(); toast(timeText()); }))] : []),
    pick("wkMenit", "Lama sekali main", PILIHAN.menit, c.menit, "menit"), pick("wkKali", "Jumlah main sehari", PILIHAN.kali, c.kali, "kali"), pick("wkJeda", "Jeda paling sedikit antar main", PILIHAN.jeda, c.jeda, "menit"), field("wkBaru", c0 ? "Ganti PIN (kosongkan bila tetap)" : "Buat PIN orang tua"),
    el("p", { class: "hint left", textContent: `Hanya dihitung saat bermain. Hitungan berhenti bila layar mati atau tidak disentuh ${DIAM} detik. Balapan dengan gas otomatis atau bantuan tetap dihitung walau hanya ditonton.` }), NOTE(), button("wkSimpan", "Simpan", "go", () => store(c0)),
button("wkTutup", "Batal", "plain sm", close));
}
async function store(c0) {
  const pin = $w("wkBaru").value, on = $w("wkOn").checked, v = (id) => Number($w(id).value); if (pin && !okPin(pin)) return say("PIN terdiri dari 4 angka."); if (!c0 && !pin) return say("Buat PIN dulu supaya anak tidak bisa mengubahnya.");
  const next = cleanCfg({ on, menit: v("wkMenit"), kali: v("wkKali"), jeda: v("wkJeda"), pin: pin ? await hash(pin) : c0.pin }); if (on && !c0?.on) put(USE, fresh(now())); if (!put(CFG, next)) return say("HP ini tidak mengizinkan penyimpanan."); warned = 0; close(); tick(); toast(on ? "Screentime menyala." : "Screentime dimatikan.");
}
/** counts(): apakah layar sekarang layar bermain. watching(): permainan sedang berjalan sendiri dan ditonton. onLock(): meninggalkan permainan; dipanggil berulang selama terkunci. */
export function startScreenTime(o = {}) {
  opt = { ...opt, ...o }; last = performance.now(); wake(); const on = (n, f) => addEventListener(n, f, { capture: true, passive: true });
  on("pointerdown", () => { held = performance.now(); wake(); }); for (const n of ["pointerup", "pointercancel"]) on(n, () => { held = 0; wake(); }); for (const n of ["pointermove", "keydown", "wheel"]) on(n, wake); on("deviceorientation", sway); document.addEventListener("visibilitychange", () => { last = performance.now(); held = 0; });
  tick(); setInterval(tick, 1000);
}
