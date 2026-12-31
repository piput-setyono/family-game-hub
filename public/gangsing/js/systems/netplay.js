// Tanding online 2 sampai 8 gangsing (murni). Tiap HP menghitung ronde yang sama. Masukan sendiri langsung dipakai; masukan pemain lain ditebak dulu
// (arah terakhirnya), lalu ronde dihitung ulang dari langkah terakhir yang pasti begitu kabarnya datang. Yang dikirim hanya masukan. Kursi komputer dihitung di dalam ronde.
import { RULE, Round, ULTRA, seatAt, stick } from "./battle.js";

/** LEAD: paling jauh mendahului kabar yang lain (langkah) · AHEAD: selisih jam yang masih dibiarkan · HOLD: paling lama tombol sendiri ditahan (langkah), supaya kabarnya sempat sampai dan kedua layar sama · V: versi kabar */
export const NET = { V: 2, LEAD: 45, AHEAD: 2, GAP: 45, BEAT: 200, HOLD: 6, CHECK: 30 };
const pack = (x, z, push, skill, ult) => ((x * 4 + 4) * 9 + (z * 4 + 4)) * 8 + (ult ? 4 : 0) + (push ? 2 : 0) + (skill ? 1 : 0), IDLE = pack(0, 0), LAST = RULE.TIME * RULE.HZ + 8 * ULTRA.HOLD + 200;
const open = (c) => ({ x: (Math.floor(c / 72) - 4) / 4, z: ((Math.floor(c / 8) % 9) - 4) / 4, push: (c & 2) > 0, skill: (c & 1) > 0, ult: (c & 4) > 0 }), good = (c) => Number.isInteger(c) && c >= 0 && c < 648, b36 = (n) => n.toString(36), num = (t) => parseInt(t, 36);

/** Sidik ringkas keadaan ronde: bila berbeda pada langkah yang sama, kedua HP memakai hitungan yang berbeda. */
export function sumOf(R) { let h = 7; for (const u of R.tops) for (const v of [u.x, u.z, u.spin]) h = (Math.imul(h, 31) + Math.round(v * 1e4)) | 0; return h >>> 0; }
export class NetRound {
  /** sides berurutan menurut kursi. mine = kursiku. Arena diputar supaya tiap pemain melihat dari sisinya sendiri; urutan tampil: aku, lalu kursi berikutnya. */
  constructor({ sides, seed, mine, id = 1, delay = 2 }) {
    const n = sides.length; this.id = id; this.mine = mine; this.count = n; [this.c, this.s] = seatAt(mine, n); this.base = new Round(sides, seed); this.live = this.base.clone(); this.n = 0; this.others = sides.map((q, i) => i).filter((i) => i !== mine && !sides[i].bot); this.teams = new Set(sides.map((q, i) => q.team ?? i)).size;
    const each = (v) => Object.fromEntries(this.others.map((j) => [j, typeof v === "function" ? v() : v])); this.far = each(-1); this.ack = each(-1); this.guess = each(() => []); this.input = sides.map(() => []); this.cut = {}; this.peer = {}; this.queue = []; this.slip = sides.map(() => ({ x: 0, z: 0 })); this.back = 0; this.used = this.shoves = this.ults = 0; this.delay = delay; this.end = 0; this.want = 0; this.lags = []; this.sums = {}; this.split = false; this.over = null; this.show();
  }
  /** Kursi menjadi nomor tampil: 0 = aku. */
  seat(i) { return (i - this.mine + this.count) % this.count; }
  real(k) { return (k + this.mine) % this.count; }
  team(t) { const own = this.base.tops[this.mine].team; return t === own ? 0 : this.teams === 2 ? 1 : this.seat(t); }
  /** Dari dunia ke layarku, dan sebaliknya. */
  view(x, z) { return [x * this.c + z * this.s, z * this.c - x * this.s]; }
  world(x, z) { return [x * this.c - z * this.s, z * this.c + x * this.s]; }
  get t() { return (this.over ? this.base : this.live).t; }
  get R() { return this.base.R; }
  get size() { return this.base.size; }
  get freeze() { return this.over ? 0 : this.live.freeze; }
  get ranks() { return this.base.ranks.map((i) => this.seat(i)); }
  /** Langkah terakhir yang masukannya sudah pasti dari semua pemain. */
  get sure() { let v = 1e9; for (const j of this.others) if (this.cut[j] === undefined) v = Math.min(v, this.far[j]); return v; }
  get waiting() { return !this.over && this.n - this.sure > NET.LEAD; }
  /** Kursi yang sedang ditunggu kabarnya. */
  get late() { return this.others.filter((j) => this.cut[j] === undefined && this.n - this.far[j] > NET.LEAD); }
  canPush(i) { return !this.over && this.live.canPush(this.real(i)); }
  canSkill(i) { return !this.over && this.live.canSkill(this.real(i)); }
  canUlt(i) { return !this.over && this.live.canUlt(this.real(i)); }
  foe(i) { const o = this.live.foe(this.real(i)); return o ? this.tops[this.seat(o.i)] : null; }
  gap(i = 0) { return this.live.gap(this.real(i)); }
  /** Gangsing menurut layar ini. */
  show() { const R = this.over ? this.base : this.live; this.tops = R.tops.map((q, k) => { const u = R.tops[this.real(k)], [x, z] = this.view(u.x, u.z), [vx, vz] = this.view(u.vx, u.vz); return { ...u, i: k, team: this.team(u.team), x, z, vx, vz }; }); }
  tell(ev) { const e = { ...ev }; for (const k of ["i", "a", "b", "to"]) if (ev[k] !== undefined) e[k] = this.seat(ev[k]); if (ev.x !== undefined) [e.x, e.z] = this.view(ev.x, ev.z); if (ev.win !== undefined) e.win = this.team(ev.win); this.queue.push(e); }
  /** Kode masukan kursi j pada langkah n: yang sudah pasti, atau tebakan. */
  theirs(j, n) { const a = this.input[j]; if (this.cut[j] !== undefined && n >= this.cut[j]) return IDLE; if (n <= this.far[j]) return a[n]; return (this.far[j] >= 0 ? a[this.far[j]] : IDLE) & ~7; }
  all(n, note = false) { const p = []; p[this.mine] = open(this.input[this.mine][n] ?? IDLE); for (const j of this.others) { const c = this.theirs(j, n); if (note) this.guess[j][n] = c; p[j] = open(c); } return p; }
  /** Satu langkah di HP ini. asks[0] = tombol dan analogku. Mengembalikan kejadian baru. */
  step(asks = []) {
    if (!this.over && !this.waiting) {
      const a = asks[0] ?? {}, [x, z] = stick(((v) => ({ x: v[0], z: v[1] }))(this.world(a.x ?? 0, a.z ?? 0))), n = this.n, press = (this.want |= (a.ult ? 4 : 0) + (a.push ? 2 : 0) + (a.skill ? 1 : 0)); if (n % 15 === 0) this.tune(); if (n + this.delay >= this.end) { const c = pack(x + 0, z + 0); for (const from = this.end; this.end <= n + this.delay; this.end++) this.input[this.mine][this.end] = c + (this.end === from ? press : 0); this.want = 0; } this.n++;
      for (const ev of this.live.step(this.all(n, true))) if (ev.k === "bentur" || ev.k === "pinggir") this.tell(ev); this.settle(); this.mineNow(); this.show();
    } return this.queue.splice(0);
  }
  /** Menyesuaikan lama tombol ditahan dengan jeda sinyal yang terukur, satu langkah tiap kali supaya tidak terasa. */
  tune() { if (this.lags.length < 3) return; const l = [...this.lags].sort((a, b) => a - b), need = Math.min(NET.HOLD, Math.round(((l[Math.floor(l.length * 0.7)] + 25) * RULE.HZ) / 1000)); if (need > this.delay) this.delay++; else if (need < this.delay - 1) this.delay--; }
  /** Tombolku diumumkan sekali, walau langkahnya dihitung ulang. */
  mineNow() { const u = this.live.tops[this.mine], i = this.mine, to = this.live.foe(i)?.i, fam = u.q.fam; if (u.shoves > this.shoves) { this.shoves = u.shoves; this.tell({ k: "dorong", i }); } if (u.used > this.used) { this.used = u.used; this.tell({ k: "jurus", i, to, fam }); } if (u.ults > this.ults) { this.ults = u.ults; this.tell({ k: "pamungkas", i, to, fam }); } }
  /** Memajukan ronde yang pasti sampai langkah terakhir yang masukannya lengkap. */
  settle() { const upto = Math.min(this.n - 1, this.sure); while (this.base.n <= upto && !this.base.over) { const news = this.base.step(this.all(this.base.n)); if (this.base.n % NET.CHECK === 0) this.sums[this.base.n] = sumOf(this.base); for (const ev of news) if (ev.k === "selesai" || ev.k === "gugur" || (ev.i !== this.mine && ["dorong", "jurus", "pamungkas"].includes(ev.k))) this.tell(ev); } if (this.base.over && !this.over) { const o = this.base.over; this.over = { ...o, win: this.team(o.win) }; } }
  /** Kabar untuk semua: waktu, langkah, yang sudah kuterima dari tiap kursi, dan masukan yang belum diakui semua. */
  message(now) { const at = Math.floor(this.base.n / NET.CHECK) * NET.CHECK, a = this.input[this.mine], out = [], from = this.others.filter((j) => this.cut[j] === undefined).reduce((m, j) => Math.min(m, this.ack[j]), this.end); let last = -1; for (let n = Math.max(0, from + 1); n < this.end; n++) if (a[n] !== last) { last = a[n]; out.push(`${b36(n)}:${b36(last)}`); } return `${b36(Math.floor(now))}.${b36(this.n)}.${Array.from({ length: this.count }, (_, j) => b36((this.far[j] ?? -1) + 1)).join("-")}.${out.join(",")}.${b36(this.end)}.${at ? `${b36(at)}-${b36(this.sums[at])}` : ""}`; }
  /** text = kabar dari kursi j. */
  receive(text, now, j = this.others[0]) {
    const q = String(text ?? "").split("."); if (q.length !== 6 || this.far[j] === undefined || this.cut[j] !== undefined) return false; const t = num(q[0]), n = num(q[1]), ack = num(q[2].split("-")[this.mine]), upto = num(q[4]) - 1; if (![t, n, ack, upto].every(Number.isInteger) || n < 0 || n > LAST || upto > LAST || upto < n - 1 || ack < 0) return false; this.ack[j] = Math.max(this.ack[j], Math.min(this.end - 1, ack - 1)); this.lag = Math.max(0, Math.min(3000, now - t)); this.peer[j] = { n, at: t }; if (upto > this.far[j]) { this.lags.push(this.lag); if (this.lags.length > 24) this.lags.shift(); } const [cn, cs] = q[5].split("-").map(num); if (cs !== undefined && this.sums[cn] !== undefined && this.sums[cn] !== cs) this.split = true;
    if (upto <= this.far[j]) return true; const runs = q[3] ? q[3].split(",").map((r) => r.split(":").map(num)) : []; if (!runs.length || runs.some(([k, c]) => !Number.isInteger(k) || !good(c)) || runs[0][0] > this.far[j] + 1) return false;
    const a = this.input[j]; let wrong = false; for (let i = this.far[j] + 1, r = 0; i <= upto; i++) { while (runs[r + 1] && runs[r + 1][0] <= i) r++; a[i] = runs[r][1]; if (i < this.n && this.guess[j][i] !== a[i]) wrong = true; } this.far[j] = upto; this.settle(); if (wrong || this.over) this.redo(); return true;
  }
  /** Pemain di kursi j sudah pergi: sejak langkah `at` gangsingnya berputar sendiri. Semua HP memakai langkah yang sama. */
  leave(j, at) { if (this.far[j] === undefined || this.cut[j] !== undefined) return; this.cut[j] = at; this.settle(); this.redo(); }
  redo() { const old = this.tops.map((u) => ({ x: u.x, z: u.z })); if (!this.over) { this.back = Math.max(this.back, this.n - this.base.n); this.live = this.base.clone(); while (this.live.n < this.n && !this.live.over) this.live.step(this.all(this.live.n, true)); this.mineNow(); } this.show(); this.tops.forEach((u, i) => { this.slip[i].x += old[i].x - u.x; this.slip[i].z += old[i].z - u.z; }); }
  /** Berapa langkah HP ini mendahului HP yang paling lambat; dipakai untuk menyamakan jam. */
  ahead(now) { let v = -1e9; for (const j of this.others) { const p = this.peer[j]; if (p && this.cut[j] === undefined) v = Math.max(v, this.n - (p.n + ((now - p.at) * RULE.HZ) / 1000)); } return v === -1e9 ? 0 : v; }
}
