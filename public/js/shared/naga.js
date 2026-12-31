// Selamatkan Naga Kecil: tiga peran, tiga misi, satu jam tim. Aturannya murni supaya mudah diuji.
import { mulberry32 } from "./track.js";

export const ROLES = {
  kecil:  { name: "Pengetuk",   age: "paling mudah", icon: "🐣", job: "mengetuk" },
  tengah: { name: "Penjelajah", age: "sedang", icon: "🦊", job: "memilih" },
  besar:  { name: "Pemandu",    age: "menantang", icon: "🦉", job: "memberi petunjuk" },
};
export const ROLE_IDS = Object.keys(ROLES);
export const NAGA_LEVEL = {
  mudah:  { planks: 4, pieces: 4, meals: 2, max: 3, gates: 5, math: "gambar", par: 110000 },
  sedang: { planks: 5, pieces: 5, meals: 3, max: 5, gates: 6, math: "tambah", par: 160000 },
  sulit:  { planks: 7, pieces: 6, meals: 3, max: 8, gates: 9, math: "kali", par: 210000 },
  ahli:   { planks: 9, pieces: 6, meals: 4, max: 9, gates: 12, math: "campur", par: 280000 },
};
export const PIECES = {
  bintang: { name: "Bintang merah", color: "#ff6f5e" }, matahari: { name: "Matahari kuning", color: "#ffd23f" }, daun: { name: "Daun hijau", color: "#3ecf7a" },
  tetes: { name: "Tetes biru", color: "#4f9cff" }, bulan: { name: "Bulan ungu", color: "#a583f2" }, hati: { name: "Hati merah muda", color: "#ff8fc0" },
};
export const FRUITS = { apel: "apel", pisang: "pisang", anggur: "anggur" };
export const LANES = ["Kiri", "Tengah", "Kanan"];
export const MISSION_NAMES = ["Bangun jembatan", "Beri makan naga", "Terbang pulang"];
export const NAGA = { STORY_MS: 9000, CHEER_MS: 5000, INTRO_MS: 5000, END_MS: 7000, PENALTY_MS: 3000, PRESS_MS: 3500, HITS: 3, PUMP: 5 };

function write(n, math, rnd) {
  if (math === "gambar") return null; // ditampilkan sebagai gambar buah
  if (math === "kali") for (const a of [2, 3]) if (n >= 4 && n % a === 0) return `${a} × ${n / a}`;
  if (math === "campur") { const k = Math.floor(rnd() * 4), a = 2 + Math.floor(rnd() * 5); if (k === 0) return `${n * a} : ${a}`; if (k === 1) return `${n + a * 7} − ${a * 7}`; if (k === 2) { const m = [2, 3, 4].filter((q) => n % q === 0).at(-1); if (m && n > m) return `${m} × ${n / m}`; } return `${n + a} − ${a}`; }
  if (n < 2) return `${n}`;
  const a = 1 + Math.floor(rnd() * (n - 1)); return `${a} + ${n - a}`;
}
/** Isi ketiga misi dari seed: sama di semua HP. */
export function nagaPlan(seed, level) {
  const rnd = mulberry32(seed), lv = NAGA_LEVEL[level], ids = Object.keys(PIECES).slice(0, lv.pieces), int = (n) => Math.floor(rnd() * n);
  const bridge = []; while (bridge.length < lv.planks) { const p = ids[int(ids.length)]; if (p !== bridge.at(-1)) bridge.push(p); }
  const meals = Array.from({ length: lv.meals }, () => {
    const kinds = Object.keys(FRUITS); kinds.splice(int(3), 1);
    return kinds.map((fruit) => { const n = 1 + int(lv.max); return { fruit, n, text: write(n, lv.math, rnd) }; });
  });
  const sky = []; while (sky.length < lv.gates) sky.push(int(3));
  return { pieces: ids, bridge, meals, sky };
}

/** Peran awal: pilihan anak dihormati; yang belum memilih mengisi peran yang masih kosong. */
export function assignRoles(players) {
  const out = {}; for (const p of players) if (ROLES[p.role]) out[p.id] = p.role;
  for (const p of players) if (!out[p.id]) { const n = (r) => Object.values(out).filter((x) => x === r).length; out[p.id] = ["tengah", "besar", "kecil"].sort((a, b) => n(a) - n(b))[0]; }
  return out;
}
const COVER = { kecil: ["tengah", "besar"], tengah: ["besar", "kecil"], besar: ["tengah", "kecil"] };
/** Peran yang sedang dipegang tiap pemain online; peran kosong dirangkap pemain lain. */
export function activeRoles(roles, online) {
  const ids = Object.keys(roles ?? {}).filter((id) => online.includes(id)).sort(), out = Object.fromEntries(ids.map((id) => [id, [roles[id]]]));
  if (!ids.length) return out;
  for (const r of ROLE_IDS) if (!ids.some((id) => roles[id] === r)) {
    const from = COVER[r].flatMap((c) => ids.filter((id) => roles[id] === c)).sort((a, b) => out[a].length - out[b].length)[0] ?? ids[0];
    out[from].push(r);
  }
  return out;
}
export const holders = (act, role) => Object.keys(act).filter((id) => act[id].includes(role)).sort();
/** Bila satu peran dipegang beberapa anak, kartunya dibagi supaya mereka juga saling membantu. */
export const mine = (count, ids, uid) => Array.from({ length: count }, (_, i) => ids.length < 2 || i % ids.length === ids.indexOf(uid));

export const startNaga = (roles, seed, options, now) => ({ seed, level: options.level, clock: options.clock, roles, m: 1, i: 0, startAt: now + NAGA.STORY_MS, pen: 0, fx: { n: 0, type: "start" } });

/** Terapkan satu aksi. Mengembalikan true bila ada perubahan. `g` diubah langsung. */
export function applyNaga(g, uid, a, { now, online, plan }) {
  if (!g || g.doneAt || now < g.startAt) return false;
  const kids = Math.max(1, holders(activeRoles(g.roles, online), "kecil").length), n = Math.max(1, Math.min(8, Math.round(a.n) || 1));
  const fx = (type, v = null) => { g.fx = { n: (g.fx?.n ?? 0) + 1, type, v, by: uid }; return true; };
  const wrong = (v) => { g.pen = (g.pen ?? 0) + NAGA.PENALTY_MS; return fx("salah", v); };
  const complete = () => {
    (g.splits ??= {})[`m${g.m}`] = Math.round((now - g.startAt + (g.pen ?? 0)) / 100) * 100; g.cheerAt = now;
    if (g.m === 3) g.doneAt = now; else { g.m++; g.startAt = now + NAGA.CHEER_MS + NAGA.INTRO_MS; }
    Object.assign(g, { i: 0, pen: 0, hits: null, bowl: null, feed: null, pump: g.m === 3 && !g.doneAt ? Math.min(12, NAGA.PUMP * kids) : null, press: null, land: null });
    return fx("selesai");
  };
  if (g.m === 1) {
    if (a.k === "piece" && !g.hits) { if (a.id !== plan.bridge[g.i]) return wrong(a.id); g.hits = Math.min(9, NAGA.HITS * kids); return fx("papan", a.id); }
    if (a.k === "tap" && g.hits) { g.hits = Math.max(0, g.hits - n); if (g.hits) return fx("palu"); g.i++; return g.i >= plan.bridge.length ? complete() : fx("kokoh"); }
  } else if (g.m === 2) {
    const meal = plan.meals[g.i], bowl = (g.bowl ??= {});
    if (a.k === "fruit" && !g.feed && Object.hasOwn(FRUITS, a.f)) { const v = Math.max(0, Math.min(9, (bowl[a.f] ?? 0) + (a.d < 0 ? -1 : 1))); if (v === (bowl[a.f] ?? 0)) return false; bowl[a.f] = v; return fx("buah", a.f); }
    if (a.k === "serve" && !g.feed) {
      if (!Object.values(bowl).some((v) => v)) return false;
      if (Object.keys(FRUITS).some((f) => (bowl[f] ?? 0) !== (meal.find((x) => x.fruit === f)?.n ?? 0))) return wrong("mangkuk");
      g.feed = meal.reduce((s, x) => s + x.n, 0); return fx("saji");
    }
    if (a.k === "tap" && g.feed) { g.feed = Math.max(0, g.feed - n); if (g.feed) return fx("suap"); g.i++; g.bowl = null; return g.i >= plan.meals.length ? complete() : fx("kenyang"); }
  } else if (g.m === 3) {
    if (a.k === "tap" && g.pump) { g.pump = Math.max(0, g.pump - n); return fx(g.pump ? "pompa" : "terbang"); }
    if (a.k === "lane" && !g.pump && !g.land) {
      if (a.v !== plan.sky[g.i]) return wrong(a.v);
      g.lane = a.v; g.i++; if (g.i >= plan.sky.length) g.land = true; else if (g.i % 2 === 0) g.pump = Math.min(12, NAGA.PUMP * kids);
      return fx("maju", a.v);
    }
    if (a.k === "land" && g.land) { (g.press ??= {})[uid] = now; const team = Object.keys(g.roles).filter((id) => online.includes(id)); return team.every((id) => now - (g.press[id] ?? 0) <= NAGA.PRESS_MS) ? complete() : fx("tekan"); }
  }
  return false;
}
export const totalMs = (g) => Object.values(g.splits ?? {}).reduce((s, v) => s + v, 0);
/** Waktu misi berjalan; berhenti selama cerita dan sorak. */
export const missionMs = (g, now) => (g.doneAt ? 0 : Math.max(0, now - g.startAt) + (now >= g.startAt ? g.pen ?? 0 : 0));
export const stars = (ms, level) => (ms <= NAGA_LEVEL[level].par ? 3 : ms <= NAGA_LEVEL[level].par * 1.7 ? 2 : 1);
export const clockText = (ms, tenth) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}${tenth ? `,${Math.floor((ms % 1000) / 100)}` : ""}`; };
