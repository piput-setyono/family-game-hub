// Misi Kart Racing: daftar bawaan. Bonusnya dihitung dari target di sini.
export const MISSIONS = [
  { type: "coins", target: 10, title: "Pemburu Koin Bintang", story: "Koin bintang jatuh dari langit. Ayo kumpulkan sebelum malam tiba!" },
  { type: "coins", target: 14, title: "Celengan Naga Kecil", story: "Naga kecil ingin mengisi celengannya. Bantu dia, yuk!" },
  { type: "gems", target: 2, title: "Kristal Pelangi", story: "Kristal pelangi membuat pulau bersinar. Temukan di sepanjang lintasan!" },
  { type: "gems", target: 3, title: "Lampu Mercusuar", story: "Mercusuar butuh kristal agar menyala kembali." },
  { type: "laps", target: 2, title: "Keliling Pulau Ajaib", story: "Sapa semua penghuni pulau dengan berkeliling sampai garis start!" },
  { type: "laps", target: 3, title: "Pengantar Surat Kilat", story: "Surat penting harus sampai ke seluruh pulau. Gas!" },
];

/** Misi acak yang berbeda dari misi sekarang. */
export function pickMission(current, rnd = Math.random) {
  const list = MISSIONS.filter((m) => m.title !== current?.title);
  return { ...list[Math.floor(rnd() * list.length)] };
}
