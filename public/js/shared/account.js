// Akun tersimpan: bentuk nama, kunci, dan saran nama (murni).
export const KEY = { ABC: "ABCDEFGHJKMNPQRSTUVWXYZ23456789", LEN: 12 };
/** "Bi Ma" dan "BIMA" dianggap nama yang sama. */
export const nameKey = (name) => String(name ?? "").toLowerCase().replace(/ /g, "");
/** Nama tersimpan hanya huruf A-Z, angka, dan spasi supaya bisa dibandingkan dengan pasti. */
export const savable = (name) => /^[A-Za-z0-9 ]{2,14}$/.test(name ?? "") && nameKey(name).length >= 2;
export const cleanKey = (raw) => { const m = /[#&?]k=([^&\s]+)/.exec(String(raw ?? "")); let s = m ? m[1] : String(raw ?? ""); try { s = decodeURIComponent(s); } catch { /* tetap dipakai apa adanya */ } s = [...s.toUpperCase()].filter((c) => /[A-Z0-9]/.test(c)).join(""); return s.length === KEY.LEN && [...s].every((c) => KEY.ABC.includes(c)) ? s : null; };
export const showKey = (k) => k.match(/.{4}/g).join("-");
export const newKey = (rand) => Array.from({ length: KEY.LEN }, () => KEY.ABC[rand(KEY.ABC.length)]).join("");
const TAIL = ["Hebat", "Ceria", "Kilat", "Jago", "Roket", "Bintang", "Pintar", "Turbo"];
/** Nama lain yang mirip, untuk ditawarkan bila namanya sudah dipakai. */
export function suggest(name, n = 0) { const w = TAIL[n % TAIL.length], base = String(name).replace(/[^A-Za-z0-9 ]/g, "").trim(); const cut = base.slice(0, 13 - w.length).trim(); return n < TAIL.length ? `${cut} ${w}` : `${base.slice(0, 11).trim()} ${n}`; }
