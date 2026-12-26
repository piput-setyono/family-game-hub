// Menghaluskan pemain lain di dunia 3D: posisi ditampilkan sedikit di masa lalu, di antara dua paket.
// Satuan meter; arah hadap a: depan = (sin a, cos a).
const mix = (a, b, k) => a + (b - a) * k, mixA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export class RemoteTrack3D {
  constructor() { this.buf = []; this.lag = 80; this.jitter = 20; this.delay = 260; this.view = null; }
  push(s, now) {
    const last = this.buf.at(-1); if (last && s.t <= last.t) return;
    const lag = Math.max(0, Math.min(1000, now - s.t)); this.jitter += (Math.abs(lag - this.lag) - this.jitter) * 0.1; this.lag += (lag - this.lag) * 0.1;
    this.buf.push(s); if (this.buf.length > 20) this.buf.shift();
  }
  /** Keadaan halus pada waktu server `now`; dt dalam detik. */
  sample(now, dt) {
    const b = this.buf; if (!b.length) return null;
    this.delay += (Math.max(170, Math.min(520, this.lag + 2 * this.jitter + 140)) - this.delay) * Math.min(1, dt * 1.5);
    const t = now - this.delay; while (b.length > 2 && b[1].t <= t) b.shift();
    const p = b[0], q = b[1]; let s;
    if (!q || t >= q.t) { const n = q ?? p, e = Math.max(0, Math.min(300, t - n.t)) / 1000, v = n.v * e * (1 - e * 1.6); s = { x: n.x + Math.sin(n.a) * v, y: n.y, z: n.z + Math.cos(n.a) * v, a: n.a, v: t - n.t > 900 ? 0 : n.v, f: n.f }; } // paket telat: teruskan sebentar lalu berhenti
    else { const k = Math.max(0, Math.min(1, (t - p.t) / (q.t - p.t))); s = { x: mix(p.x, q.x, k), y: mix(p.y, q.y, k), z: mix(p.z, q.z, k), a: mixA(p.a, q.a, k), v: mix(p.v, q.v, k), f: q.f }; }
    const o = this.view; if (o && Math.hypot(o.x - s.x, o.z - s.z) < 12) { const k = 1 - Math.exp(-16 * dt); s = { ...s, x: mix(o.x, s.x, k), y: mix(o.y, s.y, k), z: mix(o.z, s.z, k), a: mixA(o.a, s.a, k) }; }
    return (this.view = s);
  }
}
/** Pengirim posisi: sekitar 8x per detik saat bergerak, jarang saat diam, dan menahan diri bila sinyal buruk. */
export class Sender3D {
  constructor(write, gap = 125) { this.write = write; this.gap = gap; this.last = -1e9; this.prev = null; this.pending = 0; this.rtt = 120; this.sent = 0; }
  tick(b, f, now) {
    const p = this.prev, moved = !p || Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z) > 0.04 || Math.abs(b.a - p.a) > 0.03 || f !== p.f;
    if (now - this.last < (moved ? Math.max(this.gap, Math.min(this.gap + 120, this.rtt * 0.5)) : 700) || this.pending > 4) return;
    const r = (n) => Math.round(n * 100) / 100, s = { x: r(b.x), y: r(b.y), z: r(b.z), a: r(b.a), v: r(b.v), f }, t0 = now; this.last = now; this.prev = s; this.pending++; this.sent++;
    const done = () => { this.pending--; this.rtt += (performance.now() - t0 - this.rtt) * 0.15; }; this.write(s).then(done, done);
  }
}
