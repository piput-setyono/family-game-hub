// Langit, kabut, dan cahaya yang sama untuk semua adegan.
import { CanvasTexture, DirectionalLight, Fog, HemisphereLight, SRGBColorSpace } from "../../../vendor/three.js";
export function addSky(root, own) {
  const cv = document.createElement("canvas"); cv.width = 2; cv.height = 256; const c = cv.getContext("2d"), grd = c.createLinearGradient(0, 0, 0, 256); grd.addColorStop(0, "#58bdf7"); grd.addColorStop(0.55, "#cdf1ff"); grd.addColorStop(1, "#cdf1ff"); c.fillStyle = grd; c.fillRect(0, 0, 2, 256);
  const t = own(new CanvasTexture(cv)); t.colorSpace = SRGBColorSpace; root.background = t; root.fog = new Fog(0xcdf1ff, 40, 95);
  root.add(new HemisphereLight(0xf6faff, 0xb2d6a0, 1.8)); const sun = new DirectionalLight(0xfff0d2, 1.9); sun.position.set(18, 30, 12); sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; root.add(sun, sun.target); return sun;
}
