// Jam yang tidak bergantung pada jam HP: diambil dari server saat dibutuhkan, lalu diteruskan dengan penghitung waktu browser.
import { connect, db, fb, serverNow } from "../../../js/firebase/client.js";

let base = null;
/** Waktu terbaik yang diketahui, untuk tampilan. */
export const clockNow = () => (base ? base.t + performance.now() - base.p : serverNow());
const once = (path, ok) => new Promise((done) => { let off = null, over = false; const end = (v) => { if (over || !ok(v)) return; over = true; off?.(); done(v); }; off = fb.onValue(fb.ref(db, path), (s) => end(s.val())); if (over) off(); });
/** true selama bermain bersama: sambungannya tidak boleh diputus, karena tamu akan ikut terusir. */
export const together = { on: false };
/** Jam server yang baru saja diterima. online = SaveStore.online, yang juga mengatur kapan sambungan diputus. Melempar bila tidak ada sinyal. */
export async function serverTime(online) {
  if (base && performance.now() - base.p < 60000) return clockNow(); await connect(); return online(async () => {
    // Server mengirim jamnya saat tersambung. Sambungan yang masih dibuka tidak boleh diputus: Firebase akan menganggap WebSocket diblokir.
    if (!together.on && await once(".info/connected", (v) => typeof v === "boolean")) { fb.goOffline(db); fb.goOnline(db); }
    await once(".info/connected", (v) => v === true); const offset = await once(".info/serverTimeOffset", (v) => Number.isFinite(v)); base = { t: Date.now() + offset, p: performance.now() }; return base.t;
  });
}
