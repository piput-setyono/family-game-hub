// Ilustrasi kartu game di beranda; semuanya digambar dengan canvas.
import { paintIsland } from "../game/world-art.js";
import { coverSvg } from "../games/naga/art.js";
import { portrait } from "../game/kart-art.js";

const INK = "#0d1b4c";
export function drawCovers() {
  const kart = document.getElementById("island"), isl = paintIsland(0.4);
  kart.getContext("2d").drawImage(isl, 0, 0);
  const face = document.getElementById("coverFace").getContext("2d"), img = new Image();
  const W = 640, H = 400;
  img.onload = () => {
    face.fillStyle = "#ffb08a"; face.fillRect(0, 0, W, H);
    face.fillStyle = "#ff8f80"; for (let i = 0; i < 12; i++) { face.beginPath(); face.moveTo(W / 2, H * 0.62); face.arc(W / 2, H * 0.62, 600, i * 0.5236, i * 0.5236 + 0.26); face.fill(); }
    // Wajah karakter (bukan orang nyata) yang baru terbuka sebagian
    face.drawImage(img, 170, 40, 300, 300);
    const s = 100, x0 = 120, y0 = 0; face.lineWidth = 5; face.strokeStyle = INK; face.textAlign = "center"; face.textBaseline = "middle"; face.font = "800 56px 'Baloo 2'";
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      if ([5, 6, 10, 3].includes(y * 4 + x)) continue;
      face.fillStyle = (x + y) % 2 ? "#2fd3e6" : "#ffd23f"; face.beginPath(); face.roundRect(x0 + x * s + 3, y0 + y * s + 3, s - 6, s - 6, 14); face.fill(); face.stroke();
      face.fillStyle = INK; face.fillText("?", x0 + x * s + s / 2, y0 + y * s + s / 2 + 5);
    }
  };
  img.src = portrait("panda", { head: true, px: 300 });

  const naga = new Image(); naga.onload = () => document.getElementById("coverNaga").getContext("2d").drawImage(naga, 0, 0, W, H);
  naga.src = `data:image/svg+xml,${encodeURIComponent(coverSvg())}`;

  const c = document.getElementById("coverMaze").getContext("2d");
  const bg = c.createRadialGradient(320, 190, 10, 320, 190, 380); bg.addColorStop(0, "#ffd98a"); bg.addColorStop(0.18, "#c07a5a"); bg.addColorStop(0.55, "#4a2f6b"); bg.addColorStop(1, "#150f33");
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  const at = (k) => [320 - 320 / k, 190 - 200 / k, 320 + 320 / k, 190 + 215 / k];
  c.strokeStyle = "rgba(13,8,36,.55)"; c.lineWidth = 4;
  const Z = [1, 1.35, 1.9, 2.9, 5];
  for (let i = 0; i < 4; i++) {
    const a = at(Z[i]), b = at(Z[i + 1]), sh = 0.1 + i * 0.05;
    for (const s of [0, 2]) for (let r = 0; r < 6; r++) { // batu dinding kiri dan kanan
      const t0 = r / 6, t1 = (r + 1) / 6, y = (q, t) => q[1] + (q[3] - q[1]) * t;
      for (let h = 0; h < 2; h++) { const u0 = h / 2 + (r % 2) * 0.12, u1 = Math.min(1, u0 + 0.5), mx = (u) => a[s] + (b[s] - a[s]) * u, my = (u, t) => y(a, t) + (y(b, t) - y(a, t)) * u; c.beginPath(); c.moveTo(mx(u0), my(u0, t0)); c.lineTo(mx(u1), my(u1, t0)); c.lineTo(mx(u1), my(u1, t1)); c.lineTo(mx(u0), my(u0, t1)); c.closePath(); c.fillStyle = `rgba(255,${190 - r * 8},${130 + h * 20},${sh})`; c.fill(); c.stroke(); }
    }
    c.beginPath(); c.moveTo(a[0], a[3]); c.lineTo(b[0], b[3]); c.lineTo(b[2], b[3]); c.lineTo(a[2], a[3]); c.fillStyle = `rgba(255,200,140,${sh})`; c.fill(); c.stroke();
  }
  const e = at(5); c.fillStyle = "#6bf0c0"; c.beginPath(); c.roundRect(e[0] + 22, e[1] + 14, e[2] - e[0] - 44, e[3] - e[1] - 14, [30, 30, 0, 0]); c.fill();
  for (const [x, y, r, col] of [[210, 300, 30, "#5fe0f2"], [430, 320, 36, "#ff8fc0"], [365, 262, 17, "#ffd23f"]]) {
    c.fillStyle = "rgba(10,5,30,.4)"; c.beginPath(); c.ellipse(x, y + r * 1.5, r, r * 0.28, 0, 0, 7); c.fill();
    c.beginPath(); c.moveTo(x, y - r * 1.3); c.lineTo(x + r * 0.8, y - r * 0.2); c.lineTo(x, y + r * 1.2); c.lineTo(x - r * 0.8, y - r * 0.2); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.moveTo(x, y - r * 1.3); c.lineTo(x + r * 0.24, y - r * 0.2); c.lineTo(x - r * 0.8, y - r * 0.2); c.closePath(); c.fillStyle = "rgba(255,255,255,.55)"; c.fill();
  }
  for (const x of [128, 512]) { const g = c.createRadialGradient(x, 130, 2, x, 130, 80); g.addColorStop(0, "rgba(255,240,170,.95)"); g.addColorStop(0.3, "rgba(255,170,70,.6)"); g.addColorStop(1, "rgba(255,120,40,0)"); c.fillStyle = g; c.fillRect(x - 80, 50, 160, 160); }
}
