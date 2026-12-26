// Pembersihan teks yang tampil ke anak-anak. Daftar kata sengaja singkat dan
// bukan filter sempurna; lapisan utamanya adalah nama acak bawaan game.
const BLOCK = [
  "anjing", "anjg", "bangsat", "babi", "kontol", "memek", "ngentot", "jancok", "jancuk", "goblok", "tolol", "asu", "bajingan",
  "kampret", "pelacur", "lonte", "bokep", "porno", "seks", "sex", "fuck", "shit", "bitch", "porn", "nazi", "dick", "pussy",
];
const LEET = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t" };
const words = (s) => s.toLowerCase().replace(/[013457]/g, (c) => LEET[c]).split(/[^a-z]+/).filter(Boolean);

export function hasBadWord(text) {
  const w = words(text), joined = w.join("");
  // Kata pendek dicocokkan utuh ("asu" tidak menolak "Asuna"); kata panjang juga di dalam gabungan.
  return BLOCK.some((b) => w.includes(b) || joined === b || (b.length >= 5 && joined.includes(b)));
}

export function cleanName(raw, max) {
  if (typeof raw !== "string") return null;
  const name = raw.normalize("NFKC").replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trim();
  if (/\d{5,}/.test(name.replace(/ /g, ""))) return null; // cegah nomor telepon
  const cut = [...name].slice(0, max).join("").trim();
  return cut.length >= 2 && !hasBadWord(cut) ? cut : null;
}
