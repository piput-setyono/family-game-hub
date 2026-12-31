// Lambang roh tiap keluarga: digambar sendiri dari bidang sederhana, dipakai di tengah gangsing, di kartu, dan sebagai roh saat jurus.
import { CanvasTexture, SRGBColorSpace } from "../../../vendor/three.js";
import { FAMILIES } from "../data/parts.js";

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
export function drawEmblem(c, size, fam, { disc = true, halo = false } = {}) {
  const F = FAMILIES[fam], h = size / 2, paint = { main: F.color, glow: F.glow, ink: INK, dark: "#0000003a" }, k = h * (disc ? 0.66 : 0.8); c.clearRect(0, 0, size, size); c.save(); c.translate(h, h); c.lineJoin = "round";
  if (halo) { const g = c.createRadialGradient(0, 0, h * 0.15, 0, 0, h); g.addColorStop(0, `${F.glow}cc`); g.addColorStop(0.55, `${F.color}55`); g.addColorStop(1, `${F.color}00`); c.fillStyle = g; c.fillRect(-h, -h, size, size); }
  if (disc) { c.beginPath(); c.arc(0, 0, h * 0.94, 0, 7); c.fillStyle = "#fffaf0"; c.fill(); c.lineWidth = h * 0.1; c.strokeStyle = F.color; c.stroke(); }
  const draw = (pts) => { c.beginPath(); pts.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](x * k, y * k)); c.closePath(); };
  ART[fam].forEach(([color, pts, twin], i) => { const flip = pts.map(([x, y]) => [-x, y]), all = twin ? [pts, flip] : [[...pts, ...flip.reverse()]]; for (const p of all) { draw(p); c.fillStyle = paint[color] ?? color; if (color === "main" || i === 0) { c.lineWidth = h * 0.07; c.strokeStyle = INK; c.stroke(); } c.fill(); } }); c.restore();
}
const urls = {};
/** Gambar untuk antarmuka. */
export function emblemUrl(fam) { if (!urls[fam]) { const cv = document.createElement("canvas"); cv.width = cv.height = 128; drawEmblem(cv.getContext("2d"), 128, fam); urls[fam] = cv.toDataURL(); } return urls[fam]; }
export function emblemTexture(fam, opt) { const cv = document.createElement("canvas"); cv.width = cv.height = 256; drawEmblem(cv.getContext("2d"), 256, fam, opt); const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; return t; }
