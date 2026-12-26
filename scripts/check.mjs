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
const code = ["public/js", "functions", "scripts", "tests"].flatMap((d) => walk(join(root, d))).filter((f) => /\.m?js$/.test(f));
for (const f of code) {
  try { execFileSync(process.execPath, ["--check", f], { stdio: "pipe" }); } catch (e) { bad(`${f}\n${e.stderr}`); }
  for (const m of readFileSync(f, "utf8").matchAll(/from\s+"(\.[^"]+)"/g)) if (!existsSync(resolve(dirname(f), m[1]))) bad(`${f}: impor ${m[1]} tidak ada`);
}
for (const f of walk(join(root, "public")).filter((f) => /\.(js|html|css)$/.test(f) && !f.includes("vendor"))) {
  if (/GEMINI_API_KEY|generativelanguage\.googleapis|x-goog-api-key|private_key/i.test(readFileSync(f, "utf8"))) bad(`${f}: ada jejak rahasia/Gemini di frontend`);
}
if (errors) process.exit(1);
console.log(`Pemeriksaan statis lolos (${code.length} berkas).`);
