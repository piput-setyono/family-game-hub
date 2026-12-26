// Konstanta permainan yang dipakai BERSAMA oleh klien dan Cloud Functions.
// Sumber asli: functions/shared. Salinan klien dibuat oleh `npm run sync`.
export const ROOM = {
  CODE_ALPHABET: "ABCDEFGHJKMNPQRSTUVWXYZ23456789", // tanpa I, L, O, 0, 1 agar anak tidak salah baca
  CODE_LENGTH: 5,
  MIN_PLAYERS: 2,
  MAX_PLAYERS: 6,
  TTL_MS: 2 * 60 * 60 * 1000, // room kedaluwarsa 2 jam setelah aktivitas terakhir
  NAME_MAX: 14,
  HOST_OFFLINE_MS: 8000, // host boleh digantikan setelah offline selama ini
  STALE_PLAYER_MS: 20000, // pemain offline dikeluarkan saat balapan baru dimulai
};

export const RACE = {
  COUNTDOWN_MS: 5000,
  DURATION_MS: 120000,
  GRACE_MS: 1500, // waktu tambahan bagi klaim terakhir untuk tiba di server
};

export const SCORE = { COIN: 10, GEM: 30, LAP: 50, MISSION: 50 };

export const ITEM = {
  COINS: 30,
  GEMS: 5,
  RESPAWN_MS: 9000,
  PICKUP_RADIUS: 46,
};

export const PHYSICS = {
  BASE_SPEED: 330,
  BOOST_FACTOR: 1.45,
  KART_RADIUS: 24,
  MAX_SPEED: 520, // batas mutlak; dipakai server & security rules untuk menolak teleport
};

// Karakter = pengemudi + kart. Selisih statistik kecil supaya adil untuk anak.
export const CHARACTERS = {
  fox:    { name: "Rubi",  animal: "Rubah",   emoji: "🦊", color: 0xff7f5c, accent: 0xffe08a, speed: 1.00, accel: 1.05, turn: 1.00 },
  panda:  { name: "Pompo", animal: "Panda",   emoji: "🐼", color: 0x4f8cff, accent: 0xffffff, speed: 1.04, accel: 0.94, turn: 0.97 },
  frog:   { name: "Kodi",  animal: "Katak",   emoji: "🐸", color: 0x3ecf7a, accent: 0xfff27a, speed: 0.98, accel: 1.02, turn: 1.08 },
  tiger:  { name: "Tora",  animal: "Harimau", emoji: "🐯", color: 0xffc53d, accent: 0x15306b, speed: 1.05, accel: 0.97, turn: 0.93 },
  bunny:  { name: "Lulu",  animal: "Kelinci", emoji: "🐰", color: 0xff8fc0, accent: 0xffffff, speed: 0.97, accel: 1.10, turn: 1.04 },
  dragon: { name: "Nago",  animal: "Naga",    emoji: "🐲", color: 0x22c7c9, accent: 0xff9f43, speed: 1.02, accel: 0.98, turn: 1.00 },
};
export const CHARACTER_IDS = Object.keys(CHARACTERS);

export const MISSION_TYPES = {
  coins: { min: 6, max: 20, text: (n) => `Kumpulkan ${n} koin` },
  gems:  { min: 1, max: 4,  text: (n) => `Ambil ${n} kristal` },
  laps:  { min: 1, max: 4,  text: (n) => `Selesaikan ${n} putaran` },
};

export const missionGoal = (m) => MISSION_TYPES[m?.type]?.text(m.target) ?? "";
