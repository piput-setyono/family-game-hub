// Foto karakter 3D untuk lobby dan hasil. Satu konteks WebGL kecil, dilepas lagi setelah tidak dipakai.
import { DirectionalLight, HemisphereLight, PerspectiveCamera, SRGBColorSpace, Scene, WebGLRenderer } from "../../vendor/three.js";
import { AssetManager } from "./asset-manager.js";
import { CHARACTER_FILE, Character } from "./character.js";
import { unpackAvatar } from "./avatar.js";

const done = new Map(); let studio = null, chain = Promise.resolve(), idle;
async function open() {
  const gl = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }), assets = new AssetManager(), scene = new Scene(), cam = new PerspectiveCamera(30, 1, 0.1, 20); gl.setPixelRatio(1); gl.setSize(220, 220, false); gl.outputColorSpace = SRGBColorSpace;
  const sun = new DirectionalLight(0xfff0d2, 2); sun.position.set(2, 4, 5); scene.add(new HemisphereLight(0xffffff, 0xc9d6f2, 2), sun); cam.position.set(0.75, 1.35, 3.3); cam.lookAt(0, 0.98, 0);
  try { return { gl, assets, scene, cam, gltf: await assets.load(CHARACTER_FILE) }; } catch (e) { gl.dispose(); gl.forceContextLoss(); throw e; }
}
function close() { const s = studio; studio = null; s?.then(({ gl, assets }) => { assets.destroy(); gl.dispose(); gl.forceContextLoss(); }, () => {}); }
/** Mengembalikan data URL PNG untuk kode gaya 8 huruf. */
export function portrait3d(code) {
  if (!done.has(code)) {
    const job = (chain = chain.catch(() => {}).then(async () => { clearTimeout(idle); try { const { gl, scene, cam, gltf } = await (studio ??= open()), ch = new Character(gltf, unpackAvatar(code)); ch.update(0.01); scene.add(ch.root); gl.render(scene, cam); const url = gl.domElement.toDataURL("image/png"); ch.destroy(); return url; } catch (e) { studio = null; done.delete(code); throw e; } finally { idle = setTimeout(close, 2500); } }));
    done.set(code, job); if (done.size > 60) done.delete(done.keys().next().value);
  }
  return done.get(code);
}
