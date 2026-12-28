// Perawatan Hewan Utama. Penurunan dihitung per jam dan tidak pernah di bawah FLOOR; paling lama 12 jam sekali buka.
export const FLOOR = 20, OFFLINE_HOURS = 12, START = 85;
export const NEEDS = { h: { name: "Kenyang", icon: "🍎", drop: 7 }, j: { name: "Senang", icon: "😊", drop: 6 }, e: { name: "Segar", icon: "💤", drop: 5 }, c: { name: "Bersih", icon: "🫧", drop: 4 } };
/** Tiap aktivitas: pengaruh ke kebutuhan, bond bila memang dibutuhkan, dan porsi EXP dari kebutuhan yang terisi. */
export const ACTS = {
  feed: { need: "h", add: 24, bond: 1 }, play: { need: "j", add: 22, bond: 2, cost: { e: 5, c: 4 } }, rest: { need: "e", add: 6, bond: 0.25 }, bath: { need: "c", add: 100, bond: 2 }, pet: { need: "j", add: 4, bond: 1 },
};
/** Bagian badan yang disabuni, dalam ukuran model: ke samping, tinggi, ke depan. Semuanya menghadap kamera saat mandi. */
export const FOAM = [[0, 1.2, 0.3], [0.22, 1.12, 0.36], [-0.2, 1.1, 0.42], [0.33, 0.86, 0.32], [0.24, 0.7, 0.5], [-0.12, 0.68, 0.58], [0.1, 0.46, 0.25], [0.2, 0.52, 0.06], [0.05, 0.63, -0.08], [0.24, 0.42, -0.16], [0.16, 0.6, -0.28], [0.21, 0.36, -0.38], [0.21, 0.2, 0.12], [-0.1, 0.2, 0.17], [0.21, 0.2, -0.32], [0.13, 0.62, -0.6], [0.17, 0.85, -0.78], [0.12, 1.06, -0.72]];
export const CARE_EXP = 1.4, USEFUL = 95, FAVORITE = { add: 8, bond: 1 }, PET_EVERY = 300000, KO_COST = { e: 1.5, h: 1, c: 1 };
/** Bonus EXP latihan menurut kesehatan (rata-rata kebutuhan). Tidak ada pengurangan, jadi monster lapar tetap bisa bermain. */
export const HEALTH_BONUS = [[75, 1.25], [50, 1.1], [0, 1]];
export const FOODS = { apel: { name: "Apel", icon: "🍎", color: "#ff4d4d" }, beri: { name: "Beri Biru", icon: "🫐", color: "#4f6df5" }, mangga: { name: "Mangga", icon: "🥭", color: "#ffb52e" } };
export const FOOD_MAX = 20, FRUIT_EVERY = 900000;
/** Buah tumbuh lagi setiap 15 menit di delapan tempat; jenisnya sama di semua perangkat. */
export const FRUIT_SPOTS = [[7.5, 20], [-8.5, 19.5], [21.5, 9], [22, -8.5], [9, -22.5], [-9.5, -22], [-22, -9], [-21.5, 9.5]];
