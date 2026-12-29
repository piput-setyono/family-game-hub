// Angka pertarungan. HP pertarungan = HP kartu dikali HP_SCALE, supaya satu pertarungan setara berlangsung 20-60 detik.
export const HP_SCALE = 5, FOE_HP = 9, ARENA = 10, REACH = { hit: 2.3, area: 3.3 }, LUNGE = 4.2;
export const DODGE = { time: 0.24, speed: 12, safe: 0.34, cd: 2.2 };
export const FX = { burn: { name: "Terbakar", icon: "🔥", time: 4 }, slow: { name: "Lambat", icon: "🐌", time: 3 }, shield: { name: "Perisai", icon: "🛡️", time: 5 }, regen: { name: "Pulih", icon: "💚", time: 4 }, boost: { name: "Semangat", icon: "⬆️", time: 6 }, haste: { name: "Cepat", icon: "💨", time: 6 }, counter: { name: "Perisai Balas", icon: "🌩️", time: 5 } };
/** haste: jalan dan jeda skill lebih cepat. counter: menahan seperti perisai, lalu memantulkan kilat sebesar bagian ini dari serangan pemberinya. */
export const COUNTER_POWER = 2.2;
export const FX_MAX = 2, SUPPORT_MAX = 2, SUPPORT_EVERY = 0.5, HEAL_AT = 0.6;
/** Gerakan monster liar: lingkaran merah muncul dulu selama windup detik, lalu serangan jatuh di sana. */
export const WILD = { bite: { power: 2.2, radius: 1.45, windup: 0.75, clip: "attack" }, pound: { power: 3.4, radius: 2.5, windup: 1.2, clip: "skill" } }, WILD_REST = [0.9, 1.6], WILD_ATTACK = 20, WILD_MID = { hp: 95, defense: 13 }, WILD_ELEMENT = 0.4;
export const LEVELS = { mudah: { name: "Mudah", note: "Lebih lemah", diff: -1, hp: 0.8, attack: 0.75, shards: 1, crystals: 0 }, setara: { name: "Setara", note: "Seimbang", diff: 0, hp: 1, attack: 1, shards: 2, crystals: 1 }, sulit: { name: "Menantang", note: "Lebih kuat", diff: 2, hp: 1.05, attack: 1.2, shards: 3, crystals: 2 } };
export const SUPPORT_EXP = 0.5, LOSE_EXP = 0.2, SHARD = { id: "serpihan", name: "Serpihan Bintang", icon: "✨" }, TIER_COST = [0, 5, 12];
