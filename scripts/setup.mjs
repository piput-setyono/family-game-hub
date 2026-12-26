// `npm run setup`: menyiapkan dan men-deploy backend (aturan database + Cloud Functions).
import { existsSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { appCheckSiteKey, firebaseConfig } from "../public/js/config.js";
const cwd = fileURLToPath(new URL("..", import.meta.url)), project = firebaseConfig?.projectId;
const fb = (...a) => { const r = spawnSync("npx", ["firebase", ...a, "--project", project], { cwd, stdio: "inherit", shell: process.platform === "win32" }); return r.status === 0; };
if (!project) { console.error("Isi firebaseConfig di public/js/config.js dulu."); process.exit(1); }
const env = `${cwd}functions/.env`, secure = !appCheckSiteKey.startsWith("ISI_");
if (!existsSync(env)) writeFileSync(env, `ENFORCE_APP_CHECK=${secure}\nGEMINI_MODELS=gemini-3.5-flash-lite,gemini-3.6-flash,gemini-3.1-flash-lite\n`);
if (!secure) console.log("\nPERHATIAN: App Check belum dipasang, jadi pemeriksaannya dimatikan sementara di functions/.env.\nPasang sebelum membagikan game ke umum (README langkah App Check).\n");
if (!process.argv.includes("--tanpa-kunci")) {
  console.log("Tempel kunci Gemini saat diminta (tidak akan tampil di layar). Tidak punya? Ketik: kosong\n");
  if (!fb("functions:secrets:set", "GEMINI_API_KEY")) process.exit(1);
}
if (!fb("deploy", "--only", "database,functions")) { console.error("\nDeploy belum berhasil. Pada deploy pertama, layanan Google kadang butuh beberapa menit untuk aktif: tunggu 5 menit lalu jalankan `npm run setup -- --tanpa-kunci`."); process.exit(1); }
console.log("\nBackend aktif. Buka halaman game dan coba buat room.");
