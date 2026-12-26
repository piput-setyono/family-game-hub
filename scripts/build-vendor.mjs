// Membuat ulang public/vendor dan public/fonts. Hasilnya sudah ada di repo;
// jalankan lagi hanya ketika memperbarui versi Phaser/Firebase.
import { build } from "esbuild";
import { copyFileSync, readFileSync, mkdirSync } from "node:fs";
const read = (p) => JSON.parse(readFileSync(new URL(`../node_modules/${p}/package.json`, import.meta.url), "utf8")).version;
const pub = new URL("../public/", import.meta.url), nm = new URL("../node_modules/", import.meta.url);
for (const d of ["vendor", "fonts"]) { mkdirSync(new URL(d, pub), { recursive: true }); }
await build({
  stdin: {
    contents: `
      export { initializeApp } from "firebase/app";
      export { getAuth, signInAnonymously, connectAuthEmulator } from "firebase/auth";
      export { getDatabase, connectDatabaseEmulator, ref, set, get, onValue, onDisconnect, serverTimestamp, goOffline, goOnline } from "firebase/database";
      export { getFunctions, httpsCallable, connectFunctionsEmulator } from "firebase/functions";
      export { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";`,
    resolveDir: new URL("..", import.meta.url).pathname,
  },
  bundle: true, minify: true, format: "esm", target: "es2020", legalComments: "none",
  outfile: new URL("vendor/firebase.js", pub).pathname,
});
copyFileSync(new URL("phaser/dist/phaser.min.js", nm), new URL("vendor/phaser.min.js", pub));
for (const [pkg, file] of [["baloo-2", "baloo-2-latin-700-normal"], ["baloo-2", "baloo-2-latin-800-normal"], ["nunito", "nunito-latin-700-normal"], ["nunito", "nunito-latin-900-normal"]])
  copyFileSync(new URL(`@fontsource/${pkg}/files/${file}.woff2`, nm), new URL(`fonts/${file}.woff2`, pub));
// NOTICE.txt ditulis tangan; perbarui versinya bila dependensi naik.
console.log(`firebase ${read("firebase")}, phaser ${read("phaser")}`);
