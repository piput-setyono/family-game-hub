// Breeding: tiga resep tetap antara Hewan Hutan dasar yang berbeda; dua induk sejenis menghasilkan jenis yang sama. Kunci resep = kedua spesies diurutkan, jadi urutan induk tidak berpengaruh.
export const BREED_TIME = 180000, HATCH_TAPS = 5;
/** Status lahir anak = bagian ini dari status level 1 induk pertama + bagian yang sama dari induk kedua. */
export const BIRTH = [2 / 3, 3 / 4];
/** Rata-rata level induk 1 memberi bagian dekat 2/3, level BIRTH_LEVEL ke atas dekat 3/4; sisanya undian kecil. */
export const BIRTH_LEVEL = 20, BIRTH_LUCK = 0.25, STAR_LEVEL = [1, 7, 15];
export const RECIPES = { "aqua_turtle+leaf_bunny": "moss_shell", "leaf_bunny+volt_chick": "leaf_bunny_volt", "aqua_turtle+volt_chick": "storm_shell" };
