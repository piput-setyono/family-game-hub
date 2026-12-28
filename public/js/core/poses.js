// Pose foto Kartu Petualang (murni data). bones: tambahan putaran sendi [x, y, z].
const hip = { armL: [0, 0, 0.45], foreL: [0, 0, -1.75], armR: [0, 0, -0.45], foreR: [0, 0, 1.75] };
export const POSES = {
  jagoan: { name: "Jagoan", clip: "idle", t: 0.1, bones: hip },
  lambai: { name: "Melambai", clip: "idle", t: 0.1, turn: 0.1, bones: { armL: [0, 0, 1.2], foreL: [0, 0, 0.95], head: [0, 0, 0.1] } },
  sorak: { name: "Bersorak", clip: "cheer", t: 0.12 },
  semangat: { name: "Semangat", clip: "idle", t: 0.1, turn: -0.15, bones: { ...hip, armR: [0, 0, -1.75], foreR: [0, 0, -0.55], head: [0, 0, -0.08] } },
  lari: { name: "Berlari", clip: "run", t: 0.13, turn: 0.75 },
  lompat: { name: "Melompat", clip: "jump", t: 0.2, turn: 0.3 },
  motor: { name: "Naik motor", file: "vehicles/motor.glb", part: "tipe_klasik", seat: -0.5, turn: 0.95, dist: 5.4, look: 0.85 },
  kart: { name: "Naik kart", file: "vehicles/kart.glb", part: "tipe_bulat", seat: -0.5, turn: 0.6, dist: 5.3, look: 0.75 },
  pesawat: { name: "Naik pesawat", file: "aircraft/pesawat.glb", part: "tipe_jet", seat: -0.52, turn: 0.7, dist: 7.2, look: 0.45 },
};
