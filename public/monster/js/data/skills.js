// kind: hit (serangan), area (serangan memutar), guard, heal, buff. at = jeda sampai kena (detik), cd = waktu tunggu.
export const SKILLS = {
  ember_claw: { name: "Cakar Api", icon: "🐾", kind: "hit", element: "fire", power: 1, energy: 0, cd: 0.75, clip: "attack", at: 0.3 },
  ember_dash: { name: "Terjang Bara", icon: "🔥", kind: "hit", element: "fire", power: 2.2, energy: 25, cd: 4, clip: "attack", at: 0.3 },
  flame_ring: { name: "Cincin Api", icon: "🌀", kind: "area", element: "fire", power: 3, energy: 40, cd: 8, clip: "skill", at: 0.47, fx: ["burn", 0.35] },
  heat_guard: { name: "Perisai Hangat", icon: "🛡️", kind: "guard", element: "fire", power: 0.4, energy: 35, cd: 12, clip: "skill", at: 0.47, fx: ["shield", 0.45] },
  nature_heal: { name: "Pulih Alam", icon: "💚", kind: "heal", element: "nature", power: 1.2, energy: 30, cd: 7, clip: "skill", at: 0.47, fx: ["regen", 0.3] },
  green_aura: { name: "Aura Hijau", icon: "🍀", kind: "buff", element: "nature", power: 0.15, energy: 35, cd: 12, clip: "skill", at: 0.47, fx: ["boost", 0.15] },
};
