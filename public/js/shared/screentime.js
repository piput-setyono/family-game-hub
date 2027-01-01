// Aturan screentime (murni): lama sekali main, berapa kali sehari, dan jeda di antaranya. Hanya waktu bermain sungguhan yang dihitung.
export const PILIHAN = { menit: [10, 15, 20, 30, 45, 60, 90, 120], kali: [1, 2, 3, 4, 5, 6, 8, 10], jeda: [5, 10, 15, 30, 45, 60, 90, 120, 180, 240] };
export const BAWAAN = { on: false, menit: 30, kali: 3, jeda: 30 };
/** Tanpa sentuhan selama DIAM detik, hitungan berhenti sampai layar disentuh lagi. Saat permainan berjalan sendiri dengan bantuan, anak dianggap menonton: tetap dihitung, paling lama TONTON detik. */
export const DIAM = 20, TONTON = 600, INGAT = [300, 60], MENIT = 60000;
const from = (list, v, d) => (list.includes(v) ? v : d), num = (v, a, b) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : 0);
export const dayOf = (now) => { const d = new Date(now); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const midnight = (now) => { const d = new Date(now); d.setHours(24, 0, 0, 0); return d.getTime(); };
export const cleanCfg = (raw) => ({ on: raw?.on === true && typeof raw?.pin === "string", menit: from(PILIHAN.menit, raw?.menit, BAWAAN.menit), kali: from(PILIHAN.kali, raw?.kali, BAWAAN.kali), jeda: from(PILIHAN.jeda, raw?.jeda, BAWAAN.jeda), pin: typeof raw?.pin === "string" ? raw.pin.slice(0, 120) : null });
/** used = detik di sesi ini (negatif bila orang tua menambah waktu), n = sesi yang sudah habis hari ini, end = kapan sesi terakhir habis. */
export const cleanUse = (raw) => ({ day: num(raw?.day, 0, 99999999), used: num(raw?.used, -14400, 14400), n: Math.round(num(raw?.n, 0, 99)), end: num(raw?.end, 0, 1e14) });
/** Hari baru memulai hitungan dari nol. Jam yang dimundurkan tidak memberi jatah lagi, dan jeda yang sedang berjalan tetap berlaku. */
export const roll = (use, now) => (dayOf(now) > use.day ? { day: dayOf(now), used: 0, n: 0, end: use.end } : use);
/** { on: false } · { on, open: true, left, ke, dari } · { on, open: false, until, why: "jeda" | "habis", left: sisa kali main } */
export function status(cfg, use0, now) {
  if (!cfg.on) return { on: false, open: true }; const use = roll(use0, now), sisa = Math.max(0, cfg.kali - use.n), until = use.end + cfg.jeda * MENIT;
  if (!sisa) return { on: true, open: false, why: "habis", until: midnight(now), sisa }; if (use.end && now < until) return { on: true, open: false, why: "jeda", until, sisa };
  return { on: true, open: true, left: Math.max(1, Math.ceil(cfg.menit * 60 - use.used)), ke: use.n + 1, dari: cfg.kali, sisa };
}
/** Menambah waktu bermain. Sesi yang habis ditutup, lalu jeda dimulai. */
export function spend(cfg, use0, sec, now) { const use = roll(use0, now); if (!status(cfg, use, now).open) return use; const used = use.used + sec; return cfg.on && used >= cfg.menit * 60 ? { ...use, used: 0, n: use.n + 1, end: now } : { ...use, used }; }
/** Orang tua menambah waktu: langsung bisa main lagi, dan sesi ini punya sisa paling sedikit `menit`. */
export function extra(cfg, use0, menit, now) { const use = roll(use0, now), s = status(cfg, use, now), left = s.open ? s.left : 0; return { ...use, end: 0, n: s.open ? use.n : Math.max(0, use.n - 1), used: cfg.menit * 60 - left - menit * 60 }; }
export const fresh = (now) => ({ day: dayOf(now), used: 0, n: 0, end: 0 });
/** Teks lencana kiri atas: menit penuh, lalu menit:detik pada lima menit terakhir. */
export const chipText = (left) => (left > 300 ? `${Math.ceil(left / 60)} mnt` : mmss(left));
export const mmss = (s) => `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ""}${String(Math.floor((s % 3600) / 60)).padStart(s >= 3600 ? 2 : 1, "0")}:${String(s % 60).padStart(2, "0")}`;
export const okPin = (v) => /^\d{4}$/.test(v);
