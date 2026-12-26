// `npm start`: menjalankan seluruh game di komputer ini tanpa project Firebase.
// HP di Wi-Fi yang sama cukup membuka alamat yang ditampilkan.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("..", import.meta.url)), secret = `${root}functions/.secret.local`;
if (!existsSync(`${root}node_modules/firebase-tools`) || !existsSync(`${root}functions/node_modules`)) { console.error("Jalankan `npm install` dulu."); process.exit(1); }
if (!existsSync(secret)) writeFileSync(secret, "# Isi kunci Gemini untuk mencoba misi AI secara lokal\nGEMINI_API_KEY=kosong\n");

const j = spawnSync("java", ["-version"], { encoding: "utf8" }), ver = Number(/version "(\d+)/.exec(j.stderr ?? "")?.[1] ?? 0);
const mini = process.argv.includes("--mini") || ver < 21;
const env = { ...process.env };
if (mini) {
  console.log(ver < 21 ? "Java 21+ tidak ditemukan: memakai database uji bawaan (cukup untuk mencoba game)." : "Memakai database uji bawaan.");
  await (await import("../tests/e2e/mini-rtdb.mjs")).startMiniRtdb(9000);
  env.FIREBASE_DATABASE_EMULATOR_HOST = "127.0.0.1:9000";
}
const emu = spawn(process.execPath, [`${root}node_modules/firebase-tools/lib/bin/firebase.js`, "emulators:start", "--project", "demo-fantasy-kart", "--only", `auth,functions,hosting${mini ? "" : ",database"}`], { cwd: root, env, stdio: ["inherit", "pipe", "inherit"] });
emu.stdout.on("data", (d) => {
  const t = d.toString();
  if (/All emulators ready/.test(t)) {
    const ips = Object.values(networkInterfaces()).flat().filter((n) => n.family === "IPv4" && !n.internal).map((n) => n.address);
    console.log(`\n  FANTASY KART SIAP\n  Komputer ini : http://localhost:5050\n${ips.map((ip) => `  HP (Wi-Fi)   : http://${ip}:5050`).join("\n")}\n\n  Satu browser = satu pemain. Untuk mencoba sendiri, pakai jendela penyamaran atau browser lain.\n  Berhenti: Ctrl+C\n`);
  } else if (/error|⚠|warn/i.test(t) && !/::1|connectivity/.test(t)) process.stdout.write(t);
});
emu.on("exit", (c) => process.exit(c ?? 0));
process.on("SIGINT", () => emu.kill("SIGINT"));
