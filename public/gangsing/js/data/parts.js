// Katalog 60 komponen gangsing. Angka hasil penyeimbangan simulasi (tests/unit/gangsing.test.mjs); mahal tidak berarti lebih kuat.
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
/** SRG, THN, PTR, SMB, ROH. Model pertama tiap keluarga berasal dari Tahap 1. */
export const BLADES = {
  cakar_naga: blade("Cakar Naga", "naga", [95, 46, 52, 57, 83]), kuku_naga: blade("Kuku Naga", "naga", [88, 57, 52, 61, 82]), sayap_naga: blade("Sayap Naga", "naga", [76, 61, 61, 76, 85]), raja_naga: blade("Raja Naga", "naga", [75, 64, 59, 64, 87]),
  taring_serigala: blade("Taring Serigala", "serigala", [85, 54, 71, 71, 84]), cakar_serigala: blade("Cakar Serigala", "serigala", [90, 53, 67, 72, 88]), serigala_beku: blade("Serigala Beku", "serigala", [63, 63, 84, 74, 83]), serigala_alfa: blade("Serigala Alfa", "serigala", [70, 64, 73, 74, 87]),
  sayap_elang: blade("Sayap Elang", "elang", [78, 51, 66, 83, 87]), cakar_elang: blade("Cakar Elang", "elang", [90, 47, 58, 69, 84]), paruh_elang: blade("Paruh Elang", "elang", [97, 43, 53, 64, 91]), raja_elang: blade("Raja Elang", "elang", [78, 57, 63, 74, 89]),
  tempurung_kura: blade("Tempurung Kura", "kura", [41, 81, 67, 67, 70]), penjaga_kura: blade("Penjaga Kura", "kura", [44, 79, 63, 69, 71]), benteng_kura: blade("Benteng Kura", "kura", [46, 80, 60, 67, 74]), raksasa_kura: blade("Raksasa Kura", "kura", [50, 70, 61, 62, 75]),
  bayangan_kumbang: blade("Bayangan Kumbang", "kumbang", [58, 49, 83, 72, 78]), cakar_kumbang: blade("Cakar Kumbang", "kumbang", [69, 41, 79, 65, 76]), taring_kumbang: blade("Taring Kumbang", "kumbang", [78, 38, 76, 62, 78]), hantu_kumbang: blade("Hantu Kumbang", "kumbang", [63, 50, 75, 69, 80]),
  bulu_feniks: blade("Bulu Feniks", "feniks", [66, 61, 76, 82, 88]), sayap_feniks: blade("Sayap Feniks", "feniks", [68, 63, 73, 82, 84]), api_feniks: blade("Api Feniks", "feniks", [79, 56, 71, 76, 95]), feniks_abadi: blade("Feniks Abadi", "feniks", [66, 66, 74, 78, 89]),
};
const core = (name, kind, color, about, v) => ({ name, kind, color, about, weight: v[0], stable: v[1], tough: v[2], keep: v[3] });
/** BRT, STB, BTR, PLH */
export const CORES = {
  besi: core("Besi", "berat", "#8d97a8", "Benturan terasa lebih ringan", [90, 60, 92, 45]), titan: core("Titan", "berat", "#5b6b8c", "Benturan terasa lebih ringan", [95, 75, 95, 40]), zirah: core("Zirah", "berat", "#b98a4a", "Benturan terasa lebih ringan", [84, 80, 91, 50]), penghancur: core("Penghancur", "berat", "#b5473c", "Benturan terasa lebih ringan", [100, 66, 89, 43]),
  standar: core("Standar", "imbang", "#ffb02e", "Sedikit lebih kuat di segala hal", [68, 76, 68, 68]), sumbu: core("Sumbu", "imbang", "#ffd95a", "Sedikit lebih kuat di segala hal", [60, 90, 60, 80]), orbit: core("Orbit", "imbang", "#ff8a3d", "Sedikit lebih kuat di segala hal", [67, 86, 65, 74]), prima: core("Prima", "imbang", "#f0c987", "Sedikit lebih kuat di segala hal", [68, 83, 65, 76]),
  giro: core("Giro", "stabil", "#35c5d6", "Putaran lebih awet", [52, 90, 56, 100]), cincin: core("Cincin", "stabil", "#4aa8ff", "Putaran lebih awet", [59, 90, 59, 86]), poros: core("Poros", "stabil", "#2fd0a5", "Putaran lebih awet", [52, 102, 52, 98]), nova: core("Nova", "stabil", "#8ae3ff", "Putaran lebih awet", [60, 88, 60, 84]),
  denyut: core("Denyut", "balas", "#e8508f", "Penyerang ikut kehilangan putaran", [62, 68, 78, 66]), geser: core("Geser", "balas", "#c94bd6", "Penyerang ikut kehilangan putaran", [69, 64, 78, 64]), bentur: core("Bentur", "balas", "#ff6b6b", "Penyerang ikut kehilangan putaran", [70, 56, 85, 56]), balik: core("Balik", "balas", "#8a5cf0", "Penyerang ikut kehilangan putaran", [63, 66, 77, 69]),
};
const foot = (name, kind, color, about, v) => ({ name, kind, color, about, speed: v[0], agile: v[1], save: v[2], control: v[3] });
/** CPT, LNC, HMT, KDL */
export const FEET = {
  kilat: foot("Kilat", "serang", "#ff5a4d", "Benturan lebih bertenaga", [112, 101, 54, 66]), pacu: foot("Pacu", "serang", "#ff8a2b", "Benturan lebih bertenaga", [104, 102, 54, 73]), spiral: foot("Spiral", "serang", "#ff4f8a", "Benturan lebih bertenaga", [98, 105, 55, 78]), badai: foot("Badai", "serang", "#d8344a", "Benturan lebih bertenaga", [114, 107, 50, 76]),
  penjaga: foot("Penjaga", "tahan", "#3d7bff", "Benturan terasa lebih ringan", [45, 50, 72, 87]), dinding: foot("Dinding", "tahan", "#6b83b5", "Benturan terasa lebih ringan", [40, 45, 81, 84]), jangkar: foot("Jangkar", "tahan", "#2b4fa8", "Benturan terasa lebih ringan", [35, 39, 82, 79]), benteng: foot("Benteng", "tahan", "#7a92ff", "Benturan terasa lebih ringan", [48, 51, 77, 82]),
  luncur: foot("Luncur", "awet", "#3ecf7a", "Putaran lebih hemat", [51, 53, 91, 62]), apung: foot("Apung", "awet", "#7fe3b0", "Putaran lebih hemat", [45, 57, 87, 69]), lingkar: foot("Lingkar", "awet", "#a5d84a", "Putaran lebih hemat", [49, 58, 76, 72]), abadi: foot("Abadi", "awet", "#1fa88a", "Putaran lebih hemat", [47, 61, 81, 73]),
  lentur: foot("Lentur", "luwes", "#a583f2", "Tenaga Roh lebih cepat terisi", [78, 82, 76, 80]), ubah: foot("Ubah", "luwes", "#d68bff", "Tenaga Roh lebih cepat terisi", [79, 87, 74, 84]), putar: foot("Putar", "luwes", "#7d6bff", "Tenaga Roh lebih cepat terisi", [71, 86, 78, 83]), mahir: foot("Mahir", "luwes", "#ff9fe0", "Tenaga Roh lebih cepat terisi", [75, 83, 75, 83]),
};
const launcher = (name, color, about, v) => ({ name, color, about, power: v[0], aim: v[1], steady: v[2], ease: v[3] });
export const LAUNCHERS = {
  tarik: launcher("Tarik", "#ff8f2b", "Bagian hijau lebih lebar", [70, 70, 85, 85]), tepat: launcher("Tepat", "#2fb6d6", "Arah paling lurus", [65, 95, 85, 80]), tali: launcher("Tali", "#7ccf3e", "Seimbang antara tenaga dan ketepatan", [80, 78, 75, 75]), kuat: launcher("Kuat", "#e0413a", "Ayunan paling kencang, tetapi bagian hijau sempit", [95, 65, 65, 65]),
};
/** Komponen Tahap 1: dimiliki semua pemain sejak awal. */
export const FREE = { blade: ["cakar_naga", "taring_serigala", "sayap_elang", "tempurung_kura", "bayangan_kumbang", "bulu_feniks"], core: ["besi", "standar", "giro", "denyut"], foot: ["kilat", "penjaga", "luncur", "lentur"], launcher: ["tarik", "tepat"] };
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
