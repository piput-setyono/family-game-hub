// Mobil rakitan: suku cadang dari satu GLB digabung menjadi sedikit draw call.
import { BufferAttribute, BufferGeometry, Group, Mesh } from "../../vendor/three.js";
import { cleanKit, kitColors } from "../shared/rakit.js";
import { AssetManager } from "./asset-manager.js";
import { Rider } from "./rider.js";

export const KIT_FILE = "vehicles/rakitan.glb";
function merge(list) {
  const n = list.reduce((a, g) => a + g.attributes.position.count, 0), out = new BufferGeometry(), idx = []; const get = { position: 3, normal: 3, uv: 2 }, arr = Object.fromEntries(Object.entries(get).map(([k, s]) => [k, new Float32Array(n * s)])); let o = 0;
  for (const g of list) { const c = g.attributes.position.count; for (const [k, s] of Object.entries(get)) { const a = g.attributes[k]; for (let i = 0; i < c; i++) for (let j = 0; j < s; j++) arr[k][(o + i) * s + j] = a.getComponent(i, j); } for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + o); o += c; }
  for (const [k, s] of Object.entries(get)) out.setAttribute(k, new BufferAttribute(arr[k], s)); out.setIndex(idx); out.computeBoundingSphere(); return out;
}
/** Pembuat badan untuk Rider. Kode berakhiran "!" = bodi dilepas, supaya rangka, mesin, dan suspensi terlihat. cache: Map milik adegan; bersihkan dengan clearKits(). */
export function makeKit(gltf, cache) {
  const geo = (n) => AssetManager.geometry(gltf, n);
  return (code, mat) => {
    const open = String(code).endsWith("!"), [rangka, bodi, mesin, ban, suspensi, sayap, turbo] = cleanKit(String(code).replace("!", "")), key = `${rangka}${bodi}${mesin}${suspensi}${sayap}${turbo}${open}`; if (!cache.has(key)) cache.set(key, merge([`rangka_${rangka}`, open ? `kandang_${rangka}` : `bodi_${bodi}`, `mesin_${mesin}`, `suspensi_${suspensi}`, ...(open ? [] : [`sayap_${sayap}`]), `turbo_${turbo}`].map(geo)));
    const root = new Group(), put = (name, g, at) => { const m = new Mesh(g, mat); m.name = name; if (at) m.position.copy(at); root.add(m); return m; }, at = (n) => gltf.scene.getObjectByName(n).position; put("badan", cache.get(key)); put("roda_depan", geo(`depan_${ban}`), at(`depan_${ban}`)); put("roda_belakang", geo(`belakang_${ban}`), at(`belakang_${ban}`));
    const bar = new Group(); bar.name = "setang"; bar.position.copy(at("setang")); bar.add(new Mesh(geo("setang_bentuk"), mat)); const seat = new Group(); seat.name = "dudukan"; seat.position.copy(at("dudukan")); root.add(bar, seat); return root;
  };
}
export const clearKits = (cache) => { for (const g of cache.values()) g.dispose(); cache.clear(); };
export const kitOptions = (gltf, character, cache) => ({ make: makeKit(gltf, cache), paint: (code) => kitColors(String(code).replace("!", "")), character, seat: -0.52, wheel: 0.34, leanBy: 0.3 });
/** Bayangan tembus pandang. */
export function ghostly(rider) { const soft = (m) => { m.transparent = true; m.opacity = 0.42; m.depthWrite = false; }; rider.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) soft(m); o.castShadow = false; }); return rider; }
export { Rider };
