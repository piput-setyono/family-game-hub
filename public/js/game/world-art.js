// Melukis pulau, lintasan, dan objek arena ke canvas. Semuanya bentuk prosedural orisinal.
import { WORLD, DECOR, PATH, TRACK_HALF, LAKE, MUD, mulberry32, insideIsland, distToTrack, inLake } from "../shared/track.js";
import { TILT } from "./kart-art.js";

export const CLIFF = 150; // ruang tebing di bawah pulau (px layar)
export const TOP = 40;
const INK = "#0d1b4c";
const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: Math.ceil(w), height: Math.ceil(h) });

function islandPath(ctx, inset = 0, wobble = 0) {
  ctx.beginPath();
  for (let i = 0; i <= 160; i++) {
    const t = (i / 160) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), k = Math.sin(t * 9) * wobble + Math.sin(t * 17 + 1) * wobble * 0.6;
    const x = WORLD.CX + Math.sign(c) * Math.sqrt(Math.abs(c)) * (WORLD.RX + 34 - inset + k);
    const y = WORLD.CY + Math.sign(s) * Math.sqrt(Math.abs(s)) * (WORLD.RY + 34 - inset + k);
    ctx[i ? "lineTo" : "moveTo"](x, y);
  }
  ctx.closePath();
}
const trackPath = (ctx) => { ctx.beginPath(); PATH.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p.x, p.y)); ctx.closePath(); };

/** Tanah pulau. Koordinat dunia (x, y) digambar di (x, TOP + y*TILT) * scale. */
export function paintGround(scale = 1) {
  const cv = canvas(WORLD.W * scale, (WORLD.H * TILT + TOP + CLIFF) * scale), ctx = cv.getContext("2d"), rnd = mulberry32(7);
  const flat = (dy, fn) => { ctx.save(); ctx.scale(scale, scale); ctx.translate(0, TOP + dy); ctx.scale(1, TILT); fn(); ctx.restore(); };
  ctx.lineJoin = ctx.lineCap = "round";

  // Tebing berlapis
  const layers = [[118, 90, "#3a2f6b"], [84, 48, "#5a3f86"], [52, 22, "#8a5a8f"], [26, 6, "#c98a7a"]];
  for (const [dy, inset, col] of layers) flat(dy, () => { islandPath(ctx, inset, 9); ctx.fillStyle = col; ctx.fill(); });
  flat(12, () => { islandPath(ctx, 0, 4); ctx.fillStyle = "#1f8f6b"; ctx.fill(); });
  flat(0, () => {
    islandPath(ctx, 0, 4); ctx.fillStyle = "#58cf7c"; ctx.fill();
    ctx.save(); ctx.clip();
    // Petak rumput dua warna
    for (let i = -20; i < 40; i++) { ctx.fillStyle = i % 2 ? "rgba(255,255,255,.055)" : "rgba(10,120,90,.06)"; ctx.beginPath(); ctx.moveTo(i * 130, 0); ctx.lineTo(i * 130 + 130, 0); ctx.lineTo(i * 130 + 800, 1900); ctx.lineTo(i * 130 + 670, 1900); ctx.fill(); }
    islandPath(ctx, 26, 4); ctx.strokeStyle = "#7fe695"; ctx.lineWidth = 16; ctx.stroke();
    ctx.restore();
  });

  // Rumput & bunga kecil
  for (let i = 0; i < 1100; i++) {
    const x = rnd() * WORLD.W, y = rnd() * WORLD.H, k = rnd();
    if (!insideIsland(x, y, 30) || inLake(x, y, 34) || distToTrack(x, y).d < TRACK_HALF + 26) continue;
    const X = x * scale, Y = (TOP + y * TILT) * scale;
    if (k < 0.72) {
      ctx.strokeStyle = k < 0.36 ? "#36ae66" : "#86ea98"; ctx.lineWidth = 2.4 * scale;
      ctx.beginPath(); for (const d of [-4, 0, 4]) { ctx.moveTo(X + d * 0.5 * scale, Y); ctx.lineTo(X + d * 1.3 * scale, Y - (9 - Math.abs(d)) * scale); } ctx.stroke();
    } else {
      const col = ["#ffffff", "#ffd84d", "#ff8f80", "#c9b2ff"][Math.floor(rnd() * 4)];
      for (let j = 0; j < 5; j++) { const a = (j / 5) * 6.28; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(X + Math.cos(a) * 3.4 * scale, Y + Math.sin(a) * 2.6 * scale, 2.6 * scale, 0, 7); ctx.fill(); }
      ctx.fillStyle = "#ff9f2e"; ctx.beginPath(); ctx.arc(X, Y, 2 * scale, 0, 7); ctx.fill();
    }
  }

  flat(0, () => {
    // Lintasan: tepi gelap, kerb coral-putih, badan jalan
    trackPath(ctx); ctx.strokeStyle = "rgba(9,60,70,.28)"; ctx.lineWidth = TRACK_HALF * 2 + 44; ctx.save(); ctx.translate(0, 9); ctx.stroke(); ctx.restore();
    ctx.lineCap = "butt";
    trackPath(ctx); ctx.strokeStyle = INK; ctx.lineWidth = TRACK_HALF * 2 + 36; ctx.stroke();
    trackPath(ctx); ctx.strokeStyle = "#fff8ec"; ctx.lineWidth = TRACK_HALF * 2 + 26; ctx.stroke();
    trackPath(ctx); ctx.setLineDash([46, 46]); ctx.strokeStyle = "#ff6f5e"; ctx.stroke(); ctx.setLineDash([]);
    trackPath(ctx); ctx.strokeStyle = "#5a63a6"; ctx.lineWidth = TRACK_HALF * 2; ctx.stroke();
    trackPath(ctx); ctx.strokeStyle = "#6a74ba"; ctx.lineWidth = TRACK_HALF * 2 - 26; ctx.stroke();
    trackPath(ctx); ctx.strokeStyle = "#7580c6"; ctx.lineWidth = TRACK_HALF * 1.1; ctx.stroke();
    trackPath(ctx); ctx.setLineDash([34, 44]); ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 7; ctx.stroke(); ctx.setLineDash([]);
    // Garis start kotak-kotak
    const s = PATH[0];
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 12; j++) { ctx.fillStyle = (i + j) % 2 ? "#ffffff" : INK; ctx.fillRect(-26 + i * 17.5, -TRACK_HALF + j * 17.5, 17.5, 17.5); }
    ctx.restore();
    // Lumpur
    for (const m of MUD) for (const [k, col] of [[1.12, "#4a2f45"], [1, "#7b4a4f"], [0.6, "#99625c"]]) {
      ctx.beginPath();
      for (let i = 0; i <= 28; i++) { const a = (i / 28) * 6.283, r = m.r * k * (1 + Math.sin(a * 5) * 0.09); ctx[i ? "lineTo" : "moveTo"](m.x + Math.cos(a) * r * 1.15, m.y + Math.sin(a) * r); }
      ctx.fillStyle = col; ctx.fill();
    }
    // Danau
    const el = (d, col) => { ctx.beginPath(); ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx + d, LAKE.ry + d, 0, 0, 7); ctx.fillStyle = col; ctx.fill(); };
    el(26, "#2c9d63"); el(18, "#ffe6a8"); el(2, "#f3c77d");
    ctx.save(); ctx.translate(0, 9); el(-4, "#138fc4"); ctx.restore();
    ctx.save(); ctx.translate(0, 16); el(-14, "#24b9e0"); el(-60, "#45d3ec"); ctx.restore();
  });
  return cv;
}

// ---- Objek berdiri -------------------------------------------------------
function sprite(w, h, paint, S = 1.7) {
  const cv = canvas(w * S, h * S), ctx = cv.getContext("2d");
  ctx.scale(S, S); ctx.lineJoin = ctx.lineCap = "round"; ctx.strokeStyle = INK; ctx.lineWidth = 3;
  paint(ctx, w, h);
  return { canvas: cv, S };
}
const blob = (c, x, y, r, col, ry = r) => { c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, 7); c.fillStyle = col; c.fill(); };
function cluster(c, balls, [dark, mid, light]) {
  for (const [x, y, r] of balls) { c.beginPath(); c.arc(x, y, r + 2.6, 0, 7); c.fillStyle = INK; c.fill(); }
  for (const [x, y, r] of balls) blob(c, x, y, r, dark);
  for (const [x, y, r] of balls) blob(c, x - r * 0.12, y - r * 0.16, r * 0.84, mid);
  c.globalAlpha = 0.55; for (const [x, y, r] of balls) if (y < 50) blob(c, x - r * 0.28, y - r * 0.4, r * 0.46, light, r * 0.34); c.globalAlpha = 1;
}
const poly = (c, pts, col, stroke = true) => { c.beginPath(); pts.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](x, y)); c.closePath(); c.fillStyle = col; c.fill(); if (stroke) c.stroke(); };

const LEAF = [["#1e9e63", "#38c878", "#8df0a0"], ["#0f8f8a", "#27bfae", "#86efd8"], ["#e0587e", "#ff8aa6", "#ffc4d2"]];
const GEMS = [["#1aa3d6", "#5fe0f2", "#d6fbff"], ["#8a5be0", "#b99cff", "#ece2ff"], ["#ff6f5e", "#ffa08f", "#ffe0d8"]];
const CAPS = ["#ff6f5e", "#8a6bf0", "#ffb42e"];

export const crystalShape = (c, x, y, w, h, [d, m, l]) => {
  poly(c, [[x, y - h], [x + w, y - h * 0.62], [x + w * 0.62, y], [x - w * 0.62, y], [x - w, y - h * 0.62]], m);
  poly(c, [[x, y - h], [x + w, y - h * 0.62], [x + w * 0.62, y], [x + w * 0.1, y]], d, false);
  poly(c, [[x, y - h], [x - w, y - h * 0.62], [x - w * 0.35, y - h * 0.55]], l, false);
  poly(c, [[x, y - h], [x + w, y - h * 0.62], [x + w * 0.62, y], [x - w * 0.62, y], [x - w, y - h * 0.62]], "rgba(0,0,0,0)");
};
export function paintMushroom(c, x, y, k, cap) {
  c.save(); c.translate(x, y); c.scale(k, k);
  c.beginPath(); c.moveTo(-9, 0); c.quadraticCurveTo(-7, -14, -10, -24); c.lineTo(10, -24); c.quadraticCurveTo(7, -14, 9, 0); c.quadraticCurveTo(0, 5, -9, 0); c.fillStyle = "#fff1d6"; c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-28, -24); c.quadraticCurveTo(-26, -56, 0, -56); c.quadraticCurveTo(26, -56, 28, -24); c.quadraticCurveTo(0, -14, -28, -24); c.fillStyle = cap; c.fill(); c.stroke();
  blob(c, -10, -42, 6, "#fff", 5); blob(c, 10, -34, 7, "#fff", 5); blob(c, 4, -50, 3.5, "#fff", 2.6); blob(c, -19, -29, 3.5, "#fff");
  c.restore();
}

/** Tekstur dekorasi: kunci "kind+varian" -> { canvas, S, ground } (ground = jarak kaki objek dari bawah). */
export function decorTextures() {
  const out = {};
  for (let v = 0; v < 3; v++) {
    out[`tree${v}`] = sprite(104, 122, (c) => {
      poly(c, [[44, 112], [47, 70], [58, 70], [61, 112]], "#8a5238"); poly(c, [[52, 112], [53, 70], [58, 70], [61, 112]], "#6b3b30", false);
      cluster(c, [[30, 62, 21], [74, 62, 21], [52, 68, 22], [38, 38, 22], [68, 40, 21], [53, 26, 19]], LEAF[v]);
    });
    out[`pine${v}`] = sprite(80, 128, (c) => {
      poly(c, [[34, 120], [35, 96], [45, 96], [46, 120]], "#8a5238");
      const [d, m, l] = LEAF[v === 2 ? 0 : v];
      for (const [y, w, h] of [[102, 34, 44], [76, 28, 40], [50, 21, 38]]) {
        c.beginPath(); c.moveTo(40, y - h); c.quadraticCurveTo(40 + w * 0.55, y - h * 0.35, 40 + w, y); c.quadraticCurveTo(40, y + 11, 40 - w, y); c.quadraticCurveTo(40 - w * 0.55, y - h * 0.35, 40, y - h); c.fillStyle = m; c.fill(); c.stroke();
        c.beginPath(); c.moveTo(40, y - h + 3); c.quadraticCurveTo(40 + w * 0.55, y - h * 0.35, 40 + w - 3, y - 1); c.quadraticCurveTo(52, y + 4, 46, y + 4); c.fillStyle = d; c.fill();
        blob(c, 40 - w * 0.36, y - 9, 4.5, l, 3);
      }
    });
    out[`crystal${v}`] = sprite(76, 92, (c) => { crystalShape(c, 54, 82, 11, 38, GEMS[v]); crystalShape(c, 20, 83, 9, 30, GEMS[v]); crystalShape(c, 37, 86, 16, 70, GEMS[v]); });
    out[`rock${v}`] = sprite(84, 64, (c) => {
      poly(c, [[8, 54], [14, 28], [34, 10], [58, 13], [76, 34], [78, 54], [42, 60]], "#9aa3cf"); poly(c, [[58, 13], [76, 34], [78, 54], [52, 58], [48, 34]], "#6f79ad", false);
      poly(c, [[14, 28], [34, 10], [58, 13], [48, 34], [26, 36]], "#c3caec", false); poly(c, [[8, 54], [14, 28], [34, 10], [58, 13], [76, 34], [78, 54], [42, 60]], "rgba(0,0,0,0)");
      cluster(c, [[20 + v * 9, 53, 7], [31 + v * 9, 56, 6]], LEAF[0]);
    });
    out[`mushroom${v}`] = sprite(80, 84, (c) => { paintMushroom(c, 34, 78, 1.1, CAPS[v]); paintMushroom(c, 63, 80, 0.5, CAPS[(v + 1) % 3]); });
  }
  out.bumper = sprite(80, 76, (c) => {
    c.beginPath(); c.ellipse(40, 62, 30, 11, 0, 0, 7); c.fillStyle = "#ffd23f"; c.fill(); c.stroke();
    paintMushroom(c, 40, 66, 1, "#ff5d73");
    blob(c, 34, 51, 2, INK, 3); blob(c, 46, 51, 2, INK, 3); c.lineWidth = 2; c.beginPath(); c.arc(40, 54, 3.6, 0.2, 2.9); c.stroke();
  });
  return out;
}

export function coinFrames() {
  const N = 8, S = 1.7, w = 40, cv = canvas(w * N * S, w * S), c = cv.getContext("2d"); c.scale(S, S); c.lineJoin = "round";
  for (let i = 0; i < N; i++) {
    const k = Math.abs(Math.cos((i / N) * Math.PI)), rx = Math.max(3.2, 14 * k), x = i * w + 20;
    c.fillStyle = INK; c.beginPath(); c.ellipse(x, 20, rx + 2.6, 16.6, 0, 0, 7); c.fill();
    blob(c, x, 20, rx, "#f59b1b", 14); blob(c, x - 0.6, 19, rx * 0.9, "#ffd23f", 12.6);
    if (k > 0.35) {
      c.save(); c.translate(x, 20); c.scale(k, 1); c.fillStyle = "#fff3b0"; c.beginPath();
      for (let j = 0; j < 10; j++) { const r = j % 2 ? 3.4 : 7.8, a = (j / 10) * 6.283 - 1.571; c[j ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); }
      c.fill(); c.restore();
    }
  }
  return { canvas: cv, size: w * S, S, N };
}

export function propTextures() {
  return {
    gem: sprite(44, 56, (c) => { c.lineWidth = 3; poly(c, [[22, 3], [40, 20], [22, 53], [4, 20]], "#5fe0f2"); poly(c, [[22, 3], [40, 20], [22, 53], [28, 20]], "#1aa3d6", false); poly(c, [[22, 3], [28, 20], [4, 20]], "#dffcff", false); poly(c, [[22, 3], [40, 20], [22, 53], [4, 20]], "rgba(0,0,0,0)"); }),
    shadow: sprite(64, 32, (c) => { const g = c.createRadialGradient(32, 32, 4, 32, 32, 31); g.addColorStop(0, "rgba(13,27,76,.5)"); g.addColorStop(0.65, "rgba(13,27,76,.34)"); g.addColorStop(1, "rgba(13,27,76,0)"); c.scale(1, 0.5); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }, 1),
    puff: sprite(32, 32, (c) => { const g = c.createRadialGradient(16, 16, 2, 16, 16, 15); g.addColorStop(0, "#fff"); g.addColorStop(0.6, "rgba(255,255,255,.75)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 32, 32); }, 1),
    star: sprite(28, 28, (c) => { c.beginPath(); for (let j = 0; j < 10; j++) { const r = j % 2 ? 5 : 12.5, a = (j / 10) * 6.283 - 1.571; c[j ? "lineTo" : "moveTo"](14 + Math.cos(a) * r, 14 + Math.sin(a) * r); } c.fillStyle = "#fff"; c.fill(); }, 1),
    arrow: sprite(40, 40, (c) => { poly(c, [[36, 20], [10, 5], [16, 20], [10, 35]], "#ffd23f"); }),
    cloud: sprite(260, 110, (c) => { c.globalAlpha = 0.9; for (const [x, y, r] of [[60, 70, 34], [105, 48, 44], [155, 56, 40], [200, 74, 30]]) blob(c, x, y, r, "#fff"); blob(c, 130, 84, 104, "#fff", 20); }, 1),
  };
}

/** Tiang bendera di kedua ujung garis start. */
export function flagTexture() {
  return sprite(76, 124, (c) => {
    poly(c, [[10, 118], [11, 10], [17, 10], [18, 118]], "#fff8ec"); blob(c, 14, 9, 7, INK); blob(c, 14, 9, 4.6, "#ffd23f");
    c.save(); c.beginPath(); c.moveTo(18, 18); c.quadraticCurveTo(38, 8, 70, 20); c.lineTo(66, 58); c.quadraticCurveTo(40, 48, 18, 60); c.closePath(); c.fillStyle = "#fff"; c.fill(); c.stroke(); c.clip();
    c.fillStyle = INK; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) c.fillRect(18 + i * 10, 8 + j * 10 + Math.sin(i) * 2, 10, 10);
    c.restore();
  });
}

/** Panah boost, sudah diputar & dimiringkan sesuai arah lintasan. */
export function boostTexture(angle) {
  return sprite(140, 140, (c) => {
    c.translate(70, 70); c.scale(1, TILT); c.rotate(angle);
    c.beginPath(); c.roundRect(-46, -40, 92, 80, 16); c.fillStyle = INK; c.fill();
    c.beginPath(); c.roundRect(-41, -35, 82, 70, 12); c.fillStyle = "#12b5d6"; c.fill();
    for (const [x, col] of [[-30, "#ffe27a"], [-4, "#ffd23f"], [22, "#ffb42e"]]) { c.beginPath(); c.moveTo(x - 4, -26); c.lineTo(x + 14, 0); c.lineTo(x - 4, 26); c.lineTo(x - 15, 26); c.lineTo(x + 2, 0); c.lineTo(x - 15, -26); c.closePath(); c.fillStyle = col; c.fill(); }
  });
}

/** Papan start di sisi utara lintasan. */
export function archTexture(span) {
  return sprite(span + 60, 190, (c, w, h) => {
    for (const x of [30, w - 30]) { poly(c, [[x - 9, h - 8], [x - 7, 40], [x + 7, 40], [x + 9, h - 8]], "#ff6f5e"); for (let i = 0; i < 4; i++) poly(c, [[x - 8, h - 24 - i * 34], [x + 8, h - 32 - i * 34], [x + 8, h - 48 - i * 34], [x - 8, h - 40 - i * 34]], "#fff8ec", false); blob(c, x, 32, 12, INK); blob(c, x, 32, 9, "#ffd23f"); }
    c.beginPath(); c.roundRect(24, 44, w - 48, 46, 12); c.fillStyle = "#1b2f7d"; c.fill(); c.stroke();
    for (let i = 0; i < Math.floor((w - 60) / 12); i++) for (const j of [0, 1]) { c.fillStyle = (i + j) % 2 ? "#fff" : INK; c.fillRect(30 + i * 12, j ? 80 : 48, 12, 6); }
    c.font = "800 22px 'Baloo 2', sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#ffd23f"; c.fillText("FANTASY KART", w / 2, 69);
  });
}

/** Pulau lengkap dengan pepohonan untuk gambar beranda. */
export function paintIsland(scale) {
  const cv = paintGround(scale), ctx = cv.getContext("2d"), t = decorTextures();
  for (const d of [...DECOR].sort((a, b) => a.y - b.y)) {
    const { canvas: c, S } = t[`${d.kind}${d.v}`], k = (d.size * scale * 1.25) / S;
    ctx.drawImage(c, d.x * scale - (c.width * k) / 2, (TOP + d.y * TILT) * scale - c.height * k, c.width * k, c.height * k);
  }
  return cv;
}
