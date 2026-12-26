// Uji multiplayer ujung-ke-ujung: beberapa browser terpisah, Functions/Auth/Hosting emulator.
//   npm run test:e2e            -> emulator Firebase resmi (perlu Java 21+)
//   npm run test:e2e -- --mini  -> RTDB diganti server mini (tanpa Java)
// CHROME_PATH=/path/ke/chrome bila Chrome tidak ditemukan otomatis.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { startMiniRtdb } from "./mini-rtdb.mjs";
import { scenario } from "./scenario.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url)), mini = process.argv.includes("--mini");
const bin = `${root}node_modules/firebase-tools/lib/bin/firebase.js`, secret = `${root}functions/.secret.local`;
mkdirSync(`${root}tests/output`, { recursive: true });
const madeSecret = !existsSync(secret);
if (madeSecret) writeFileSync(secret, "GEMINI_API_KEY=kosong\n"); // paksa misi cadangan
const db = mini ? await startMiniRtdb(9000) : null;
const emu = spawn(process.execPath, [bin, "emulators:start", "--project", "demo-fantasy-kart", "--only", mini ? "auth,functions,hosting" : "auth,functions,hosting,database"], {
  cwd: root, detached: true, env: { ...process.env, ...(mini && { FIREBASE_DATABASE_EMULATOR_HOST: "127.0.0.1:9000" }) },
});
let log = "";
for (const s of [emu.stdout, emu.stderr]) s.on("data", (d) => { log += d; if (process.env.DEBUG) process.stdout.write(d); });
let code = 0;
try {
  const t0 = Date.now();
  while (!/All emulators ready/.test(log)) { assert.ok(emu.exitCode === null && Date.now() - t0 < 180000, `Emulator gagal menyala:\n${log.slice(-3000)}`); await new Promise((r) => setTimeout(r, 300)); }
  await scenario({ url: "http://127.0.0.1:5050/", out: `${root}tests/output`, db });
  console.log("\nE2E LOLOS", mini ? "(RTDB mini + emulator Auth/Functions/Hosting)" : "(emulator Firebase resmi)");
} catch (e) { code = 1; console.error("\nE2E GAGAL:", e); }
writeFileSync(`${root}tests/output/emulator.log`, log);
try { process.kill(-emu.pid, "SIGINT"); } catch { /* sudah berhenti */ }
db?.close(); if (madeSecret) rmSync(secret, { force: true });
setTimeout(() => process.exit(code), 2500);
