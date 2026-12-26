// functions/shared adalah sumber asli; klien memakai salinannya karena
// Firebase Hosting dan Cloud Functions di-deploy dari folder yang berbeda.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
const from = new URL("../functions/shared/", import.meta.url), to = new URL("../public/js/shared/", import.meta.url);
const checkOnly = process.argv.includes("--check");
mkdirSync(to, { recursive: true });
let stale = 0;
for (const f of readdirSync(from).filter((f) => f.endsWith(".js"))) {
  const src = readFileSync(new URL(f, from), "utf8");
  let cur = null;
  try { cur = readFileSync(new URL(f, to), "utf8"); } catch { /* belum ada */ }
  if (src === cur) continue;
  if (checkOnly) { console.error(`Tidak sinkron: public/js/shared/${f}. Jalankan: npm run sync`); stale++; }
  else { writeFileSync(new URL(f, to), src); console.log("disalin:", f); }
}
if (stale) process.exit(1);
