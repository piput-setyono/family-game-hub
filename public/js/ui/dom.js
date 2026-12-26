// Pembantu DOM. Teks selalu lewat textContent sehingga nama pemain tidak bisa menyisipkan HTML.
export const $ = (id) => document.getElementById(id);
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") el.className = v; else if (k === "style") el.style.cssText = v; else if (k in el && k !== "role") el[k] = v; else el.setAttribute(k, v);
  }
  el.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}
const SCREENS = ["home", "lobby", "game", "results"];
export function show(name) { for (const s of SCREENS) $(s).hidden = s !== name; if (name !== "game") scrollTo(0, 0); }
export const current = () => SCREENS.find((s) => !$(s).hidden);
let toastTimer;
export function toast(msg) { const t = $("toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2800); }
export function status(id, msg, bad = false) { $(id).textContent = msg; $(id).classList.toggle("bad", bad); }
