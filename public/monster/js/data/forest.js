// Hutan Hijau (murni data): bentuk tanah, tiga tempat hidup, jalan setapak, tanaman, dan titik kemunculan.
import { makeLand } from "./land.js";

export const EDGE = 37, POND = { x: -18, z: 2, r: 6.8, level: -0.32 }, GIANT = { x: 0, z: -3, r: 1.35, top: 6, model: "raksasa" }, START = { x: 0, z: 30.5, a: Math.PI };
/** note = petunjuk untuk pemain saat pertama kali tiba. */
export const HABITATS = [
  { id: "kolam", sp: "aqua_turtle", name: "Kolam Teratai", icon: "🪷", note: "Pinguard suka berenang di sini.", x: -18, z: 2, r: 9 },
  { id: "padang", sp: "leaf_bunny", name: "Padang Bunga", icon: "🌼", note: "Kiwora suka mencari makan di sini.", x: 18, z: 5, r: 8.5 },
  { id: "kristal", sp: "volt_chick", name: "Bukit Kristal", icon: "💎", note: "Swalvolt pemalu. Dekati pelan-pelan.", x: 3, z: -24, r: 8 },
];
export const EXIT = { id: "perahu", name: "Perahu", icon: "⛵", note: "Pulang ke pulaumu kapan saja.", x: 0, z: 34 };
/** Jalan setapak: garis patah dari perahu ke pohon raksasa, lalu ke tiap tempat hidup. */
export const TRAILS = [[[0, 34], [0, 26], [-1, 18], [0.5, 10], [0, 3.5]], [[-0.5, 12], [-6, 9], [-11, 5]], [[0.5, 13], [7, 11], [13, 7]], [[3.2, 1], [6, -6], [5, -13], [3.5, -18]]];
/** Tiap titik: nomor tempat hidup, x, z. Titik ketiga di tiap tempat bisa diisi spesies lain. */
export const SPOTS = [[0, -13.5, 0], [0, -20, 5.5], [0, -20.5, -4], [1, 15, 2], [1, 21, 7], [1, 16, 10.5], [2, -0.5, -21.5], [2, 7, -25.5], [2, 1, -28.5]];
export const WILD_EVERY = 600000, LOOT_EVERY = 900000, MAX_WILD_LEVEL = 20;
/** Barang di tanah. Dua tempat pertama selalu gelembung, supaya pemain tidak pernah kehabisan cara menangkap. */
export const LOOT_SPOTS = [[3.4, 21], [-3.2, 7.5], [-10, 10.5], [-25, 0.5], [10, 13], [24.5, 2], [8.5, -11], [-4.5, -26]];
export const BUBBLE = { id: "gelembung", name: "Gelembung Sahabat", icon: "🫧", color: "#8fe3ff", max: 30, start: 5 };
/** Berapa kali lari dulu bila didekati sambil berlari. */
export const SHY = { volt_chick: 2, leaf_bunny: 1, aqua_turtle: 0 };
/** Peluang tangkap = dasar × (1,3 − sisa HP) + makanan kesukaan + kegagalan sebelumnya, dibatasi 10-95%. */
export const CATCH = { base: { common: 0.7, uncommon: 0.55, rare: 0.4 }, food: 0.15, foodMax: 3, fail: 0.1, min: 0.1, max: 0.95 };
export const TIRED = 0.3, WILD_HARD = { hp: 0.6, attack: 0.55, shards: 1 }, FREED_MAX = 3;

export const FOREST = makeLand({
  id: "hutan", name: "Hutan Hijau", icon: "🌳", need: 1, note: "Rumah Kiwora, Pinguard, dan Swalvolt.", hello: "Cari monster liar di kolam, padang bunga, dan bukit kristal!", seed: 51228, edge: EDGE, pond: POND, mark: GIANT, start: START, exit: EXIT, habitats: HABITATS, trails: TRAILS, spots: SPOTS, loot: LOOT_SPOTS, hills: [{ x: 3, z: -24, h: 1.5, r0: 6.5, r1: 13 }], lilies: 9,
  solid: [["pohon", 30, 6, 36, 3.4, 1.1, 1.6], ["cemara", 24, 12, 36, 2.8, 1.1, 1.7], ["cemara", 40, 37.5, 45, 2.4, 1.5, 2.3, true], ["batu", 12, 6, 35, 2, 0.7, 1.3], ["jamur", 16, 5, 34, 1.6, 0.9, 1.9]],
  placed: [["batang", -8, -9, 0.7, 1.1], ["batang", 11.5, -5, 2.3, 1], ["batang", -9, 20, 1.9, 1.15], ["kristal", 3.5, -25.5, 0.2, 1.25], ["kristal", -2.6, -25, 1.6, 0.8], ["kristal", 8.6, -21.6, 2.6, 0.9], ["kristal", 4.5, -30.2, 4, 0.95]],
  soft: [["semak", 46, 5, 38, 1.2, 0.9, 1.6], ["bunga", 60, 5, 34, 0.6, 0.9, 1.6], ["bunga", 70, 0, 8, 0.5, 1.1, 1.9, true, [18, 5]]],
  theme: { ground: ["#6fcf7c", "#66c674"], spot: { padang: ["#a9e878", "#9fe070"], kristal: ["#b7c3ea", "#adb9e2"] }, shore: "#f1dfa6", water: "#4fc3ea", path: "#e9cf9a" },
});
export const { height, trailDistance, habitatAt, build: buildForest } = FOREST;
