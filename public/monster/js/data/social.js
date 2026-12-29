// Bermain bersama: angka dan pilihan tetap. Tidak ada obrolan teks; komunikasi hanya lewat sapaan siap pakai.
/** Kode room Hutan Bersama. Pemain mengisi yang paling ramai dulu, supaya berkumpul. */
export const WORLDS = ["TAMA2", "TAMA3", "TAMA4", "TAMA5"], SEATS = 6;
/** Tanda pada posisi: sedang apa pemain itu. */
export const DOING = { jalan: 0, tarung: 1, pergi: 2 };
export const EMOTES = [["👋", "Halo!"], ["😄", "Senang!"], ["❤️", "Aku suka!"], ["👍", "Hebat!"], ["🎉", "Hore!"], ["🙏", "Terima kasih!"], ["🏃", "Ayo ikut aku!"], ["⭐", "Cari bintang, yuk!"]];
export const EMOTE_LAST = 4500, FRIENDS = 8, LOGS = 6;
/** Bintang Jatuh: dikumpulkan bersama; tiap giliran selama EVERY. */
export const STARS = { count: 8, every: 240000, daily: 5 };
/** even = penyeimbang antar-spesies, dicari dengan ribuan tanding simulasi. */
/** Tanding Persahabatan: level disamakan, tanpa pendamping, tanpa EXP, dan tanpa hukuman. */
export const PVP = { level: 50, hp: 1, time: 90, gone: 15000, wait: 20000, ready: 25000, daily: 3, element: 0.5, reach: 0.4, even: { flare_fox: 0.92, aqua_drake: 1.05, leaf_guardian: 0.96, volt_lynx: 1.02, terra_golem: 0.98, zephyr_wolf: 1.055 } };
export const HATS = { pita: { name: "Pita Merah", icon: "🎀", wins: 1 }, topi: { name: "Topi Pesta", icon: "🥳", wins: 5 }, mahkota: { name: "Mahkota Juara", icon: "👑", wins: 15 } };
