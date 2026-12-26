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
const code = ["public/js", "scripts", "tests"].flatMap((d) => walk(join(root, d))).filter((f) => /\.m?js$/.test(f));
for (const f of code) {
  try { execFileSync(process.execPath, ["--check", f], { stdio: "pipe" }); } catch (e) { bad(`${f}\n${e.stderr}`); }
  for (const m of readFileSync(f, "utf8").matchAll(/from\s+"(\.[^"]+)"/g)) if (!existsSync(resolve(dirname(f), m[1]))) bad(`${f}: impor ${m[1]} tidak ada`);
}
for (const f of walk(join(root, "public")).filter((f) => /\.(js|html|css)$/.test(f) && !f.includes("vendor"))) {
  if (/GEMINI_API_KEY|generativelanguage\.googleapis|x-goog-api-key|private_key/i.test(readFileSync(f, "utf8"))) bad(`${f}: ada jejak rahasia/Gemini di frontend`);
}
const ids = [...readFileSync(join(root, "public/index.html"), "utf8").matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
for (const id of new Set(ids.filter((v, i) => ids.indexOf(v) !== i))) bad(`index.html: id ganda "${id}"`);
// Gambar SVG game memasang sebagian elemen saat bermain.
ids.push(...[...readFileSync(join(root, "public/js/games/naga/art.js"), "utf8").matchAll(/\sid="([^"$]+)"/g)].map((m) => m[1]), "nFx", "nServe");
for (const f of walk(join(root, "public/js"))) for (const m of readFileSync(f, "utf8").matchAll(/\$\("([\w-]+)"\)/g)) if (!ids.includes(m[1])) bad(`${f}: elemen #${m[1]} tidak ada`);
// Kunci Gemini (AIza... selain konfigurasi web Firebase, atau AQ....) tidak boleh masuk repo.
for (const f of [...walk(join(root, "public")), ...walk(join(root, "scripts"))].filter((f) => /\.(js|mjs|json|html|md|example)$/.test(f))) if (/AQ\.[A-Za-z0-9_-]{30,}/.test(readFileSync(f, "utf8"))) bad(`${f}: berisi kunci API rahasia`);
if (errors) process.exit(1);
console.log(`Pemeriksaan statis lolos (${code.length} berkas).`);
