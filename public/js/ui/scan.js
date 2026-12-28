// Membaca QR kartu dari kamera atau dari gambar. Pembaca QR hanya diunduh saat diperlukan; gambar tidak dikirim ke mana pun.
const reader = () => import("../../vendor/jsqr.js").then((m) => m.default);
/** Membaca satu gambar; dicoba pada beberapa ukuran karena foto dan tangkapan layar berbeda-beda. */
export async function readImage(file) {
  const jsQR = await reader(), img = await createImageBitmap(file), cv = document.createElement("canvas"), c = cv.getContext("2d", { willReadFrequently: true });
  for (const max of [900, 1500, 520]) { const k = Math.min(1, max / Math.max(img.width, img.height)); cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k)); c.fillStyle = "#fff"; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(img, 0, 0, cv.width, cv.height); const r = jsQR(c.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height); if (r?.data) return r.data; } return null;
}
/** Kamera menyala sampai `stop()`; onText dipanggil untuk tiap QR yang terbaca. */
export async function openCamera(video, onText) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false }), jsQR = await reader(), cv = document.createElement("canvas"), c = cv.getContext("2d", { willReadFrequently: true }); video.srcObject = stream; video.setAttribute("playsinline", ""); await video.play(); let on = true;
  const tick = () => { if (!on) return; if (video.videoWidth) { const k = 640 / Math.max(video.videoWidth, video.videoHeight); cv.width = Math.round(video.videoWidth * k); cv.height = Math.round(video.videoHeight * k); c.drawImage(video, 0, 0, cv.width, cv.height); const r = jsQR(c.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height, { inversionAttempts: "dontInvert" }); if (r?.data) onText(r.data); } setTimeout(tick, 170); }; tick();
  return () => { on = false; stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
}
