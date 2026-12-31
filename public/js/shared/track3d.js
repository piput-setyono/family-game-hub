// Trek 3D melingkar dari titik kendali (murni). Dipakai Moto Rush 3D dan nanti Super Kart Battle.
// Jarak dalam meter; `s` = jarak dari garis mulai, `d` = simpangan ke kiri (+) atau kanan (-) dari tengah.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
export const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const CELL = 4;
/** Titik kendali sirkuit tertutup: jari-jari R, `lobes` lekukan sedalam `amp`, `wide` = dilebarkan ke samping, `hill` = tinggi bukit. */
export const loop = (R, lobes, amp, n, wide = 1, hill = 0, ph = 0) => Array.from({ length: n }, (_, i) => { const q = -Math.PI / 2 + (i / n) * Math.PI * 2, r = R * (1 + amp * Math.sin(lobes * (q + Math.PI / 2) + ph)); return [Math.cos(q) * r * wide, Math.sin(q) * r, hill * (0.5 - 0.5 * Math.cos((i / n) * Math.PI * 4))]; });

export class Track3D {
  /** pts: [x, z, tinggi]; half: setengah lebar jalan; edge: jarak pagar dari tepi jalan. */
  constructor({ pts, half = 4.6, edge = 5, ramps = 2, boosts = 3, hills = 1, cuts = [] }) {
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
    const B = 24, bw = Math.ceil((this.box.x1 - this.box.x0) / B), bh = Math.ceil((this.box.z1 - this.box.z0) / B), bins = Array.from({ length: bw * bh }, () => []); this.p.forEach((q, i) => bins[Math.floor((q.z - this.box.z0) / B) * bw + Math.floor((q.x - this.box.x0) / B)].push(i));
    // Titik terdekat dicari per kotak 24 m, dari yang dekat ke yang jauh, supaya sirkuit 10 km pun cepat disiapkan.
    for (let j = 0; j < this.gh; j++) for (let i = 0; i < this.gw; i++) {
      const x = this.box.x0 + (i + 0.5) * CELL, z = this.box.z0 + (j + 0.5) * CELL, I = Math.floor((x - this.box.x0) / B), J = Math.floor((z - this.box.z0) / B); let best = 0, bd = Infinity;
      for (let r = 0; r < bw + bh && bd > ((r - 1) * B) ** 2; r++) for (let b = J - r; b <= J + r; b++) { if (b < 0 || b >= bh) continue; for (let a = I - r; a <= I + r; a += Math.abs(b - J) === r ? 1 : Math.max(1, 2 * r)) { if (a < 0 || a >= bw) continue; for (const q of bins[b * bw + a]) { const d = (this.p[q].x - x) ** 2 + (this.p[q].z - z) ** 2; if (d < bd || (d === bd && q < best)) { bd = d; best = q; } } } } this.grid[j * this.gw + i] = best;
    }
    // Jalan pintas: jalur sempit dari jarak s1 ke s2. Posisi di jalur ini tetap dihitung sebagai jarak pada jalan utama.
    this.cuts = cuts.map((c) => {
      const s1 = c.from * this.length, s2 = c.to * this.length, A = this.at(s1), B = this.at(s2), ctl = [[A.x, A.z], ...c.via, [B.x, B.z]], P = [];
      for (let i = 0; i < ctl.length - 1; i++) for (let k = 0; k < 24; k++) { const q = [-1, 0, 1, 2].map((o) => ctl[clamp(i + o, 0, ctl.length - 1)]); P.push([0, 1].map((j) => cat(q[0][j], q[1][j], q[2][j], q[3][j], k / 24))); } P.push([B.x, B.z]);
      let len = 0; const L = P.map((q, i) => (i ? (len += Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1])) : 0)), pts = P.map((q, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], t = L[i] / len; return { x: q[0], z: q[1], t, y: A.y + (B.y - A.y) * smooth(t), a: Math.atan2(b[0] - a[0], b[1] - a[1]) }; });
      const xs = pts.map((q) => q.x), zs = pts.map((q) => q.z), m = 16; return { s1, s2, len, pts, half: c.half ?? 2.8, limit: (c.half ?? 2.8) + 1.4, x0: Math.min(...xs) - m, x1: Math.max(...xs) + m, z0: Math.min(...zs) - m, z1: Math.max(...zs) + m };
    });
    this.ramps = this.spots(ramps, 15, 0.12).map((s) => { const p = this.at(s), hz = 2.6, y0 = this.at(s - hz).y, y1 = this.at(s + hz).y; return { x: p.x, y: y0 - 0.5, z: p.z, hx: half + 0.2, hy: 0.5, hz, a: p.a, rise: y1 - y0 + 1.15, s }; });
    this.boosts = this.spots(boosts, 9, 0.05, this.ramps.map((r) => r.s)).map((s, i) => { const d = [1.9, -1.9, 0][i % 3], p = this.at(s, d); return { ...p, s, d }; });
  }
  /** Titik pada jarak s dan simpangan d; arahnya mengikuti jalan. */
  at(s, d = 0) {
    const q = (((s / this.step) % this.n) + this.n) % this.n, i = Math.floor(q), t = q - i, a = this.p[i], b = this.p[(i + 1) % this.n], h = a.a + wrapA(b.a - a.a) * t;
    return { x: a.x + (b.x - a.x) * t + Math.cos(h) * d, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t - Math.sin(h) * d, a: h, k: a.k };
  }
  /** Posisi terhadap jalan pintas, atau null bila jauh. */
  nearCut(x, z) {
    for (const c of this.cuts ?? []) {
      if (x < c.x0 || x > c.x1 || z < c.z0 || z > c.z1) continue; let b = 0, bd = Infinity; c.pts.forEach((q, i) => { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < bd) { bd = d; b = i; } });
      const q = c.pts[b], f = (x - q.x) * Math.sin(q.a) + (z - q.z) * Math.cos(q.a), t = clamp(q.t + clamp(f, -2, 2) / c.len, 0, 1), d = (x - q.x) * Math.cos(q.a) - (z - q.z) * Math.sin(q.a), past = (b === 0 && f < -1) || (b === c.pts.length - 1 && f > 1);
      return { c, t, d, past, s: c.s1 + (c.s2 - c.s1) * t, y: q.y, a: q.a, k: 0, cut: true, half: c.half, limit: c.limit };
    } return null;
  }
  near(x, z) {
    const m = this.nearMain(x, z); if (!this.cuts?.length || Math.abs(m.d) <= this.half + 0.4) return m; const c = this.nearCut(x, z); if (!c || c.past) return m;
    return Math.abs(c.d) <= c.limit || Math.abs(m.d) - m.limit > Math.abs(c.d) - c.limit ? c : m;
  }
  /** Titik di depan pada jarak tertentu; mengikuti jalan pintas bila sedang di sana. */
  ahead(q, dist, lane = 0) {
    if (!q.cut) return this.at(q.s + dist, lane); const t = q.t + dist / q.c.len; if (t >= 1) return this.at(q.c.s2 + (t - 1) * q.c.len, lane); return q.c.pts[Math.round(t * (q.c.pts.length - 1))];
  }
  nearMain(x, z) {
    const i = clamp(Math.floor((x - this.box.x0) / CELL), 0, this.gw - 1), j = clamp(Math.floor((z - this.box.z0) / CELL), 0, this.gh - 1); let best = this.grid[j * this.gw + i], bd = Infinity;
    for (let o = -3, c = best; o <= 3; o++) { const q = (c + o + this.n) % this.n, d = (this.p[q].x - x) ** 2 + (this.p[q].z - z) ** 2; if (d < bd) { bd = d; best = q; } }
    const p = this.p[best], f = (x - p.x) * Math.sin(p.a) + (z - p.z) * Math.cos(p.a), s = (p.s + clamp(f, -this.step, this.step) + this.length) % this.length, c = this.at(s);
    return { s, d: (x - c.x) * Math.cos(c.a) - (z - c.z) * Math.sin(c.a), y: c.y, a: c.a, k: c.k, half: this.half, limit: this.limit };
  }
  /** Jurang yang memotong jalan pada jarak s, atau undefined. gaps: [{ s0, s1, deep }]. */
  gapAt(s) { return this.gaps?.find((g) => s > g.s0 && s < g.s1); }
  wild(x, z) { return this.hills * (1.6 + 1.5 * Math.sin(x * 0.047 + 1.3) * Math.cos(z * 0.041) + 0.8 * Math.sin(x * 0.11 - z * 0.09)); }
  height(x, z) { const q = this.nearMain(x, z), e = smooth((Math.abs(q.d) - this.limit) / 16); let h = q.y * (1 - e) + (this.wild(x, z) + q.y * 0.35) * e; const gap = this.gaps && this.gapAt(q.s); if (gap) h -= gap.deep * (1 - smooth((Math.abs(q.d) - this.limit - 7) / 9));
    const c = this.cuts?.length ? this.nearCut(x, z) : null; if (c) { const w = (1 - smooth((Math.abs(c.d) - c.limit) / 8)) * smooth((Math.abs(q.d) - this.half - 0.5) / 4); h += (c.y - h) * w; } return h; }
  /** Tempat lurus yang saling berjauhan untuk papan lompat dan pemacu. */
  spots(count, run, _k, avoid = []) {
    const out = [], bend = (s) => { let m = 0; for (let o = -run; o <= run; o += 1.5) m = Math.max(m, Math.abs(this.at(s + o).k)); return m; }, gap = (a, b) => { const d = Math.abs(a - b) % this.length; return Math.min(d, this.length - d); };
    const list = []; for (let s = 45; s < this.length - 30; s += 3) list.push([bend(s), s]); list.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const [, s] of list) { if (out.length >= count) break; if ([...out, ...avoid].every((o) => gap(o, s) > (avoid.includes(o) ? 26 : this.length / (count + 2)))) out.push(s); } return out.sort((a, b) => a - b);
  }
}
