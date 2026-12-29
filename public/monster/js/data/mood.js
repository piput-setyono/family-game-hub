// Perasaan Hewan Utama. Hanya muncul saat dimainkan, satu per satu, dan selalu bisa ditolong gratis.
export const MOODS = {
  mules: { icon: "💩", name: "mulas", say: "Perut {n} mulas! Antar ke Toilet, ya", where: "toilet", bad: true },
  bosan: { icon: "🥱", name: "bosan", say: "{n} bosan berlatih terus. Lempar bola di Area Bermain, yuk", where: "bermain", bad: true },
  kantuk: { icon: "😴", name: "mengantuk", say: "{n} mengantuk karena sudah lama bermain. Tidurkan di Rumah Monster. Kamu juga istirahat sebentar, ya", where: "rumah", bad: true },
  sakit: { icon: "🤒", name: "sakit", say: "{n} tidak enak badan. Rawat di Rumah Monster, ya", where: "rumah", bad: true },
  kangen: { icon: "🥺", name: "kangen", say: "{n} kangen sekali padamu. Elus dia, yuk", where: null, bad: false },
};
/** Pemicu: jumlah makan, beban latihan, detik bermain, dan detik dengan kebersihan atau tenaga rendah. */
export const TRIGGER = { eat: 3, act: 10, up: 1800, low: 300, need: 35, away: 8 * 3600000 };
/** Hati (0-100) naik dengan dirawat, dan turun satu tingkat setiap MISSES kali terlambat dilayani. Sekali terlambat hanya dicatat; menolong menghapus satu catatan. f = pengali Serang dan Tahan.
    Tingkat teratas adalah bonus bagi yang selalu menolong tepat waktu (`streak` kali berturut-turut). Tidak pernah turun saat game ditutup. */
export const HEARTS = [
  { id: "sayang", min: 85, streak: 3, f: 1.1, icon: "💖", name: "Sangat disayang" }, { id: "bahagia", min: 85, f: 1.05, icon: "😄", name: "Bahagia" }, { id: "senang", min: 60, f: 1, icon: "😊", name: "Senang" },
  { id: "murung", min: 40, f: 0.95, icon: "😕", name: "Murung" }, { id: "kesal", min: 20, f: 0.9, icon: "😠", name: "Kesal" }, { id: "jengkel", min: 0, f: 0.85, icon: "😡", name: "Jengkel" },
];
/** Kenaikan dari tiap perhatian. late = detik bermain sebelum permintaan, kotoran, atau rasa lapar yang dibiarkan dihitung satu kali terlambat. */
export const HEART = { start: 70, floor: 5, late: 240, help: 15, clean: 8, feed: 4, play: 8, bath: 8, sleep: 0.5, pet: 3 };
export const MISSES = 3, POOPS = 3, LOVE_TIME = 60000, MOOD_GAP = 240000, ACCIDENT = 240000, MOOD_BOND = 4, NAP = 8;
/** Langkah merawat hewan yang sakit, ditekan berurutan. */
export const CURE = [["💊", "Obat"], ["🧣", "Selimut"], ["❤️", "Elus"]];
export const LOAD = { ko: 1, battle: 3 };
/** Teman hutan sesekali meminta sesuatu lewat balon pikiran. */
export const WISH = { every: 40, last: 100, bond: 4, small: 1, rest: 30000 }, PAL_BOND = 0.1;
