// Simpanan di HP ini: rakitan, waktu terbaik, dan rekaman bayangan.
import { cleanKit } from "../../shared/rakit.js";
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(`fk.rakit.${k}`)) ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(`fk.rakit.${k}`, JSON.stringify(v)); return true; } catch { return false; } };
export const myKit = () => cleanKit(read("kit", "000000")), saveKit = (code) => write("kit", cleanKit(code));
export const lastPlan = () => read("pilihan", {}), savePlan = (p) => write("pilihan", p);
export const bestOf = (key) => read("terbaik", {})[key] ?? null;
/** Menyimpan bila lebih cepat. Mengembalikan { record, old }. */
export function saveBest(key, run) { const all = read("terbaik", {}), old = all[key] ?? null; if (old && old.ms <= run.ms) return { record: false, old }; all[key] = run; write("terbaik", all); return { record: true, old }; }
export const ghostOf = (key) => { const g = read(`bayangan.${key}`, null); return Array.isArray(g?.p) && g.p.length > 8 ? g : null; }, saveGhost = (key, g) => write(`bayangan.${key}`, g);
