// Perawatan Hewan Utama. Penurunan dihitung per jam dan tidak pernah di bawah FLOOR; paling lama 12 jam sekali buka.
export const FLOOR = 20, OFFLINE_HOURS = 12, START = 85;
export const NEEDS = { h: { name: "Kenyang", icon: "🍎", drop: 7 }, j: { name: "Senang", icon: "😊", drop: 6 }, e: { name: "Segar", icon: "💤", drop: 5 }, c: { name: "Bersih", icon: "🫧", drop: 4 } };
/** Tiap aktivitas: pengaruh ke kebutuhan, bond bila memang dibutuhkan, dan porsi EXP dari kebutuhan yang terisi. */
export const ACTS = {
  feed: { need: "h", add: 24, bond: 1, blood: 12 }, play: { need: "j", add: 22, bond: 2, cost: { e: 5, c: 4 } }, rest: { need: "e", add: 6, bond: 0.25, blood: 4 }, bath: { need: "c", add: 100, bond: 2 }, pet: { need: "j", add: 4, bond: 1 },
};
/** Darah Hewan Utama (0-100%) terbawa dari pertarungan. Pulih sendiri pelan-pelan (per jam), lebih cepat dengan makan, dan paling cepat dengan tidur.
    least = sisa paling sedikit sesudah kalah; start = bagian terkecil saat mulai bertarung, supaya tetap bisa dimainkan. */
export const BLOOD = { hour: 180, least: 10, start: 50, low: 60 };
/** Banyaknya bagian badan yang harus disabuni. */
export const FOAM = 18;
export const CARE_EXP = 1.4, USEFUL = 95, FAVORITE = { add: 8, bond: 1 }, PET_EVERY = 300000, KO_COST = { e: 1.5, h: 1, c: 1 };
/** Bonus EXP latihan menurut kesehatan (rata-rata kebutuhan). Tidak ada pengurangan, jadi monster lapar tetap bisa bermain. */
export const HEALTH_BONUS = [[75, 1.25], [50, 1.1], [0, 1]];
export const FOODS = { apel: { name: "Apel", icon: "🍎", color: "#ff4d4d" }, beri: { name: "Beri Biru", icon: "🫐", color: "#4f6df5" }, mangga: { name: "Mangga", icon: "🥭", color: "#ffb52e" } };
export const FOOD_MAX = 20, FRUIT_EVERY = 900000;
/** Buah tumbuh lagi setiap 15 menit di delapan tempat; jenisnya sama di semua perangkat. */
export const FRUIT_SPOTS = [[7.5, 20], [-8.5, 19.5], [21.5, 9], [22, -8.5], [9, -22.5], [-9.5, -22], [-22, -9], [-21.5, 9.5]];
