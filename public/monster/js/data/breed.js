// Breeding: tiga resep tetap antara Hewan Hutan dasar yang berbeda; dua induk sejenis menghasilkan jenis yang sama. Kunci resep = kedua spesies diurutkan, jadi urutan induk tidak berpengaruh.
export const BREED_TIME = 180000, HATCH_TAPS = 5;
/** Status lahir anak = bagian ini dari status level 1 induk pertama + bagian yang sama dari induk kedua. */
export const BIRTH = [2 / 3, 3 / 4];
export const RECIPES = { "aqua_turtle+leaf_bunny": "moss_shell", "leaf_bunny+volt_chick": "leaf_bunny_volt", "aqua_turtle+volt_chick": "storm_shell" };
