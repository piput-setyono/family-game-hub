// Pengiriman posisi (adaptif) dan antrean klaim koin/checkpoint ke server.
const MIN = 80, IDLE = 600; // 80 ms = maks 12,5 kiriman per detik

export class StateSender {
  constructor(write, min = MIN) { this.write = write; this.min = min; this.last = 0; this.prev = null; this.pending = 0; this.rtt = 120; this.sent = 0; }
  tick(s, now) {
    // Jaringan lambat -> kirim lebih jarang; lebih dari 4 belum dibalas -> tahan dulu.
    const moved = !this.prev || Math.hypot(s.x - this.prev.x, s.y - this.prev.y) > 1.5 || Math.abs(s.a - this.prev.a) > 0.03 || s.f !== this.prev.f;
    const gap = moved ? Math.max(this.min, Math.min(this.min + 120, this.rtt * 0.45)) : IDLE;
    if (now - this.last < gap || this.pending > 4) return;
    this.last = now; this.prev = s; this.pending++; this.sent++;
    const done = () => { this.pending--; this.rtt += (performance.now() - t0 - this.rtt) * 0.15; }, t0 = performance.now();
    this.write({ x: Math.round(s.x * 10) / 10, y: Math.round(s.y * 10) / 10, a: Math.round(s.a * 1000) / 1000, v: Math.round(s.v), f: s.f }).then(done, done);
  }
}

export class EventQueue {
  constructor(send, onResult, { delay = 200, gap = 700 } = {}) { this.delay = delay; this.gap = gap; this.send = send; this.onResult = onResult; this.queue = []; this.busy = false; this.nextAt = 0; }
  add(ev) { this.queue.push(ev); if (this.queue.length === 1) this.nextAt = Math.max(this.nextAt, performance.now() + this.delay); }
  async tick(serverNow, force = false) {
    if (this.busy || !this.queue.length || (!force && performance.now() < this.nextAt)) return;
    this.queue = this.queue.filter((e) => serverNow - e.t < 7500); // terlalu tua: server pasti menolak
    const batch = this.queue.splice(0, 20);
    if (!batch.length) return;
    this.busy = true;
    try {
      this.onResult(batch, await this.send(batch));
    } catch (e) {
      const retry = !["functions/failed-precondition", "functions/not-found", "functions/invalid-argument", "functions/unauthenticated"].includes(e.code);
      if (retry) this.queue.unshift(...batch); else this.onResult(batch, { accepted: [], rejected: batch.map((b) => ({ id: b.k === "i" ? b.id : `cp${b.n}` })) });
    }
    this.busy = false;
    this.nextAt = performance.now() + this.gap; // <= 86 panggilan/menit, di bawah batas server 120
  }
}
