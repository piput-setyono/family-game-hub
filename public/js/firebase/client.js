// Inisialisasi Firebase: konfigurasi, App Check, emulator, dan login anonim.
import * as fb from "../../vendor/firebase.js";
import { firebaseConfig, appCheckSiteKey, functionsRegion, emulator } from "../config.js";

export { fb };
export const isEmulator = location.port === emulator.hostingPort;
export let db, uid = null;
let functions, offset = 0;

export class ConfigError extends Error { name = "ConfigError"; }
export const serverNow = () => Date.now() + offset;

async function loadConfig() {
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
  if (!isEmulator) {
    if (appCheckSiteKey.startsWith("ISI_")) console.warn("App Check belum dikonfigurasi. Cloud Functions akan menolak panggilan selama ENFORCE_APP_CHECK=true.");
    else fb.initializeAppCheck(app, { provider: new fb.ReCaptchaEnterpriseProvider(appCheckSiteKey), isTokenAutoRefreshEnabled: true });
  }
  const auth = fb.getAuth(app);
  db = fb.getDatabase(app);
  functions = fb.getFunctions(app, functionsRegion);
  if (isEmulator) {
    const h = location.hostname;
    fb.connectAuthEmulator(auth, `http://${h}:${emulator.auth}`, { disableWarnings: true });
    fb.connectDatabaseEmulator(db, h, emulator.database);
    fb.connectFunctionsEmulator(functions, h, emulator.functions);
  }
  await auth.authStateReady();
  uid = (auth.currentUser ?? (await fb.signInAnonymously(auth)).user).uid;
  fb.onValue(fb.ref(db, ".info/serverTimeOffset"), (s) => { offset = s.val() ?? 0; });
}

export async function call(name, data) {
  await connect();
  return (await fb.httpsCallable(functions, name, { timeout: 20000 })(data)).data;
}
