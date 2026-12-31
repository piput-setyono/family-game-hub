// Inisialisasi Firebase: konfigurasi, App Check, emulator, dan login anonim.
import * as fb from "../../vendor/firebase.js";
import { firebaseConfig, appCheckSiteKey, emulator } from "../config.js";

export { fb };
export const isEmulator = location.port === emulator.hostingPort;
export let db, uid = null;
let offset = 0;

export class ConfigError extends Error { name = "ConfigError"; }
export const serverNow = () => Date.now() + offset;

export async function loadConfig() {
  if (isEmulator) {
    const p = emulator.projectId;
    return { apiKey: "demo", projectId: p, authDomain: `${p}.firebaseapp.com`, databaseURL: `https://${p}-default-rtdb.firebaseio.com`, appId: "demo" };
  }
  if (firebaseConfig) return firebaseConfig;
  try {
    const res = await fetch("/__/firebase/init.json");
    const cfg = res.ok ? await res.json() : null;
    if (cfg?.apiKey && cfg.databaseURL) return cfg;
    if (cfg?.apiKey) throw new ConfigError("Realtime Database belum dibuat di project Firebase ini (README langkah 2).");
  } catch (e) { if (e instanceof ConfigError) throw e; }
  throw new ConfigError("Konfigurasi Firebase belum tersedia. Lihat README bagian Setup.");
}

let ready = null;
export function connect() {
  ready ??= start().catch((e) => { ready = null; throw e; });
  return ready;
}
async function start() {
  const app = fb.initializeApp(await loadConfig());
  if (!isEmulator && appCheckSiteKey) {
    fb.initializeAppCheck(app, { provider: new fb.ReCaptchaEnterpriseProvider(appCheckSiteKey), isTokenAutoRefreshEnabled: true });
  }
  const auth = fb.getAuth(app);
  // Halaman yang ditutup selagi menyambung meninggalkan tanda "WebSocket gagal", sehingga halaman berikutnya memakai jalur cadangan yang lambat.
  // Tanda itu dihapus sekali di awal; bila WebSocket memang diblokir jaringan, SDK akan menandainya lagi dan tetap beralih ke jalur cadangan.
  try { localStorage.removeItem("firebase:previous_websocket_failure"); } catch { /* penyimpanan diblokir */ }
  // Percobaan yang gagal selagi sinyal hilang juga meninggalkan tanda itu; dibersihkan begitu sinyal kembali.
  addEventListener("online", () => { try { localStorage.removeItem("firebase:previous_websocket_failure"); } catch { /* penyimpanan diblokir */ } });
  db = fb.getDatabase(app);
  // Halaman yang ditinggalkan harus pamit sekarang juga. Bila tidak, server baru menghapusnya belakangan dan ikut menghapus kehadiran di halaman berikutnya.
  addEventListener("pagehide", () => fb.goOffline(db)); addEventListener("pageshow", (e) => { if (e.persisted) fb.goOnline(db); });
  if (isEmulator) {
    const h = location.hostname;
    fb.connectAuthEmulator(auth, `http://${h}:${emulator.auth}`, { disableWarnings: true });
    fb.connectDatabaseEmulator(db, h, emulator.database);
  }
  await auth.authStateReady();
  uid = (auth.currentUser ?? (await fb.signInAnonymously(auth)).user).uid;
  fb.onValue(fb.ref(db, ".info/serverTimeOffset"), (s) => { offset = s.val() ?? 0; });
}
