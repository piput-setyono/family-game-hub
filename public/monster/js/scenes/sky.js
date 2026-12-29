// Langit, kabut, dan cahaya yang sama untuk semua adegan.
import { CanvasTexture, DirectionalLight, Fog, HemisphereLight, SRGBColorSpace } from "../../../vendor/three.js";
/** theme: { sky: [atas, cakrawala], fog: [dekat, jauh], light: [langit, tanah, kuat], sun: [warna, kuat] } */
export function addSky(root, own, { sky = ["#58bdf7", "#cdf1ff"], fog = [40, 95], light = ["#f6faff", "#b2d6a0", 1.8], sun: glow = ["#fff0d2", 1.9] } = {}) {
  const cv = document.createElement("canvas"); cv.width = 2; cv.height = 256; const c = cv.getContext("2d"), grd = c.createLinearGradient(0, 0, 0, 256); grd.addColorStop(0, sky[0]); grd.addColorStop(0.55, sky[1]); grd.addColorStop(1, sky[1]); c.fillStyle = grd; c.fillRect(0, 0, 2, 256);
  const t = own(new CanvasTexture(cv)); t.colorSpace = SRGBColorSpace; root.background = t; root.fog = new Fog(sky[1], ...fog);
  root.add(new HemisphereLight(...light)); const sun = new DirectionalLight(...glow); sun.position.set(18, 30, 12); sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; root.add(sun, sun.target); return sun;
}
