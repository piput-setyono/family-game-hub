// Komponen gangsing Tahap 1. Angka hasil penyeimbangan simulasi (tests/unit/gangsing.test.mjs); semua komponen langsung terbuka.
/** Keluarga roh: elemen hanya menentukan tampilan dan jurus, tidak ada elemen yang mengalahkan elemen lain. */
export const FAMILIES = {
  naga:     { name: "Naga", spirit: "Api", color: "#ff6a2b", glow: "#ffc23d", skill: "Terjang Naga", about: "Menerjang dengan benturan paling kuat." },
  serigala: { name: "Serigala", spirit: "Es", color: "#3fb8ff", glow: "#d6f6ff", skill: "Taring Beku", about: "Menerjang, lalu lawan melambat." },
  elang:    { name: "Elang", spirit: "Petir", color: "#ffd02e", glow: "#fff7b0", skill: "Sambar Petir", about: "Terjangan tercepat, menembus sebagian pertahanan." },
  kura:     { name: "Kura-kura", spirit: "Bumi", color: "#46b45a", glow: "#d9b26a", skill: "Benteng Bumi", about: "Benturan yang diterima jauh berkurang." },
  kumbang:  { name: "Macan Kumbang", spirit: "Bayangan", color: "#7a4ce0", glow: "#d59bff", skill: "Cakar Bayangan", about: "Samar sebentar, lalu menyerang." },
  feniks:   { name: "Feniks", spirit: "Cahaya", color: "#ff5c8a", glow: "#fff0c2", skill: "Lahir Kembali", about: "Cahaya memulihkan sekitar 5 putaran. Perlu 70 Tenaga Roh." },
};
const blade = (name, fam, v) => ({ name, fam, atk: v[0], def: v[1], spin: v[2], bal: v[3], spirit: v[4] });
/** SRG, THN, PTR, SMB, ROH */
export const BLADES = {
  cakar_naga: blade("Cakar Naga", "naga", [95, 46, 52, 57, 83]), taring_serigala: blade("Taring Serigala", "serigala", [85, 54, 71, 71, 84]), sayap_elang: blade("Sayap Elang", "elang", [78, 51, 66, 83, 87]),
  tempurung_kura: blade("Tempurung Kura", "kura", [41, 81, 67, 67, 70]), bayangan_kumbang: blade("Bayangan Kumbang", "kumbang", [58, 49, 83, 72, 78]), bulu_feniks: blade("Bulu Feniks", "feniks", [66, 61, 76, 82, 88]),
};
const core = (name, kind, color, about, v) => ({ name, kind, color, about, weight: v[0], stable: v[1], tough: v[2], keep: v[3] });
/** BRT, STB, BTR, PLH */
export const CORES = {
  besi: core("Besi", "berat", "#8d97a8", "Benturan terasa lebih ringan", [90, 60, 92, 45]), standar: core("Standar", "imbang", "#ffb02e", "Sedikit lebih kuat di segala hal", [68, 76, 68, 68]),
  giro: core("Giro", "stabil", "#35c5d6", "Putaran lebih awet", [52, 90, 56, 100]), denyut: core("Denyut", "balas", "#e8508f", "Penyerang ikut kehilangan putaran", [62, 68, 78, 66]),
};
const foot = (name, kind, color, about, v) => ({ name, kind, color, about, speed: v[0], agile: v[1], save: v[2], control: v[3] });
/** CPT, LNC, HMT, KDL */
export const FEET = {
  kilat: foot("Kilat", "serang", "#ff5a4d", "Benturan lebih bertenaga", [112, 101, 54, 66]), penjaga: foot("Penjaga", "tahan", "#3d7bff", "Benturan terasa lebih ringan", [45, 50, 72, 87]),
  luncur: foot("Luncur", "awet", "#3ecf7a", "Putaran lebih hemat", [51, 53, 91, 62]), lentur: foot("Lentur", "luwes", "#a583f2", "Tenaga Roh lebih cepat terisi", [78, 82, 76, 80]),
};
const launcher = (name, color, about, v) => ({ name, color, about, power: v[0], aim: v[1], steady: v[2], ease: v[3] });
export const LAUNCHERS = { tarik: launcher("Tarik", "#ff8f2b", "Bagian hijau lebih lebar", [70, 70, 85, 85]), tepat: launcher("Tepat", "#2fb6d6", "Arah paling lurus", [65, 95, 85, 80]) };
export const SLOTS = { blade: { name: "Bilah", list: BLADES }, core: { name: "Inti", list: CORES }, foot: { name: "Kaki", list: FEET }, launcher: { name: "Peluncur", list: LAUNCHERS } };
export const SLOT_IDS = Object.keys(SLOTS);
export const START_KIT = { blade: "cakar_naga", core: "standar", foot: "lentur", launcher: "tarik" };
/** Rakitan yang selalu sah: bagian yang tidak dikenal diganti bawaan. */
export const cleanKit = (raw) => Object.fromEntries(SLOT_IDS.map((k) => [k, typeof raw?.[k] === "string" && Object.hasOwn(SLOTS[k].list, raw[k]) ? raw[k] : START_KIT[k]]));
/** Gabungan enam kekuatan untuk layar bengkel. */
export function power(kit) {
  const b = BLADES[kit.blade], c = CORES[kit.core], f = FEET[kit.foot]; return { atk: b.atk * 0.65 + c.weight * 0.2 + f.speed * 0.15, def: b.def * 0.55 + c.tough * 0.3 + f.control * 0.15, spin: b.spin * 0.5 + c.keep * 0.25 + f.save * 0.25, bal: b.bal * 0.5 + c.stable * 0.25 + f.control * 0.25, spirit: b.spirit, chase: f.agile, speed: f.speed, weight: c.weight };
}
export const POWER_NAMES = { atk: "Serang", def: "Tahan", spin: "Putaran", bal: "Seimbang", spirit: "Roh", chase: "Kejaran" };
