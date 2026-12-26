// Palet bersama: tiap titik model GLB menunjuk satu dari 16 kotak warna ini, jadi satu
// objek cukup satu material dan warnanya bisa diganti tanpa menggandakan geometri.
import { DataTexture, MeshLambertMaterial, MeshPhongMaterial, NearestFilter, RGBAFormat, SRGBColorSpace } from "../../vendor/three.js";

// Urutan WAJIB sama dengan scripts/blender/build_models.py.
export const SLOT = Object.fromEntries(["skin", "hair", "shirt", "pants", "shoes", "accent", "white", "dark", "pink", "metal", "glass", "wood", "leaf", "leaf2", "stone", "gold"].map((k, i) => [k, i]));
const BASE = ["#ffd3ad", "#5b3a29", "#ff6f5e", "#3f62d9", "#ff5a4d", "#ffd23f", "#ffffff", "#1c2450", "#ff9fae", "#aab6d3", "#8fe3ff", "#b0784a", "#4cc97a", "#7fdc7a", "#aeb7cc", "#ffc93c"];

export function paletteTexture(over = {}) {
  const data = new Uint8Array(16 * 4);
  BASE.forEach((hex, i) => { const n = parseInt((over[Object.keys(SLOT)[i]] ?? hex).slice(1), 16); data.set([n >> 16, (n >> 8) & 255, n & 255, 255], i * 4); });
  const t = new DataTexture(data, 16, 1, RGBAFormat); t.colorSpace = SRGBColorSpace; t.magFilter = t.minFilter = NearestFilter; t.needsUpdate = true;
  return t;
}
/** glossy: sedikit mengilap untuk kendaraan; selain itu matte. */
export const paletteMaterial = (over, { glossy = false } = {}) => (glossy ? new MeshPhongMaterial({ map: paletteTexture(over), shininess: 38, specular: 0x3a4060 }) : new MeshLambertMaterial({ map: paletteTexture(over) }));
export function disposeMaterial(m) { m.map?.dispose(); m.dispose(); }
