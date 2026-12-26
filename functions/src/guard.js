// Pembungkus semua callable: autentikasi, App Check, dan rate limit per pemain.
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { defineBoolean } from "firebase-functions/params";
import { getDatabase } from "firebase-admin/database";
import { ROOM } from "../shared/config.js";

const ENFORCE_APP_CHECK = defineBoolean("ENFORCE_APP_CHECK", { default: true, description: "Tolak panggilan tanpa token App Check yang sah" });
const isEmulator = process.env.FUNCTIONS_EMULATOR === "true";

export const fail = (code, message) => { throw new HttpsError(code, message); };

export function roomCode(data) {
  const code = String(data?.code ?? "").trim().toUpperCase();
  const ok = code.length === ROOM.CODE_LENGTH && [...code].every((c) => ROOM.CODE_ALPHABET.includes(c));
  return ok ? code : fail("invalid-argument", "Kode room tidak valid.");
}

// Jendela tetap per menit. Transaksi membuatnya aman terhadap panggilan bersamaan.
async function limit(uid, action, perMinute) {
  const bucket = Math.floor(Date.now() / 60000);
  const res = await getDatabase().ref(`rateLimits/${uid}/${action}`).transaction((cur) => {
    if (!cur || cur.b !== bucket) return { b: bucket, n: 1 };
    if (cur.n >= perMinute) return; // batalkan
    return { b: bucket, n: cur.n + 1 };
  });
  if (!res.committed) fail("resource-exhausted", "Terlalu cepat! Tunggu sebentar ya.");
}

export const callable = ({ name, perMinute, ...options }, handler) =>
  onCall({ region: "asia-southeast1", maxInstances: 10, memory: "256MiB", timeoutSeconds: 30, ...options }, async (request) => {
    if (!request.auth?.uid) fail("unauthenticated", "Silakan masuk terlebih dahulu.");
    if (!isEmulator && ENFORCE_APP_CHECK.value() && !request.app) fail("failed-precondition", "Aplikasi belum terverifikasi (App Check).");
    if (perMinute) await limit(request.auth.uid, name, perMinute);
    return handler(request.data ?? {}, request.auth.uid);
  });
