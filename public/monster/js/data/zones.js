// Peta jelajah: Hutan Hijau dan empat tempat lain (murni data). Di empat tempat itu ada barang dan Penjaga yang mengajak bertanding, tetapi tidak ada yang bisa ditangkap.
import { FOREST } from "./forest.js";
import { makeLand } from "./land.js";

const exit = FOREST.exit, start = FOREST.start;
/** need = level Hewan Utama untuk membukanya. sp pada habitats = spesies Penjaga di sana. */
export const ZONES = {
  hutan: FOREST,
  gua: makeLand({
    id: "gua", name: "Gua Kristal", icon: "💎", need: 5, note: "Gelap, tetapi kristalnya menyala.", hello: "Kristalnya menyala! Cari Penjaga gua, lalu ajak bertanding.", seed: 71, edge: 37, rim: 9, exit, start,
    pond: { x: 14, z: -10, r: 5.4, level: -0.32 }, mark: { x: -3, z: -13, r: 2.5, top: 7, gap: 6, model: "menara" },
    habitats: [{ id: "terowongan", sp: "terra_golem", name: "Lorong Batu", icon: "🪨", note: "Batura menjaga lorong ini.", x: -19, z: 6, r: 8 }, { id: "listrik", sp: "volt_lynx", name: "Ruang Kilat", icon: "⚡", note: "Voltki suka percikan kristal.", x: 18, z: 8, r: 8 }, { id: "dalam", sp: "terra_golem", name: "Ujung Gua", icon: "🔮", note: "Kristal terbesar ada di sini.", x: 5, z: -27, r: 7.5 }],
    trails: [[[0, 34], [0, 26], [2, 18], [-1, 10], [-2, -5]], [[1, 15], [-7, 12], [-14, 7]], [[1.6, 17], [8, 14], [14, 9]], [[-1, -2], [5, -10], [6, -18], [5.5, -23]]],
    spots: [[0, -16, 3], [0, -22, 8], [1, 15.5, 5.5], [1, 21, 10], [2, 3, -24.5], [2, 8.5, -29]], loot: [[4, 21], [-5, 13.6], [-24, 3], [22.5, 5], [10, -17], [0.5, -28]], hills: [{ x: -19, z: 6, h: 1.2, r0: 7, r1: 13 }, { x: 5, z: -27, h: 2, r0: 7, r1: 12 }],
    solid: [["stalagmit", 34, 6, 36, 3, 0.9, 1.7], ["stalagmit", 44, 37.5, 44, 2.2, 1.8, 3], ["kristal", 14, 6, 35, 3, 0.8, 1.7], ["batu", 14, 6, 35, 2, 0.8, 1.6], ["jamur", 30, 5, 34, 1.4, 1, 2.4]], soft: [["semak", 14, 6, 34, 1.6, 0.6, 1]],
    theme: { ground: ["#6f6aa8", "#68639f"], spot: { terowongan: ["#8b80b4", "#8378ab"], listrik: ["#7d7fc9", "#7577c0"], dalam: ["#9a86d6", "#917dcc"] }, shore: "#8f8ad0", water: "#46d6e8", path: "#a59acb", sky: ["#2b2760", "#5a55a6"], fog: [26, 74], light: ["#dcd8ff", "#7a6fb8", 2.1], sun: ["#cfc4ff", 1.2], plants: { leaf: "#3f9fae", leaf2: "#58c9c0", stone: "#7c78ae", wood: "#6d5a92", gold: "#b18cff", accent: "#62e4ff", pink: "#ff8fdc" }, glow: ["kristal", "jamur"] },
  }),
  danau: makeLand({
    id: "danau", name: "Danau Air Terjun", icon: "💧", need: 10, note: "Airnya jernih dan sejuk.", hello: "Dengar air terjunnya! Lutrin senang bermain di danau.", seed: 93, edge: 37, rim: 4.4, exit, start,
    pond: { x: 0, z: -14, r: 12.5, level: -0.3 }, mark: { x: 0, z: -29.5, r: 4.4, top: 8, gap: 7, model: "airterjun" },
    habitats: [{ id: "danau", sp: "aqua_drake", name: "Danau Jernih", icon: "🌊", note: "Lutrin berenang di sini. Airnya dangkal, kamu boleh masuk.", x: 0, z: -14, r: 12 }, { id: "rawa", sp: "leaf_guardian", name: "Taman Teratai", icon: "🪷", note: "Tunara merawat tanaman di tepi danau.", x: -20, z: 6, r: 7.5 }, { id: "pantai", sp: "aqua_drake", name: "Pantai Batu", icon: "🐚", note: "Tempat berjemur kesukaan Lutrin.", x: 20, z: 6, r: 7.5 }],
    trails: [[[0, 34], [0, 26], [1, 16], [0, 1.5]], [[0.6, 13], [-8, 12], [-16, 7]], [[0.6, 14], [8, 12], [16, 7]]],
    spots: [[0, -5, -9], [0, 5.5, -17], [1, -17.5, 3.5], [1, -22.5, 9], [2, 17.5, 3.5], [2, 22.5, 9]], loot: [[3.5, 21], [-4, 8], [-25.5, 4], [25.5, 4], [-2, -13], [16, -13]], hills: [], lilies: 16,
    solid: [["pohon", 26, 8, 36, 3.4, 1.1, 1.7], ["cemara", 40, 37.5, 45, 2.4, 1.5, 2.3, true], ["batu", 26, 8, 35, 1.8, 0.8, 1.7], ["jamur", 6, 8, 34, 1.6, 0.9, 1.5]], soft: [["semak", 40, 8, 38, 1.2, 0.8, 1.5], ["bunga", 60, 6, 34, 0.6, 0.9, 1.6], ["bunga", 40, 0, 7, 0.5, 1.1, 1.8, true, [-20, 6]]],
    theme: { ground: ["#63cfa0", "#5ac697"], spot: { rawa: ["#8be0a0", "#82d897"], pantai: ["#f3e2b0", "#ecd9a4"] }, shore: "#f3e2b0", water: "#39b8f0", path: "#eed9ab", sky: ["#3fb4f5", "#d6f6ff"], plants: { leaf: "#2fb98a", leaf2: "#66dba6", stone: "#9fb6cc", pink: "#8fb4ff" } },
  }),
  lembah: makeLand({
    id: "lembah", name: "Lembah Api", icon: "🌋", need: 16, note: "Panas, tetapi seru.", hello: "Hangat sekali di sini! Lavanya jangan disentuh, ya.", seed: 117, edge: 37, rim: 7, exit, start,
    pond: { x: 11, z: -9, r: 5.6, level: -0.2, solid: true }, mark: { x: -7, z: -26, r: 6.2, top: 9, gap: 9, model: "gunung" },
    habitats: [{ id: "abu", sp: "flare_fox", name: "Padang Abu", icon: "🔥", note: "Fenara berlari di abu yang hangat.", x: -19, z: 5, r: 8 }, { id: "bara", sp: "terra_golem", name: "Tebing Bara", icon: "🪨", note: "Batura tahan panas.", x: 19, z: 8, r: 8 }, { id: "kawah", sp: "flare_fox", name: "Kaki Gunung", icon: "🌋", note: "Batunya hangat, dan lavanya terlihat dekat.", x: 9, z: -27, r: 7 }],
    trails: [[[0, 34], [0, 26], [-2, 18], [0, 9], [-1, -8], [1, -18]], [[-1, 14], [-8, 10], [-14, 6]], [[-1.4, 16], [7, 14], [14, 9]], [[0, -12], [3, -20], [6, -25]]],
    spots: [[0, -16, 2], [0, -22, 8], [1, 16.5, 5], [1, 22, 10.5], [2, 7, -24], [2, 12, -29]], loot: [[3.5, 21], [-5, 3], [-24.5, 1.5], [24, 4.5], [-9, -9], [18, -20]], hills: [{ x: 19, z: 8, h: 1.6, r0: 7, r1: 12 }],
    solid: [["kering", 30, 6, 36, 3.2, 0.9, 1.6], ["batulava", 26, 6, 35, 2.4, 0.8, 1.6], ["batulava", 40, 37.5, 44, 2.4, 2, 3.6, true], ["kristal", 8, 8, 34, 4, 0.7, 1.2]], soft: [["semak", 20, 6, 36, 1.4, 0.7, 1.2]],
    theme: { ground: ["#b9806a", "#b07862"], spot: { abu: ["#cbb0a0", "#c2a797"], bara: ["#d98a5c", "#d08154"], kawah: ["#a3645a", "#9a5c52"] }, shore: "#7c4a44", water: "#ff8a2b", hot: true, path: "#e3b98f", sky: ["#ff9d6b", "#ffe0b8"], light: ["#fff0e0", "#d79a7a", 1.9], sun: ["#ffd9a8", 1.8], plants: { leaf: "#d8743c", leaf2: "#f0a04a", stone: "#6b5360", wood: "#6a4638", gold: "#ffb02e", accent: "#ff6a3c" } },
  }),
  langit: makeLand({
    id: "langit", name: "Pulau Langit", icon: "☁️", need: 24, note: "Melayang di atas awan.", hello: "Kita di atas awan! Anginnya sejuk.", seed: 139, edge: 35, rim: -9, exit, start,
    pond: { x: -13, z: -8, r: 5, level: -0.3 }, mark: { x: 2, z: -11, r: 1.1, top: 1.4, gap: 6.5, model: "gerbang" },
    habitats: [{ id: "angin", sp: "zephyr_wolf", name: "Taman Angin", icon: "🍃", note: "Ermira berlari bersama angin.", x: 18, z: 4, r: 8 }, { id: "awan", sp: "volt_lynx", name: "Pilar Petir", icon: "⚡", note: "Voltki memanjat pilar tertinggi.", x: -18, z: 9, r: 7.5 }, { id: "puncak", sp: "zephyr_wolf", name: "Puncak Langit", icon: "🌈", note: "Penjaga langit menunggumu.", x: 3, z: -26, r: 7 }],
    trails: [[[0, 34], [0, 26], [1.5, 17], [0, 8], [2, -6]], [[1, 14], [8, 10], [13, 6]], [[1, 16], [-7, 13], [-13, 10]], [[3, -8], [7, -14], [5, -20], [3.5, -23]]],
    spots: [[0, 15.5, 1.5], [0, 21, 7], [1, -15.5, 7], [1, -20.5, 12], [2, 0.5, -24], [2, 6.5, -28]], loot: [[3.8, 21], [-4, 4], [23.5, 1], [-22.5, 6], [12, -16], [-5, -23]], hills: [{ x: 3, z: -26, h: 1.8, r0: 6.5, r1: 11 }],
    solid: [["pilar", 16, 7, 32, 5, 0.8, 1.4], ["pohon", 18, 7, 33, 3.6, 1, 1.4], ["batu", 10, 6, 32, 2, 0.7, 1.2]], soft: [["semak", 34, 6, 33, 1.4, 0.8, 1.4], ["bunga", 70, 6, 32, 0.6, 0.9, 1.7], ["awan", 26, 41, 62, 6, 1.6, 3.4, true]],
    theme: { ground: ["#9fe3b4", "#96dbac"], spot: { angin: ["#c3f0c0", "#bae8b8"], awan: ["#d9dcf7", "#d0d3f0"], puncak: ["#ffe6f0", "#fbdce8"] }, shore: "#ffffff", water: "#8fdcff", path: "#fff3d6", edge: "#c9b8dd", sky: ["#5aa8ff", "#ffe3f1"], plants: { leaf: "#ff9fc4", leaf2: "#ffc4da", stone: "#d5d9ee", wood: "#a98a78", pink: "#8fc7ff" } },
  }),
};
export const ZONE_IDS = Object.keys(ZONES), OTHER_IDS = ZONE_IDS.filter((k) => k !== "hutan");
/** Kode room bersama tiap tempat. */
export const WORLDS = { hutan: ["TAMA2", "TAMA3", "TAMA4", "TAMA5"], gua: ["GUAK2", "GUAK3", "GUAK4"], danau: ["DANA2", "DANA3", "DANA4"], lembah: ["BARA2", "BARA3", "BARA4"], langit: ["AWAN2", "AWAN3", "AWAN4"] };
/** Penjaga: di tiap tempat ada satu yang istimewa setiap giliran. */
export const GUARD = { fair: { level: "setara", diff: 1 }, great: { level: "sulit", diff: 2 }, every: 600000 };
