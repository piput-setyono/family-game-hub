// Evolusi dan Power Fusion Hewan Utama.
/** Syarat menuju tahap 1 (remaja) dan 2 (dewasa). Tahap 2 juga butuh satu Batu Evolusi. */
export const STAGE_NEED = [null, { lv: 21, bond: 40 }, { lv: 51, bond: 70, stone: true }], STAGE_NAMES = ["Bayi", "Remaja", "Dewasa"];
/** Batu Evolusi selalu dari misi ini, tidak pernah dari undian. */
export const MISSION = { wins: 20, kinds: 3 };
export const PATHS = {
  a: { name: "Serang", icon: "⚔️", note: "Serangan lebih kuat" },
  d: { name: "Tahan", icon: "🛡️", note: "HP dan tahan lebih tinggi" },
  s: { name: "Dukung", icon: "🤝", note: "Skill pendamping lebih kuat" },
};
export const FUSE_MAX = 5, FUSE_TOTAL = 10, FUSE_BONUS = 0.04, FUSE_COST = [3, 5, 8, 12, 16];
/** Bahan Power Fusion. Setiap pemain mulai dengan cukup untuk satu tingkat. */
export const CRYSTAL = { id: "kristal", name: "Kristal Kekuatan", icon: "💠", color: "#7aa8ff", max: 999, start: 3 };
