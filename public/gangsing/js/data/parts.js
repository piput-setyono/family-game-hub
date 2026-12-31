// Katalog 60 komponen gangsing. Angka hasil penyeimbangan simulasi (tests/unit/gangsing.test.mjs); mahal tidak berarti lebih kuat.
/** Keluarga roh: elemen hanya menentukan tampilan dan jurus, tidak ada elemen yang mengalahkan elemen lain. */
export const FAMILIES = {
  naga:     { name: "Naga", spirit: "Api", color: "#ff6a2b", glow: "#ffc23d", skill: "Terjang Naga", about: "Menerjang dengan benturan paling kuat.", ultra: "Amukan Naga Langit", ultraAbout: "Terjangan raksasa dengan benturan terkuat." },
  serigala: { name: "Serigala", spirit: "Es", color: "#3fb8ff", glow: "#d6f6ff", skill: "Taring Beku", about: "Menerjang, lalu lawan melambat.", ultra: "Badai Serigala Kutub", ultraAbout: "Semua lawan melambat, lalu diterjang." },
  elang:    { name: "Elang", spirit: "Petir", color: "#ffd02e", glow: "#fff7b0", skill: "Sambar Petir", about: "Terjangan tercepat, menembus sebagian pertahanan.", ultra: "Penghakiman Elang Badai", ultraAbout: "Sambaran kilat yang menembus pertahanan." },
  kura:     { name: "Kura-kura", spirit: "Bumi", color: "#46b45a", glow: "#d9b26a", skill: "Benteng Bumi", about: "Benturan yang diterima jauh berkurang.", ultra: "Penjaga Bumi", ultraAbout: "Guncangan mendorong semua lawan, lalu perisai panjang." },
  kumbang:  { name: "Macan Kumbang", spirit: "Bayangan", color: "#7a4ce0", glow: "#d59bff", skill: "Cakar Bayangan", about: "Samar sebentar, lalu menyerang.", ultra: "Gerhana Bayangan", ultraAbout: "Samar lebih lama, lalu serangan mendadak." },
  feniks:   { name: "Feniks", spirit: "Cahaya", color: "#ff5c8a", glow: "#fff0c2", skill: "Lahir Kembali", about: "Cahaya memulihkan putaran selama 2 detik.", ultra: "Kebangkitan Feniks", ultraAbout: "Memulihkan banyak putaran, juga untuk teman satu tim." },
};
const blade = (name, fam, v) => ({ name, fam, atk: v[0], def: v[1], spin: v[2], bal: v[3], spirit: v[4] });
/** SRG, THN, PTR, SMB, ROH. Model pertama tiap keluarga berasal dari Tahap 1. */
export const BLADES = {
  cakar_naga: blade("Cakar Naga", "naga", [96, 47, 53, 58, 83]), kuku_naga: blade("Kuku Naga", "naga", [88, 57, 52, 61, 82]), sayap_naga: blade("Sayap Naga", "naga", [76, 61, 61, 76, 85]), raja_naga: blade("Raja Naga", "naga", [76, 65, 60, 65, 87]),
  taring_serigala: blade("Taring Serigala", "serigala", [85, 54, 71, 71, 84]), cakar_serigala: blade("Cakar Serigala", "serigala", [90, 53, 67, 72, 88]), serigala_beku: blade("Serigala Beku", "serigala", [67, 67, 89, 79, 83]), serigala_alfa: blade("Serigala Alfa", "serigala", [72, 66, 75, 76, 87]),
  sayap_elang: blade("Sayap Elang", "elang", [80, 52, 68, 85, 87]), cakar_elang: blade("Cakar Elang", "elang", [91, 48, 59, 70, 84]), paruh_elang: blade("Paruh Elang", "elang", [97, 43, 53, 64, 91]), raja_elang: blade("Raja Elang", "elang", [78, 57, 63, 74, 89]),
  tempurung_kura: blade("Tempurung Kura", "kura", [39, 77, 64, 64, 70]), penjaga_kura: blade("Penjaga Kura", "kura", [43, 77, 61, 67, 71]), benteng_kura: blade("Benteng Kura", "kura", [45, 78, 58, 65, 74]), raksasa_kura: blade("Raksasa Kura", "kura", [50, 69, 61, 62, 75]),
  bayangan_kumbang: blade("Bayangan Kumbang", "kumbang", [56, 47, 80, 70, 78]), cakar_kumbang: blade("Cakar Kumbang", "kumbang", [68, 41, 78, 64, 76]), taring_kumbang: blade("Taring Kumbang", "kumbang", [74, 36, 72, 59, 78]), hantu_kumbang: blade("Hantu Kumbang", "kumbang", [60, 48, 72, 66, 80]),
  bulu_feniks: blade("Bulu Feniks", "feniks", [68, 63, 79, 85, 88]), sayap_feniks: blade("Sayap Feniks", "feniks", [70, 66, 73, 82, 84]), api_feniks: blade("Api Feniks", "feniks", [81, 57, 72, 78, 95]), feniks_abadi: blade("Feniks Abadi", "feniks", [67, 67, 75, 79, 89]),
};
const core = (name, kind, color, about, v) => ({ name, kind, color, about, weight: v[0], stable: v[1], tough: v[2], keep: v[3] });
/** BRT, STB, BTR, PLH */
export const CORES = {
  besi: core("Besi", "berat", "#8d97a8", "Benturan terasa lebih ringan", [79, 53, 81, 39]), titan: core("Titan", "berat", "#5b6b8c", "Benturan terasa lebih ringan", [79, 62, 79, 33]), zirah: core("Zirah", "berat", "#b98a4a", "Benturan terasa lebih ringan", [73, 69, 79, 43]), penghancur: core("Penghancur", "berat", "#b5473c", "Benturan terasa lebih ringan", [87, 57, 77, 37]),
  standar: core("Standar", "imbang", "#ffb02e", "Sedikit lebih kuat di segala hal", [68, 75, 68, 68]), sumbu: core("Sumbu", "imbang", "#ffd95a", "Sedikit lebih kuat di segala hal", [61, 91, 61, 81]), orbit: core("Orbit", "imbang", "#ff8a3d", "Sedikit lebih kuat di segala hal", [64, 83, 62, 71]), prima: core("Prima", "imbang", "#f0c987", "Sedikit lebih kuat di segala hal", [67, 82, 64, 75]),
  giro: core("Giro", "stabil", "#35c5d6", "Putaran lebih awet", [58, 101, 63, 112]), cincin: core("Cincin", "stabil", "#4aa8ff", "Putaran lebih awet", [66, 101, 66, 96]), poros: core("Poros", "stabil", "#2fd0a5", "Putaran lebih awet", [59, 115, 59, 110]), nova: core("Nova", "stabil", "#8ae3ff", "Putaran lebih awet", [70, 93, 69, 90]),
  denyut: core("Denyut", "balas", "#e8508f", "Penyerang ikut kehilangan putaran", [64, 70, 80, 68]), geser: core("Geser", "balas", "#c94bd6", "Penyerang ikut kehilangan putaran", [73, 67, 82, 67]), bentur: core("Bentur", "balas", "#ff6b6b", "Penyerang ikut kehilangan putaran", [72, 58, 88, 58]), balik: core("Balik", "balas", "#8a5cf0", "Penyerang ikut kehilangan putaran", [66, 69, 81, 72]),
};
const foot = (name, kind, color, about, v) => ({ name, kind, color, about, speed: v[0], agile: v[1], save: v[2], control: v[3] });
/** CPT, LNC, HMT, KDL */
export const FEET = {
  kilat: foot("Kilat", "serang", "#ff5a4d", "Benturan lebih bertenaga", [110, 99, 53, 65]), pacu: foot("Pacu", "serang", "#ff8a2b", "Benturan lebih bertenaga", [100, 98, 52, 70]), spiral: foot("Spiral", "serang", "#ff4f8a", "Benturan lebih bertenaga", [93, 100, 52, 74]), badai: foot("Badai", "serang", "#d8344a", "Benturan lebih bertenaga", [105, 99, 46, 70]),
  penjaga: foot("Penjaga", "tahan", "#3d7bff", "Benturan terasa lebih ringan", [47, 53, 76, 92]), dinding: foot("Dinding", "tahan", "#6b83b5", "Benturan terasa lebih ringan", [43, 49, 88, 91]), jangkar: foot("Jangkar", "tahan", "#2b4fa8", "Benturan terasa lebih ringan", [40, 45, 95, 91]), benteng: foot("Benteng", "tahan", "#7a92ff", "Benturan terasa lebih ringan", [53, 56, 85, 90]),
  luncur: foot("Luncur", "awet", "#3ecf7a", "Putaran lebih hemat", [67, 69, 119, 81]), apung: foot("Apung", "awet", "#7fe3b0", "Putaran lebih hemat", [56, 71, 108, 85]), lingkar: foot("Lingkar", "awet", "#a5d84a", "Putaran lebih hemat", [63, 75, 98, 93]), abadi: foot("Abadi", "awet", "#1fa88a", "Putaran lebih hemat", [58, 76, 100, 90]),
  lentur: foot("Lentur", "luwes", "#a583f2", "Tenaga Roh lebih cepat terisi", [56, 59, 55, 57]), ubah: foot("Ubah", "luwes", "#d68bff", "Tenaga Roh lebih cepat terisi", [58, 64, 54, 62]), putar: foot("Putar", "luwes", "#7d6bff", "Tenaga Roh lebih cepat terisi", [53, 64, 58, 61]), mahir: foot("Mahir", "luwes", "#ff9fe0", "Tenaga Roh lebih cepat terisi", [54, 60, 56, 60]),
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
