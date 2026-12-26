// Paket gratis Firebase tidak menyediakan server, jadi aturan permainan di folder ini
// berjalan di HP pemain dan menulis langsung ke Realtime Database. Transaksi menjaga
// agar dua HP yang bertindak bersamaan (misalnya mengambil koin yang sama) tidak bentrok.
import { fb, db } from "../firebase/client.js";
import { ROOM } from "../shared/config.js";

export { serverNow } from "../firebase/client.js";
export const TIMESTAMP = { ".sv": "timestamp" };

const wrap = (r) => ({
  key: r.key,
  child: (p) => wrap(fb.child(r, p)),
  get: () => fb.get(r),
  val: async () => (await fb.get(r)).val(),
  set: (v) => fb.set(r, v),
  update: (v) => fb.update(r, v),
  remove: () => fb.remove(r),
  transaction: (fn) => fb.runTransaction(r, fn),
  newKey: () => fb.push(r).key,
});
export const ref = (path) => wrap(path ? fb.ref(db, path) : fb.ref(db));
export const find = (path, ...rules) => fb.get(fb.query(fb.ref(db, path), ...rules));

export function randomInt(min, max) {
  if (max === undefined) [min, max] = [0, min];
  return min + Math.floor((crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) * (max - min));
}
export class GameError extends Error { constructor(code, message) { super(message); this.code = `game/${code}`; } }
export const fail = (code, message) => { throw new GameError(code, message); };

export function roomCode(data) {
  const code = String(data?.code ?? "").trim().toUpperCase();
  const ok = code.length === ROOM.CODE_LENGTH && [...code].every((c) => ROOM.CODE_ALPHABET.includes(c));
  return ok ? code : fail("invalid-argument", "Kode room tidak valid.");
}
