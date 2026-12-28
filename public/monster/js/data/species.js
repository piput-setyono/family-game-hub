// Katalog spesies. Instance milik pemain hanya menunjuk ke id di sini (kolom "sp").
// skills: [id skill, level terbuka]. colors mengisi palet model.
export const SPECIES = {
  flare_fox: { category: "main", name: "Flare Fox", stages: ["Flare Cub", "Flare Fox", "Inferno Fox"], files: ["monsters/flare_fox_1.glb"], icon: "🦊", favorite: "beri", elements: ["fire"], role: "attacker", rarity: "rare", base: { hp: 100, attack: 22, defense: 13, speed: 14, energy: 100 }, skills: [["ember_claw", 1], ["ember_dash", 1], ["flame_ring", 21], ["heat_guard", 51]], colors: { shirt: "#ff7a3d", accent: "#ff4d2e", pants: "#3f62d9" }, about: "Rubah kecil berekor api. Cepat dan suka menyerang." },
  leaf_bunny: { category: "forest", name: "Leaf Bunny", files: ["monsters/leaf_bunny.glb"], icon: "🐰", favorite: "apel", elements: ["nature"], role: "healer", rarity: "common", base: { hp: 90, attack: 13, defense: 14, speed: 13, energy: 100 }, skills: [["nature_heal", 1], ["green_aura", 11]], colors: { shirt: "#f3e7c8" }, about: "Kelinci bertelinga daun. Pandai menyembuhkan teman." },
};
export const MAIN_IDS = Object.keys(SPECIES).filter((k) => SPECIES[k].category === "main");
