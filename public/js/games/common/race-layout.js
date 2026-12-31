// Tata letak tombol balapan, tiga cara menyetir:
//   sisi : belok kiri di pojok kiri dan belok kanan di pojok kanan, tombol lain bertumpuk di atasnya
//   kiri : kedua tombol belok di kiri; rem, drift, dan turbo di kanan
//   gyro : belok dengan memiringkan HP; di layar hanya ada rem, drift, dan tombol khusus game itu
import { prefs } from "../../core/prefs.js";
import { tilt } from "../../core/tilt.js";
const B = {
  left: { id: "left", label: "Kiri", icon: "◀", keys: ["ArrowLeft", "KeyA"], side: "left", big: true }, right: { id: "right", label: "Kanan", icon: "▶", keys: ["ArrowRight", "KeyD"], big: true }, gas: { id: "gas", label: "Gas", icon: "🔥", keys: ["ArrowUp", "KeyW"], big: true },
  brake: { id: "brake", label: "Rem", icon: "✋", keys: ["ArrowDown", "KeyS"] }, reset: { id: "reset", label: "Ulang", icon: "↩", keys: ["KeyR"] }, item: { id: "item", label: "Item", icon: "·", keys: ["KeyE", "Enter"] }, drift: { id: "drift", label: "Drift", icon: "💨", keys: ["Space", "ShiftLeft"] }, drift2: { id: "drift2", label: "Drift", icon: "💨" }, turbo: { id: "turbo", label: "Turbo", icon: "🚀", keys: ["Space", "ShiftLeft"] },
  up: { id: "up", label: "Atas", icon: "▲", keys: ["ArrowUp", "KeyW"], side: "left", big: true }, down: { id: "down", label: "Bawah", icon: "▼", keys: ["ArrowDown", "KeyS"], big: true }, push: { id: "gas", label: "Gas", icon: "🔥", keys: ["ArrowRight", "KeyD"] }, rocket: { id: "turbo", label: "Turbo", icon: "🚀", keys: ["Space", "ShiftLeft"], big: true },
};
const small = (ids) => ids.map((k) => ({ ...B[k], big: false })), big = (id) => ({ ...B[id], big: true });
/** turn: tombol belok; main: tombol utama; extra: tombol kecil; both: tombol utama ada di dua sisi. */
const GAMES = {
  moto: { turn: ["left", "right"], brake: true, extra: ["reset"] }, superkart: { turn: ["left", "right"], brake: true, main: "drift", extra: ["item"], both: "drift2" }, rakit: { turn: ["left", "right"], brake: true, main: "turbo", extra: ["reset"] },
  trail: { turn: ["up", "down"], main: "turbo", extra: [], gas: "push" }, traffic: { turn: ["left", "right"], brake: true, main: "turbo", extra: [], gas: null },
};
const KEYS = { moto: { brake: ["ArrowDown", "KeyS", "Space"] }, traffic: { brake: ["ArrowDown", "KeyS", "Space"], turbo: ["ArrowUp", "KeyW", "ShiftLeft"] } };
/** Cara menyetir yang berlaku sekarang; tanpa sensor yang menyala, tombol belok selalu ada. */
export const steerNow = () => (prefs.steer === "gyro" && !tilt.on ? prefs.btn : prefs.steer);
export const steerKey = () => `${prefs.gas}|${steerNow()}`;
/** Selalu dibaca saat dipakai, jadi pergantian di Pengaturan langsung berlaku. */
export function raceLayout(game) {
  const G = GAMES[game], how = steerNow(), gas = prefs.gas === "manual" && G.gas !== null ? G.gas ?? "gas" : null, brake = G.brake ? ["brake"] : [], main = G.main ? [G.main] : []; let left, right;
  if (how === "sisi") { left = [...small([...brake, ...(G.both ? [G.both] : [])]), big(G.turn[0])]; right = [...small([...G.extra, ...main, ...(gas ? [gas] : [])]), big(G.turn[1])]; }
  else { const act = gas ?? G.main ?? (how === "kiri" ? "brake" : null), rest = [...(how === "kiri" ? brake : []), ...main].filter((k) => k !== act); left = how === "kiri" ? G.turn.map(big) : brake.map(big); right = [...small([...G.extra, ...rest]), ...(act ? [big(act)] : [])]; }
  const put = (list, side) => list.map((b) => ({ ...b, side, keys: KEYS[game]?.[b.id] ?? b.keys })); return { tilt: "steer", look: !["trail", "traffic"].includes(game), stack: how === "sisi", buttons: [...put(left, "left"), ...put(right, "right")] };
}
