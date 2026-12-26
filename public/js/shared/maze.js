// Labirin prosedural yang deterministik dari seed: sama di semua HP dan di server.
import { mulberry32 } from "./track.js";

export const CELL = 3.2; // meter
export const MAZE = {
  WALK: 3.1, RUN: 4.9, BOOST: 1.35, MAX_SPEED: 6.9, RADIUS: 0.42, PICK: 1.15, REACH: 2.3, BAG: 3,
  COUNTDOWN_MS: 5000, GRACE_MS: 1500, DOOR_MS: 20000, IMMUNE_MS: 7000,
};
export const LEVEL = {
  easy:    { braid: 0.75, trap: 0.03, sight: 20, item: 0.17, doors: 2 },
  medium:  { braid: 0.5,  trap: 0.05, sight: 16, item: 0.15, doors: 4 },
  hard:    { braid: 0.32, trap: 0.08, sight: 12.5, item: 0.13, doors: 6 },
  extreme: { braid: 0.2,  trap: 0.11, sight: 9.5, item: 0.12, doors: 8 },
};
// weight = peluang muncul, ms = lama efek. "foe" mengenai pemain lain, "place" dipasang di lantai.
export const ITEMS = {
  crystal: { icon: "💎", name: "Kristal", color: 0x5fe0f2, info: "+10 poin" },
  chest:   { icon: "🎁", name: "Peti hadiah", color: 0xffc53d, info: "+50 poin" },
  key:     { icon: "🔑", name: "Kunci", color: 0xffd23f, weight: 0, use: "door", info: "Membuka pintu terkunci" },
  speed:   { icon: "⚡", name: "Lari kilat", color: 0xfff27a, weight: 5, ms: 8000, use: "self", info: "Lebih cepat 8 detik" },
  shield:  { icon: "🛡️", name: "Perisai", color: 0x4f8cff, weight: 4, ms: 30000, use: "self", info: "Menahan satu gangguan" },
  map:     { icon: "🗺️", name: "Peta", color: 0xffb08a, weight: 3, ms: 15000, use: "self", info: "Peta sekitar 15 detik" },
  compass: { icon: "🧭", name: "Kompas", color: 0xff6f5e, weight: 3, ms: 15000, use: "self", info: "Arah pintu keluar 15 detik" },
  vision:  { icon: "👁️", name: "Mata elang", color: 0xc9b2ff, weight: 3, ms: 15000, use: "self", info: "Pandangan jauh 15 detik" },
  reverse: { icon: "🌀", name: "Pusing", color: 0x8a5be0, weight: 2, ms: 4500, use: "foe", info: "Kontrol lawan terbalik" },
  slow:    { icon: "🕸️", name: "Jaring", color: 0xdfe7ff, weight: 3, ms: 6000, use: "foe", info: "Lawan melambat" },
  fog:     { icon: "🌫️", name: "Kabut", color: 0x9aa6d6, weight: 3, ms: 8000, use: "foe", info: "Pandangan lawan pendek" },
  decoy:   { icon: "🎭", name: "Tipuan", color: 0xff8fc0, weight: 2, ms: 12000, use: "foe", info: "Kompas palsu untuk lawan" },
  lock:    { icon: "🔒", name: "Gembok", color: 0x6f79ad, weight: 2, ms: 12000, use: "lock", info: "Mengunci pintu terdekat" },
  trap:    { icon: "🪤", name: "Jebakan", color: 0xff5d73, weight: 3, ms: 3000, use: "place", info: "Pasang di lantai" },
};
export const MAZE_SCORE = { crystal: 10, chest: 50, goal: 15, trap: -5, exit: [100, 80, 65, 50, 40, 30, 25, 20], race: [300, 220, 170, 130, 100, 80, 60, 50] };
export const GOALS = { crystals: "Kumpulkan 5 kristal", key: "Temukan kunci", secret: "Buka pintu rahasia", chest: "Temukan ruang hadiah", exit: "Capai pintu keluar" };

const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1]; // timur, selatan, barat, utara

export class Maze {
  constructor(seed, n, difficulty) {
    const rnd = mulberry32(seed), lv = LEVEL[difficulty];
    this.n = n; this.level = lv;
    this.open = Array.from({ length: n * n }, () => [false, false, false, false]);
    const int = (k) => Math.floor(rnd() * k);
    // 1) Pohon rentang acak: semua sel pasti terhubung
    const seen = new Set([0]), stack = [0];
    while (stack.length) {
      const c = stack.at(-1), dirs = [0, 1, 2, 3].filter((d) => { const q = this.next(c, d); return q >= 0 && !seen.has(q); });
      if (!dirs.length) { stack.pop(); continue; }
      const d = dirs[int(dirs.length)], q = this.next(c, d);
      this.carve(c, d); seen.add(q); stack.push(q);
    }
    // 2) Ruangan terbuka 2x2 supaya tidak semuanya lorong
    for (let i = 0; i < Math.floor(n / 4); i++) { const x = 1 + int(n - 3), y = 1 + int(n - 3), c = y * n + x; this.carve(c, 0); this.carve(c, 1); this.carve(c + n, 0); this.carve(c + 1, 1); }
    // 3) Jalan buntu sebagian ditembus: jalur alternatif
    for (let c = 0; c < n * n; c++) if (this.degree(c) === 1 && rnd() < lv.braid) { const d = [0, 1, 2, 3].filter((k) => this.next(c, k) >= 0 && !this.open[c][k]); if (d.length) this.carve(c, d[int(d.length)]); }

    this.start = 0; this.doors = {};
    const dist = this.distances(0);
    this.exit = dist.indexOf(Math.max(...dist));
    const used = new Set([this.start, this.exit]);
    const near = (c) => Math.min(Math.abs(c % n), n) + Math.floor(c / n) < 3;

    // 4) Ruang rahasia & ruang hadiah: selalu di jalan buntu, jadi tidak pernah menghalangi pintu keluar
    const wantRooms = n >= 13 ? 4 : 2;
    let dead = this.shuffle([...Array(n * n).keys()].filter((c) => this.degree(c) === 1 && !used.has(c) && !near(c)), rnd);
    if (dead.length < wantRooms) {
      // Buat jalan buntu baru: tutup sisi sebuah sel selama sisanya tetap terhubung
      for (const c of this.shuffle([...Array(n * n).keys()], rnd)) {
        if (dead.length >= wantRooms) break;
        if (used.has(c) || near(c) || dead.includes(c) || [0, 1, 2, 3].some((d) => dead.includes(this.next(c, d)))) continue;
        const keep = this.open[c].map((o, d) => (o ? d : -1)).filter((d) => d >= 0), stay = keep[int(keep.length)], cut = keep.filter((d) => d !== stay);
        cut.forEach((d) => this.carve(c, d, false));
        if (this.distances(0).some((v) => v === Infinity)) cut.forEach((d) => this.carve(c, d)); else dead.push(c);
      }
      this.exit = this.farthest(new Set(dead));
      dead = dead.filter((c) => c !== this.exit); used.add(this.exit);
    }
    this.chests = [];
    const secretRooms = [];
    dead.slice(0, wantRooms).forEach((c, i) => {
      const d = this.open[c].indexOf(true), type = i % 2 ? "secret" : "locked";
      this.addDoor(type, c, d); used.add(c);
      (type === "locked" ? this.chests : secretRooms).push(c);
    });
    // 5) Jalan pintas rahasia di antara dua lorong yang berjauhan
    const d0 = this.distances(0), cuts = [];
    for (let c = 0; c < n * n; c++) for (const d of [0, 1]) { const q = this.next(c, d); if (q >= 0 && !this.open[c][d] && !used.has(c) && !used.has(q) && Math.abs(d0[c] - d0[q]) >= Math.max(6, n / 2)) cuts.push([c, d]); }
    this.shuffle(cuts, rnd).slice(0, 1 + Math.floor(n / 9)).forEach(([c, d]) => { this.carve(c, d); this.addDoor("secret", c, d); });
    // 6) Pintu biasa di lorong
    const edges = []; for (let c = 0; c < n * n; c++) for (const d of [0, 1]) if (this.open[c][d] && !this.doorAt(c, d) && !near(c) && this.degree(c) === 2 && !used.has(c)) edges.push([c, d]);
    this.shuffle(edges, rnd).slice(0, lv.doors).forEach(([c, d]) => this.addDoor("door", c, d));

    // 7) Item
    this.items = {}; this.traps = {};
    const free = this.shuffle([...Array(n * n).keys()].filter((c) => !used.has(c) && !(near(c) && c % n + Math.floor(c / n) < 2)), rnd);
    let id = 0;
    const put = (c, kind) => { const j = () => (rnd() - 0.5) * CELL * 0.4, p = this.center(c); this.items[`m${id++}`] = { cell: c, kind, x: p.x + j(), z: p.z + j() }; };
    this.chests.forEach((c) => { const p = this.center(c); this.items[`m${id++}`] = { cell: c, kind: "chest", x: p.x, z: p.z }; });
    secretRooms.forEach((c) => { put(c, "crystal"); put(c, "crystal"); put(c, "crystal"); });
    const count = (k) => Math.max(1, Math.round(n * n * k));
    for (let i = 0; i <= this.chests.length && free.length; i++) put(free.pop(), "key");
    const pool = Object.entries(ITEMS).flatMap(([k, v]) => Array(v.weight ?? 0).fill(k));
    for (let i = count(lv.item); i > 0 && free.length; i--) put(free.pop(), pool[int(pool.length)]);
    for (let i = count(lv.trap), t = 0; i > 0 && free.length > 4; i--) { const c = free.pop(), p = this.center(c), a = rnd() * 6.28; this.traps[`t${t++}`] = { cell: c, x: p.x + Math.cos(a) * 0.62, z: p.z + Math.sin(a) * 0.62 }; }
    for (let i = count(0.24); i > 0 && free.length; i--) put(free.pop(), "crystal");
  }
  next(c, d) { const n = this.n, x = (c % n) + DX[d], y = Math.floor(c / n) + DY[d]; return x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x; }
  carve(c, d, on = true) { const q = this.next(c, d); if (q < 0) return; this.open[c][d] = on; this.open[q][(d + 2) % 4] = on; }
  degree(c) { return this.open[c].filter(Boolean).length; }
  shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  center(c) { return { x: ((c % this.n) + 0.5) * CELL, z: (Math.floor(c / this.n) + 0.5) * CELL }; }
  cellAt(x, z) { const k = (v) => Math.max(0, Math.min(this.n - 1, Math.floor(v / CELL))); return k(z) * this.n + k(x); }
  addDoor(type, c, d) { // simpan selalu dari sisi barat/utara
    if (d > 1) { c = this.next(c, d); d -= 2; }
    const id = `d${Object.keys(this.doors).length}`, p = this.center(c);
    this.doors[id] = { id, type, cell: c, dir: d, x: p.x + (d === 0 ? CELL / 2 : 0), z: p.z + (d === 1 ? CELL / 2 : 0) };
  }
  doorAt(c, d) { if (d > 1) { c = this.next(c, d); d -= 2; } return Object.values(this.doors).find((o) => o.cell === c && o.dir === d) ?? null; }
  /** Jarak (jumlah sel) dari satu sel. pass(door) menentukan pintu mana yang boleh dilewati. */
  distances(from, pass = () => true) {
    const out = Array(this.n * this.n).fill(Infinity), q = [from]; out[from] = 0;
    for (let i = 0; i < q.length; i++) for (let d = 0; d < 4; d++) {
      const c = q[i]; if (!this.open[c][d]) continue;
      const t = this.next(c, d); if (out[t] !== Infinity) continue;
      const door = this.doors && this.doorAt(c, d); if (door && !pass(door)) continue;
      out[t] = out[c] + 1; q.push(t);
    }
    return out;
  }
  farthest(skip) { const d = this.distances(0); let best = 0; d.forEach((v, c) => { if (!skip.has(c) && v !== Infinity && v > d[best]) best = c; }); return best; }
  spawn(slot) {
    const p = this.center(0), a = (slot / 8) * Math.PI * 2, d = this.open[0][0] ? 0 : Math.PI / 2;
    return { x: p.x + Math.cos(a) * 0.75, z: p.z + Math.sin(a) * 0.75, a: d };
  }
  get exitPoint() { return this.center(this.exit); }
}

/** Status pintu dari data live. */
export function doorOpen(door, st, now) {
  if (st?.lock > now) return false;
  return door.type === "door" ? (st?.until ?? 0) > now : !!st?.open;
}
