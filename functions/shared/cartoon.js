// Papan wajah kartun: 20 tokoh rekaan dengan ciri yang bisa ditanyakan. Ditentukan oleh seed.
import { mulberry32 } from "./track.js";

export const BOARD = 20;
const HAIR = { short: "pendek", spiky: "jabrik", curly: "keriting", long: "panjang", bob: "sebahu", pigtails: "dikuncir dua", braids: "dikepang" };
const COLOR = { black: "hitam", brown: "cokelat", blond: "pirang", red: "merah bata" };
const SHIRT = { blue: "biru", yellow: "kuning", green: "hijau", purple: "ungu", red: "merah" };

// Ciri -> pertanyaan ya/tidak. `test` dipakai server untuk menjawab dan klien untuk menutup kartu.
export const QUESTIONS = {
  glasses: { group: "Wajah", ask: "memakai kacamata", test: (f) => f.glasses },
  wink:    { group: "Wajah", ask: "mengedipkan sebelah mata", test: (f) => f.eyes === "wink" },
  closed:  { group: "Wajah", ask: "matanya terpejam", test: (f) => f.eyes === "closed" },
  open:    { group: "Wajah", ask: "tertawa lebar", test: (f) => f.mouth === "open" },
  freckles:{ group: "Wajah", ask: "punya bintik di pipi", test: (f) => f.freckles },
  beard:   { group: "Wajah", ask: "berkumis", test: (f) => f.beard },
  hijab:   { group: "Kepala", ask: "memakai kerudung", test: (f) => f.head === "hijab" },
  cap:     { group: "Kepala", ask: "memakai topi", test: (f) => f.head === "cap" },
  peci:    { group: "Kepala", ask: "memakai peci", test: (f) => f.head === "peci" },
  band:    { group: "Kepala", ask: "memakai bando", test: (f) => f.head === "band" || f.head === "bow" },
  flower:  { group: "Kepala", ask: "memakai jepit bunga", test: (f) => f.head === "flower" },
  bare:    { group: "Kepala", ask: "kepalanya tanpa hiasan", test: (f) => f.head === "none" },
  ...Object.fromEntries(Object.entries(HAIR).map(([k, t]) => [`h_${k}`, { group: "Rambut", ask: `rambutnya ${t}`, test: (f) => f.hair === k }])),
  ...Object.fromEntries(Object.entries(COLOR).map(([k, t]) => [`c_${k}`, { group: "Warna rambut", ask: `rambutnya ${t}`, test: (f) => f.hair !== null && f.color === k }])),
  ...Object.fromEntries(Object.entries(SHIRT).map(([k, t]) => [`s_${k}`, { group: "Baju", ask: `bajunya ${t}`, test: (f) => f.shirt === k }])),
};
export const QUESTION_IDS = Object.keys(QUESTIONS);
const NAMES = {
  girl: ["Alya", "Bela", "Citra", "Dewi", "Fira", "Gita", "Hana", "Intan", "Kiki", "Lala", "Mira", "Nisa", "Rani", "Sari", "Tika", "Wulan"],
  boy: ["Adit", "Bima", "Danu", "Eko", "Fajar", "Galih", "Hadi", "Iwan", "Joko", "Kevin", "Luki", "Rafi", "Satria", "Tono", "Umar", "Yoga"],
};
const signature = (f) => QUESTION_IDS.map((q) => (QUESTIONS[q].test(f) ? 1 : 0)).join("");

export function makeBoard(seed) {
  const rnd = mulberry32(seed), pick = (a) => a[Math.floor(rnd() * a.length)], names = { girl: [...NAMES.girl], boy: [...NAMES.boy] }, out = [], seen = new Set();
  while (out.length < BOARD) {
    const girl = out.length % 2 === 1, r = rnd();
    const head = girl ? (r < 0.2 ? "hijab" : r < 0.38 ? "band" : r < 0.52 ? "bow" : r < 0.68 ? "flower" : r < 0.76 ? "cap" : "none") : r < 0.22 ? "cap" : r < 0.36 ? "peci" : "none";
    const f = {
      girl, head, hair: head === "hijab" ? null : girl ? pick(["long", "bob", "pigtails", "braids", "curly"]) : pick(["short", "spiky", "curly"]),
      color: pick(["black", "black", "brown", "brown", "blond", "red"]), glasses: rnd() < 0.36, eyes: pick(["open", "open", "open", "wink", "closed"]),
      mouth: rnd() < 0.55 ? "open" : "smile", freckles: rnd() < 0.18, beard: !girl && rnd() < 0.18, shirt: pick(Object.keys(SHIRT)),
      skin: Math.floor(rnd() * 5), tint: Math.floor(rnd() * 5),
    };
    const s = signature(f);
    if (seen.has(s)) continue; // setiap wajah harus bisa dibedakan lewat pertanyaan
    seen.add(s);
    const pool = names[girl ? "girl" : "boy"]; f.name = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    out.push(f);
  }
  // Acak letaknya
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
/** Nomor wajah yang masih cocok dengan semua jawaban sejauh ini. */
export const remaining = (board, asked) => board.map((f, i) => (Object.values(asked ?? {}).every((a) => !!QUESTIONS[a.q].test(f) === a.yes) ? i : -1)).filter((i) => i >= 0);
