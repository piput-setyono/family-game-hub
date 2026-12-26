// `npm start`: menjalankan seluruh game di komputer ini lewat Firebase Emulator.
import { existsSync, writeFileSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { networkInterfaces } from "node:os";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("..", import.meta.url));
const java = spawnSync("java", ["-version"], { encoding: "utf8" });
if (Number(java.stderr?.match(/version "(\d+)/)?.[1] ?? 0) < 25) { console.error("Perlu Java (JDK) 25 atau lebih baru untuk emulator Firebase: https://adoptium.net"); process.exit(1); }
const secret = `${root}functions/.secret.local`;
if (!existsSync(secret)) { writeFileSync(secret, "GEMINI_API_KEY=kosong\n"); console.log("functions/.secret.local dibuat. Isi kunci Gemini di sana bila ingin misi AI; tanpa itu dipakai misi cadangan."); }
const ips = Object.values(networkInterfaces()).flat().filter((n) => n.family === "IPv4" && !n.internal).map((n) => n.address);
console.log("\n  Buka di komputer ini : http://localhost:5050");
for (const ip of ips) console.log(`  Buka di HP (Wi-Fi sama): http://${ip}:5050`);
console.log("");
const p = spawn("npx", ["firebase", "emulators:start", "--project", "demo-fantasy-kart"], { cwd: root, stdio: "inherit", shell: process.platform === "win32" });
p.on("exit", (c) => process.exit(c ?? 0));
process.on("SIGINT", () => {});
