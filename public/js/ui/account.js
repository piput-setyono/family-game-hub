// Akun di perangkat ini. Satu perangkat bisa menyimpan beberapa akun (kakak dan adik), dan satu yang sedang main.
import { call } from "../backend/index.js";
import { uid } from "../firebase/client.js";

const LIST = "fk.accs", NOW = "fk.acc", MINE = "fk.milik", read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, write = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* penyimpanan diblokir */ } };
export const accounts = () => (Array.isArray(read(LIST)) ? read(LIST) : []).filter((a) => a?.key && a.pid);
export const current = () => accounts().find((a) => a.pid === read(NOW)) ?? null;
export const listeners = new Set();
const emit = () => { for (const f of listeners) f(current()); };
export function keep(acc, use = true) { if (acc.pid === uid) write(MINE, uid); const l = accounts().filter((a) => a.pid !== acc.pid); write(LIST, [acc, ...l].slice(0, 8)); if (use) write(NOW, acc.pid); emit(); return acc; }
export function playAs(pid) { write(NOW, pid); emit(); }
export function forget(pid) { write(LIST, accounts().filter((a) => a.pid !== pid)); if (read(NOW) === pid) write(NOW, null); emit(); }
/** Ke mana hasil main dicatat: akun, tamu (id perangkat), atau tidak dicatat bila id perangkat sudah milik sebuah akun. */
export function recordAs() { const a = current(); return a ? { pid: a.pid, name: a.name } : read(MINE) === uid ? { pid: null } : {}; }
/** Perbarui isi akun dari server. Kunci yang sudah diganti di perangkat lain membuat akun ini keluar. */
export async function refresh() { const a = current(); if (!a) return null; const now = await call("syncAccount", { key: a.key }); if (!now) { forget(a.pid); return "mati"; } if (!accounts().some((x) => x.pid === a.pid)) return null; /* keluar atau dilupakan selagi menunggu server */ keep(now, current()?.pid === a.pid); return now; }
let timer, wait = {};
/** Perubahan karakter disimpan ke akun setelah pemain berhenti memilih sebentar. */
export function editSoon(change) { const a = current(); if (!a) return; keep({ ...a, ...change }); wait = wait.pid === a.pid ? { ...wait, ...change } : { pid: a.pid, ...change }; clearTimeout(timer); timer = setTimeout(() => { const w = wait; wait = {}; call("editAccount", { acc: a, ...w }).catch(() => { /* dicoba lagi pada perubahan berikutnya */ }); }, 900); }
