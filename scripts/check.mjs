// Pemeriksaan statis: sintaks, impor klien yang hilang, dan rahasia yang bocor ke frontend.
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const walk = (d) => readdirSync(d).flatMap((f) => {
  const p = join(d, f);
  if (f === "node_modules" || f === "output") return [];
  return statSync(p).isDirectory() ? walk(p) : [p];
});
let errors = 0;
const bad = (m) => { console.error("GAGAL:", m); errors++; };
const code = ["public/js", "public/monster", "public/gangsing", "scripts", "tests"].flatMap((d) => walk(join(root, d))).filter((f) => /\.m?js$/.test(f));
for (const f of code) {
  try { execFileSync(process.execPath, ["--check", f], { stdio: "pipe" }); } catch (e) { bad(`${f}\n${e.stderr}`); }
  for (const m of readFileSync(f, "utf8").matchAll(/from\s+"(\.[^"]+)"/g)) if (!existsSync(resolve(dirname(f), m[1]))) bad(`${f}: impor ${m[1]} tidak ada`);
}
for (const f of walk(join(root, "public")).filter((f) => /\.(js|html|css)$/.test(f) && !f.includes("vendor"))) {
  if (/GEMINI_API_KEY|generativelanguage\.googleapis|x-goog-api-key|private_key/i.test(readFileSync(f, "utf8"))) bad(`${f}: ada jejak rahasia/Gemini di frontend`);
}
const page = (f) => [...readFileSync(join(root, "public", f), "utf8").matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]), adminIds = page("admin.html");
const ids = [...readFileSync(join(root, "public/index.html"), "utf8").matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
for (const id of new Set(ids.filter((v, i) => ids.indexOf(v) !== i))) bad(`index.html: id ganda "${id}"`);
// Gambar SVG game memasang sebagian elemen saat bermain.
ids.push(...[...readFileSync(join(root, "public/js/games/naga/art.js"), "utf8").matchAll(/\sid="([^"$]+)"/g)].map((m) => m[1]), "nFx", "nServe");
const monsterIds = page("monster/index.html"), topIds = page("gangsing/index.html"), client = [...walk(join(root, "public/js")), ...["public/monster", "public/gangsing"].flatMap((d) => walk(join(root, d))).filter((f) => f.endsWith(".js"))];
for (const f of client) for (const m of readFileSync(f, "utf8").matchAll(/\$\("([\w-]+)"\)/g)) if (!(f.endsWith("js/admin.js") ? adminIds : f.includes("/monster/") ? monsterIds : f.includes("/gangsing/") ? topIds : ids).includes(m[1])) bad(`${f}: elemen #${m[1]} tidak ada`);
// Kunci Gemini (AIza... selain konfigurasi web Firebase, atau AQ....) tidak boleh masuk repo.
for (const f of [...walk(join(root, "public")), ...walk(join(root, "scripts"))].filter((f) => /\.(js|mjs|json|html|md|example)$/.test(f))) if (/AQ\.[A-Za-z0-9_-]{30,}/.test(readFileSync(f, "utf8"))) bad(`${f}: berisi kunci API rahasia`);
// Tiap nama yang diimpor harus benar-benar diekspor oleh berkas tujuannya (termasuk bundel vendor).
const exported = new Map(), names = async (f) => { if (!exported.has(f)) { const src = readFileSync(f, "utf8"), set = new Set(); for (const m of src.matchAll(/export\s*\{([^}]*)\}/g)) for (const x of m[1].split(",")) set.add(x.trim().split(/\s+as\s+/).at(-1)); for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function\*?|class)\s+([\w$]+)/g)) set.add(m[1]); for (const m of src.matchAll(/export\s+(?:const|let)\s+([^\n]*)/g)) for (const x of m[1].matchAll(/(?:^|,)\s*([\w$]+)\s*(?==[^=>]|,|;)/g)) set.add(x[1]); if (/export\s+default/.test(src)) set.add("default"); exported.set(f, set); } return exported.get(f); };
for (const f of client) for (const m of readFileSync(f, "utf8").matchAll(/import\s*\{([^}]*)\}\s*from\s*"(\.[^"]+)"/g)) { const have = await names(resolve(dirname(f), m[2])); for (const x of m[1].split(",").map((v) => v.trim().split(/\s+as\s+/)[0]).filter(Boolean)) if (!have.has(x)) bad(`${f}: "${x}" tidak diekspor oleh ${m[2]}`); }
// Email admin hanya ada di aturan yang dipasang di Firebase, bukan di repo publik ini.
if (!/EMAIL_ADMIN/.test(readFileSync(join(root, "database.rules.json"), "utf8")) || /auth\.token\.email === '[^']*@/.test(readFileSync(join(root, "database.rules.json"), "utf8"))) bad("database.rules.json: email admin harus tetap EMAIL_ADMIN");
// Tameria: data dan aturan permainan tidak boleh mengenal Three.js, Firebase, atau DOM.
for (const d of ["public/monster/js", "public/gangsing/js"].flatMap((g) => ["data", "systems"].map((x) => join(root, g, x))).filter(existsSync)) for (const f of walk(d)) if (/vendor\/|firebase|\bdocument\b|\bwindow\b|js\/core\//.test(readFileSync(f, "utf8").replace(/^\s*\/\/.*$/gm, ""))) bad(`${f}: data/ dan systems/ harus murni`);
if (errors) process.exit(1);
console.log(`Pemeriksaan statis lolos (${code.length} berkas).`);
