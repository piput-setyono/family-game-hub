// Mencegah bantuan sentuh bawaan browser (kaca pembesar, zoom, menu tekan-lama) mengganggu kontrol game.
// Di iPad/iPhone, tekan-lama memunculkan kaca pembesar lalu membatalkan sentuhan, sehingga tombol Gas terlepas.
export const isApple = (n = navigator) => /iPad|iPhone|iPod/.test(n.userAgent) || (n.platform === "MacIntel" && n.maxTouchPoints > 1); // iPad menyamar sebagai Mac
const PADS = ".pad3d,.view3d,#controls,#mzPad,#mazeView,.bigtap[data-tap]", GAMES = "#game,#maze,#race3d,#world3d,#naga";
export function guardTouch() {
  const stop = (e) => { if (e.cancelable) e.preventDefault(); };
  // Kontrol game memakai pointer event, yang tetap terkirim walau perilaku bawaan sentuhan dicegah.
  document.addEventListener("touchstart", (e) => { if (e.target.closest?.(PADS)) stop(e); }, { passive: false });
  document.addEventListener("touchmove", (e) => { if (e.touches.length > 1 && e.target.closest?.(GAMES)) stop(e); }, { passive: false });
  for (const t of ["gesturestart", "gesturechange"]) document.addEventListener(t, stop, { passive: false }); // cubit untuk zoom di Safari
  document.addEventListener("dblclick", (e) => { if (e.target.closest?.(GAMES)) stop(e); });
  document.addEventListener("contextmenu", (e) => { if (e.target.closest?.(GAMES)) stop(e); });
}
/** Layar penuh otomatis hanya di Android. Di iPad, Safari menambah tombol dan peringatan yang mengganggu permainan. */
export const autoFullscreen = () => !isApple() && matchMedia("(pointer: coarse)").matches && !document.fullscreenElement && !!document.documentElement.requestFullscreen;
