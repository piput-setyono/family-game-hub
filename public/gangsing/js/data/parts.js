// Katalog 60 komponen gangsing dan enam Roh. Angka hasil penyeimbangan simulasi (tests/unit/gangsing.test.mjs); mahal tidak berarti lebih kuat.
/** grown = nama jurus sejak evolusi Hebat (tingkat 2), grownAbout = akibat tambahannya; deep = warna ketiga sejak tingkat itu.
 *  Roh: menentukan Jurus, Pamungkas, dan satu manfaat kecil. Tidak ada Roh yang mengalahkan Roh lain. */
export const FAMILIES = {
  naga:     { name: "Naga", spirit: 84, gift: "Benturan sedikit lebih kuat", element: "Api", color: "#ff6a2b", glow: "#ffc23d", deep: "#39c8ff", grown: "Terjang Naga Membara", grownAbout: "Lawan yang terkena terbakar sebentar dan kehilangan sedikit putaran.", skill: "Terjang Naga", about: "Menerjang dengan benturan paling kuat.", ultra: "Amukan Naga Langit", ultraAbout: "Terjangan raksasa dengan benturan terkuat." },
  serigala: { name: "Serigala", spirit: 86, gift: "Rakitan lebih sulit terlepas", element: "Es", color: "#3fb8ff", glow: "#d6f6ff", deep: "#b79cff", grown: "Taring Beku Abadi", grownAbout: "Lawan melambat lebih lama.", skill: "Taring Beku", about: "Menerjang, lalu lawan melambat.", ultra: "Badai Serigala Kutub", ultraAbout: "Semua lawan melambat, lalu diterjang." },
  elang:    { name: "Elang", spirit: 88, gift: "Dorong lebih cepat siap", element: "Petir", color: "#ffd02e", glow: "#fff7b0", deep: "#9a6bff", grown: "Sambar Petir Ganda", grownAbout: "Dorong langsung siap dipakai lagi.", skill: "Sambar Petir", about: "Terjangan tercepat, menembus sebagian pertahanan.", ultra: "Penghakiman Elang Badai", ultraAbout: "Sambaran kilat yang menembus pertahanan." },
  kura:     { name: "Kura-kura", spirit: 73, gift: "Benturan terasa sedikit lebih ringan", element: "Bumi", color: "#46b45a", glow: "#d9b26a", deep: "#ffd84d", grown: "Benteng Bumi Bergetar", grownAbout: "Lawan di dekatnya terdorong menjauh.", skill: "Benteng Bumi", about: "Benturan yang diterima jauh berkurang.", ultra: "Penjaga Bumi", ultraAbout: "Guncangan mendorong semua lawan, lalu perisai panjang." },
  kumbang:  { name: "Macan Kumbang", spirit: 78, gift: "Tenaga Roh lebih cepat terisi", element: "Bayangan", color: "#7a4ce0", glow: "#d59bff", deep: "#ff5ad0", grown: "Cakar Bayangan Malam", grownAbout: "Samar lebih lama.", skill: "Cakar Bayangan", about: "Samar sebentar, lalu menyerang.", ultra: "Gerhana Bayangan", ultraAbout: "Samar lebih lama, lalu serangan mendadak." },
  feniks:   { name: "Feniks", spirit: 89, gift: "Putaran sedikit lebih hemat", element: "Cahaya", color: "#ff5c8a", glow: "#fff0c2", deep: "#6ff0e0", grown: "Lahir Kembali Bersinar", grownAbout: "Lepas dari efek lambat dan api lawan.", skill: "Lahir Kembali", about: "Cahaya memulihkan putaran selama 2 detik.", ultra: "Kebangkitan Feniks", ultraAbout: "Memulihkan banyak putaran, juga untuk teman satu tim." },
};
const blade = (name, kind, color, v) => ({ name, kind, color, atk: v[0], def: v[1], spin: v[2], bal: v[3] });
/** Gaya bertarung komputer mengikuti jenis Kakinya; angka gangsingnya tidak berubah. */
export const STYLES = { serang: "Galak", tahan: "Bertahan", awet: "Sabar", luwes: "Cerdik" }, styleOf = (kit) => STYLES[FEET[kit.foot].kind];
/** Bentuk Bilah. looks = gaya hiasannya dan jejak cahayanya saat berputar. */
export const SHAPES = { taji: "Taji melengkung, berjejak pusaran", gergaji: "Gigi gergaji, berjejak roda bergerigi", sayap: "Bulu bertumpuk, berjejak sayap", perisai: "Pelat tebal, berjejak cincin", sabit: "Mata pisau melengkung, berjejak bulan sabit", kelopak: "Kelopak bertingkat, berjejak bunga" };
/** SRG, THN, PTR, SMB. Model pertama tiap bentuk dimiliki sejak awal. */
export const BLADES = {
  cakar_naga: blade("Taji", "taji", "#ff6a2b", [96, 47, 53, 58]), kuku_naga: blade("Cakar", "taji", "#d9432b", [86, 55, 51, 59]), sayap_naga: blade("Pedang", "taji", "#ffa62e", [72, 58, 58, 72]), raja_naga: blade("Mahkota", "taji", "#b0353a", [73, 62, 58, 62]),
  taring_serigala: blade("Gergaji", "gergaji", "#3fb8ff", [79, 50, 66, 66]), cakar_serigala: blade("Gerigi", "gergaji", "#2b7fd0", [83, 49, 62, 67]), serigala_beku: blade("Kapak", "gergaji", "#86d6ff", [61, 61, 81, 72]), serigala_alfa: blade("Bintang", "gergaji", "#4a5bd6", [66, 60, 69, 69]),
  sayap_elang: blade("Sayap", "sayap", "#ffd02e", [76, 49, 64, 80]), cakar_elang: blade("Baling", "sayap", "#f0982a", [88, 47, 57, 68]), paruh_elang: blade("Panah", "sayap", "#ffe36b", [97, 43, 53, 64]), raja_elang: blade("Kipas", "sayap", "#d99a1f", [76, 55, 61, 72]),
  tempurung_kura: blade("Perisai", "perisai", "#46b45a", [45, 88, 73, 73]), penjaga_kura: blade("Tameng", "perisai", "#8fae3c", [47, 85, 67, 74]), benteng_kura: blade("Tembok", "perisai", "#2f9f8a", [49, 86, 64, 71]), raksasa_kura: blade("Kubah", "perisai", "#2f8450", [57, 78, 69, 70]),
  bayangan_kumbang: blade("Sabit", "sabit", "#7a4ce0", [62, 52, 89, 78]), cakar_kumbang: blade("Celurit", "sabit", "#b05cf0", [74, 45, 85, 70]), taring_kumbang: blade("Bumerang", "sabit", "#5a43c0", [82, 40, 80, 65]), hantu_kumbang: blade("Bulan", "sabit", "#b79cff", [66, 53, 79, 72]),
  bulu_feniks: blade("Kelopak", "kelopak", "#ff5c8a", [63, 58, 73, 79]), sayap_feniks: blade("Teratai", "kelopak", "#ff8fc4", [65, 62, 68, 77]), api_feniks: blade("Matahari", "kelopak", "#ff7a3d", [74, 52, 65, 71]), feniks_abadi: blade("Mawar", "kelopak", "#d8346c", [63, 63, 70, 74]),
};
const core = (name, kind, color, about, v) => ({ name, kind, color, about, weight: v[0], stable: v[1], tough: v[2], keep: v[3] });
/** BRT, STB, BTR, PLH */
export const CORES = {
  besi: core("Besi", "berat", "#8d97a8", "Benturan terasa lebih ringan", [83, 55, 85, 41]), titan: core("Titan", "berat", "#5b6b8c", "Benturan terasa lebih ringan", [82, 64, 82, 34]), zirah: core("Zirah", "berat", "#b98a4a", "Benturan terasa lebih ringan", [76, 72, 82, 45]), penghancur: core("Penghancur", "berat", "#b5473c", "Benturan terasa lebih ringan", [89, 58, 79, 38]),
  standar: core("Standar", "imbang", "#ffb02e", "Sedikit lebih kuat di segala hal", [66, 73, 66, 66]), sumbu: core("Sumbu", "imbang", "#ffd95a", "Sedikit lebih kuat di segala hal", [59, 89, 59, 79]), orbit: core("Orbit", "imbang", "#ff8a3d", "Sedikit lebih kuat di segala hal", [65, 85, 63, 73]), prima: core("Prima", "imbang", "#f0c987", "Sedikit lebih kuat di segala hal", [66, 79, 62, 74]),
  giro: core("Giro", "stabil", "#35c5d6", "Putaran lebih awet", [59, 102, 64, 113]), cincin: core("Cincin", "stabil", "#4aa8ff", "Putaran lebih awet", [64, 99, 64, 94]), poros: core("Poros", "stabil", "#2fd0a5", "Putaran lebih awet", [60, 116, 60, 111]), nova: core("Nova", "stabil", "#8ae3ff", "Putaran lebih awet", [68, 90, 67, 87]),
  denyut: core("Denyut", "balas", "#e8508f", "Penyerang ikut kehilangan putaran", [65, 72, 82, 70]), geser: core("Geser", "balas", "#c94bd6", "Penyerang ikut kehilangan putaran", [70, 64, 79, 64]), bentur: core("Bentur", "balas", "#ff6b6b", "Penyerang ikut kehilangan putaran", [71, 57, 87, 57]), balik: core("Balik", "balas", "#8a5cf0", "Penyerang ikut kehilangan putaran", [65, 68, 80, 71]),
};
const foot = (name, kind, color, about, v) => ({ name, kind, color, about, speed: v[0], agile: v[1], save: v[2], control: v[3] });
/** CPT, LNC, HMT, KDL */
export const FEET = {
  kilat: foot("Kilat", "serang", "#ff5a4d", "Benturan lebih bertenaga", [107, 97, 52, 63]), pacu: foot("Pacu", "serang", "#ff8a2b", "Benturan lebih bertenaga", [102, 99, 52, 71]), spiral: foot("Spiral", "serang", "#ff4f8a", "Benturan lebih bertenaga", [90, 101, 51, 73]), badai: foot("Badai", "serang", "#d8344a", "Benturan lebih bertenaga", [106, 100, 46, 71]),
  penjaga: foot("Penjaga", "tahan", "#3d7bff", "Benturan terasa lebih ringan", [45, 51, 73, 88]), dinding: foot("Dinding", "tahan", "#6b83b5", "Benturan terasa lebih ringan", [42, 48, 85, 88]), jangkar: foot("Jangkar", "tahan", "#2b4fa8", "Benturan terasa lebih ringan", [38, 42, 89, 85]), benteng: foot("Benteng", "tahan", "#7a92ff", "Benturan terasa lebih ringan", [48, 50, 76, 81]),
  luncur: foot("Luncur", "awet", "#3ecf7a", "Putaran lebih hemat", [62, 64, 111, 75]), apung: foot("Apung", "awet", "#7fe3b0", "Putaran lebih hemat", [53, 67, 102, 80]), lingkar: foot("Lingkar", "awet", "#a5d84a", "Putaran lebih hemat", [59, 71, 92, 88]), abadi: foot("Abadi", "awet", "#1fa88a", "Putaran lebih hemat", [54, 71, 94, 85]),
  lentur: foot("Lentur", "luwes", "#a583f2", "Tenaga Roh lebih cepat terisi", [64, 68, 63, 65]), ubah: foot("Ubah", "luwes", "#d68bff", "Tenaga Roh lebih cepat terisi", [65, 72, 61, 70]), putar: foot("Putar", "luwes", "#7d6bff", "Tenaga Roh lebih cepat terisi", [59, 71, 65, 68]), mahir: foot("Mahir", "luwes", "#ff9fe0", "Tenaga Roh lebih cepat terisi", [62, 69, 64, 69]),
};
const launcher = (name, color, about, v) => ({ name, color, about, power: v[0], aim: v[1], steady: v[2], ease: v[3] });
export const LAUNCHERS = {
  tarik: launcher("Tarik", "#ff8f2b", "Bagian hijau lebih lebar", [70, 70, 85, 85]), tepat: launcher("Tepat", "#2fb6d6", "Arah paling lurus", [65, 95, 85, 80]), tali: launcher("Tali", "#7ccf3e", "Seimbang antara tenaga dan ketepatan", [80, 78, 75, 75]), kuat: launcher("Kuat", "#e0413a", "Ayunan paling kencang, tetapi bagian hijau sempit", [95, 65, 65, 65]),
};
/** Komponen Tahap 1: dimiliki semua pemain sejak awal. */
export const FREE = { soul: Object.keys(FAMILIES), blade: ["cakar_naga", "taring_serigala", "sayap_elang", "tempurung_kura", "bayangan_kumbang", "bulu_feniks"], core: ["besi", "standar", "giro", "denyut"], foot: ["kilat", "penjaga", "luncur", "lentur"], launcher: ["tarik", "tepat"] };
export const SLOTS = { blade: { name: "Bilah", list: BLADES }, soul: { name: "Roh", list: FAMILIES }, core: { name: "Inti", list: CORES }, foot: { name: "Kaki", list: FEET }, launcher: { name: "Peluncur", list: LAUNCHERS } };
export const SLOT_IDS = Object.keys(SLOTS);
export const START_KIT = { blade: "cakar_naga", soul: "naga", core: "standar", foot: "lentur", launcher: "tarik" };
/** Sebelum Roh menjadi bagian sendiri, tiap Bilah membawa Rohnya; rakitan lama tetap memakai Roh yang sama. */
const OLD = { taji: "naga", gergaji: "serigala", sayap: "elang", perisai: "kura", sabit: "kumbang", kelopak: "feniks" };
/** Rakitan yang selalu sah: bagian yang tidak dikenal diganti bawaan. */
export function cleanKit(raw) { const kit = Object.fromEntries(SLOT_IDS.map((k) => [k, typeof raw?.[k] === "string" && Object.hasOwn(SLOTS[k].list, raw[k]) ? raw[k] : START_KIT[k]])); if (raw?.soul === undefined) kit.soul = OLD[BLADES[kit.blade].kind]; return kit; }
/** Nama gangsing dari Bilah dan Rohnya, misalnya "Sabit Feniks". */
export const titleOf = (kit) => `${BLADES[kit.blade].name} ${FAMILIES[kit.soul].name}`;
/** Gabungan enam kekuatan untuk layar bengkel. */
export function power(kit) {
  const b = BLADES[kit.blade], c = CORES[kit.core], f = FEET[kit.foot]; return { atk: b.atk * 0.65 + c.weight * 0.2 + f.speed * 0.15, def: b.def * 0.55 + c.tough * 0.3 + f.control * 0.15, spin: b.spin * 0.5 + c.keep * 0.25 + f.save * 0.25, bal: b.bal * 0.5 + c.stable * 0.25 + f.control * 0.25, spirit: FAMILIES[kit.soul].spirit, chase: f.agile, speed: f.speed, weight: c.weight };
}
export const POWER_NAMES = { atk: "Serang", def: "Tahan", spin: "Putaran", bal: "Seimbang", element: "Roh", chase: "Kejaran" };
