// Menggambar Kartu Petualang ke kanvas: sisi depan (boleh dibagikan) dan sisi belakang (kunci akun, rahasia).
import QR from "../../vendor/qrcode.js";
import { showKey } from "../shared/account.js";
import { favorite } from "../shared/catalog.js";

export const CARD = [1000, 1600];
const INK = "#0d1b4c", SOFT = "#33548d", B = "'Baloo 2',Nunito,sans-serif", N = "Nunito,sans-serif";
const MONTH = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
export const dateText = (t) => { const d = new Date(t); return `${d.getDate()} ${MONTH[d.getMonth()]} ${d.getFullYear()}`; };
/** Alamat game tanpa tambahan apa pun, dan alamat yang langsung masuk ke akun. */
export const gameUrl = () => `${location.origin}${location.pathname.replace(/[^/]*$/, "")}`;
export const keyUrl = (key) => `${gameUrl()}#k=${key}`;

function box(c, x, y, w, h, r, fill, line = 0) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); if (line) { c.lineWidth = line; c.strokeStyle = INK; c.stroke(); } }
/** Tulisan yang mengecil sendiri supaya muat. */
function text(c, t, x, y, size, { max = 900, color = INK, align = "center", font = B, weight = 800 } = {}) { let s = size; do { c.font = `${weight} ${s}px ${font}`; } while (c.measureText(t).width > max && --s > 12); c.fillStyle = color; c.textAlign = align; c.textBaseline = "middle"; c.fillText(t, x, y); return s; }
function lines(c, t, x, y, size, gap, o) { c.font = `${o.weight ?? 900} ${size}px ${o.font ?? N}`; const out = [""]; for (const w of t.split(" ")) { const next = `${out.at(-1)} ${w}`.trim(); if (c.measureText(next).width > o.max && out.at(-1)) out.push(w); else out[out.length - 1] = next; } out.forEach((l, i) => text(c, l, x, y + i * gap, size, { font: N, weight: 900, ...o, max: 9999 })); return y + out.length * gap; }
export function qrInto(c, data, x, y, size) { const q = QR(0, "M"); q.addData(data); q.make(); const n = q.getModuleCount(), k = Math.floor(size / (n + 4)), p = Math.floor((size - k * n) / 2); c.fillStyle = "#fff"; c.fillRect(x, y, size, size); c.fillStyle = INK; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (q.isDark(j, i)) c.fillRect(x + p + i * k, y + p + j * k, k, k); }
function shell(canvas, title, top, bottom) {
  [canvas.width, canvas.height] = CARD; const c = canvas.getContext("2d"); c.clearRect(0, 0, ...CARD); box(c, 0, 0, ...CARD, 70, INK); c.save(); c.beginPath(); c.roundRect(16, 16, 968, 1568, 54); c.clip();
  const g = c.createLinearGradient(0, 130, 0, 1140); g.addColorStop(0, top); g.addColorStop(1, bottom); c.fillStyle = g; c.fillRect(16, 134, 968, 1010); c.fillStyle = "#fff"; c.fillRect(16, 1154, 968, 440); c.restore(); text(c, title, 500, 76, 58, { color: "#ffd23f" }); return c;
}
const loaded = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const ready = () => Promise.all([document.fonts.load("800 60px 'Baloo 2'"), document.fonts.load("900 30px Nunito")]);
export async function drawFront(canvas, acc, stats, photo) {
  await ready(); const img = photo ? await loaded(photo) : null, c = shell(canvas, "Kartu Petualang", "#59bdf0", "#c9efff");
  c.save(); c.beginPath(); c.roundRect(216, 172, 568, 588, 54); c.clip(); c.fillStyle = "#ffd23f"; c.fillRect(200, 160, 600, 620); c.fillStyle = "#ffe58a"; for (let i = 0; i < 15; i++) { c.beginPath(); c.moveTo(500, 495); c.arc(500, 495, 520, i * 0.41888, i * 0.41888 + 0.20944); c.fill(); }
  if (img) { const h = 580, w = (h * img.width) / img.height; c.drawImage(img, 500 - w / 2, 186, w, h); } c.restore(); c.beginPath(); c.roundRect(216, 172, 568, 588, 54); c.lineWidth = 12; c.strokeStyle = INK; c.stroke();
  text(c, acc.name, 500, 846, 124, { max: 880 }); const no = `Petualang #${String(acc.no).padStart(4, "0")}`; c.font = `800 42px ${B}`; const w = c.measureText(no).width + 70; box(c, 500 - w / 2, 922, w, 68, 34, INK); text(c, no, 500, 959, 42, { color: "#fff" });
  const cell = (x, a, b, max) => { text(c, a, x, 1040, 28, { font: N, weight: 900, color: SOFT }); text(c, b, x, 1082, 42, { max }); }; cell(208, "Bergabung", dateText(acc.since), 300); cell(488, "Poin", (stats?.points ?? 0).toLocaleString("id-ID"), 200); cell(778, "Game favorit", favorite(stats?.by) ?? "Belum ada", 340);
  text(c, "Main bareng", 64, 1254, 68, { align: "left" }); text(c, "aku, yuk!", 64, 1324, 68, { align: "left" }); lines(c, "Pindai untuk membuka Family Game Hub. Gratis, tanpa unduh aplikasi.", 64, 1404, 32, 44, { align: "left", color: SOFT, max: 500 }); qrInto(c, gameUrl(), 594, 1186, 356); return canvas;
}
export async function drawBack(canvas, acc) {
  await ready(); const c = shell(canvas, "Kunci Akun", "#ff9a86", "#ffd9c7"); text(c, acc.name, 500, 236, 92, { max: 880 }); box(c, 176, 322, 648, 648, 50, "#fff", 12); qrInto(c, keyUrl(acc.key), 196, 342, 608);
  box(c, 210, 1000, 580, 104, 30, "#fff"); text(c, showKey(acc.key), 500, 1056, 58, { max: 540 }); text(c, "Rahasia, jangan dibagikan", 500, 1238, 66, { color: "#d8432c" });
  const y = lines(c, "Pindai untuk melanjutkan permainan di perangkat lain. Siapa pun yang memindainya bisa masuk ke akun ini.", 500, 1318, 35, 49, { max: 860 }); lines(c, "Tersebar? Buat kartu baru di Profil, kunci lama langsung mati.", 500, y + 14, 31, 43, { max: 820, color: SOFT }); return canvas;
}
/** Simpan kanvas sebagai gambar. Di iPhone/iPad lewat menu bagikan ("Simpan Gambar"), selain itu diunduh. */
export async function saveCanvas(canvas, name) {
  const blob = await new Promise((ok) => canvas.toBlob(ok, "image/png")), file = new File([blob], `${name}.png`, { type: "image/png" }), apple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  if (apple && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return "dibagikan"; } catch (e) { if (e.name === "AbortError") return "batal"; } }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); return "diunduh";
}
