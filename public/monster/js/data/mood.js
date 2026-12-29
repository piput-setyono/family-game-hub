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
export const MOOD_BAD = 0.9, MOOD_LOVE = 1.05, LOVE_TIME = 600000, MOOD_GAP = 240000, ACCIDENT = 240000, MOOD_BOND = 4, NAP = 8;
/** Langkah merawat hewan yang sakit, ditekan berurutan. */
export const CURE = [["💊", "Obat"], ["🧣", "Selimut"], ["❤️", "Elus"]];
export const LOAD = { ko: 1, battle: 3 };
/** Teman hutan sesekali meminta sesuatu lewat balon pikiran. */
export const WISH = { every: 40, last: 100, bond: 4, small: 1, rest: 30000 }, PAL_BOND = 0.1;
