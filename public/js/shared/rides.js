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
};
export const rideOf = (game, v) => { const list = RIDES[game].items, i = Number(v); return list[Number.isInteger(i) && i >= 0 && i < list.length ? i : 0]; };
