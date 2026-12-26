// Bank soal foto milik host: unggah, URL, pencarian Wikipedia, dan bantuan AI.
import { $, el, show, toast, busy, friendly } from "../../ui/dom.js";
import { fb, db, uid, call, connect } from "../../firebase/client.js";
import { CATEGORIES } from "../../shared/games.js";
import { FACE } from "../../shared/face.js";

const SIZE = 480, LOW = [9, 15, 26, 52];
let items = {}, editing = null, crop = null, back = null;

async function load() { await connect(); items = (await fb.get(fb.ref(db, `banks/${uid}/items`))).val() ?? {}; return items; }
export async function bankCounts() { const out = { total: 0 }; for (const q of Object.values(await load())) { out.total++; out[q.cat] = (out[q.cat] ?? 0) + 1; } return out; }

export async function openBank(onBack) {
  back = onBack; show("bank"); $("bankBack").onclick = () => back();
  $("qCat").replaceChildren(...Object.entries(CATEGORIES).map(([v, t]) => el("option", { value: v, textContent: t })));
  $("fillCat").replaceChildren(...Object.entries(CATEGORIES).filter(([v]) => v !== "custom").map(([v, t]) => el("option", { value: v, textContent: t })));
  $("addQ").onclick = () => edit(null); $("fillBtn").onclick = (e) => busy(e.currentTarget, fill);
  await busy($("addQ"), async () => { await load(); list(); });
}
function list() {
  const rows = Object.entries(items).sort((a, b) => b[1].at - a[1].at);
  $("bankCount").textContent = `${rows.length}/${FACE.MAX_BANK} foto`;
  $("bankList").replaceChildren(...rows.map(([id, q]) => el("li", {}, el("img", { src: q.thumb, alt: "" }), el("b", { textContent: q.answer }), el("small", { textContent: `${CATEGORIES[q.cat]} · ${q.clues?.length ?? 0} petunjuk` }),
    el("button", { type: "button", class: "btn alt sm", textContent: "Ubah", onclick: () => edit(id) }),
    el("button", { type: "button", class: "btn plain sm", textContent: "Hapus", onclick: (e) => { const b = e.currentTarget; if (b.dataset.sure) busy(b, async () => { await call("deleteQuestion", { id }); await load(); list(); }); else { b.dataset.sure = "1"; b.textContent = "Yakin?"; setTimeout(() => { delete b.dataset.sure; b.textContent = "Hapus"; }, 3000); } } }))));
  if (!rows.length) $("bankList").replaceChildren(el("li", { class: "none", textContent: "Belum ada foto. Tambah satu per satu, atau pakai Isi cepat." }));
}

// ---- Gambar: potong persegi, lalu buat versi buram dan 16 potongan ----------------
const canvas = (w) => Object.assign(document.createElement("canvas"), { width: w, height: w });
function encode(cv, limit) { for (const q of [0.78, 0.65, 0.5, 0.35]) { const s = cv.toDataURL("image/jpeg", q); if (s.length <= limit) return s; } return cv.toDataURL("image/jpeg", 0.2); }
export function sliceImage(img, view) {
  const full = canvas(SIZE), x = full.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, SIZE, SIZE); x.imageSmoothingQuality = "high"; paint(x, img, view, SIZE);
  const low = LOW.map((w) => { const c = canvas(w), q = c.getContext("2d"); q.imageSmoothingQuality = "high"; let src = full; for (let s = SIZE / 2; s > w; s /= 2) { const t = canvas(Math.round(s)); t.getContext("2d").drawImage(src, 0, 0, t.width, t.width); src = t; } q.drawImage(src, 0, 0, w, w); return encode(c, 8800); });
  const T = SIZE / 4, tiles = Array.from({ length: FACE.TILES }, (_, i) => { const c = canvas(T); c.getContext("2d").drawImage(full, (i % 4) * T, Math.floor(i / 4) * T, T, T, 0, 0, T, T); return encode(c, 15500); });
  return { low, tiles };
}
function paint(x, img, v, size) { const k = (size / Math.min(img.width, img.height)) * v.zoom, w = img.width * k, h = img.height * k; x.drawImage(img, (size - w) * v.x, (size - h) * v.y, w, h); }
const START = { zoom: 1, x: 0.5, y: 0.18 }; // wajah biasanya di bagian atas foto
async function readBlob(blob) { if (blob.size > 15e6) throw new Error("Foto terlalu besar (maksimal 15 MB)."); try { return await createImageBitmap(blob); } catch { throw new Error("Format foto tidak didukung. Coba JPG atau PNG."); } }
async function readUrl(url) {
  let res; try { res = await fetch(new URL(url), { mode: "cors", referrerPolicy: "no-referrer" }); } catch { throw new Error("Situs itu tidak mengizinkan fotonya diambil. Unduh dulu, lalu unggah."); }
  if (!res.ok) throw new Error("Foto di alamat itu tidak ditemukan."); return readBlob(await res.blob());
}
const guard = (fn) => async () => { try { await fn(); } catch (e) { toast(e.code ? friendly(e) : e.message); } };

function setImage(img, credit) { crop = { img, ...START }; if (credit !== undefined) $("qCredit").value = credit; $("cropBox").hidden = false; $("cropZoom").value = 1; draw(); }
function draw() { const x = $("crop").getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 320, 320); paint(x, crop.img, crop, 320); }

function edit(id) {
  editing = id; crop = null; const q = id ? items[id] : { answer: "", cat: "custom" };
  $("qTitle").textContent = id ? "Ubah soal" : "Soal baru"; $("qAnswer").value = q.answer; $("qAlias").value = (q.aliases ?? []).join(", "); $("qCat").value = q.cat;
  [0, 1, 2].forEach((i) => { $(`qClue${i}`).value = q.clues?.[i] ?? ""; }); $("qExplain").value = q.explain ?? ""; $("qCredit").value = q.credit ?? ""; $("qUrl").value = ""; $("qFile").value = "";
  $("cropBox").hidden = !id; if (id) { const im = new Image(); im.onload = () => { if (!crop) $("crop").getContext("2d").drawImage(im, 0, 0, 320, 320); }; im.src = q.thumb; }
  $("wikiHits").replaceChildren(); $("qDialog").showModal();
}
$("qFile").onchange = guard(async () => { const f = $("qFile").files[0]; if (f) setImage(await readBlob(f)); });
$("qUrlBtn").onclick = (e) => busy(e.currentTarget, guard(async () => setImage(await readUrl($("qUrl").value.trim()))));
$("cropZoom").oninput = (e) => { if (crop) { crop.zoom = Number(e.target.value); draw(); } };
let drag = null;
$("crop").onpointerdown = (e) => { if (crop) { drag = { x: e.clientX, y: e.clientY }; $("crop").setPointerCapture(e.pointerId); } };
$("crop").onpointermove = (e) => { if (!drag || !crop) return; const k = 1 / (240 * crop.zoom), cl = (v) => Math.max(0, Math.min(1, v)); crop.x = cl(crop.x - (e.clientX - drag.x) * k); crop.y = cl(crop.y - (e.clientY - drag.y) * k); drag = { x: e.clientX, y: e.clientY }; draw(); };
$("crop").onpointerup = $("crop").onpointercancel = () => { drag = null; };
$("qCancel").onclick = () => $("qDialog").close();
$("qSave").onclick = (e) => busy(e.currentTarget, async () => {
  if (!$("qAnswer").value.trim()) return toast("Tulis nama tokohnya."); if (!editing && !crop) return toast("Pilih fotonya dulu.");
  await call("saveQuestion", { id: editing, question: { answer: $("qAnswer").value, aliases: $("qAlias").value.split(","), cat: $("qCat").value, clues: [0, 1, 2].map((i) => $(`qClue${i}`).value), explain: $("qExplain").value, credit: $("qCredit").value }, image: crop ? sliceImage(crop.img, crop) : undefined });
  $("qDialog").close(); toast("Soal tersimpan."); await load(); list();
});
$("qAi").onclick = (e) => busy(e.currentTarget, async () => {
  const name = $("qAnswer").value.trim(); if (name.length < 2) return toast("Tulis nama tokohnya dulu.");
  const q = (await call("draftQuestions", { name })).questions[0]; [0, 1, 2].forEach((i) => { $(`qClue${i}`).value = q.clues[i] ?? ""; }); $("qExplain").value = q.explain; if (!$("qAlias").value) $("qAlias").value = (q.aliases ?? []).join(", "); toast("Diisi AI. Periksa dulu kebenarannya ya.");
});

// ---- Wikipedia: hanya gambar berlisensi bebas (pilicense=free), kredit ikut disimpan ----
async function wiki(host, params) { const u = new URL(`https://${host}/w/api.php`); for (const [k, v] of Object.entries({ action: "query", format: "json", origin: "*", ...params })) u.searchParams.set(k, v); const r = await fetch(u); if (!r.ok) throw new Error("Wikipedia belum bisa dihubungi."); return r.json(); }
export async function searchPhotos(name, limit = 6) {
  for (const host of ["id.wikipedia.org", "en.wikipedia.org"]) {
    const d = await wiki(host, { generator: "search", gsrsearch: name, gsrlimit: String(limit), prop: "pageimages", piprop: "thumbnail|name", pithumbsize: "640", pilicense: "free", pilimit: "10" });
    const hits = Object.values(d.query?.pages ?? {}).filter((p) => p.thumbnail).sort((a, b) => a.index - b.index).map((p) => ({ title: p.title, thumb: p.thumbnail.source, file: p.pageimage }));
    if (hits.length) return hits;
  }
  return [];
}
async function creditOf(file) {
  try {
    const d = await wiki("commons.wikimedia.org", { titles: `File:${file}`, prop: "imageinfo", iiprop: "extmetadata" }), m = Object.values(d.query.pages)[0].imageinfo[0].extmetadata;
    const text = (h) => new DOMParser().parseFromString(h ?? "", "text/html").body.textContent.replace(/\s+/g, " ").trim().slice(0, 70);
    return `Foto: ${text(m.Artist?.value) || "tidak diketahui"}, ${text(m.LicenseShortName?.value) || "lisensi bebas"}, via Wikimedia Commons`;
  } catch { return "Foto: Wikimedia Commons"; }
}
$("qWiki").onclick = (e) => busy(e.currentTarget, guard(async () => {
  const name = $("qAnswer").value.trim(); if (name.length < 2) throw new Error("Tulis nama tokohnya dulu.");
  const hits = await searchPhotos(name); if (!hits.length) throw new Error("Tidak ada foto berlisensi bebas untuk nama itu.");
  $("wikiHits").replaceChildren(...hits.map((h) => el("button", { type: "button", title: h.title, onclick: (ev) => busy(ev.currentTarget, guard(async () => setImage(await readUrl(h.thumb), await creditOf(h.file)))) }, el("img", { src: h.thumb, alt: h.title }))));
}));

/** Isi cepat: usulan soal + foto untuk satu kategori. Host memeriksa sebelum disimpan. */
async function fill() {
  const cat = $("fillCat").value, { questions, source } = await call("draftQuestions", { cat }), have = new Set(Object.values(items).map((q) => q.answer.toLowerCase()));
  const rows = questions.filter((q) => !have.has(q.answer.toLowerCase())).map((q) => ({ q, on: false, hit: null }));
  if (!rows.length) return toast("Semua usulan sudah ada di bank soalmu.");
  const render = () => $("fillList").replaceChildren(...rows.map((r) => el("li", {}, r.hit ? el("img", { src: r.hit.thumb, alt: "" }) : el("i", { textContent: r.done ? "✕" : "…" }), el("b", { textContent: r.q.answer }), el("small", { textContent: r.hit ? r.hit.title : r.done ? "Foto bebas tidak ditemukan" : "Mencari foto…" }),
    r.hit && el("label", {}, el("input", { type: "checkbox", checked: r.on, onchange: (e) => { r.on = e.target.checked; } }), "Pakai"))));
  $("fillNote").textContent = `${source === "ai" ? "Usulan AI" : "Daftar bawaan"}. Periksa apakah foto dan namanya cocok.`; render(); $("fillDialog").showModal();
  $("fillClose").onclick = () => $("fillDialog").close();
  $("fillSave").onclick = (e) => busy(e.currentTarget, async () => {
    let ok = 0; for (const r of rows.filter((x) => x.on)) { try { const img = await readUrl(r.hit.thumb); await call("saveQuestion", { question: { ...r.q, cat, credit: await creditOf(r.hit.file) }, image: sliceImage(img, START) }); r.on = false; ok++; } catch (err) { console.warn(err); } }
    $("fillDialog").close(); toast(ok ? `${ok} soal tersimpan.` : "Belum ada yang tersimpan."); await load(); list();
  });
  for (const r of rows) { try { r.hit = (await searchPhotos(r.q.answer, 3))[0] ?? null; r.on = !!r.hit; } catch { /* lewati */ } r.done = true; if ($("fillDialog").open) render(); }
}
