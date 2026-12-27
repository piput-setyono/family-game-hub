// Pembantu DOM kecil. Teks dari pemain selalu lewat textContent, tidak pernah innerHTML.
export const $ = (id) => document.getElementById(id);
export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k === "class" ? (e.className = v) : k.startsWith("data-") || k.startsWith("aria-") ? e.setAttribute(k, v) : (e[k] = v);
  e.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
  return e;
}
export function show(screen) {
  for (const s of document.querySelectorAll(".screen")) s.hidden = s.id !== screen;
  document.body.dataset.screen = screen; document.body.classList.toggle("scrolled", ($(screen)?.scrollTop ?? 0) > 24);
}
// Di HP mendatar, menu atas disembunyikan selama halaman digulir supaya tidak menutupi tombol.
document.addEventListener("scroll", (e) => { const s = e.target; if (s.classList?.contains("screen") && !s.hidden) document.body.classList.toggle("scrolled", s.scrollTop > 24); }, { capture: true, passive: true });
let timer;
export function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.classList.add("on");
  clearTimeout(timer); timer = setTimeout(() => t.classList.remove("on"), 3200);
}
export const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
/** Jalankan aksi async sambil menonaktifkan tombolnya. */
export async function busy(btn, fn) {
  if (btn.disabled) return;
  btn.disabled = true; btn.classList.add("busy");
  try { return await fn(); } catch (e) { console.warn(e); toast(friendly(e)); } finally { btn.disabled = false; btn.classList.remove("busy"); }
}
export function friendly(e) {
  if (e?.name === "ConfigError") return e.message;
  const code = String(e?.code ?? "");
  if (code.startsWith("game/")) return e.message;
  if (/permission.denied/i.test(code + e?.message)) return "Database menolak. Pastikan aturan database terbaru sudah dipasang (README).";
  if (code.startsWith("auth/")) return "Login anonim gagal. Pastikan sudah diaktifkan di Firebase.";
  return "Koneksi bermasalah. Coba lagi ya.";
}
