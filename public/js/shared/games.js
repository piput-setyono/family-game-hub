// Daftar game dan pengaturan host. Dipakai untuk formulir lobby dan validasinya.
import { BOT_GAMES } from "./bots.js";
import { AI_LEVEL } from "./rakit-ai.js";
import { CIRCUITS, SPRINTS, TRACKS } from "./rakit.js";

export const GAMES = {
  kart: { name: "Kart Racing", tag: "Balapan di pulau ajaib", min: 1, max: 8 },
  face: { name: "Tebak Wajah", tag: "Tanya, singkirkan, lalu tebak!", min: 1, max: 8 },
  maze: { name: "Labirin Rahasia", tag: "Jelajahi labirin, rebut kristal", min: 1, max: 8 },
  naga: { name: "Naga Kecil", tag: "Kerja sama menyelamatkan naga", min: 1, max: 8 },
  moto: { name: "Moto Rush 3D", tag: "Balap motor, lompat, dan melaju", min: 1, max: 8, d3: true },
  superkart: { name: "Super Kart", tag: "Balap kart dengan item dan drift", min: 1, max: 8, d3: true },
  sky: { name: "Jagoan Langit", tag: "Pesawat, bintang, dan drone", min: 1, max: 8, d3: true },
  runner: { name: "Crazy Runner", tag: "Lomba lari penuh rintangan", min: 1, max: 8, d3: true },
  arena: { name: "Arena Jagoan", tag: "Rebutan bintang di arena", min: 1, max: 8, d3: true },
  traffic: { name: "Jalan Raya", tag: "Menyalip di jalan dua arah", min: 1, max: 8, d3: true },
  trail: { name: "Motocross", tag: "Balap tanah penuh gundukan", min: 1, max: 8, d3: true },
  atletik: { name: "Juara Atletik", tag: "Lari, lompat, dan lempar", min: 1, max: 8, d3: true },
  ninja: { name: "Ninja Warrior", tag: "Balap rintangan ala ninja", min: 1, max: 8, d3: true },
  hamster: { name: "Bola Hamster", tag: "Menggelinding dan bertubrukan", min: 1, max: 8, d3: true },
  panah: { name: "Jago Bidik", tag: "Panahan dan galeri tembak", min: 1, max: 8, d3: true },
  karambol: { name: "Karambol", tag: "Sentil buah ke lubang", min: 1, max: 4, d3: true },
  petualang: { name: "Dunia Lompat", tag: "Petualangan lompat dan koin", min: 1, max: 8, d3: true },
  zuma: { name: "Rantai Warna", tag: "Tembak bola, cocokkan warna", min: 1, max: 8, d3: true },
  benteng: { name: "Perang Benteng", tag: "Taruh pasukan, runtuhkan benteng", min: 1, max: 8, d3: true },
  ekstrem: { name: "Taman Trik", tag: "Papan luncur, BMX, sepatu roda", min: 1, max: 8, d3: true },
  olahraga: { name: "Olahraga Bola", tag: "Sepak bola, basket, bisbol", min: 1, max: 8, d3: true },
  rakit: { name: "Balap Mobil Rakitan", tag: "Rakit mobilmu, lalu balapan", min: 1, max: 8, d3: true },
};
export const GAME_IDS = Object.keys(GAMES);

export const CATEGORIES = {
  nasional: "Tokoh nasional", internasional: "Tokoh internasional", pahlawan: "Pahlawan Indonesia", ilmuwan: "Ilmuwan",
  pendidikan: "Tokoh pendidikan", sejarah: "Tokoh sejarah", populer: "Tokoh populer", custom: "Buatan sendiri",
};
const level = { easy: "Mudah", medium: "Sedang", hard: "Sulit", extreme: "Ekstrem" };
const LEVELS4 = { mudah: "Mudah", sedang: "Sedang", sulit: "Sulit", ahli: "Ahli" };
const num = (label, def, ...list) => ({ label, def, choices: Object.fromEntries(list.map(([v, t]) => [v, t])), number: true });
const pick = (label, def, choices) => ({ label, def, choices });
/** Kecepatan motor dan kart: pemula sampai remaja. Berlaku sama untuk semua peserta, termasuk komputer. */
const speedClass = pick("Kecepatan", "biasa", { santai: "Santai", biasa: "Biasa", kilat: "Kilat" });
/** Pilihan sirkuit dalam dua jenis: pendek untuk main santai, panjang (2, 5, dan 10 km) untuk yang lebih besar. */
const circuits = (label, def, short, long) => ({ ...pick(label, def, { ...short, ...long }), groups: { "Sirkuit pendek": Object.keys(short), "Sirkuit panjang": Object.keys(long) } });

export const OPTIONS = {
  kart: {},
  face: {
    mode: pick("Mode", "kartun", { kartun: "Wajah kartun", blur: "Foto: buram ke jelas", puzzle: "Foto: potongan puzzle" }),
    category: pick("Kategori", "semua", { semua: "Semua kategori", ...CATEGORIES }),
    difficulty: pick("Kesulitan", "medium", { easy: level.easy, medium: level.medium, hard: level.hard }),
    rounds: num("Ronde", 5, [3, "3"], [5, "5"], [8, "8"], [10, "10"], [15, "15"], [20, "20"]),
    seconds: num("Durasi", 60, [20, "20 detik"], [30, "30 detik"], [40, "40 detik"], [60, "60 detik"], [90, "90 detik"], [120, "120 detik"]),
    hints: num("Petunjuk", 2, [0, "Tanpa"], [1, "1"], [2, "2"], [3, "3"]),
    points: num("Poin", 100, [50, "50"], [100, "100"], [200, "200"]),
    order: pick("Urutan", "acak", { acak: "Acak", urut: "Sesuai bank soal" }),
  },
  maze: {
    mode: pick("Mode", "survival", { survival: "Survival", race: "Race to Exit", treasure: "Treasure Hunt", team: "Team Maze" }),
    difficulty: pick("Kesulitan", "easy", level),
    size: num("Ukuran", 9, [7, "Mini"], [9, "Kecil"], [13, "Sedang"], [17, "Besar"], [21, "Raksasa"]),
    minutes: num("Waktu", 4, [2, "2 menit"], [3, "3 menit"], [4, "4 menit"], [6, "6 menit"], [8, "8 menit"]),
  },
  naga: {
    level: pick("Kesulitan", "sedang", LEVELS4),
    clock: pick("Waktu", "jam", { jam: "Dicatat", santai: "Santai, tanpa jam" }),
  },
  moto: {
    track: circuits("Trek", "hijau", { kilat: "Oval Kilat (330 m)", hijau: "Pulau Hijau (480 m)", gurun: "Gurun Jingga (620 m)", permen: "Bukit Permen (670 m)", salju: "Lereng Salju (900 m)", jamur: "Hutan Jamur (1,3 km)" }, { gp2: "Grand Prix Pulau (2 km)", tur5: "Tur Gurun (5 km)", tur10: "Keliling Nusa (10 km)" }),
    laps: num("Putaran", 2, [1, "1 putaran"], [2, "2 putaran"], [3, "3 putaran"], [5, "5 putaran"]),
    kelas: speedClass,
  },
  superkart: {
    track: circuits("Trek", "jamur", { kilat: "Oval Permen (370 m)", jamur: "Kebun Jamur (520 m)", salju: "Lembah Salju (620 m)", pantai: "Pantai Pelangi (680 m)", gurun: "Gurun Berliku (950 m)", hutan: "Keliling Hutan (1,3 km)" }, { gp2: "Pesisir Raya (2 km)", tur5: "Rimba Jamur Raya (5 km)", tur10: "Keliling Negeri Permen (10 km)" }),
    laps: num("Putaran", 2, [1, "1 putaran"], [2, "2 putaran"], [3, "3 putaran"], [5, "5 putaran"]),
    kelas: speedClass,
  },
  sky: {
    mode: pick("Mode", "tim", { tim: "Tantangan Tim", bertahan: "Bertahan" }),
    minutes: num("Waktu", 3, [2, "2 menit"], [3, "3 menit"], [4, "4 menit"]),
  },
  runner: {
    mode: pick("Mode", "lomba", { lomba: "Lomba sampai finis", eliminasi: "Eliminasi" }),
    level: pick("Kesulitan", "mudah", LEVELS4),
  },
  arena: {
    mode: pick("Mode", "bebas", { bebas: "Bebas", tim: "Tim" }),
    minutes: num("Waktu", 2, [1, "1 menit"], [2, "2 menit"], [3, "3 menit"]),
  },
  traffic: {
    mode: pick("Mode", "lomba", { lomba: "Lomba sampai finis", jarak: "Kejar jarak, 3 nyawa" }),
    level: pick("Kesulitan", "mudah", LEVELS4),
    place: pick("Tempat", "desa", { desa: "Desa Hijau", gurun: "Gurun", salju: "Lembah Salju" }),
    length: num("Jarak", 1000, [500, "500 m"], [1000, "1 km"], [2000, "2 km"], [3000, "3 km"], [5000, "5 km"], [10000, "10 km"]),
    minutes: num("Waktu", 2, [2, "2 menit"], [3, "3 menit"]),
  },
  trail: {
    track: circuits("Sirkuit", "stadion", { stadion: "Stadion Oval (400 m)", gurun: "Gurun Berliku (580 m)", pantai: "Pantai Ombak (860 m)", salju: "Puncak Salju (1 km)", maraton: "Maraton Rimba (1,5 km)" }, { gp2: "Reli Bukit (2 km)", tur5: "Reli Gurun (5 km)", tur10: "Reli Lintas Salju (10 km)" }),
    level: pick("Rintangan", "mudah", LEVELS4),
    laps: num("Putaran", 2, [1, "1 putaran"], [2, "2 putaran"], [3, "3 putaran"], [5, "5 putaran"]),
  },
  ninja: { level: pick("Babak", "babak1", { babak1: "Babak 1", babak2: "Babak 2", babak3: "Final" }) },
  hamster: {
    mode: pick("Mode", "lomba", { lomba: "Lomba sampai finis", eliminasi: "Sumo, bertahan" }),
    level: pick("Kesulitan", "mudah", LEVELS4),
  },
  panah: {
    mode: pick("Mode", "sasaran", { sasaran: "Papan sasaran", galeri: "Galeri tembak" }),
    level: pick("Kesulitan", "mudah", LEVELS4),
    team: pick("Peserta", "bebas", { bebas: "Perorangan", tim: "Tim" }),
  },
  karambol: {
    team: pick("Peserta", "bebas", { bebas: "Perorangan", tim: "Tim" }),
    lawan: pick("Bila sendirian", "komputer", { komputer: "Lawan komputer", latihan: "Latihan" }),
    level: pick("Komputer", "sedang", LEVELS4),
  },
  atletik: {
    event: pick("Cabang", "panca", { panca: "Pancalomba", lari: "Lari 100 m", gawang: "Lari gawang", jauh: "Lompat jauh", jangkit: "Lompat jangkit", lembing: "Lempar lembing" }),
    level: pick("Kesulitan", "mudah", LEVELS4),
  },
  petualang: {
    mode: pick("Mode", "lomba", { lomba: "Saingan", tim: "Satu tim" }),
    level: pick("Dunia", "padang", { padang: "Padang Ceria", gua: "Gua Kristal", istana: "Istana Senja" }),
  },
  zuma: {
    path: pick("Jalur", "spiral", { spiral: "Spiral", bunga: "Bunga", ular: "Ular" }),
    level: pick("Kesulitan", "mudah", LEVELS4),
    team: pick("Peserta", "bebas", { bebas: "Perorangan", tim: "Tim" }),
    minutes: num("Waktu", 2, [2, "2 menit"], [3, "3 menit"], [5, "5 menit"]),
  },
  benteng: {
    lawan: pick("Lawan", "tim", { tim: "Tim lawan tim", komputer: "Bersama melawan komputer" }),
    level: pick("Komputer", "mudah", LEVELS4),
    rounds: num("Ronde", 3, [1, "1 ronde"], [3, "3 ronde"], [5, "5 ronde"]),
  },
  ekstrem: {
    mode: pick("Mode", "bebas", { bebas: "Bebas", tim: "Tim" }),
    park: pick("Taman", "kota", { kota: "Taman Kota", pantai: "Taman Pantai", bulan: "Taman Bulan (lompatan tinggi)" }),
    minutes: num("Waktu", 2, [1, "1 menit"], [2, "2 menit"], [3, "3 menit"]),
  },
  olahraga: {
    sport: pick("Olahraga", "bola", { bola: "Sepak bola", basket: "Basket", bisbol: "Bisbol" }),
    lawan: pick("Lawan", "tim", { tim: "Tim lawan tim", komputer: "Bersama melawan komputer" }),
    level: pick("Komputer", "mudah", LEVELS4),
    lama: pick("Lama main", "sedang", { pendek: "Pendek", sedang: "Sedang", panjang: "Panjang" }),
  },
  rakit: {
    format: pick("Jenis balapan", "sirkuit", { sirkuit: "Sirkuit, berputar", sprint: "Sprint, sekali jalan" }),
    track: circuits("Sirkuit", "langit", ...[(t) => !TRACKS[t].km, (t) => TRACKS[t].km].map((is) => Object.fromEntries(CIRCUITS.filter(is).map((t) => [t, `${TRACKS[t].name} (${TRACKS[t].len})`])))),
    jalur: pick("Jalur", "aksi", Object.fromEntries(SPRINTS.map((t) => [t, `${TRACKS[t].name} (${TRACKS[t].len})`]))),
    laps: num("Putaran", 2, [1, "1 putaran"], [2, "2 putaran"], [3, "3 putaran"], [5, "5 putaran"]),
  },
};

// Pemain komputer: sampai memenuhi ruang, dengan satu tempat untuk orang.
for (const g of BOT_GAMES) Object.assign(OPTIONS[g], { bots: pick("Pemain komputer", "auto", { ...Object.fromEntries(Array.from({ length: GAMES[g].max }, (_, i) => [i, i ? String(i) : "Tanpa"])), auto: "Otomatis (3 bila sendirian)" }), aiLevel: pick("Kepintaran komputer", "mudah", LEVELS4) });
OPTIONS.rakit.aiLevel.choices = Object.fromEntries(Object.entries(AI_LEVEL).map(([k, v]) => [k, v.name])); OPTIONS.rakit.bots.choices[GAMES.rakit.max - 1] += " (isi penuh)";
/** Pengaturan foto tidak berlaku untuk mode kartun. */
export const optionUsed = (game, key, opt) => !(game === "rakit" && (opt?.format === "sprint" ? ["track", "laps"] : ["jalur"]).includes(key)) && !(key === "aiLevel" && opt?.bots === "0") && !(game === "petualang" && opt?.mode === "tim" && ["bots", "aiLevel"].includes(key)) && !(game === "face" && opt?.mode === "kartun" && ["category", "difficulty", "order"].includes(key)) && !(["runner", "hamster"].includes(game) && opt?.mode === "eliminasi" && key === "level") && !(game === "traffic" && key === (opt?.mode === "jarak" ? "length" : "minutes"));

/** Putaran terbanyak: sirkuit 10 km satu putaran, 5 km dua putaran, supaya satu balapan tidak lebih dari sekitar sepuluh menit. */
export const LAP_MAX = { tur5: 2, tur10: 1 };
export const lapMax = (opt) => LAP_MAX[opt?.track] ?? 5;
/** Hanya nilai yang ada di daftar yang diterima; sisanya memakai nilai bawaan. */
export function cleanOptions(game, raw) {
  const out = {};
  for (const [k, spec] of Object.entries(OPTIONS[game] ?? {})) {
    const v = raw && Object.hasOwn(raw, k) ? raw[k] : undefined;
    const ok = (typeof v === "string" || typeof v === "number") && Object.hasOwn(spec.choices, String(v));
    out[k] = ok ? (spec.number ? Number(v) : String(v)) : spec.def;
  }
  if (out.laps) out.laps = Math.min(out.laps, lapMax(out));
  return out;
}

/**
 * Normalisasi: tiap permainan bernilai 0-100, apa pun skala skornya.
 * 60% dari peringkat, 40% dari perbandingan dengan skor tertinggi. Main sendiri tidak memberi poin peringkat.
 */
export function matchPoints(results) {
  const n = results.length, top = Math.max(1, ...results.map((r) => r.score));
  return results.map((r) => (n < 2 || r.score <= 0 ? 0 : Math.round((60 * (n - r.rank)) / (n - 1) + (40 * r.score) / top)));
}
