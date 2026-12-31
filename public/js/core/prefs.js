// Pengaturan pemain yang berlaku di semua game dan diingat di HP ini: gas, tata letak tombol, dan kamera.
const KEY = "fk.setelan", listeners = new Set();
export const GAS = { auto: "Gas otomatis", manual: "Gas manual" };
/** Tiga cara menyetir di semua balapan. */
export const STEER = { sisi: "Kiri dan kanan layar", kiri: "Setir di kiri", gyro: "Miringkan HP" };
export const CAMERAS_OF_PLAYER = { bawaan: "Bawaan game", belakang: "Belakang", kepala: "Mata pemain", atas: "Dari atas" };
/** Pilihan kamera tiap game; `bawaan` diberi nama sesuai kamera aslinya. Game lain memakai kamera khusus yang tidak bisa diganti. */
export const GAME_CAMERAS = {
  ...Object.fromEntries(["moto", "superkart", "rakit"].map((g) => [g, { bawaan: "Belakang", kepala: "Mata pemain", atas: "Dari atas" }])), trail: { bawaan: "Samping", belakang: "Belakang", kepala: "Mata pemain", atas: "Dari atas" }, traffic: { bawaan: "Miring atas", belakang: "Belakang", kepala: "Mata pemain", atas: "Dari atas" },
  ...Object.fromEntries(["runner", "ninja", "hamster", "sky"].map((g) => [g, { bawaan: "Belakang", kepala: "Mata pemain", atas: "Dari atas" }])), ...Object.fromEntries(["arena", "ekstrem", "olahraga"].map((g) => [g, { bawaan: "Miring atas", belakang: "Belakang", kepala: "Mata pemain", atas: "Dari atas" }])),
};
const own = (o, k) => typeof k === "string" && Object.hasOwn(o, k);
export function cleanPrefs(raw) { const per = {}; for (const [g, v] of Object.entries(raw?.per ?? {})) if (own(GAME_CAMERAS, g) && own(GAME_CAMERAS[g], v)) per[g] = v; const steer = own(STEER, raw?.steer) ? raw.steer : "sisi"; return { steer, btn: steer !== "gyro" ? steer : raw?.btn === "kiri" ? "kiri" : "sisi", gas: own(GAS, raw?.gas) ? raw.gas : "auto", cam: own(CAMERAS_OF_PLAYER, raw?.cam) ? raw.cam : "bawaan", per }; }
const load = () => { try { return cleanPrefs(JSON.parse(localStorage.getItem(KEY))); } catch { return cleanPrefs(null); } };
let now = load();
const save = (next) => { now = cleanPrefs(next); try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* penyimpanan diblokir */ } for (const f of listeners) f(now); };
export const prefs = {
  get gas() { return now.gas; }, get cam() { return now.cam; }, listeners,
  get steer() { return now.steer; }, get btn() { return now.btn; },
  /** btn: susunan tombol terakhir, dipakai saat sensor gerak dimatikan atau tidak tersedia. */
  setSteer(v) { save({ ...now, steer: v, btn: v === "gyro" ? now.btn : v }); },
  setGas(v) { save({ ...now, gas: v }); },
  /** Kamera untuk semua game; pilihan khusus per game dihapus supaya semuanya sama. */
  setCam(v) { save({ ...now, cam: v, per: {} }); },
  camOf(game) { const list = GAME_CAMERAS[game]; if (!list) return "bawaan"; const v = now.per[game] ?? now.cam; return own(list, v) ? v : "bawaan"; },
  setCamOf(game, v) { save({ ...now, per: { ...now.per, [game]: v } }); },
  reload() { now = load(); },
};
