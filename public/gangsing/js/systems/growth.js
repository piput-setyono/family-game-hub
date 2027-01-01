// Kemajuan pemain (murni): Koin, Kristal Roh, harga, level 1-10, tampilan Bilah, evolusi Roh, hadiah, dan misi harian.
import { BLADES, FREE, SLOTS, SLOT_IDS } from "../data/parts.js";
import { cleanHias } from "../data/hias.js";
import { rng } from "./battle.js";

export const TOP_LEVEL = 10, PRICE = { blade: 300, soul: 0, core: 200, foot: 200, launcher: 250 };
/** Empat tingkat. Tampilan Bilah naik sendiri pada level ini; evolusi Roh juga memerlukan Kristal Roh. */
export const EVOS = [
  { name: "Dasar", level: 1, gem: 0 }, { name: "Tangguh", level: 4, gem: 5 }, { name: "Hebat", level: 7, gem: 15 }, { name: "Legenda", level: 10, gem: 30 },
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
/** Hitungan seumur hidup untuk pencapaian. */
export const TOTALS = ["tepat", "lempar", "pamungkas"];
export const levelCost = (lv) => 20 * lv;
const int = (v, max) => (Number.isInteger(v) && v > 0 ? Math.min(v, max) : 0);

/** Tingkat tampilan untuk satu level. */
export const formAt = (lv) => EVOS.findLastIndex((q) => q.level <= lv);
/** Simpanan bersih: own = { slot: { id: level } }, evo = { roh: 0..3 }. Evolusi Bilah versi lama dikembalikan Kristalnya; tampilannya kini mengikuti level. Komponen Tahap 1 selalu dimiliki. */
export function cleanGrowth(raw) {
  const own = {}; for (const k of SLOT_IDS) { own[k] = Object.fromEntries(FREE[k].map((id) => [id, 1])); for (const id of Object.keys(SLOTS[k].list)) { const lv = int(raw?.own?.[k]?.[id], TOP_LEVEL); if (lv) own[k][id] = lv; } }
  const evo = {}; for (const id of Object.keys(own.soul)) { const e = Math.min(int(raw?.evo?.[id], 3), formAt(own.soul[id])); if (e) evo[id] = e; }
  let back = 0; for (const id of Object.keys(own.blade)) { const e = Math.min(int(raw?.evo?.[id], 3), formAt(own.blade[id])); for (let i = 1; i <= e; i++) back += EVOS[i].gem; }
  const cup = {}; for (const k of Object.keys(CUPS)) cup[k] = int(raw?.cup?.[k], 9999); const t = raw?.tour, tour = t && Object.hasOwn(CUPS, t.c) && Number.isInteger(t.s) && [0, 1, 2].includes(t.r) ? { c: t.c, s: t.s, r: t.r } : null; const total = {}; for (const k of TOTALS) total[k] = int(raw?.total?.[k], 99999); const feat = Array.isArray(raw?.feat) ? [...new Set(raw.feat.filter((f) => Object.hasOwn(FEATS, f)))] : [], liga = { n: int(raw?.liga?.n, 9999), id: typeof raw?.liga?.id === "string" ? raw.liga.id.slice(0, 24) : "" }; return { total, feat, liga, cup, tour, hias: cleanHias(raw?.hias), coin: int(raw?.coin, 999999), gem: Math.min(99999, int(raw?.gem, 99999) + back), own, evo, day: cleanDay(raw?.day) };
}
export const has = (s, slot, id) => Object.hasOwn(s.own[slot], id), levelOf = (s, slot, id) => (has(s, slot, id) ? s.own[slot][id] : 0), evoOf = (s, id) => (Object.hasOwn(s.evo, id) ? s.evo[id] : 0), formOf = (s, id) => Math.max(0, formAt(levelOf(s, "blade", id)));
/** Semua yang menentukan rupa gangsing: bentuk Bilah, tingkat Roh, dan hiasan. */
export const styleOfSave = (s, kit = s.kit) => ({ form: formOf(s, kit.blade), rank: evoOf(s, kit.soul), ...s.hias.pakai });
const up = (s, slot, id, lv) => ({ ...s.own, [slot]: { ...s.own[slot], [id]: lv } });
/** Tiap aksi mengembalikan simpanan baru, atau null bila belum boleh. */
export function buy(s, slot, id) { const c = PRICE[slot]; return !SLOTS[slot] || !Object.hasOwn(SLOTS[slot].list, id) || has(s, slot, id) || s.coin < c ? null : { ...s, coin: s.coin - c, own: up(s, slot, id, 1) }; }
export function train(s, slot, id) { const lv = levelOf(s, slot, id), c = levelCost(lv); return !lv || lv >= TOP_LEVEL || s.coin < c ? null : { ...s, coin: s.coin - c, own: up(s, slot, id, lv + 1) }; }
export const nextEvo = (s, id) => EVOS[evoOf(s, id) + 1] ?? null;
export function evolve(s, id) { const n = nextEvo(s, id); return !has(s, "soul", id) || !n || levelOf(s, "soul", id) < n.level || s.gem < n.gem ? null : { ...s, gem: s.gem - n.gem, evo: { ...s.evo, [id]: evoOf(s, id) + 1 } }; }
/** Tambahan kekuatan 0..0,02 dari level semua komponen. Evolusi Roh tidak masuk ke sini; ia memperkuat jurus (GROW). Berlaku juga melawan pemain lain (lewat kartu pemain), supaya rajin berlatih terasa hasilnya; selisih paling besar menang sekitar 6 dari 10. */
export function bonus(s, kit) { return (0.02 * SLOT_IDS.reduce((n, k) => n + Math.max(0, levelOf(s, k, kit[k]) - 1), 0)) / (SLOT_IDS.length * (TOP_LEVEL - 1)); }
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
function cleanDay(raw) { const n = {}; for (const { kind } of Object.values(MISSIONS)) n[kind] = int(raw?.n?.[kind], 999); return { k: int(raw?.k, 99999999), n, used: Array.isArray(raw?.used) ? raw.used.filter((b) => Object.hasOwn(BLADES, b)).slice(0, 9) : [], done: Array.isArray(raw?.done) ? [...new Set(raw.done.filter((m) => Object.hasOwn(MISSIONS, m)))].slice(0, 3) : [], duels: int(raw?.duels, 999), juara: int(raw?.juara, 1) }; }
/** Hari baru memulai hitungan dari nol. Jam HP yang dimundurkan tidak memberi misi lagi. */
export function today(s, key = dayKey()) { return key > s.day.k ? { ...s, day: { ...cleanDay(null), k: key } } : s; }
/** Mencatat kejadian lalu membayar misi yang baru selesai. Mengembalikan { save, done: [misi] }. */
export function track(s0, add, key) {
  let s = today(s0, key); const n = { ...s.day.n }; let used = s.day.used; for (const [k, v] of Object.entries(add)) if (k === "pakai") { if (!used.includes(v)) used = [...used, v].slice(-9); n.bilah = used.length; } else if (Object.hasOwn(n, k)) n[k] = Math.min(999, n[k] + v);
  const total = { ...s.total }; for (const k of TOTALS) total[k] = Math.min(99999, total[k] + (add[k] ?? 0)); s = { ...s, total }; const done = missionsOf(s.day.k).filter((id) => !s.day.done.includes(id) && n[MISSIONS[id].kind] >= MISSIONS[id].need); s = { ...s, coin: s.coin + done.length * PAY.mission, gem: s.gem + done.length * PAY.missionGem, day: { ...s.day, n, used, done: [...s.day.done, ...done] } }; return { save: s, done };
}
/** Hadiah melawan komputer. */
export function payBot(s, level, win) { const coin = win ? PAY.win[level] ?? 30 : PAY.lose, gem = win ? PAY.gem : 0; return { save: { ...s, coin: s.coin + coin, gem: s.gem + gem }, coin, gem }; }
/** Hadiah melawan pemain lain: menang atau kalah sama, lima kali sehari. */
export function payDuel(s0, key) { const s = today(s0, key), ok = s.day.duels < PAY.duels, coin = ok ? PAY.duel : 0; return { save: { ...s, coin: s.coin + coin, day: { ...s.day, duels: s.day.duels + 1 } }, coin, gem: 0 }; }
/** Juara turnamen bareng teman: dihitung sekali per turnamen, dan hadiahnya sekali sehari. */
export function payLeague(s0, id, key) { const s = today(s0, key); if (!id || s.liga.id === id) return { save: s, coin: 0, gem: 0 }; const first = !s.day.juara, coin = first ? 60 : 0, gem = first ? 2 : 0; return { save: { ...s, coin: s.coin + coin, gem: s.gem + gem, liga: { n: s.liga.n + 1, id }, day: { ...s.day, juara: 1 } }, coin, gem }; }

// ---- Pencapaian: dibayar sekali, dihitung dari simpanan ----
const wins = (s) => Object.values(s.win ?? {}).reduce((a, b) => a + b, 0), topLevel = (s) => Math.max(...SLOT_IDS.flatMap((k) => Object.values(s.own[k]))), topEvo = (s) => Math.max(0, ...Object.values(s.evo));
export const FEATS = {
  m1: { icon: "🌱", text: "Menang pertama kali", need: 1, of: wins, coin: 30, gem: 0 }, m10: { icon: "🌟", text: "Menang 10 kali melawan komputer", need: 10, of: wins, coin: 60, gem: 1 }, m50: { icon: "🔥", text: "Menang 50 kali melawan komputer", need: 50, of: wins, coin: 150, gem: 3 },
  a1: { icon: "👑", text: "Mengalahkan tingkat Ahli", need: 1, of: (s) => s.win?.ahli ?? 0, coin: 80, gem: 1 }, a10: { icon: "👑", text: "Mengalahkan tingkat Ahli 10 kali", need: 10, of: (s) => s.win?.ahli ?? 0, coin: 150, gem: 3 },
  t1: { icon: "🤝", text: "Bertanding melawan teman", need: 1, of: (s) => (s.duel?.w ?? 0) + (s.duel?.l ?? 0), coin: 40, gem: 1 }, t10: { icon: "⚔️", text: "Menang 10 kali melawan teman", need: 10, of: (s) => s.duel?.w ?? 0, coin: 100, gem: 2 },
  s25: { icon: "🎯", text: "25 lepasan Sempurna", need: 25, of: (s) => s.total.tepat, coin: 60, gem: 1 }, l10: { icon: "💨", text: "Melempar lawan keluar arena 10 kali", need: 10, of: (s) => s.total.lempar, coin: 60, gem: 1 }, p20: { icon: "🌠", text: "Memakai Pamungkas 20 kali", need: 20, of: (s) => s.total.pamungkas, coin: 80, gem: 1 },
  k30: { icon: "📦", text: "Memiliki 30 komponen", need: 30, of: (s) => owned(s)[0], coin: 60, gem: 1 }, k45: { icon: "📚", text: "Memiliki 45 komponen", need: 45, of: (s) => owned(s)[0], coin: 120, gem: 2 }, k66: { icon: "🏛️", text: "Melengkapi seluruh koleksi", need: 66, of: (s) => owned(s)[0], coin: 300, gem: 10 },
  v5: { icon: "🔧", text: "Satu komponen level 5", need: 5, of: topLevel, coin: 40, gem: 1 }, v10: { icon: "⚙️", text: "Satu komponen level 10", need: 10, of: topLevel, coin: 100, gem: 2 }, e1: { icon: "⭐", text: "Evolusi Roh pertama", need: 1, of: topEvo, coin: 40, gem: 1 }, e3: { icon: "🌈", text: "Memiliki Roh Legenda", need: 3, of: topEvo, coin: 200, gem: 5 },
  c1: { icon: "🥉", text: "Juara Piala Perunggu", need: 1, of: (s) => s.cup.perunggu, coin: 40, gem: 1 }, c2: { icon: "🥈", text: "Juara Piala Perak", need: 1, of: (s) => s.cup.perak, coin: 80, gem: 2 }, c3: { icon: "🥇", text: "Juara Piala Emas", need: 1, of: (s) => s.cup.emas, coin: 150, gem: 5 }, j1: { icon: "🏆", text: "Juara turnamen bareng teman", need: 1, of: (s) => s.liga.n, coin: 80, gem: 2 },
};
export function payFeats(s) { const done = Object.keys(FEATS).filter((k) => !s.feat.includes(k) && FEATS[k].of(s) >= FEATS[k].need), sum = (a) => done.reduce((n, k) => n + FEATS[k][a], 0); return done.length ? { save: { ...s, coin: s.coin + sum("coin"), gem: s.gem + sum("gem"), feat: [...s.feat, ...done] }, done, coin: sum("coin"), gem: sum("gem") } : { save: s, done, coin: 0, gem: 0 }; }
/** Menyatukan dua simpanan akun yang sama: tidak ada komponen, level, atau evolusi yang hilang; dompet memakai yang terbaru. */
export function merge(a, b) {
  const own = {}, evo = { ...a.evo }; for (const k of SLOT_IDS) { own[k] = { ...a.own[k] }; for (const [id, lv] of Object.entries(b.own[k])) own[k][id] = Math.max(own[k][id] ?? 0, lv); } for (const [id, e] of Object.entries(b.evo)) evo[id] = Math.max(evo[id] ?? 0, e);
  const last = (b.at ?? 0) > (a.at ?? 0) ? b : a, max = (x, y) => Object.fromEntries(Object.keys(x).map((k) => [k, Math.max(x[k], y[k] ?? 0)])); return { ...last, own, evo, hias: cleanHias({ own: [...a.hias.own, ...b.hias.own], pakai: last.hias.pakai }), total: max(a.total, b.total), feat: [...new Set([...a.feat, ...b.feat])], liga: a.liga.n > b.liga.n ? a.liga : b.liga, cup: max(a.cup, b.cup), win: max(a.win, b.win), lose: Math.max(a.lose, b.lose), duel: max(a.duel, b.duel), seen: a.seen || b.seen };
}
