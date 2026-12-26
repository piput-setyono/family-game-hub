// Membacakan teks dalam bahasa Indonesia dengan suara bawaan HP; mengikuti tombol bisu.
import { isMuted } from "../audio/audio.js";
export function speak(text) {
  if (!text || isMuted() || !("speechSynthesis" in window)) return false;
  try { const u = new SpeechSynthesisUtterance(text), v = speechSynthesis.getVoices().find((x) => /^id/i.test(x.lang)); u.lang = "id-ID"; if (v) u.voice = v; u.rate = 0.95; u.pitch = 1.15; speechSynthesis.cancel(); speechSynthesis.speak(u); return true; } catch { return false; }
}
export function hush() { try { speechSynthesis.cancel(); } catch { /* tidak didukung */ } }
