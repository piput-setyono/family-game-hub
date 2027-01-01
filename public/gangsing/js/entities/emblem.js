// Lambang tiap Roh, gambar komponen, dan jejak cahaya Bilah: digambar sendiri dari bidang sederhana, dipakai di tengah gangsing, di kartu, dan sebagai roh saat jurus.
import { CanvasTexture, SRGBColorSpace } from "../../../vendor/three.js";
import { CORES, FAMILIES, FEET, LAUNCHERS } from "../data/parts.js";
import { hiasOf } from "../data/hias.js";
import { bladeLook, coreLook, footLook } from "./looks.js";

/** Titik sisi kanan; sisi kiri dicerminkan. Tiap bidang: [warna, titik, cermin terpisah?] */
const INK = "#1b1440", ART = {
  naga: [["main", [[0, 0.95], [0.2, 0.86], [0.32, 0.42], [0.55, 0.2], [0.92, 0.26], [0.62, -0.06], [0.62, -0.32], [0.96, -0.96], [0.42, -0.6], [0.2, -0.5], [0, -0.82]]], ["glow", [[0, 0.72], [0.12, 0.6], [0.14, 0.1], [0, -0.4]]], ["ink", [[0.2, 0.06], [0.52, -0.16], [0.46, 0.08], [0.28, 0.16]], 1], ["ink", [[0.05, 0.74], [0.14, 0.7], [0.1, 0.62]], 1]],
  serigala: [["main", [[0, 0.95], [0.2, 0.82], [0.36, 0.46], [0.76, 0.24], [0.62, -0.12], [0.8, -0.96], [0.34, -0.5], [0, -0.42]]], ["glow", [[0, 0.86], [0.17, 0.64], [0.2, 0.2], [0, 0.06]]], ["glow", [[0.48, -0.4], [0.7, -0.72], [0.58, -0.24]], 1], ["ink", [[0.2, 0], [0.54, -0.18], [0.44, 0.08]], 1], ["ink", [[0, 0.78], [0.13, 0.62], [0, 0.56]]]],
  elang: [["main", [[0, 0.5], [0.22, 0.46], [0.44, 0.7], [0.5, 0.38], [0.82, 0.4], [0.78, 0.1], [1, -0.08], [0.94, -0.72], [0.3, -0.2], [0.26, -0.58], [0, -0.8]]], ["glow", [[0, 0.02], [0.2, -0.24], [0.2, -0.54], [0, -0.68]]], ["ink", [[0.06, -0.38], [0.2, -0.5], [0.18, -0.34]], 1], ["#ff8a1f", [[0, 0.16], [0.11, -0.16], [0, -0.26]]], ["#ff8a1f", [[0, 0.86], [0.14, 0.46], [0, 0.42]]]],
  kura: [["glow", [[0, -0.98], [0.2, -0.88], [0.2, -0.56], [0, -0.5]]], ["glow", [[0.42, -0.62], [0.78, -0.86], [0.88, -0.6], [0.6, -0.36]], 1], ["glow", [[0.46, 0.6], [0.78, 0.86], [0.88, 0.58], [0.62, 0.38]], 1], ["main", [[0, 0.82], [0.42, 0.68], [0.7, 0.3], [0.7, -0.24], [0.42, -0.58], [0, -0.7]]], ["dark", [[0, 0.36], [0.32, 0.18], [0.32, -0.16], [0, -0.34]]], ["ink", [[0.06, -0.8], [0.13, -0.82], [0.12, -0.72]], 1]],
  kumbang: [["main", [[0, 0.82], [0.34, 0.72], [0.6, 0.4], [0.7, -0.02], [0.92, -0.44], [0.82, -0.78], [0.5, -0.72], [0.28, -0.56], [0, -0.52]]], ["glow", [[0.6, -0.42], [0.8, -0.5], [0.74, -0.64], [0.58, -0.6]], 1], ["glow", [[0.16, 0.02], [0.54, -0.22], [0.48, 0.08], [0.26, 0.14]], 1], ["ink", [[0.32, -0.08], [0.39, -0.12], [0.38, 0.1], [0.32, 0.1]], 1], ["dark", [[0, 0.68], [0.28, 0.52], [0.18, 0.26], [0, 0.2]]], ["glow", [[0, 0.44], [0.12, 0.3], [0, 0.26]]]],
  feniks: [["glow", [[0.04, 0.2], [0.12, 0.98], [0.2, 0.44], [0.46, 0.92], [0.34, 0.36], [0.16, 0.14]], 1], ["main", [[0, 0.46], [0.24, 0.32], [0.74, 0.18], [0.7, 0], [1, -0.2], [0.82, -0.34], [0.9, -0.78], [0.62, -0.5], [0.52, -0.94], [0.18, -0.2], [0.18, -0.52], [0, -0.66]]], ["glow", [[0, 0.24], [0.12, 0.02], [0.1, -0.24], [0, -0.3]]], ["glow", [[0, -0.98], [0.12, -0.7], [0, -0.62]]], ["ink", [[0.05, -0.5], [0.12, -0.52], [0.1, -0.42]], 1], ["#ff8a1f", [[0, -0.24], [0.07, -0.42], [0, -0.46]]]],
};
/** Menggambar lambang di kanvas persegi. disc = latar bulat; halo = cahaya di sekelilingnya. */
/** Rupa gangsing yang lengkap: { form: tampilan Bilah 0..3, rank: tingkat Roh 0..3, jejak, menang, bingkai }. */
export const gaya = (e) => ({ form: 0, rank: 0, jejak: null, menang: null, bingkai: null, ...(typeof e === "number" ? { form: e } : e ?? {}) });
export function drawEmblem(c, size, fam, { disc = true, halo = false, rank = 0 } = {}) {
  const F = FAMILIES[fam], h = size / 2, paint = { main: F.color, glow: F.glow, ink: INK, dark: "#0000003a" }, k = h * (disc ? 0.66 : 0.8); c.clearRect(0, 0, size, size); c.save(); c.translate(h, h); c.lineJoin = "round";
  if (halo) { const g = c.createRadialGradient(0, 0, h * 0.15, 0, 0, h); g.addColorStop(0, `${F.glow}cc`); g.addColorStop(0.55, `${F.color}55`); g.addColorStop(1, `${F.color}00`); c.fillStyle = g; c.fillRect(-h, -h, size, size);
    // Evolusi: cincin, lalu sinar, lalu mahkota bintang.
    if (rank >= 2) for (let i = 0, n = rank === 3 ? 16 : 10; i < n; i++) { const a = (i / n) * 6.2832, w = 0.1; c.fillStyle = i % 2 ? `${F.glow}b0` : `${F.deep}c0`; c.beginPath(); c.moveTo(Math.sin(a - w) * h * 0.5, -Math.cos(a - w) * h * 0.5); c.lineTo(Math.sin(a) * h * 0.99, -Math.cos(a) * h * 0.99); c.lineTo(Math.sin(a + w) * h * 0.5, -Math.cos(a + w) * h * 0.5); c.fill(); }
    if (rank >= 1) { c.beginPath(); c.arc(0, 0, h * 0.84, 0, 7); c.lineWidth = h * 0.05; c.strokeStyle = rank >= 2 ? F.deep : F.glow; c.stroke(); } if (rank >= 3) for (let i = -2; i <= 2; i++) { const a = i * 0.36, x = Math.sin(a) * h * 0.84, y = -Math.cos(a) * h * 0.84, q = h * (0.13 - Math.abs(i) * 0.022); c.beginPath(); for (let k = 0; k < 10; k++) { const b = (k / 10) * 6.2832, r = k % 2 ? q * 0.45 : q; c.lineTo(x + Math.sin(b) * r, y - Math.cos(b) * r); } c.closePath(); c.fillStyle = "#ffd23f"; c.strokeStyle = INK; c.lineWidth = h * 0.02; c.fill(); c.stroke(); } }
  if (disc) { c.beginPath(); c.arc(0, 0, h * 0.94, 0, 7); c.fillStyle = "#fffaf0"; c.fill(); c.lineWidth = h * 0.1; c.strokeStyle = F.color; c.stroke(); if (rank) { c.beginPath(); c.arc(0, 0, h * 0.8, 0, 7); c.lineWidth = h * (0.05 + rank * 0.02); c.strokeStyle = rank >= 2 ? F.deep : "#ffc53d"; c.stroke(); } }
  const draw = (pts) => { c.beginPath(); pts.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](x * k, y * k)); c.closePath(); };
  ART[fam].forEach(([color, pts, twin], i) => { const flip = pts.map(([x, y]) => [-x, y]), all = twin ? [pts, flip] : [[...pts, ...flip.reverse()]]; for (const p of all) { draw(p); c.fillStyle = paint[color] ?? color; if (color === "main" || i === 0) { c.lineWidth = h * 0.07; c.strokeStyle = INK; c.stroke(); } c.fill(); } }); c.restore();
}
const urls = {};
/** Gambar untuk antarmuka. */
export function emblemUrl(fam) { if (!urls[fam]) { const cv = document.createElement("canvas"); cv.width = cv.height = 128; drawEmblem(cv.getContext("2d"), 128, fam); urls[fam] = cv.toDataURL(); } return urls[fam]; }
export function emblemTexture(fam, opt) { const cv = document.createElement("canvas"); cv.width = cv.height = 256; drawEmblem(cv.getContext("2d"), 256, fam, opt); const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; return t; }

// ---- Gambar komponen untuk kartu: dilihat dari atas (Bilah, Inti) atau dari samping (Kaki) ----
const pics = {};
const round = (c, f, k, color, line = INK, w = 5) => { c.beginPath(); for (let i = 0; i <= 90; i++) { const t = (i / 90) * 2 * Math.PI, r = f(t) * k; c[i ? "lineTo" : "moveTo"](Math.sin(t) * r, -Math.cos(t) * r); } c.closePath(); c.fillStyle = color; c.fill(); if (w) { c.lineWidth = w; c.strokeStyle = line; c.stroke(); } };
/** Hiasan tiap bentuk pada gambar kartu; model 3D memakai letak yang sama. */
function ornament(c, L, k) {
  const at = (a, r) => [Math.sin(a) * r * k, -Math.cos(a) * r * k], poly = (pts, color) => { c.beginPath(); pts.forEach((q, i) => c[i ? "lineTo" : "moveTo"](...q)); c.closePath(); c.fillStyle = color; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); };
  for (const a of L.tips) {
    if (L.kind === "taji") poly([at(a - 0.42, 0.62), at(a - 0.02, 0.97), at(a - 0.12, 0.6)], L.metal); if (L.kind === "gergaji") for (const d of [0, 0.5]) { const b = a + (d * 6.283) / L.n; poly([at(b - 0.15, 0.72), at(b + 0.05, 1.03), at(b + 0.1, 0.72)], L.metal); }
    if (L.kind === "sayap") for (const [d, r, col] of [[-0.62, 0.8, "#ffffffb0"], [-0.34, 0.9, "#ffffffd0"], [-0.06, 0.98, "#ffffff"]]) poly([at(a + d - 0.2, 0.5), at(a + d, r), at(a + d + 0.12, 0.5)], col); if (L.kind === "perisai") { const w = Math.min(0.42, 2.2 / L.n); poly([at(a - w, 0.9), at(a + w, 0.9), at(a + w * 0.7, 0.68), at(a, 0.56), at(a - w * 0.7, 0.68)], L.metal); }
    if (L.kind === "sabit") { const P = []; for (let i = 0; i <= 8; i++) P.push(at(a - 0.75 + i * 0.1, 0.98)); for (let i = 8; i >= 0; i--) P.push(at(a - 0.75 + i * 0.1, 0.98 - 0.2 * Math.sin((i / 8) * Math.PI) ** 0.8)); poly(P, L.metal); }
  }
  if (L.kind === "kelopak") round(c, (t) => L.low(t + Math.PI / L.n) * 0.8, k, "#ffffff90", INK, 2.5);
}
/** Jejak cahaya saat berputar: pola tiap bentuk, warna Bilah bercampur cahaya Roh. */
export function trailTexture(id, fam, { jejak = null, rank = 0 } = {}) {
  const T = hiasOf("jejak", jejak), L = { ...bladeLook(id) }, F = { glow: T?.glow ?? (rank >= 2 ? FAMILIES[fam].deep : FAMILIES[fam].glow) },  cv = document.createElement("canvas"); cv.width = cv.height = 256; const c = cv.getContext("2d"), m = L.n < 3 ? L.n * 2 : Math.min(6, L.n), TAU = 6.2832, H = 124; c.translate(128, 128); c.lineCap = "round"; c.lineJoin = "round";
  const line = (f, w, color, a = 1, from = 0, to = 1) => { c.strokeStyle = color; for (let i = 0; i < 26; i++) { const u = from + ((to - from) * i) / 26, v = from + ((to - from) * (i + 1)) / 26, [t0, r0] = f(u), [t1, r1] = f(v); c.globalAlpha = a * (u - from) / (to - from || 1); c.lineWidth = Math.max(1, w * (0.25 + 0.75 * ((i + 1) / 26))); c.beginPath(); c.moveTo(Math.sin(t0) * r0 * H, -Math.cos(t0) * r0 * H); c.lineTo(Math.sin(t1) * r1 * H, -Math.cos(t1) * r1 * H); c.stroke(); } };
  const ring = (r, w, color, a, dash = []) => { c.globalAlpha = a; c.lineWidth = w; c.strokeStyle = color; c.setLineDash(dash); c.beginPath(); c.arc(0, 0, r * H, 0, TAU); c.stroke(); c.setLineDash([]); }, soft = c.createRadialGradient(0, 0, H * 0.3, 0, 0, H); soft.addColorStop(0, `${L.color}00`); soft.addColorStop(0.7, `${L.color}66`); soft.addColorStop(1, `${L.color}00`); c.fillStyle = soft; c.beginPath(); c.arc(0, 0, H, 0, TAU); c.fill();
  for (let k = 0; k < m; k++) {
    if (T) L.color = T.rain ? T.rain[k % T.rain.length] : T.color; const a = (k / m) * TAU, S = TAU / m; if (L.kind === "taji") { line((u) => [a + u * 1.9, 0.38 + 0.56 * u], 30, L.color); line((u) => [a + 0.12 + u * 1.9, 0.38 + 0.56 * u], 9, F.glow); }
    if (L.kind === "gergaji") { line((u) => [a + u * S * 0.8, 0.9], 20, L.color); for (let j = 0; j < 3; j++) { const b = a + (j / 3) * S; c.globalAlpha = 0.9; c.fillStyle = F.glow; c.beginPath(); c.moveTo(Math.sin(b) * 0.78 * H, -Math.cos(b) * 0.78 * H); c.lineTo(Math.sin(b + 0.2) * 0.98 * H, -Math.cos(b + 0.2) * 0.98 * H); c.lineTo(Math.sin(b + 0.16) * 0.78 * H, -Math.cos(b + 0.16) * 0.78 * H); c.fill(); } }
    if (L.kind === "sayap") for (const [r, w, q] of [[0.9, 17, 1], [0.74, 13, 0.8], [0.58, 10, 0.6]]) { line((u) => [a + u * S * 0.86 * q, r + 0.05 * u], w, L.color); line((u) => [a + u * S * 0.86 * q, r + 0.03 + 0.05 * u], 4, F.glow); }
    if (L.kind === "sabit") { c.save(); c.rotate(a); c.globalAlpha = 0.9; c.fillStyle = L.color; c.beginPath(); c.arc(0, -H * 0.52, H * 0.42, Math.PI * 0.95, Math.PI * 2.15); c.arc(-H * 0.04, -H * 0.4, H * 0.36, Math.PI * 2.1, Math.PI * 0.98, true); c.fill(); c.restore(); line((u) => [a - 0.75 + u * 1.5, 0.95 - 0.1 * (2 * u - 1) ** 2], 6, F.glow); }
    if (L.kind === "kelopak") { c.save(); c.rotate(a); c.globalAlpha = 0.62; c.fillStyle = L.color; c.beginPath(); c.moveTo(0, -H * 0.3); c.bezierCurveTo(H * 0.62, -H * 0.5, H * 0.42, -H, 0.12 * H, -H * 0.96); c.bezierCurveTo(-0.1 * H, -H * 0.9, -H * 0.1, -H * 0.5, 0, -H * 0.3); c.fill(); c.lineWidth = 5; c.strokeStyle = F.glow; c.globalAlpha = 0.95; c.stroke(); c.restore(); }
  }
  if (T) L.color = T.color; if (L.kind === "perisai") { ring(0.9, 18, L.color, 0.9); ring(0.9, 5, F.glow, 1, [H * 0.5, H * 0.18]); ring(0.68, 10, L.color, 0.75, [H * 0.32, H * 0.14]); ring(0.5, 5, F.glow, 0.8); }
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; return t;
}
function drawPart(c, slot, id, evo, fam, rank) {
  if (slot === "blade") {
    const L = bladeLook(id), k = 57, gem = fam ? FAMILIES[fam].glow : "#ffffff"; if (evo >= 3) round(c, () => 1.06, k, "#ffe08a", "#ffe08a", 0); round(c, L.low, k * (evo ? 0.98 : 1), L.color, evo ? "#c77f14" : INK, evo ? 6 : 4); ornament(c, L, k); round(c, L.high, k * 0.94, L.metal, INK, 3); if (evo >= 2) for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.62; c.save(); c.rotate(a); c.fillStyle = "#ffc53d"; c.fillRect(-7, -k * 0.84, 14, 11); c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(-7, -k * 0.84, 14, 11); c.restore(); }
    for (let i = 0; i < L.gems; i++) { const a = (i / L.gems) * 6.283 + 0.5; c.beginPath(); c.arc(Math.sin(a) * k * 0.64, -Math.cos(a) * k * 0.64, 4.5, 0, 7); c.fillStyle = gem; c.fill(); } if (fam) { const e = document.createElement("canvas"); e.width = e.height = 128; drawEmblem(e.getContext("2d"), 128, fam, { rank }); c.drawImage(e, -29, -29, 58, 58); } else round(c, () => 0.36, k, "#fffaf0", INK, 4);
  } else if (slot === "soul") { const e = document.createElement("canvas"); e.width = e.height = 128; drawEmblem(e.getContext("2d"), 128, id, { rank }); c.drawImage(e, -64, -64);
  } else if (slot === "core") { const L = coreLook(id), C = CORES[id]; if (L.ring) round(c, () => 1, 58, "#ffffff"); const f = L.n < 20 ? (t) => { const s = (2 * Math.PI) / L.n, q = ((t % s) + s) % s; return (0.95 * Math.cos(s / 2)) / Math.cos(q - s / 2); } : (t) => L.r(t) * 2.05; round(c, f, 54, C.color); round(c, () => 0.55, 54, "#fffaf0", INK, 4); }
  else if (slot === "foot") { const L = footLook(id), f = FEET[id], P = [...L.rings, [0.12, 0.224], [0.17, 0.235]], X = 235, Y = 560; c.beginPath(); for (const [y, r] of P) c.lineTo(r * X, 48 - y * Y); for (const [y, r] of [...P].reverse()) c.lineTo(-r * X, 48 - y * Y); c.closePath(); c.fillStyle = f.color; c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); c.fill(); for (let i = 0; i < L.studs; i++) { c.fillStyle = "#ffffffc0"; const x = ((i + 0.5) / L.studs - 0.5) * 70; c.fillRect(x - 4, -6, 8, 20); } }
  else { const L = LAUNCHERS[id]; c.fillStyle = L.color; c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.roundRect(-34, -22, 50, 48, 12); c.fill(); c.stroke(); c.beginPath(); c.roundRect(-20, 18, 20, 36, 8); c.fill(); c.stroke(); c.beginPath(); c.moveTo(16, -4); c.lineTo(42, -4); c.stroke(); c.beginPath(); c.arc(48, -4, 9, 0, 7); c.fillStyle = "#fffaf0"; c.fill(); c.stroke(); }
}
export function partUrl(slot, id, look = 0, fam = null) { const { form, rank } = gaya(look), k = `${slot}/${id}/${form}/${rank}/${fam}`; if (!pics[k]) { const cv = document.createElement("canvas"); cv.width = cv.height = 128; const c = cv.getContext("2d"); c.translate(64, 64); c.lineJoin = "round"; drawPart(c, slot, id, form, fam, rank); pics[k] = cv.toDataURL(); } return pics[k]; }
/** Gambar gangsing utuh: Bilah dengan lambang Rohnya di tengah. */
export const topUrl = (kit, evo = 0) => partUrl("blade", kit.blade, evo, kit.soul);
