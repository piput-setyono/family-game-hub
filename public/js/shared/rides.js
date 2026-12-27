// Pilihan kendaraan per game. Bedanya kecil supaya tetap adil; `part` = bagian model yang ditampilkan.
export const RIDES = {
  moto: { file: "vehicles/motor.glb", title: "Pilih motormu", items: [
    { name: "Klasik", tag: "Cepat berangkat", part: "tipe_klasik", accel: 1.15, top: 1, turn: 1, rough: 1 },
    { name: "Sport", tag: "Paling kencang", part: "tipe_sport", accel: 0.96, top: 1.03, turn: 0.95, rough: 1 },
    { name: "Trail", tag: "Lincah di rumput", part: "tipe_trail", accel: 1, top: 0.985, turn: 1.1, rough: 1.4 },
  ] },
  superkart: { file: "vehicles/kart.glb", title: "Pilih kartmu", items: [
    { name: "Bulat", tag: "Cepat berangkat", part: "tipe_bulat", accel: 1.14, top: 1, turn: 1, rough: 1 },
    { name: "Roket", tag: "Paling kencang", part: "tipe_roket", accel: 0.97, top: 1.03, turn: 0.95, rough: 1 },
    { name: "Buggy", tag: "Lincah di rumput", part: "tipe_buggy", accel: 1, top: 0.985, turn: 1.08, rough: 1.4 },
  ] },
  sky: { file: "aircraft/pesawat.glb", title: "Pilih pesawatmu", items: [
    { name: "Ganda", tag: "Paling lincah", part: "tipe_ganda", top: 0.97, turn: 1.12, climb: 1.05 },
    { name: "Jet", tag: "Paling kencang", part: "tipe_jet", top: 1.08, turn: 0.95, climb: 0.95 },
    { name: "Apung", tag: "Cepat naik turun", part: "tipe_apung", top: 1, turn: 1, climb: 1.25 },
  ] },
  traffic: { file: "vehicles/mobil.glb", title: "Pilih mobilmu", items: [
    { name: "Kabrio", tag: "Cepat berangkat", part: "tipe_kabrio", accel: 1.2, top: 1, turn: 1 },
    { name: "Balap", tag: "Paling kencang", part: "tipe_balap", accel: 1, top: 1.04, turn: 0.94 },
    { name: "Jip", tag: "Paling lincah", part: "tipe_jip", accel: 1, top: 0.98, turn: 1.12 },
  ] },
  trail: { file: "vehicles/motor.glb", title: "Pilih motormu", items: [
    { name: "Trail", tag: "Mesin cepat dingin", part: "tipe_trail", accel: 1, top: 0.99, cool: 1.25 },
    { name: "Sport", tag: "Paling kencang", part: "tipe_sport", accel: 0.95, top: 1.03, cool: 0.9 },
    { name: "Klasik", tag: "Cepat berangkat", part: "tipe_klasik", accel: 1.25, top: 1, cool: 1 },
  ] },
  panah: { title: "Pilih alatmu", items: [
    { name: "Panah", tag: "Seimbang", part: "panah", icon: "🏹", speed: 40, drop: 6, sway: 0.5, cd: 0.8, size: 0.05 },
    { name: "Pistol air", tag: "Cepat dan lurus", part: "pistol", icon: "🔫", speed: 70, drop: 1, sway: 0.2, cd: 0.42, size: 0 },
    { name: "Bola salju", tag: "Besar, melambung", part: "salju", icon: "⚪", speed: 27, drop: 8, sway: 0.8, cd: 0.65, size: 0.22 },
  ] },
  ekstrem: { file: "vehicles/ekstrem.glb", title: "Pilih alatmu", items: [
    { name: "Papan luncur", tag: "Trik paling cepat", part: "tipe_skate", speed: 1, air: 1, spin: 1.14 },
    { name: "BMX", tag: "Lompat paling tinggi", part: "tipe_bmx", speed: 1, air: 1.1, spin: 1 },
    { name: "Sepatu roda", tag: "Paling kencang", part: "tipe_roda", speed: 1.1, air: 1, spin: 1.03 },
  ] },
  arena: { title: "Pilih kemampuanmu", items: [
    { name: "Kilat", tag: "Melesat dan menabrak", part: "kilat", icon: "⚡", cool: 4 },
    { name: "Magnet", tag: "Menarik bintang", part: "magnet", icon: "🧲", cool: 9 },
    { name: "Dorong", tag: "Mementalkan lawan", part: "dorong", icon: "💥", cool: 6 },
  ] },
};
export const rideOf = (game, v) => { const list = RIDES[game].items, i = Number(v); return list[Number.isInteger(i) && i >= 0 && i < list.length ? i : 0]; };
