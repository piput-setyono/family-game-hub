// Foto karakter 3D untuk lobby dan hasil. Satu konteks WebGL kecil, dilepas lagi setelah tidak dipakai.
import { DirectionalLight, HemisphereLight, PerspectiveCamera, SRGBColorSpace, Scene, WebGLRenderer } from "../../vendor/three.js";
import { AssetManager } from "./asset-manager.js";
import { CHARACTER_FILE, Character } from "./character.js";
import { AVATAR, unpackAvatar } from "./avatar.js";
import { disposeMaterial, paletteMaterial } from "./palette.js";
import { Rider, showType } from "./rider.js";
import { POSES } from "./poses.js";

const done = new Map(); let studio = null, chain = Promise.resolve(), idle;
async function open() {
  const gl = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }), assets = new AssetManager(), scene = new Scene(), cam = new PerspectiveCamera(30, 1, 0.1, 20); gl.setPixelRatio(1); gl.setSize(220, 220, false); gl.outputColorSpace = SRGBColorSpace;
  const sun = new DirectionalLight(0xfff0d2, 2); sun.position.set(2, 4, 5); scene.add(new HemisphereLight(0xffffff, 0xc9d6f2, 2), sun); cam.position.set(0.75, 1.35, 3.3); cam.lookAt(0, 0.98, 0);
  try { return { gl, assets, scene, cam, gltf: await assets.load(CHARACTER_FILE) }; } catch (e) { gl.dispose(); gl.forceContextLoss(); throw e; }
}
function close() { const s = studio; studio = null; s?.then(({ gl, assets }) => { assets.destroy(); gl.dispose(); gl.forceContextLoss(); }, () => {}); }
function shoot(key, build) {
  if (!done.has(key)) {
    const job = (chain = chain.catch(() => {}).then(async () => { clearTimeout(idle); try { const st = await (studio ??= open()), end = await build(st); st.gl.render(st.scene, st.cam); const url = st.gl.domElement.toDataURL("image/png"); end(); return url; } catch (e) { studio = null; done.delete(key); throw e; } finally { idle = setTimeout(close, 2500); } }));
    done.set(key, job); if (done.size > 60) done.delete(done.keys().next().value);
  }
  return done.get(key);
}
/** Mengembalikan data URL PNG untuk kode gaya 8 huruf. */
export const portrait3d = (code) => shoot(code, ({ scene, cam, gltf }) => { cam.position.set(0.75, 1.35, 3.3); cam.lookAt(0, 0.98, 0); const ch = new Character(gltf, unpackAvatar(code)); ch.update(0.01); scene.add(ch.root); return () => ch.destroy(); });
export const vehicle3d = (file, part) => shoot(`${file}|${part}`, async ({ scene, cam, assets }) => { const plane = file.startsWith("aircraft"); const car = file.includes("mobil"), small = { tipe_skate: [1.25, 0.75, 1.15, 0.12], tipe_roda: [0.75, 0.55, 0.75, 0.12], tipe_bmx: [1.9, 1.05, 1.8, 0.42] }[part]; cam.position.set(...(small ? small.slice(0, 3) : plane ? [4.6, 2.3, 4.4] : car ? [4.7, 2.7, 4.6] : [2.7, 1.35, 2.5])); cam.lookAt(0, small ? small[3] : plane ? 0.08 : 0.56, 0); const mat = paletteMaterial({ shirt: "#ff5a4d", accent: "#ffffff" }, { glossy: true }), o = AssetManager.copy(await assets.load(file), mat); showType(o, part); scene.add(o); return () => { o.removeFromParent(); disposeMaterial(mat); }; });

/** Foto besar untuk Kartu Petualang, dengan pose pilihan pemain. */
export const PHOTO = [720, 750];
export const pose3d = (look, id) => shoot(`pose|${look}|${id}`, async ({ gl, scene, cam, gltf, assets }) => {
  const q = POSES[id] ?? POSES.jagoan, old = cam.fov, base = AVATAR.shirt.items[unpackAvatar(look).shirt][0]; gl.setSize(...PHOTO, false); cam.fov = 26; cam.aspect = PHOTO[0] / PHOTO[1]; cam.position.set(0, q.file ? 1.5 : 1.2, q.dist ?? 4.2); cam.lookAt(0, q.look ?? 0.82, 0); cam.updateProjectionMatrix(); let end;
  if (q.file) { const r = new Rider({ vehicle: await assets.load(q.file), character: gltf, seat: q.seat, wheel: 0.33 }, { look, name: "", color: base, tag: false, part: q.part }); r.place({ x: 0, y: 0, z: 0, a: q.turn, v: 0, pitch: 0, lean: 0, steer: 0 }, 0.01); r.char.update(0.1); scene.add(r.root); end = () => { r.root.removeFromParent(); r.destroy?.(); }; }
  else { const c = new Character(gltf, unpackAvatar(look)); c.play(q.clip, 0); c.update(q.t); c.root.rotation.y = q.turn ?? 0; for (const [n, [x, y, z]] of Object.entries(q.bones ?? {})) { const o = c.root.getObjectByName(n); o.rotation.x += x; o.rotation.y += y; o.rotation.z += z; } scene.add(c.root); end = () => c.destroy(); }
  return () => { end(); gl.setSize(220, 220, false); cam.fov = old; cam.aspect = 1; cam.updateProjectionMatrix(); };
});
