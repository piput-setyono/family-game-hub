// Kemajuan pemain (murni): Koin, Kristal Roh, harga, level 1-10, evolusi Bilah, hadiah, dan misi harian.
import { BLADES, FREE, SLOTS, SLOT_IDS } from "../data/parts.js";
import { rng } from "./battle.js";

export const TOP_LEVEL = 10, PRICE = { blade: 300, soul: 0, core: 200, foot: 200, launcher: 250 };
export const EVOS = [
  { name: "Dasar", level: 1, gem: 0, more: 0 }, { name: "Tangguh", level: 4, gem: 5, more: 0.007 }, { name: "Hebat", level: 7, gem: 15, more: 0.013 }, { name: "Legenda", level: 10, gem: 30, more: 0.02 },
];
/** Hadiah pertandingan. Lawan yang lebih pintar memberi sedikit lebih banyak. */
export const PAY = { win: { mudah: 30, sedang: 35, sulit: 40, ahli: 50 }, lose: 12, gem: 1, duel: 15, duels: 5, mission: 40, missionGem: 1 };
/** Turnamen: tiga babak melawan komputer; piala berikutnya terbuka setelah juara di piala sebelumnya. */
export const CUPS = {
  perunggu: { name: "Piala Perunggu", icon: "🥉", levels: ["mudah", "mudah", "sedang"], coin: 80, gem: 2 }, perak: { name: "Piala Perak", icon: "🥈", levels: ["sedang", "sedang", "sulit"], coin: 150, gem: 4, need: "perunggu" }, emas: { name: "Piala Emas", icon: "🥇", levels: ["sulit", "sulit", "ahli"], coin: 250, gem: 8, need: "perak" },
};
export const cupOpen = (s, c) => !CUPS[c].need || s.cup[CUPS[c].need] > 0;
export const bestCup = (s) => Object.keys(CUPS).findLast((c) => s.cup[c] > 0) ?? null;
export function payCup(s, c) { const C = CUPS[c]; return { save: { ...s, tour: null, coin: s.coin + C.coin, gem: s.gem + C.gem, cup: { ...s.cup, [c]: s.cup[c] + 1 } }, coin: C.coin, gem: C.gem }; }
export const levelCost = (lv) => 20 * lv;
const int = (v, max) => (Number.isInteger(v) && v > 0 ? Math.min(v, max) : 0);

/** Simpanan bersih: own = { slot: { id: level } }, evo = { bilah: 0..3 }. Komponen Tahap 1 selalu dimiliki. */
export function cleanGrowth(raw) {
  const own = {}; for (const k of SLOT_IDS) { own[k] = Object.fromEntries(FREE[k].map((id) => [id, 1])); for (const id of Object.keys(SLOTS[k].list)) { const lv = int(raw?.own?.[k]?.[id], TOP_LEVEL); if (lv) own[k][id] = lv; } }
  const evo = {}; for (const id of Object.keys(own.blade)) { const e = int(raw?.evo?.[id], 3); if (e) evo[id] = Math.min(e, EVOS.findLastIndex((q) => q.level <= own.blade[id])); if (!evo[id]) delete evo[id]; }
  const cup = {}; for (const k of Object.keys(CUPS)) cup[k] = int(raw?.cup?.[k], 9999); const t = raw?.tour, tour = t && Object.hasOwn(CUPS, t.c) && Number.isInteger(t.s) && [0, 1, 2].includes(t.r) ? { c: t.c, s: t.s, r: t.r } : null; return { cup, tour, coin: int(raw?.coin, 999999), gem: int(raw?.gem, 99999), own, evo, day: cleanDay(raw?.day) };
}
export const has = (s, slot, id) => Object.hasOwn(s.own[slot], id), levelOf = (s, slot, id) => (has(s, slot, id) ? s.own[slot][id] : 0), evoOf = (s, id) => (Object.hasOwn(s.evo, id) ? s.evo[id] : 0);
const up = (s, slot, id, lv) => ({ ...s.own, [slot]: { ...s.own[slot], [id]: lv } });
/** Tiap aksi mengembalikan simpanan baru, atau null bila belum boleh. */
export function buy(s, slot, id) { const c = PRICE[slot]; return !SLOTS[slot] || !Object.hasOwn(SLOTS[slot].list, id) || has(s, slot, id) || s.coin < c ? null : { ...s, coin: s.coin - c, own: up(s, slot, id, 1) }; }
export function train(s, slot, id) { const lv = levelOf(s, slot, id), c = levelCost(lv); return !lv || lv >= TOP_LEVEL || s.coin < c ? null : { ...s, coin: s.coin - c, own: up(s, slot, id, lv + 1) }; }
export const nextEvo = (s, id) => EVOS[evoOf(s, id) + 1] ?? null;
export function evolve(s, id) { const n = nextEvo(s, id); return !has(s, "blade", id) || !n || levelOf(s, "blade", id) < n.level || s.gem < n.gem ? null : { ...s, gem: s.gem - n.gem, evo: { ...s.evo, [id]: evoOf(s, id) + 1 } }; }
/** Tambahan kekuatan 0..0,05: level semua komponen sampai 3%, evolusi Bilah sampai 2%. Tidak dipakai saat melawan pemain lain. */
export function bonus(s, kit) { return (0.03 * SLOT_IDS.reduce((n, k) => n + Math.max(0, levelOf(s, k, kit[k]) - 1), 0)) / (SLOT_IDS.length * (TOP_LEVEL - 1)) + EVOS[evoOf(s, kit.blade)].more; }
/** Bagian koleksi yang dimiliki: [punya, semua]. */
export const owned = (s) => SLOT_IDS.reduce(([a, b], k) => [a + Object.keys(s.own[k]).length, b + Object.keys(SLOTS[k].list).length], [0, 0]);

// ---- Misi harian ----
/** kind: angka yang dihitung dari pertandingan. */
export const MISSIONS = {
  menang2: { text: "Menang 2 pertandingan", kind: "menang", need: 2 }, main3: { text: "Selesaikan 3 pertandingan", kind: "main", need: 3 }, dorong10: { text: "Tekan Dorong 10 kali", kind: "dorong", need: 10 }, jurus4: { text: "Pakai Jurus 4 kali", kind: "jurus", need: 4 },
  tepat3: { text: "Lepas gangsing dengan Sempurna 3 kali", kind: "tepat", need: 3 }, ronde5: { text: "Menangkan 5 ronde", kind: "ronde", need: 5 }, lempar1: { text: "Lempar lawan keluar arena", kind: "lempar", need: 1 }, ganti2: { text: "Bertanding dengan 2 Bilah berbeda", kind: "bilah", need: 2 }, level1: { text: "Naikkan level 1 komponen", kind: "level", need: 1 }, pamungkas2: { text: "Pakai Jurus Pamungkas 2 kali", kind: "pamungkas", need: 2 }, ramai1: { text: "Main 2 lawan 2 atau ramai-ramai", kind: "ramai", need: 1 },
};
export const dayKey = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
/** Tiga misi berbeda untuk satu tanggal; sama di semua HP. */
export function missionsOf(day) { const r = rng(day * 31 + 7), ids = Object.keys(MISSIONS), out = []; r(); while (out.length < 3) { const id = ids[Math.floor(r() * ids.length)]; if (!out.includes(id)) out.push(id); } return out; }
function cleanDay(raw) { const n = {}; for (const { kind } of Object.values(MISSIONS)) n[kind] = int(raw?.n?.[kind], 999); return { k: int(raw?.k, 99999999), n, used: Array.isArray(raw?.used) ? raw.used.filter((b) => Object.hasOwn(BLADES, b)).slice(0, 9) : [], done: Array.isArray(raw?.done) ? [...new Set(raw.done.filter((m) => Object.hasOwn(MISSIONS, m)))].slice(0, 3) : [], duels: int(raw?.duels, 999) }; }
/** Hari baru memulai hitungan dari nol. Jam HP yang dimundurkan tidak memberi misi lagi. */
export function today(s, key = dayKey()) { return key > s.day.k ? { ...s, day: { ...cleanDay(null), k: key } } : s; }
/** Mencatat kejadian lalu membayar misi yang baru selesai. Mengembalikan { save, done: [misi] }. */
export function track(s0, add, key) {
  let s = today(s0, key); const n = { ...s.day.n }; let used = s.day.used; for (const [k, v] of Object.entries(add)) if (k === "pakai") { if (!used.includes(v)) used = [...used, v].slice(-9); n.bilah = used.length; } else if (Object.hasOwn(n, k)) n[k] = Math.min(999, n[k] + v);
  const done = missionsOf(s.day.k).filter((id) => !s.day.done.includes(id) && n[MISSIONS[id].kind] >= MISSIONS[id].need); s = { ...s, coin: s.coin + done.length * PAY.mission, gem: s.gem + done.length * PAY.missionGem, day: { ...s.day, n, used, done: [...s.day.done, ...done] } }; return { save: s, done };
}
/** Hadiah melawan komputer. */
export function payBot(s, level, win) { const coin = win ? PAY.win[level] ?? 30 : PAY.lose, gem = win ? PAY.gem : 0; return { save: { ...s, coin: s.coin + coin, gem: s.gem + gem }, coin, gem }; }
/** Hadiah melawan pemain lain: menang atau kalah sama, lima kali sehari. */
export function payDuel(s0, key) { const s = today(s0, key), ok = s.day.duels < PAY.duels, coin = ok ? PAY.duel : 0; return { save: { ...s, coin: s.coin + coin, day: { ...s.day, duels: s.day.duels + 1 } }, coin, gem: 0 }; }
/** Menyatukan dua simpanan akun yang sama: tidak ada komponen, level, atau evolusi yang hilang; dompet memakai yang terbaru. */
export function merge(a, b) {
  const own = {}, evo = { ...a.evo }; for (const k of SLOT_IDS) { own[k] = { ...a.own[k] }; for (const [id, lv] of Object.entries(b.own[k])) own[k][id] = Math.max(own[k][id] ?? 0, lv); } for (const [id, e] of Object.entries(b.evo)) evo[id] = Math.max(evo[id] ?? 0, e);
  const last = (b.at ?? 0) > (a.at ?? 0) ? b : a, max = (x, y) => Object.fromEntries(Object.keys(x).map((k) => [k, Math.max(x[k], y[k] ?? 0)])); return { ...last, own, evo, cup: max(a.cup, b.cup), win: max(a.win, b.win), lose: Math.max(a.lose, b.lose), duel: max(a.duel, b.duel), seen: a.seen || b.seen };
}
