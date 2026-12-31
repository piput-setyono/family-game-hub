// Halaman admin: hanya akun Google pemilik yang diizinkan aturan database bisa membaca daftar pemain.
// Memakai App Firebase terpisah, jadi login admin tidak mengganggu akun main di perangkat yang sama.
import { $, busy, el, toast } from "./ui/dom.js";
import { fb, isEmulator, loadConfig } from "./firebase/client.js";
import { emulator } from "./config.js";
import { nameKey, newKey, savable } from "./shared/account.js";
import { hasBadWord } from "./backend/sanitize.js";
import { dateText, drawBack, drawFront, saveCanvas } from "./ui/card-art.js";
import { pose3d } from "./core/portrait3d.js";
import { show3d } from "./ui/avatar-view.js";
import { forgetPin } from "./ui/screentime.js";

const rand = (n) => { const a = new Uint32Array(1), top = Math.floor(2 ** 32 / n) * n; do crypto.getRandomValues(a); while (a[0] >= top); return a[0] % n; };
let auth, db, list = [], open = null, turn = 0;
const ref = (p = "") => (p ? fb.ref(db, p) : fb.ref(db)), read = async (p) => (await fb.get(ref(p))).val(), send = (v) => fb.update(ref(), v);

async function init() {
  const app = fb.initializeApp(await loadConfig(), "admin"); auth = fb.getAuth(app); db = fb.getDatabase(app);
  if (isEmulator) { fb.connectAuthEmulator(auth, `http://${location.hostname}:${emulator.auth}`, { disableWarnings: true }); fb.connectDatabaseEmulator(db, location.hostname, emulator.database); }
  await auth.authStateReady(); if (auth.currentUser) await enter();
}
async function enter() {
  try { await load(); $("gate").hidden = true; $("desk").hidden = false; $("out").hidden = false; }
  catch (e) { console.warn(e); if (/permission/i.test(`${e.code} ${e.message}`)) { await fb.signOut(auth); $("gateNote").textContent = "Akun Google ini bukan admin, atau aturan database terbaru belum dipasang."; } else $("gateNote").textContent = "Daftar pemain belum bisa dimuat. Periksa koneksi lalu coba lagi."; }
}
async function load() { list = Object.entries((await read("accounts")) ?? {}).map(([key, a]) => ({ key, ...a })).sort((a, b) => b.no - a.no); paint(); }
function paint() {
  const q = nameKey($("find").value).replace("#", ""), hit = list.filter((a) => !q || a.n.includes(q) || String(a.no).padStart(4, "0").includes(q)); $("total").textContent = `${list.length} pemain`;
  $("rows").replaceChildren(...hit.slice(0, 100).map((a) => el("li", {}, el("button", { type: "button", "data-pid": a.pid, onclick: () => view(a) }, show3d(el("img", { alt: "", loading: "lazy" }), a.look), el("b", { textContent: a.name }), el("small", { textContent: `#${String(a.no).padStart(4, "0")}, ${dateText(a.since)}` })))));
  $("none").textContent = hit.length > 100 ? "Menampilkan 100 pemain. Cari nama untuk mempersempit." : hit.length ? "" : q ? "Tidak ada yang cocok." : "Belum ada pemain yang menyimpan profil.";
}
async function view(a) {
  open = a; const n = ++turn; $("oneName").textContent = a.name; $("oneInfo").textContent = "Memuat kartu…"; if (!$("one").open) $("one").showModal();
  const [p, dev, photo] = await Promise.all([read(`profiles/${a.pid}`), read(`owners/${a.pid}`), pose3d(a.look, a.pose).catch(() => null)]); if (n !== turn) return;
  const on = Object.values(dev ?? {}).filter((k) => k === a.key).length; $("oneInfo").textContent = `Petualang #${String(a.no).padStart(4, "0")}. ${p?.points ?? 0} poin dari ${p?.games ?? 0} permainan. Masuk di ${on} perangkat.`; await drawFront($("front"), a, p, photo); await drawBack($("back"), a); $("one").dataset.done = a.key + a.name;
}
function ask(title, text, yes, name = null) { $("askTitle").textContent = title; $("askText").textContent = text; $("askYes").textContent = yes; $("askName").hidden = name === null; $("askName").value = name ?? ""; $("ask").returnValue = ""; $("ask").showModal(); return new Promise((ok) => $("ask").addEventListener("close", () => ok($("ask").returnValue === "yes" ? $("askName").value.trim() || true : null), { once: true })); }

$("login").onclick = () => busy($("login"), async () => { try { await fb.signInWithPopup(auth, new fb.GoogleAuthProvider()); } catch (e) { console.warn(e.code); $("gateNote").textContent = { "auth/unauthorized-domain": "Alamat ini belum didaftarkan di Firebase: Authentication, Settings, Authorized domains.", "auth/operation-not-allowed": "Login Google belum dinyalakan di Firebase: Authentication, Sign-in method.", "auth/popup-blocked": "Jendela login diblokir browser. Izinkan pop-up lalu coba lagi." }[e.code] ?? "Login dibatalkan atau gagal. Coba lagi."; return; } await enter(); });
$("out").onclick = async () => { await fb.signOut(auth); location.reload(); };
$("unpin").onclick = async () => { if (await ask("Hapus PIN Screentime?", "Batas waktu main di HP ini ikut mati. Atur lagi dari Pengaturan di beranda.", "Hapus PIN")) { forgetPin(); toast("PIN dihapus. Screentime di HP ini mati."); } };
$("find").oninput = paint; $("shut").onclick = () => $("one").close();
$("getFront").onclick = () => busy($("getFront"), () => saveCanvas($("front"), `Kartu Petualang ${open.name}`)); $("getBack").onclick = () => busy($("getBack"), () => saveCanvas($("back"), `Kunci Akun ${open.name}`));
$("renew").onclick = async () => { const a = open; if (!(await ask(`Ganti kunci ${a.name}?`, "Kartu lama langsung mati dan semua perangkatnya keluar. Kirim kunci yang baru ke pemainnya.", "Ganti kunci"))) return; await busy($("renew"), async () => { const key = newKey(rand), { key: old, ...rest } = a; await send({ [`accounts/${old}`]: null, [`accounts/${key}`]: rest, [`owners/${a.pid}`]: null }); await load(); await view(list.find((x) => x.pid === a.pid)); toast("Kunci baru siap diunduh."); }); };
$("rename").onclick = async () => { const a = open, got = await ask(`Ganti nama ${a.name}`, "2-14 huruf A-Z atau angka, dan belum dipakai pemain lain.", "Ganti nama", a.name); if (!got) return; const name = String(got).replace(/ +/g, " "), n = nameKey(name); if (!savable(name) || hasBadWord(name)) return toast("Nama itu tidak bisa dipakai."); await busy($("rename"), async () => { const who = await read(`names/${n}`); if (who && who !== a.pid) return toast(`Nama "${name}" sudah dipakai.`); await send({ [`accounts/${a.key}/name`]: name, ...(n === a.n ? {} : { [`accounts/${a.key}/n`]: n, [`names/${n}`]: a.pid, [`names/${a.n}`]: null }) }); await load(); await view(list.find((x) => x.pid === a.pid)); toast("Nama diganti."); }); };
$("del").onclick = async () => { const a = open; if (!(await ask(`Hapus ${a.name}?`, "Akun, poin, dan kemajuan gamenya hilang selamanya. Namanya bisa dipakai orang lain.", "Hapus selamanya"))) return; await busy($("del"), async () => { await send({ [`accounts/${a.key}`]: null, [`names/${a.n}`]: null, [`owners/${a.pid}`]: null, [`profiles/${a.pid}`]: null, [`saves/${a.pid}`]: null }); await send({ [`islands/${a.pid}`]: null }).catch(() => {}); $("one").close(); await load(); toast(`${a.name} sudah dihapus.`); }); };
init().catch((e) => { console.error(e); $("gateNote").textContent = "Firebase belum bisa dibuka. Muat ulang halaman."; });
if (isEmulator) window.__admin = { login: async (email) => { await fb.signInWithCredential(auth, fb.GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true }))); await enter(); } }; // hanya untuk uji otomatis
