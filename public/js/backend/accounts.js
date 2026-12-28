// Akun tersimpan dan Kartu Petualang. Semua tulisan yang berkaitan dikirim sekaligus, jadi nama tidak bisa diambil setengah jalan.
import { ROOM, CHARACTERS } from "../shared/config.js";
import { cleanKey, nameKey, newKey, savable, suggest } from "../shared/account.js";
import { fail, randomInt, ref, serverNow } from "./db.js";
import { cleanName } from "./sanitize.js";

const denied = (e) => /permission/i.test(`${e?.code} ${e?.message}`);
const OFF = "Penyimpanan profil belum aktif. Pemilik game perlu memasang aturan database terbaru.";
const taken = async (n) => { try { return await ref(`names/${n}`).val(); } catch (e) { return denied(e) ? fail("unavailable", OFF) : Promise.reject(e); } };
/** Periksa nama: mengembalikan { ok, name, ideas } tanpa menyimpan apa pun. */
export async function checkName({ name: raw, pid = null }) {
  const name = cleanName(raw, ROOM.NAME_MAX); if (!name || !savable(name)) return { ok: false, why: "Pakai 2-14 huruf A-Z atau angka.", ideas: [] };
  const who = await taken(nameKey(name)); if (!who || who === pid) return { ok: true, name, ideas: [] };
  const ideas = []; for (let i = randomInt(8), n = 0; ideas.length < 3 && n < 12; n++, i++) { const s = suggest(name, n < 8 ? i % 8 : n + 2); if (cleanName(s, ROOM.NAME_MAX) === s && !ideas.includes(s) && !(await taken(nameKey(s)))) ideas.push(s); }
  return { ok: false, why: `Nama "${name}" sudah dipakai.`, ideas };
}
const look = (v) => (/^\d{8}$/.test(v ?? "") ? v : "00000000");
/** Menyimpan profil perangkat ini sebagai akun baru. */
export async function saveAccount(data, uid) {
  const c = await checkName(data); if (!c.ok) fail("already-exists", c.why); if (!Object.hasOwn(CHARACTERS, data.char)) fail("invalid-argument", "Karakter tidak dikenal.");
  // Akun pertama di perangkat memakai id perangkat, jadi poin yang sudah terkumpul ikut tersimpan. Akun berikutnya (kakak/adik) mendapat id baru.
  const first = !(await ref(`owners/${uid}/${uid}`).val()), pid = first ? uid : `p${newKey(randomInt)}${newKey(randomInt)}`, key = newKey(randomInt);
  try {
    const no = (await ref("counter/players").transaction((v) => (v ?? 0) + 1)).snapshot.val(), acc = { pid, name: c.name, n: nameKey(c.name), char: data.char, look: look(data.look), no, since: Math.floor(serverNow()) - 1000, pose: "jagoan" };
    await ref().update({ [`accounts/${key}`]: acc, [`names/${acc.n}`]: pid, [`owners/${pid}/${uid}`]: key }); return { key, ...acc };
  } catch (e) { if (denied(e)) fail("unavailable", (await taken(nameKey(c.name))) ? `Nama "${c.name}" baru saja dipakai orang lain.` : OFF); throw e; }
}
/** Masuk dengan kunci dari Kartu Petualang; perangkat ini lalu tercatat sebagai pemilik. */
export async function openAccount({ key: raw }, uid) {
  const key = cleanKey(raw); if (!key) fail("invalid-argument", "Kunci kartu terdiri dari 12 huruf dan angka."); let acc; try { acc = await ref(`accounts/${key}`).val(); } catch (e) { if (denied(e)) fail("unavailable", OFF); throw e; }
  if (!acc) fail("not-found", "Kartu ini sudah tidak berlaku. Mungkin kartunya sudah diganti."); await ref(`owners/${acc.pid}/${uid}`).set(key); return { key, ...acc };
}
/** Memuat ulang akun yang tersimpan di perangkat; null = kuncinya sudah diganti di tempat lain. */
export async function syncAccount({ key }) { const acc = await ref(`accounts/${key}`).val(); return acc ? { key, ...acc } : null; }
export async function editAccount({ acc, char, look: lk, pose }) { const p = {}; if (char) p.char = char; if (lk) p.look = look(lk); if (pose) p.pose = pose; await ref(`accounts/${acc.key}`).update(p); return { ...acc, ...p }; }
export async function renameAccount({ acc, name }) {
  const c = await checkName({ name, pid: acc.pid }); if (!c.ok) fail("already-exists", c.why); const n = nameKey(c.name), same = n === acc.n;
  await ref().update({ [`accounts/${acc.key}/name`]: c.name, ...(same ? {} : { [`accounts/${acc.key}/n`]: n, [`names/${n}`]: acc.pid, [`names/${acc.n}`]: null }) }); return { ...acc, name: c.name, n };
}
/** Catatan pemilik pada id perangkat sendiri sengaja dibiarkan: itu tanda bahwa id ini sudah menjadi milik sebuah akun. */
/** Kartu baru: kunci lama langsung mati dan semua perangkat lain keluar. */
export async function renewKey({ acc }, uid) { const key = newKey(randomInt), old = acc.key; const now = await ref(`accounts/${old}`).val(); if (!now) fail("not-found", "Kartu ini sudah diganti di perangkat lain."); await ref().update({ [`accounts/${old}`]: null, [`accounts/${key}`]: now, [`owners/${acc.pid}/${uid}`]: key }); return { key, ...now }; }
export async function closeAccount({ acc }, uid) { if (acc.pid !== uid) await ref(`owners/${acc.pid}/${uid}`).remove().catch(() => {}); return { ok: true }; }
export async function accountStats({ pid }, uid) { return (await ref(`profiles/${pid ?? uid}`).val().catch(() => null)) ?? null; }
