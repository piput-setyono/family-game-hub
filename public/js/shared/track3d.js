// Trek 3D melingkar dari titik kendali (murni). Dipakai Moto Rush 3D dan nanti Super Kart Battle.
// Jarak dalam meter; `s` = jarak dari garis mulai, `d` = simpangan ke kiri (+) atau kanan (-) dari tengah.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
export const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const CELL = 4;

export class Track3D {
  /** pts: [x, z, tinggi]; half: setengah lebar jalan; edge: jarak pagar dari tepi jalan. */
  constructor({ pts, half = 4.6, edge = 5, ramps = 2, boosts = 3, hills = 1 }) {
    this.half = half; this.limit = half + edge; this.hills = hills;
    const raw = [], n = pts.length, cat = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    for (let i = 0; i < n; i++) for (let k = 0; k < 40; k++) { const p = [-1, 0, 1, 2].map((o) => pts[(i + o + n) % n]); raw.push([0, 1, 2].map((j) => cat(p[0][j], p[1][j], p[2][j], p[3][j], k / 40))); }
    const seg = raw.map((p, i) => { const q = raw[(i + 1) % raw.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); }); this.length = seg.reduce((a, b) => a + b, 0);
    this.n = Math.round(this.length / 1.5); this.step = this.length / this.n; this.p = [];
    for (let i = 0, k = 0, acc = 0; i < this.n; i++) { const at = i * this.step; while (acc + seg[k] < at) acc += seg[k++]; const t = (at - acc) / seg[k], a = raw[k], b = raw[(k + 1) % raw.length]; this.p.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, y: a[2] + (b[2] - a[2]) * t, s: at }); }
    this.p.forEach((p, i) => { const a = this.p[(i + this.n - 1) % this.n], b = this.p[(i + 1) % this.n]; p.a = Math.atan2(b.x - a.x, b.z - a.z); }); // arah maju
    this.p.forEach((p, i) => { p.k = wrapA(this.p[(i + 3) % this.n].a - this.p[(i + this.n - 3) % this.n].a) / (6 * this.step); }); // kelengkungan
    // Kisi: titik terdekat tiap petak, supaya pencarian tetap cepat di HP.
    const xs = this.p.map((p) => p.x), zs = this.p.map((p) => p.z), m = 46; this.box = { x0: Math.min(...xs) - m, x1: Math.max(...xs) + m, z0: Math.min(...zs) - m, z1: Math.max(...zs) + m };
    this.gw = Math.ceil((this.box.x1 - this.box.x0) / CELL); this.gh = Math.ceil((this.box.z1 - this.box.z0) / CELL); this.grid = new Int16Array(this.gw * this.gh);
    for (let j = 0; j < this.gh; j++) for (let i = 0; i < this.gw; i++) { const x = this.box.x0 + (i + 0.5) * CELL, z = this.box.z0 + (j + 0.5) * CELL; let best = 0, bd = Infinity; for (let q = 0; q < this.n; q++) { const d = (this.p[q].x - x) ** 2 + (this.p[q].z - z) ** 2; if (d < bd) { bd = d; best = q; } } this.grid[j * this.gw + i] = best; }
    this.ramps = this.spots(ramps, 15, 0.12).map((s) => { const p = this.at(s), hz = 2.6, y0 = this.at(s - hz).y, y1 = this.at(s + hz).y; return { x: p.x, y: y0 - 0.5, z: p.z, hx: half + 0.2, hy: 0.5, hz, a: p.a, rise: y1 - y0 + 1.15, s }; });
    this.boosts = this.spots(boosts, 9, 0.05, this.ramps.map((r) => r.s)).map((s, i) => { const d = [1.9, -1.9, 0][i % 3], p = this.at(s, d); return { ...p, s, d }; });
  }
  /** Titik pada jarak s dan simpangan d; arahnya mengikuti jalan. */
  at(s, d = 0) {
    const q = (((s / this.step) % this.n) + this.n) % this.n, i = Math.floor(q), t = q - i, a = this.p[i], b = this.p[(i + 1) % this.n], h = a.a + wrapA(b.a - a.a) * t;
    return { x: a.x + (b.x - a.x) * t + Math.cos(h) * d, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t - Math.sin(h) * d, a: h, k: a.k };
  }
  near(x, z) {
    const i = clamp(Math.floor((x - this.box.x0) / CELL), 0, this.gw - 1), j = clamp(Math.floor((z - this.box.z0) / CELL), 0, this.gh - 1); let best = this.grid[j * this.gw + i], bd = Infinity;
    for (let o = -3, c = best; o <= 3; o++) { const q = (c + o + this.n) % this.n, d = (this.p[q].x - x) ** 2 + (this.p[q].z - z) ** 2; if (d < bd) { bd = d; best = q; } }
    const p = this.p[best], f = (x - p.x) * Math.sin(p.a) + (z - p.z) * Math.cos(p.a), s = (p.s + clamp(f, -this.step, this.step) + this.length) % this.length, c = this.at(s);
    return { s, d: (x - c.x) * Math.cos(c.a) - (z - c.z) * Math.sin(c.a), y: c.y, a: c.a, k: c.k };
  }
  wild(x, z) { return this.hills * (1.6 + 1.5 * Math.sin(x * 0.047 + 1.3) * Math.cos(z * 0.041) + 0.8 * Math.sin(x * 0.11 - z * 0.09)); }
  height(x, z) { const q = this.near(x, z), e = smooth((Math.abs(q.d) - this.limit) / 16); return q.y * (1 - e) + (this.wild(x, z) + q.y * 0.35) * e; }
  /** Tempat lurus yang saling berjauhan untuk papan lompat dan pemacu. */
  spots(count, run, _k, avoid = []) {
    const out = [], bend = (s) => { let m = 0; for (let o = -run; o <= run; o += 1.5) m = Math.max(m, Math.abs(this.at(s + o).k)); return m; }, gap = (a, b) => { const d = Math.abs(a - b) % this.length; return Math.min(d, this.length - d); };
    const list = []; for (let s = 45; s < this.length - 30; s += 3) list.push([bend(s), s]); list.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const [, s] of list) { if (out.length >= count) break; if ([...out, ...avoid].every((o) => gap(o, s) > (avoid.includes(o) ? 26 : this.length / (count + 2)))) out.push(s); } return out.sort((a, b) => a - b);
  }
}
