// Gaya karakter 3D di antarmuka: foto kecil dan baris pengatur gaya. Three.js dimuat hanya bila diperlukan.
import { el } from "./dom.js";
import { AVATAR, AVATAR_KEYS } from "../core/avatar.js";

const urls = new Map(); // yang sudah jadi dipasang langsung, jadi tidak berkedip saat daftar digambar ulang
/** Mengganti gambar dengan foto karakter 3D; bila gagal, gambar semula tetap dipakai. */
export function show3d(img, look) {
  if (!/^\d{8}$/.test(look ?? "")) return img; img.dataset.look = look; if (urls.has(look)) { img.src = urls.get(look); return img; }
  import("../core/portrait3d.js").then((m) => m.portrait3d(look)).then((url) => { urls.set(look, url); if (img.dataset.look === look) img.src = url; }).catch((e) => console.warn("foto 3D", e?.message)); return img;
}
/** Foto kendaraan; `part` = tipe yang ditampilkan. */
export function ride3d(img, file, part) { const key = `${file}|${part}`; if (urls.has(key)) { img.src = urls.get(key); return img; } import("../core/portrait3d.js").then((m) => m.vehicle3d(file, part)).then((url) => { urls.set(key, url); img.src = url; }).catch((e) => console.warn("foto kendaraan", e?.message)); return img; }
/** Baris ‹ nilai › untuk tiap bagian gaya. */
export function styleRows(root, avatar, onChange) {
  const turn = (k, d) => { const n = AVATAR[k].items.length; onChange({ ...avatar, [k]: (avatar[k] + d + n) % n }); };
  root.replaceChildren(...AVATAR_KEYS.map((k) => {
    const { label, items } = AVATAR[k], [value, name] = items[avatar[k]], sw = el("b", { textContent: name ?? "" }); if (!name) { sw.className = "swatch"; sw.style.background = value; }
    const arrow = (d, t, say) => el("button", { type: "button", class: "round sm", textContent: t, "aria-label": `${label} ${say}`, onclick: () => turn(k, d) }); return el("div", { "data-style": k }, el("span", { textContent: label }), arrow(-1, "‹", "sebelumnya"), sw, arrow(1, "›", "berikutnya"));
  }));
}
