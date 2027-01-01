// Kampung Gangsing: tata letak alun-alun (murni).
import { mulberry32 } from "../../../js/shared/track.js";
export const EDGE = 21, START = { x: 0, z: 10.5, a: Math.PI };
export const PLACES = [
  { id: "arena", name: "Arena", icon: "🏟️", note: "Berlatih atau bertanding melawan komputer.", act: "Bertanding", x: 0, z: -13.2, a: 0, r: 4.6, door: { x: 0, z: -7.4 } },
  { id: "bengkel", name: "Bengkel", icon: "🔧", note: "Rakit gangsing andalanmu.", act: "Merakit", x: 13, z: -2.5, a: -Math.PI / 2, r: 3.6, door: { x: 8.6, z: -2.5 } },
];
PLACES.push({ id: "toko", name: "Toko", icon: "🛒", note: "Komponen baru dengan Koin, hiasan dengan Kristal Roh.", act: "Belanja", x: 12, z: 7.8, a: -2.15, r: 3, door: { x: 8.3, z: 5.4 } }, { id: "balai", name: "Balai Koleksi", icon: "🏛️", note: "Lihat semua komponen dan Roh, sampai bentuk Legenda.", act: "Lihat", x: -12, z: 7.8, a: 2.15, r: 3.2, door: { x: -8.3, z: 5.4 } });
PLACES.push({ id: "panggung", name: "Panggung Turnamen", icon: "🏆", note: "Delapan peserta, tiga babak, satu juara.", act: "Ikut", x: -10.4, z: -11.2, a: 0.75, r: 3.2, door: { x: -6.9, z: -7.9 } });
PLACES.push({ id: "papan", name: "Papan Hadir", icon: "📋", note: "Lihat siapa yang ada, lalu ajak bertanding.", act: "Lihat", x: -9.6, z: -2.6, a: Math.PI / 2, r: 1.8, door: { x: -7.6, z: -2.2 } });
/** Kampung bersama: paling banyak 8 pemain; bila penuh, kampung berikutnya dibuka. */
export const CROWD = { HOLD: 7000, SEATS: 8, CODES: ["KMPG2", "KMPG3", "KMPG4", "KMPG5"], WAIT: 20000, READY: 25000, AIM: 15000, GONE: 18000, REST: 90000 };
export const DOING = { jalan: 0, tanding: 1, bengkel: 2 };
export const EMOTES = [["👋", "Halo!"], ["😄", "Senang!"], ["👍", "Hebat!"], ["🎉", "Hore!"], ["🙏", "Terima kasih!"], ["⚔️", "Ayo tanding!"], ["🏃", "Ikut aku!"], ["😴", "Istirahat dulu"]];
export const near = (x, z) => PLACES.find((p) => Math.hypot(x - p.door.x, z - p.door.z) < 2.9) ?? null;
/** Pohon dan bunga di luar jalan; benih tetap, jadi kampung selalu sama. */
export function plants() {
  const r = mulberry32(77), out = [], clear = (x, z, m) => Math.hypot(x, z) > 9 + m && !(Math.abs(x) < 2.6 && Math.abs(z) < 20) && PLACES.every((p) => Math.hypot(x - p.x, z - p.z) > p.r + 1.6 + m && Math.hypot(x - p.door.x, z - p.door.z) > 3.2 + m);
  for (let i = 0; i < 900 && out.length < 130; i++) { const a = r() * 6.283, d = 9 + r() * 24, x = Math.sin(a) * d, z = Math.cos(a) * d, far = d > EDGE + 0.5, k = far ? ["pohon", "cemara", "pohon", "semak"][Math.floor(r() * 4)] : ["bunga", "bunga", "semak", "pohon"][Math.floor(r() * 4)], big = k === "pohon" || k === "cemara"; if (!clear(x, z, big ? 1 : 0) || out.some((p) => Math.hypot(p.x - x, p.z - z) < (big || p.big ? 2.2 : 0.9))) continue; out.push({ kind: k, big, x, z, a: r() * 6.283, s: big ? 1 + r() * 0.5 : 0.9 + r() * 0.5 }); }
  return out;
}
