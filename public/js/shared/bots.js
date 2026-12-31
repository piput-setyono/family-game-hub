// Pemain komputer: daftar tokoh, jumlah, dan tingkat kepintarannya (murni). Kecerdasannya aturan sederhana yang berjalan di HP pengatur, tanpa layanan AI.
const bot = (name, char, look, ride) => Object.freeze({ name: `🤖 ${name}`, char, look, ride, bot: true });
/** Paling banyak 7: ruang terbesar berisi 8 pemain dan selalu ada satu orang. */
export const BOTS = Object.freeze({
  ai1: bot("Robi", "dragon", "13220101", "0"), ai2: bot("Kiko", "fox", "21032212", "1"), ai3: bot("Momo", "panda", "30114323", "2"), ai4: bot("Zuzu", "bunny", "42201434", "0"),
  ai5: bot("Tito", "tiger", "03340545", "1"), ai6: bot("Lala", "frog", "24013651", "2"), ai7: bot("Boba", "fox", "11122762", "0"),
});
export const BOT_IDS = Object.keys(BOTS), AUTO_BOTS = 3;
export const isBot = (id) => Object.hasOwn(BOTS, id);
/** Game yang punya pemain komputer umum ini. Yang lain punya lawan komputernya sendiri atau dimainkan bergiliran. */
export const BOT_GAMES = ["arena", "hamster", "runner", "ninja", "petualang", "sky", "moto", "superkart", "trail", "traffic", "rakit"];
/** Kecepatan, peluang salah langkah, jeda berpikir (detik), dan seberapa besar ia mengalah bila jauh di depan. */
export const BOT_LEVEL = { mudah: { pace: 0.74, miss: 0.34, think: 0.9, ease: 0.34 }, sedang: { pace: 0.89, miss: 0.17, think: 0.5, ease: 0.2 }, sulit: { pace: 1, miss: 0.05, think: 0.25, ease: 0.08 }, ahli: { pace: 1.05, miss: 0.01, think: 0.14, ease: 0.02 } };
/** Jumlah pemain komputer. "auto" = tiga bila pemainnya sendirian. Tidak pernah melebihi sisa tempat. */
export function botCount(game, options, humans, max) { if (game === "petualang" && options?.mode === "tim") return 0; const n = options?.bots === "auto" ? (humans === 1 ? AUTO_BOTS : 0) : Number(options?.bots) || 0; return Math.max(0, Math.min(BOT_IDS.length, max - humans, n)); }
export const botEntries = (n) => BOT_IDS.slice(0, n).map((id) => [id, BOTS[id]]);
/** Daftar pemain yang juga mengenal pemain komputer saat dicari dengan players[id], tetapi tetap hanya mencantumkan orang saat dihitung. */
export const withBots = (players) => (players ? Object.assign(Object.create(BOTS), players) : players);
/** Pemain komputer hanya ditunggu selama masih ada orang yang bermain. */
export const botAware = (live, active) => { const on = Object.entries(live?.scores ?? {}).some(([id, s]) => !isBot(id) && !s.fin && !s.out && active(id)); return (id) => (isBot(id) ? on : active(id)); };
