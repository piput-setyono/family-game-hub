// Hiasan yang dibeli dengan Kristal Roh. Hanya tampilan: tidak pernah menambah kekuatan.
export const HIAS = {
  jejak: { name: "Warna jejak", icon: "🌀", list: {
    laut: { name: "Laut", gem: 6, color: "#1f8fe0", glow: "#9ff3ff" }, hutan: { name: "Hutan", gem: 6, color: "#2f9e4f", glow: "#d8ff7a" }, senja: { name: "Senja", gem: 6, color: "#f0592f", glow: "#ffd66b" }, permen: { name: "Permen", gem: 8, color: "#ff6fb5", glow: "#c9f2ff" }, galaksi: { name: "Galaksi", gem: 10, color: "#5a3fd6", glow: "#ff9df2" }, pelangi: { name: "Pelangi", gem: 20, color: "#ff5a4d", glow: "#ffffff", rain: ["#ff5a4d", "#ff9f2e", "#ffd83d", "#3fc46a", "#39a0ff", "#9a5cf0"] } } },
  menang: { name: "Efek menang", icon: "🎆", list: {
    kembang: { name: "Kembang Api", gem: 10, colors: ["#ffd23f", "#ff5a4d", "#39b7ff", "#ffffff"] }, bintang: { name: "Hujan Bintang", gem: 10, colors: ["#fff3a0", "#ffd23f", "#ffffff"] }, sakura: { name: "Kelopak Bunga", gem: 10, colors: ["#ff9ec7", "#ffd6e8", "#ff6fa5"] }, pusaran: { name: "Pusaran Cahaya", gem: 15, colors: ["#7af0ff", "#ffe27a", "#ffffff"] } } },
  bingkai: { name: "Bingkai nama", icon: "🏷️", list: {
    kayu: { name: "Kayu", gem: 5 }, laut: { name: "Ombak", gem: 8 }, api: { name: "Api", gem: 8 }, emas: { name: "Emas", gem: 15 }, galaksi: { name: "Galaksi", gem: 20 } } },
};
export const KINDS = Object.keys(HIAS), hiasOf = (kind, id) => (id && Object.hasOwn(HIAS[kind].list, id) ? HIAS[kind].list[id] : null);
/** own = ["jejak.laut", …]; pakai = { jejak, menang, bingkai }. Yang belum dimiliki tidak bisa dipakai. */
export function cleanHias(raw) { const own = [...new Set(Array.isArray(raw?.own) ? raw.own : [])].filter((k) => { const [a, b] = String(k).split("."); return Object.hasOwn(HIAS, a) && !!hiasOf(a, b); }); return { own, pakai: Object.fromEntries(KINDS.map((k) => { const id = raw?.pakai?.[k]; return [k, own.includes(`${k}.${id}`) ? id : null]; })) }; }
/** Membeli langsung memakai. Mengembalikan simpanan baru, atau null bila belum boleh. */
export function buyHias(s, kind, id) { const h = hiasOf(kind, id), key = `${kind}.${id}`; return !h || s.hias.own.includes(key) || s.gem < h.gem ? null : { ...s, gem: s.gem - h.gem, hias: { own: [...s.hias.own, key], pakai: { ...s.hias.pakai, [kind]: id } } }; }
export function wearHias(s, kind, id) { return id !== null && !s.hias.own.includes(`${kind}.${id}`) ? null : { ...s, hias: { ...s.hias, pakai: { ...s.hias.pakai, [kind]: id } } }; }
export const packHias = (s) => KINDS.map((k) => s.hias.pakai[k] ?? "").join(",");
export function readHias(text) { const p = String(text ?? "").split(","); return Object.fromEntries(KINDS.map((k, i) => [k, hiasOf(k, p[i]) ? p[i] : null])); }
