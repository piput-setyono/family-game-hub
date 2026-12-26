// Kart & pengemudi digambar prosedural: model 3D kecil diproyeksikan miring ke
// canvas untuk 32 arah, sehingga kart benar-benar berputar tanpa aset gambar.
import { CHARACTERS } from "../shared/config.js";

export const TILT = 0.72; // pemendekan sumbu Y dunia -> layar
const LIFT = 0.82; // tinggi (z) -> layar
export const KART_DIRS = 32;
const CELL = 100, OUTLINE = "#0d1b4c";

const hex = (n) => [(n >> 16) & 255, (n >> 8) & 255, n & 255];
const shade = (n, k) => {
  const c = hex(n).map((v) => Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
};

const box = (x0, x1, y0, y1, z0, z1, color, taper = 1) => ({
  type: "prism", z0, z1, color, taper, poly: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]],
});
const ball = (x, y, z, r, color, flat = false) => ({ type: "ball", x, y, z, r, color, flat });

function wheel(x, y, r, w) {
  return { type: "wheel", x, y, z: r, r, w };
}

const FUR = { fox: 0xff8a3d, panda: 0xffffff, frog: 0x6fdc5a, tiger: 0xffa62b, bunny: 0xfff1f6, dragon: 0x3fd6a8 };

export function driver(id) {
  const fur = FUR[id], hx = -3, hz = 41, R = 13.5, dark = 0x1a2350, p = [];
  p.push(ball(-4, 0, 21, 10, id === "panda" ? 0x2a3157 : fur));
  p.push(ball(6, -8, 22, 4, 0xffffff), ball(6, 8, 22, 4, 0xffffff)); // sarung tangan
  p.push(ball(hx, 0, hz, R, fur));
  for (const s of [-1, 1]) {
    if (id === "fox") p.push(ball(hx - 2, s * 9, hz + 12, 5.5, fur), ball(hx - 1.5, s * 10, hz + 17, 3, 0x5a2d1a));
    if (id === "panda") p.push(ball(hx - 2, s * 10, hz + 10, 5.6, 0x2a3157), ball(hx + 10, s * 5.6, hz + 5, 4.8, 0x2a3157));
    if (id === "frog") p.push(ball(hx + 3, s * 7, hz + 11, 6.2, fur), ball(hx + 7.5, s * 7.4, hz + 12.5, 4, 0xffffff, true), ball(hx + 10.6, s * 7.6, hz + 13, 2.1, dark, true));
    if (id === "tiger") p.push(ball(hx - 2, s * 10, hz + 10, 5, fur), ball(hx - 0.6, s * 10.3, hz + 10.6, 2.8, 0xffffff), ball(hx - 9, s * 7, hz + 5, 4.2, 0x6b3410), ball(hx + 1, s * 12, hz + 1, 2.8, 0x6b3410));
    if (id === "bunny") for (let i = 0; i < 12; i++) p.push(ball(hx - 2 - i * 0.4, s * (5.5 + i * 0.25), hz + 10 + i * 1.5, 4.3 - i * 0.08, fur));
    if (id === "dragon") p.push(ball(hx - 4, s * 7, hz + 12, 3.6, 0xffe08a), ball(hx - 6, s * 8, hz + 17, 2.5, 0xffe08a), ball(hx + 14.6, s * 2, hz + 1, 1.1, dark, true));
    if (id !== "frog") p.push(ball(hx + 10.5, s * 5.4, hz + 5.5, 3, dark, true), ball(hx + 12, s * 5.4 - 1, hz + 7.4, 1.15, 0xffffff, true));
    p.push(ball(hx + 9.6, s * 9, hz - 0.5, 2.3, 0xff9d9d, true));
  }
  if (id === "dragon") for (let i = 0; i < 4; i++) p.push(ball(hx - 7 - i * 2, 0, hz + 12 - i * 6, 3.6 - i * 0.3, 0xff9f43));
  if (id === "tiger") p.push(ball(hx + 4, 0, hz + 12, 3.2, 0x6b3410));
  const snout = { fox: 0xffffff, panda: 0xffffff, tiger: 0xffffff, bunny: 0xffffff, dragon: 0x7ff0cd, frog: null }[id];
  if (snout !== null) p.push(ball(hx + 11, 0, hz - 1.5, 5.2, snout), ball(hx + 15.4, 0, hz + 0.8, 1.9, id === "bunny" ? 0xff7fae : id === "dragon" ? 0x7ff0cd : dark, true));
  else for (const y of [-5, -2.5, 0, 2.5, 5]) p.push(ball(hx + 13 - Math.abs(y) * 0.3, y, hz - 1 + Math.abs(y) * 0.4, 1.1, dark, true));
  return p;
}

function model(id) {
  const { color, accent } = CHARACTERS[id];
  return [
    wheel(-19, -18, 9.5, 9), wheel(-19, 18, 9.5, 9), wheel(19, -16.5, 8, 7.5), wheel(19, 16.5, 8, 7.5),
    box(-27, 20, -12, 12, 5, 12, 0x2a3668),
    { type: "prism", z0: 7, z1: 16, color, taper: 0.9, poly: [[6, -12], [24, -10], [33, -5], [33, 5], [24, 10], [6, 12]] },
    { type: "prism", z0: 16, z1: 18.5, color: accent, taper: 0.8, poly: [[9, -4], [27, -3], [27, 3], [9, 4]] },
    box(-14, 8, -19, -11, 6, 15, color, 0.92), box(-14, 8, 11, 19, 6, 15, color, 0.92),
    box(-21, -13, -11, 11, 8, 29, color, 0.88),
    box(-27, -23, -9, -6, 12, 27, 0x2a3668), box(-27, -23, 6, 9, 12, 27, 0x2a3668),
    box(-32, -22, -18, 18, 27, 30.5, accent),
    ball(34, 0, 11, 3, 0xfff6c9),
    ball(-29, -6, 11, 3.4, 0x9aa6d6), ball(-29, 6, 11, 3.4, 0x9aa6d6),
    ...driver(id),
  ];
}

function drawModel(ctx, parts, yaw, scale, cx, cy) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const proj = (x, y, z) => {
    const X = x * c - y * s, Y = x * s + y * c;
    return [cx + X * scale, cy + (Y * TILT - z * LIFT) * scale, Y * LIFT + z * TILT];
  };
  const fill = (pts, style) => { ctx.beginPath(); pts.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p[0], p[1])); ctx.closePath(); ctx.fillStyle = style; ctx.fill(); ctx.strokeStyle = style; ctx.lineWidth = 0.6; ctx.stroke(); };
  const jobs = [];
  for (const p of parts) {
    if (p.type === "ball") {
      const [x, y, d] = proj(p.x, p.y, p.z), r = p.r * scale;
      jobs.push([d + (p.flat ? p.r : 0), () => {
        if (p.flat) ctx.fillStyle = shade(p.color, 1);
        else {
          const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.1, x, y, r * 1.05);
          g.addColorStop(0, shade(p.color, 1.45)); g.addColorStop(0.45, shade(p.color, 1)); g.addColorStop(1, shade(p.color, 0.68));
          ctx.fillStyle = g;
        }
        ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      }]);
    } else if (p.type === "wheel") {
      const ring = (yy) => Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return proj(p.x + Math.cos(a) * p.r, p.y + yy, p.z + Math.sin(a) * p.r); });
      const a = ring(-p.w / 2), b = ring(p.w / 2), near = proj(p.x, p.y + p.w / 2, p.z)[2] > proj(p.x, p.y - p.w / 2, p.z)[2] ? [a, b, 1] : [b, a, -1];
      jobs.push([proj(p.x, p.y, p.z)[2] - 4, () => {
        for (let i = 0; i < 16; i++) { const j = (i + 1) % 16; fill([a[i], a[j], b[j], b[i]], i > 2 && i < 7 ? "#46528c" : "#222b55"); }
        fill(near[1], "#2c3666");
        const hub = Array.from({ length: 12 }, (_, i) => { const t = (i / 12) * Math.PI * 2; return proj(p.x + Math.cos(t) * p.r * 0.5, p.y + (near[2] * p.w) / 2, p.z + Math.sin(t) * p.r * 0.5); });
        fill(hub, "#ffd76a");
      }]);
    } else {
      const mx = p.poly.reduce((a, q) => a + q[0], 0) / p.poly.length, my = p.poly.reduce((a, q) => a + q[1], 0) / p.poly.length;
      const lo = p.poly.map(([x, y]) => proj(x, y, p.z0)), hi = p.poly.map(([x, y]) => proj(mx + (x - mx) * p.taper, my + (y - my) * p.taper, p.z1));
      jobs.push([proj(mx, my, (p.z0 + p.z1) / 2)[2], () => {
        p.poly.forEach(([x, y], i) => {
          const j = (i + 1) % p.poly.length, [x2, y2] = p.poly[j];
          const nx = y2 - y, ny = -(x2 - x), L = Math.hypot(nx, ny), wy = (nx * s + ny * c) / L, wx = (nx * c - ny * s) / L;
          if (wy > 0.001) fill([lo[i], lo[j], hi[j], hi[i]], shade(p.color, 0.66 + 0.16 * wy - 0.1 * wx));
        });
        fill(hi, shade(p.color, 1.12));
      }]);
    }
  }
  jobs.sort((a, b) => a[0] - b[0]).forEach((j) => j[1]());
}

const makeCanvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });

function outlined(ctx, x, y, size, width, paint) {
  const a = makeCanvas(size, size), b = makeCanvas(size, size);
  paint(a.getContext("2d"));
  const bc = b.getContext("2d");
  bc.drawImage(a, 0, 0); bc.globalCompositeOperation = "source-in"; bc.fillStyle = OUTLINE; bc.fillRect(0, 0, size, size);
  for (let i = 0; i < 12; i++) ctx.drawImage(b, x + Math.cos((i * Math.PI) / 6) * width, y + Math.sin((i * Math.PI) / 6) * width);
  ctx.drawImage(a, x, y);
}

/** Lembar sprite 8x4 berisi 32 arah. */
export function kartSheet(id, scale = 1.7) {
  const size = Math.round(CELL * scale), cv = makeCanvas(size * 8, size * 4), ctx = cv.getContext("2d"), parts = model(id);
  for (let i = 0; i < KART_DIRS; i++) {
    outlined(ctx, (i % 8) * size, Math.floor(i / 8) * size, size, scale * 1.3, (c) => drawModel(c, parts, (i / KART_DIRS) * Math.PI * 2, scale, size / 2, size * 0.66));
  }
  return { canvas: cv, size, originY: 0.66, scale };
}
export const kartFrame = (angle) => ((Math.round((angle / (Math.PI * 2)) * KART_DIRS) % KART_DIRS) + KART_DIRS) % KART_DIRS;

/** Potret untuk UI (kartu pilih karakter, lobby, papan skor, hasil). */
const cache = new Map();
export function portrait(id, { head = false, px = 200 } = {}) {
  const key = `${id}|${head}|${px}`;
  if (!cache.has(key)) {
    const cv = makeCanvas(px, px), scale = head ? px / (id === "bunny" ? 52 : 44) : px / 92;
    outlined(cv.getContext("2d"), 0, 0, px, px * 0.013, (c) =>
      drawModel(c, head ? driver(id).slice(3) : model(id), head ? 1.35 : 0.95, scale, px / 2, head ? px * (id === "bunny" ? 0.68 : 0.58) + 41 * LIFT * scale : px * 0.74));
    cache.set(key, cv.toDataURL());
  }
  return cache.get(key);
}
