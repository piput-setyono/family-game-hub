// Katalog beranda: 14 kartu dalam enam kelompok. Satu kartu bisa berisi beberapa permainan ("jenis");
// id game tetap seperti semula, jadi peringkat dan rekor lama tidak hilang.
import { OPTIONS } from "./games.js";

const v = (game, name, set) => ({ game, name, ...(set ? { set } : {}) });
export const CARDS = {
  balap: { name: "Balap Seru", cover: "superkart", desc: "Motor, kart, dan mobil di aspal, tanah, atau jalan raya.", play: [v("superkart", "Super Kart"), v("moto", "Moto Rush"), v("trail", "Motocross"), v("traffic", "Jalan Raya")] },
  rakit: { name: "Balap Mobil Rakitan", cover: "rakit", desc: "Rakit mobil, lalu adu cepat sendiri atau bareng.", play: [v("rakit", "Mobil Rakitan")] },
  lari: { name: "Lari & Lompat", cover: "petualang", desc: "Lintasan rintangan, ninja, dunia lompat, dan bola hamster.", play: [v("runner", "Crazy Runner"), v("ninja", "Ninja Warrior"), v("petualang", "Dunia Lompat"), v("hamster", "Bola Hamster", { mode: "lomba" })] },
  labirin: { name: "Labirin Rahasia", cover: "canvas:coverMaze", desc: "Labirin penuh kristal, jebakan, dan pintu rahasia.", play: [v("maze", "Labirin Rahasia")] },
  arena: { name: "Arena Jagoan", cover: "arena", desc: "Rebutan bintang dengan kemampuan khusus, atau sumo bola.", play: [v("arena", "Rebut Bintang"), v("hamster", "Sumo Bola", { mode: "eliminasi" })] },
  langit: { name: "Jagoan Langit", cover: "sky", desc: "Pesawat mainan mengejar bintang, cincin, dan drone.", play: [v("sky", "Jagoan Langit")] },
  bola: { name: "Olahraga Bola", cover: "olahraga", desc: "Sepak bola dan basket. Antar tim, atau lawan komputer.", play: [v("olahraga", "Sepak Bola", { sport: "bola" }), v("olahraga", "Basket", { sport: "basket" })] },
  pesta: { name: "Pesta Olahraga", cover: "atletik", desc: "Lari, lompat, lempar, memanah, dan bisbol.", play: [v("atletik", "Atletik"), v("panah", "Jago Bidik"), v("olahraga", "Bisbol", { sport: "bisbol" })] },
  trik: { name: "Taman Trik", cover: "ekstrem", desc: "Papan luncur, BMX, dan sepatu roda: salto dan meniti rel.", play: [v("ekstrem", "Taman Trik")] },
  benteng: { name: "Perang Benteng", cover: "benteng", desc: "Belanjakan uang untuk pasukan, runtuhkan benteng lawan.", play: [v("benteng", "Perang Benteng")] },
  warna: { name: "Rantai Warna", cover: "zuma", desc: "Tembak bola supaya tiga warna sama bertemu.", play: [v("zuma", "Rantai Warna")] },
  karambol: { name: "Karambol", cover: "karambol", desc: "Sentil buah ke lubang, tampilan 2D atau 3D.", play: [v("karambol", "Karambol")] },
  kart: { name: "Kart Racing", cover: "canvas:island", desc: "Balapan, koin, dan drift di pulau ajaib.", play: [v("kart", "Kart Racing")] },
  face: { name: "Tebak Wajah", cover: "canvas:coverFace", desc: "Tanya cirinya, singkirkan, lalu tebak.", play: [v("face", "Tebak Wajah")] },
  naga: { name: "Naga Kecil", cover: "canvas:coverNaga", desc: "Kerja sama tiga misi untuk mengantar naga pulang.", play: [v("naga", "Naga Kecil")] },
};
export const GROUPS = [["Balapan", ["balap", "rakit"]], ["Petualangan", ["lari", "labirin"]], ["Aksi", ["arena", "langit"]], ["Olahraga", ["bola", "pesta", "trik"]], ["Strategi dan teka-teki", ["benteng", "warna", "karambol"]], ["Game klasik", ["kart", "face", "naga"]]];
export const CARD_IDS = GROUPS.flatMap(([, ids]) => ids);

const fits = (play, game, opt) => play.game === game && Object.entries(play.set ?? {}).every(([k, x]) => (opt?.[k] ?? OPTIONS[game][k].def) === x);
/** Kartu dan jenis yang sedang dipilih di room: { card, i, play }. */
export function placeOf(game, opt) { for (const card of CARD_IDS) { const i = CARDS[card].play.findIndex((p) => fits(p, game, opt)); if (i >= 0) return { card, i, play: CARDS[card].play[i] }; } return { card: "kart", i: 0, play: CARDS.kart.play[0] }; }
/** Nama yang dilihat pemain, misalnya "Bisbol" untuk game "olahraga" dengan pilihan bisbol. */
export const playName = (game, opt) => placeOf(game, opt).play.name;
/** Pilihan yang sudah ditentukan oleh jenisnya tidak ditanyakan lagi di lobby. */
export const isFixed = (game, key, opt) => Object.hasOwn(placeOf(game, opt).play.set ?? {}, key);
/** Kartu yang paling sering dimainkan, untuk Kartu Petualang. */
export function favorite(by) { const n = {}; for (const [g, s] of Object.entries(by ?? {})) { const c = CARD_IDS.find((id) => CARDS[id].play.some((p) => p.game === g)); if (c) n[c] = (n[c] ?? 0) + (s.games ?? 0); } const top = Object.entries(n).sort((a, b) => b[1] - a[1])[0]; return top ? CARDS[top[0]].name : null; }
