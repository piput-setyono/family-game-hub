// Duel online (murni). Tiap HP menghitung ronde yang sama. Masukan sendiri langsung dipakai; masukan lawan ditebak dulu
// (arah terakhirnya), lalu ronde dihitung ulang dari langkah terakhir yang pasti begitu kabarnya datang. Yang dikirim hanya masukan.
import { RULE, Round, stick } from "./battle.js";

/** LEAD: paling jauh mendahului kabar lawan (langkah) · AHEAD: selisih jam yang masih dibiarkan */
export const NET = { LEAD: 45, AHEAD: 3, GAP: 70, BEAT: 200 };
const pack = (x, z, push, skill) => ((x * 4 + 4) * 9 + (z * 4 + 4)) * 4 + (push ? 2 : 0) + (skill ? 1 : 0), IDLE = pack(0, 0, 0, 0);
const open = (c) => ({ x: (Math.floor(c / 36) - 4) / 4, z: ((Math.floor(c / 4) % 9) - 4) / 4, push: (c & 2) > 0, skill: (c & 1) > 0 }), good = (c) => Number.isInteger(c) && c >= 0 && c < 324, b36 = (n) => n.toString(36), num = (t) => parseInt(t, 36);

export class NetRound {
  /** sides berurutan: penantang lebih dulu. mine = letakku (0 atau 1). Bagi pemain kedua, arena diputar setengah lingkaran supaya ia juga melihat dari sisinya sendiri. */
  constructor({ sides, seed, mine, id = 1 }) { this.id = id; this.mine = mine; this.turn = mine ? -1 : 1; this.base = new Round(sides, seed); this.live = this.base.clone(); this.n = 0; this.far = -1; this.ack = -1; this.input = [[], []]; this.guess = []; this.queue = []; this.slip = [{ x: 0, z: 0 }, { x: 0, z: 0 }]; this.back = 0; this.used = this.shoves = 0; this.over = null; this.show(); }
  get t() { return (this.over ? this.base : this.live).t; }
  get waiting() { return !this.over && this.n - this.far > NET.LEAD; }
  canPush(i) { return !this.over && this.live.canPush(i ? 1 - this.mine : this.mine); }
  canSkill(i) { return !this.over && this.live.canSkill(i ? 1 - this.mine : this.mine); }
  gap() { return this.live.gap(); }
  /** Gangsing menurut layar ini: [saya, lawan]. */
  show() { const s = this.turn, R = this.over ? this.base : this.live; this.tops = [this.mine, 1 - this.mine].map((k, i) => { const u = R.tops[k]; return s === 1 ? { ...u, i } : { ...u, i, x: -u.x, z: -u.z, vx: -u.vx, vz: -u.vz }; }); }
  tell(ev) { const s = this.turn, seat = (i) => (i === this.mine ? 0 : 1), e = { ...ev }; if (ev.i !== undefined) e.i = seat(ev.i); if (ev.x !== undefined) { e.x = ev.x * s; e.z = ev.z * s; } if (ev.k === "bentur" && this.mine) { e.lost = [...ev.lost].reverse(); e.jurus = [...ev.jurus].reverse(); e.by = 1 - ev.by; } if (ev.win !== undefined) e.win = seat(ev.win); this.queue.push(e); }
  /** Kode masukan lawan pada langkah n: yang sudah pasti, atau tebakan. */
  theirs(n) { const a = this.input[1 - this.mine]; if (n <= this.far) return a[n]; const last = this.far >= 0 ? a[this.far] : IDLE; return last & ~3; }
  both(n, foe = this.theirs(n)) { const p = [null, null]; p[this.mine] = open(this.input[this.mine][n]); p[1 - this.mine] = open(foe); return p; }
  /** Satu langkah di HP ini. asks[0] = tombol dan analogku. Mengembalikan kejadian baru. */
  step(asks = []) {
    if (!this.over && !this.waiting) {
      const a = asks[0] ?? {}, s = this.turn, [x, z] = stick(a), n = this.n; this.input[this.mine][n] = pack(x * s + 0, z * s + 0, a.push, a.skill); const foe = this.theirs(n); this.guess[n] = foe; this.n++;
      for (const ev of this.live.step(this.both(n, foe))) if (ev.k === "bentur" || ev.k === "pinggir") this.tell(ev); this.settle(); this.mineNow(); this.show();
    } return this.queue.splice(0);
  }
  /** Tombolku diumumkan sekali, walau langkahnya dihitung ulang. */
  mineNow() { const u = this.live.tops[this.mine]; if (u.shoves > this.shoves) { this.shoves = u.shoves; this.tell({ k: "dorong", i: this.mine }); } if (u.used > this.used) { this.used = u.used; this.tell({ k: "jurus", i: this.mine, fam: u.q.fam }); } }
  /** Memajukan ronde yang pasti sampai langkah terakhir yang masukannya lengkap. */
  settle() { const upto = Math.min(this.n - 1, this.far); while (this.base.n <= upto && !this.base.over) for (const ev of this.base.step(this.both(this.base.n))) if (ev.k === "selesai" || (ev.i === 1 - this.mine && (ev.k === "dorong" || ev.k === "jurus"))) this.tell(ev); if (this.base.over && !this.over) { const o = this.base.over; this.over = { ...o, win: o.win === this.mine ? 0 : 1 }; } }
  /** Kabar untuk lawan: semua masukan yang belum ia akui. */
  message(now) { const a = this.input[this.mine], out = []; let last = -1; for (let n = this.ack + 1; n < this.n; n++) if (a[n] !== last) { last = a[n]; out.push(`${b36(n)}:${b36(last)}`); } return `${b36(Math.floor(now))}.${b36(this.n)}.${b36(this.far + 1)}.${out.join(",")}`; }
  receive(text, now) {
    const q = String(text ?? "").split("."); if (q.length !== 4) return false; const [t, n, ack] = q.slice(0, 3).map(num), upto = n - 1; if (![t, n, ack].every(Number.isInteger) || n < 0 || n > RULE.TIME * RULE.HZ + 200 || ack < 0) return false; this.ack = Math.max(this.ack, Math.min(this.n - 1, ack - 1)); this.lag = Math.max(0, Math.min(3000, now - t)); this.peer = { n, at: t };
    if (upto <= this.far) return true; const runs = q[3] ? q[3].split(",").map((r) => r.split(":").map(num)) : []; if (!runs.length || runs.some(([k, c]) => !Number.isInteger(k) || !good(c)) || runs[0][0] > this.far + 1) return false;
    const a = this.input[1 - this.mine]; let wrong = false; for (let i = this.far + 1, r = 0; i <= upto; i++) { while (runs[r + 1] && runs[r + 1][0] <= i) r++; a[i] = runs[r][1]; if (i < this.n && this.guess[i] !== a[i]) wrong = true; } this.far = upto; this.settle();
    if (wrong || this.over) { const old = this.tops.map((u) => ({ x: u.x, z: u.z })); if (!this.over) { this.back = Math.max(this.back, this.n - this.base.n); this.live = this.base.clone(); while (this.live.n < this.n && !this.live.over) { const k = this.live.n; this.guess[k] = this.theirs(k); this.live.step(this.both(k, this.guess[k])); } this.mineNow(); } this.show(); this.tops.forEach((u, i) => { this.slip[i].x += old[i].x - u.x; this.slip[i].z += old[i].z - u.z; }); } return true;
  }
  /** Berapa langkah HP ini mendahului HP lawan; dipakai untuk menyamakan jam kedua HP. */
  ahead(now) { return this.peer ? this.n - (this.peer.n + ((now - this.peer.at) * RULE.HZ) / 1000) : 0; }
}
