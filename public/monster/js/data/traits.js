// Sifat evolusi: ditentukan cara merawat, semuanya setara kuat, dan mengubah warna api. way = kebiasaan yang dihitung.
export const TRAITS = {
  pemberani: { way: "latih", name: "Pejuang", icon: "🔥", how: "sering berlatih dan bertarung", gift: "Serangan lebih kuat", color: "#ff3b30" },
  ceria: { way: "main", name: "Ceria", icon: "🌟", how: "sering diajak bermain", gift: "Lebih lincah dan cepat menghindar lagi", color: "#ffe14d" },
  tenang: { way: "tidur", name: "Damai", icon: "🌙", how: "cukup tidur", gift: "Energi pulih lebih cepat", color: "#4aa8ff" },
  tangguh: { way: "makan", name: "Tangguh", icon: "🍀", how: "makan teratur", gift: "HP lebih besar", color: "#46d17a" },
  anggun: { way: "mandi", name: "Anggun", icon: "💎", how: "rajin mandi", gift: "Pertahanan lebih kuat", color: "#b07bff" },
  penyayang: { way: "sayang", name: "Penyayang", icon: "💗", how: "sering dielus dan ditolong", gift: "Pendamping lebih kuat", color: "#ff7fb0" },
};
/** Banyaknya yang wajar selama satu tahap. Kebiasaan dibandingkan dengan angka ini, supaya yang jarang dilakukan pun bisa menang. */
export const WAY_USUAL = { latih: 45, main: 12, tidur: 9, makan: 14, mandi: 6, sayang: 12 };
export const TRAIT_POWER = { pemberani: 0.05, tangguh: 0.09, anggun: 0.13, penyayang: 0.17, tenang: 0.32, ceria: 0.4 };
