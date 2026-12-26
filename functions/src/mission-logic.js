// Misi balapan: validasi hasil AI + daftar cadangan. AI hanya menulis judul dan
// cerita serta mengusulkan jenis/target; batas angka dan bonus ditentukan server.
import { MISSION_TYPES } from "../shared/config.js";
import { isUnsafe } from "./sanitize.js";

export const THEMES = {
  pulau: "pulau ajaib penuh kristal", hutan: "hutan jamur raksasa", langit: "kerajaan di atas awan",
  laut: "laguna penuh ikan bercahaya", permen: "negeri permen warna-warni",
};

export const FALLBACK_MISSIONS = [
  { type: "coins", target: 10, title: "Pemburu Koin Bintang", story: "Koin bintang jatuh dari langit. Ayo kumpulkan sebelum malam tiba!" },
  { type: "coins", target: 14, title: "Celengan Naga Kecil", story: "Naga kecil ingin mengisi celengannya. Bantu dia, yuk!" },
  { type: "gems", target: 2, title: "Kristal Pelangi", story: "Kristal pelangi membuat pulau bersinar. Temukan di sepanjang lintasan!" },
  { type: "gems", target: 3, title: "Lampu Mercusuar", story: "Mercusuar butuh kristal agar menyala kembali." },
  { type: "laps", target: 2, title: "Keliling Pulau Ajaib", story: "Sapa semua penghuni pulau dengan berkeliling sampai garis start!" },
  { type: "laps", target: 3, title: "Pengantar Surat Kilat", story: "Surat penting harus sampai ke seluruh pulau. Gas!" },
];

export const fallbackMission = (rnd = Math.random) => ({
  ...FALLBACK_MISSIONS[Math.floor(rnd() * FALLBACK_MISSIONS.length)], source: "cadangan",
});

const clean = (s, max) => String(s).replace(/[\u0000-\u001f<>{}[\]\\`*_#|]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

/** Mengembalikan misi yang aman, atau null bila hasil AI tidak layak dipakai. */
export function validateMission(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const spec = Object.hasOwn(MISSION_TYPES, raw.type) ? MISSION_TYPES[raw.type] : null;
  if (!spec || typeof raw.title !== "string" || typeof raw.story !== "string") return null;
  if (raw.title.length > 80 || raw.story.length > 240) return null;
  const title = clean(raw.title, 40), story = clean(raw.story, 140), n = Math.round(Number(raw.target));
  if (title.length < 4 || story.length < 10 || !Number.isFinite(n)) return null;
  if (/\d/.test(title + story)) return null; // angka hanya boleh berasal dari server
  if (isUnsafe(title) || isUnsafe(story)) return null;
  return { type: raw.type, target: Math.min(spec.max, Math.max(spec.min, n)), title, story, source: "ai" };
}
