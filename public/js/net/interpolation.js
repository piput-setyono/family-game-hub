// Menghaluskan kart pemain lain: posisi disimpan dalam buffer lalu ditampilkan
// sedikit di masa lalu, sehingga paket yang telat tidak terlihat sebagai teleport.
const lerpAngle = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export class RemoteTrack {
  constructor() { this.buf = []; this.lag = 80; this.jitter = 20; this.delay = 200; this.view = null; }
  push(s, serverNow) {
    const last = this.buf.at(-1);
    if (last && s.t <= last.t) return;
    const lag = Math.max(0, Math.min(1000, serverNow - s.t));
    this.jitter += (Math.abs(lag - this.lag) - this.jitter) * 0.1;
    this.lag += (lag - this.lag) * 0.1;
    this.buf.push(s);
    if (this.buf.length > 24) this.buf.shift();
  }
  /** Keadaan halus pada waktu server `now`. dt dalam detik. */
  sample(now, dt) {
    const b = this.buf;
    if (!b.length) return null;
    // Jeda menyesuaikan kualitas jaringan: 1 interval kirim + lag + 2x jitter.
    const want = Math.max(130, Math.min(450, this.lag + 2 * this.jitter + 95));
    this.delay += (want - this.delay) * Math.min(1, dt * 1.5);
    const t = now - this.delay;
    while (b.length > 2 && b[1].t <= t) b.shift();
    const p = b[0], q = b[1];
    let s;
    if (!q || t >= q.t) { // paket terlambat: teruskan arah sebentar, lalu berhenti
      const n = q ?? p, e = Math.max(0, Math.min(250, t - n.t)) / 1000, v = n.v * e * (1 - e * 2);
      s = { x: n.x + Math.cos(n.a) * v, y: n.y + Math.sin(n.a) * v, a: n.a, v: t - n.t > 700 ? 0 : n.v, f: n.f };
    } else {
      const k = Math.max(0, Math.min(1, (t - p.t) / (q.t - p.t)));
      s = { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, a: lerpAngle(p.a, q.a, k), v: p.v + (q.v - p.v) * k, f: q.f };
    }
    const o = this.view;
    if (o && Math.hypot(o.x - s.x, o.y - s.y) < 400) { // koreksi lembut; lompatan besar (reconnect) langsung dipasang
      const k = 1 - Math.exp(-18 * dt);
      s = { ...s, x: o.x + (s.x - o.x) * k, y: o.y + (s.y - o.y) * k, a: lerpAngle(o.a, s.a, k) };
    }
    return (this.view = s);
  }
}
