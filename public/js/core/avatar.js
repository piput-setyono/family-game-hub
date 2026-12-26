// Gaya karakter: murni data, sehingga bisa disimpan di HP dan nanti dikirim ke pemain lain (8 huruf).
export const AVATAR = {
  hair:   { label: "Rambut", items: [["rambut_pendek", "Pendek"], ["rambut_jabrik", "Jabrik"], ["rambut_bob", "Bob"], ["rambut_kuncir", "Kuncir"], ["rambut_ikal", "Ikal"], [null, "Tanpa"]] },
  hat:    { label: "Topi", items: [[null, "Tanpa"], ["topi_pet", "Topi pet"], ["topi_kupluk", "Kupluk"], ["topi_helm", "Helm"], ["topi_mahkota", "Mahkota"]] },
  extra:  { label: "Aksesori", items: [[null, "Tanpa"], ["aksesori_kacamata", "Kacamata"], ["aksesori_syal", "Syal"], ["aksesori_ransel", "Ransel"], ["aksesori_jubah", "Jubah"]] },
  skin:   { label: "Warna kulit", items: [["#ffe0c2"], ["#ffd3ad"], ["#eab48a"], ["#c98d62"], ["#9a6440"], ["#6d4530"]] },
  tint:   { label: "Warna rambut", items: [["#2b2140"], ["#5b3a29"], ["#9c5a2e"], ["#f2b84b"], ["#d9503f"], ["#7a5cff"], ["#2fb6c9"]] },
  shirt:  { label: "Warna baju", items: [["#ff6f5e"], ["#ffd23f"], ["#3ecf7a"], ["#2fd3e6"], ["#4f7cff"], ["#a583f2"], ["#ff8fc0"], ["#f7f4ea"]] },
  pants:  { label: "Warna celana", items: [["#3f62d9"], ["#27356f"], ["#7a4a34"], ["#2f9e6b"], ["#e8574a"], ["#6b5bd6"]] },
  accent: { label: "Warna aksen", items: [["#ffd23f"], ["#ff6f5e"], ["#2fd3e6"], ["#3ecf7a"], ["#a583f2"], ["#ff8fc0"], ["#ffffff"]] },
};
export const AVATAR_KEYS = Object.keys(AVATAR);
/** Hanya nilai yang ada di daftar yang diterima. */
export const cleanAvatar = (raw) => Object.fromEntries(AVATAR_KEYS.map((k) => [k, Number.isInteger(raw?.[k]) && raw[k] >= 0 && raw[k] < AVATAR[k].items.length ? raw[k] : 0]));
export const packAvatar = (a) => AVATAR_KEYS.map((k) => cleanAvatar(a)[k]).join("");
export const unpackAvatar = (s) => cleanAvatar(Object.fromEntries(AVATAR_KEYS.map((k, i) => [k, Number.parseInt(String(s ?? "")[i], 10)])));
export const randomAvatar = (rnd = Math.random) => Object.fromEntries(AVATAR_KEYS.map((k) => [k, Math.floor(rnd() * AVATAR[k].items.length)]));
export function avatarLook(raw) {
  const a = cleanAvatar(raw), at = (k) => AVATAR[k].items[a[k]][0], hat = at("hat");
  // Di bawah topi dipakai rambut pendek supaya jabrik/ikal tidak menembus topinya.
  const hair = !at("hair") ? null : hat === "topi_helm" ? null : hat && hat !== "topi_mahkota" && ["rambut_jabrik", "rambut_ikal"].includes(at("hair")) ? "rambut_pendek" : at("hair");
  return { parts: [hair, hat, at("extra")].filter(Boolean), colors: { skin: at("skin"), hair: at("tint"), shirt: at("shirt"), pants: at("pants"), accent: at("accent"), shoes: at("accent") === "#ffffff" ? "#ff5a4d" : at("accent") } };
}
const KEY = "fk.avatar";
export function savedAvatar() { try { const s = localStorage.getItem(KEY); if (s) return unpackAvatar(s); const a = randomAvatar(); localStorage.setItem(KEY, packAvatar(a)); return a; } catch { return randomAvatar(); } }
export function saveAvatar(a) { try { localStorage.setItem(KEY, packAvatar(a)); } catch { /* penyimpanan diblokir */ } }
