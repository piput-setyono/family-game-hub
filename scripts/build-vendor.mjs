// Membuat ulang public/vendor dan public/fonts. Hasilnya sudah ada di repo;
// jalankan lagi hanya ketika memperbarui versi Phaser/Firebase.
import { build } from "esbuild";
import { copyFileSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
const read = (p) => JSON.parse(readFileSync(new URL(`../node_modules/${p}/package.json`, import.meta.url), "utf8")).version;
const pub = new URL("../public/", import.meta.url), nm = new URL("../node_modules/", import.meta.url);
for (const d of ["vendor", "fonts"]) { mkdirSync(new URL(d, pub), { recursive: true }); }
await build({
  stdin: {
    contents: `
      export { initializeApp } from "firebase/app";
      export { getAuth, signInAnonymously, connectAuthEmulator, GoogleAuthProvider, signInWithPopup, signInWithCredential, signOut } from "firebase/auth";
      export { getDatabase, connectDatabaseEmulator, ref, child, set, get, update, remove, push, runTransaction, onValue, onDisconnect, serverTimestamp, query, orderByChild, startAt, endAt, limitToFirst, limitToLast, goOffline, goOnline } from "firebase/database";
      export { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";`,
    resolveDir: new URL("..", import.meta.url).pathname,
  },
  bundle: true, minify: true, format: "esm", target: "es2020", legalComments: "none",
  outfile: new URL("vendor/firebase.js", pub).pathname,
});
const bundle = (contents, file) => build({ stdin: { contents, resolveDir: new URL("..", import.meta.url).pathname }, bundle: true, minify: true, format: "esm", target: "es2020", legalComments: "none", outfile: new URL(`vendor/${file}`, pub).pathname });
await bundle(`export { WebGLRenderer, Scene, PerspectiveCamera, FogExp2, Color, Mesh, Group, Points, BufferGeometry, BufferAttribute, Float32BufferAttribute, BoxGeometry, SphereGeometry, OctahedronGeometry, PlaneGeometry, CylinderGeometry, TorusGeometry, CircleGeometry, RingGeometry, MeshStandardMaterial, MeshBasicMaterial, MeshLambertMaterial, MeshPhongMaterial, SpriteMaterial, Sprite, CanvasTexture, RepeatWrapping, SRGBColorSpace, PointLight, SpotLight, AmbientLight, HemisphereLight, PCFShadowMap, AdditiveBlending, DoubleSide, Vector3, Quaternion, Fog, DirectionalLight, DataTexture, RGBAFormat, NearestFilter, InstancedMesh, DynamicDrawUsage, Object3D, AnimationMixer, LoopOnce, LoopRepeat, Box3, ShaderMaterial } from "three";\nexport { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";\nexport { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";`, "three.js");
await bundle(`export { default } from "qrcode-generator";`, "qrcode.js");
await bundle(`export { default } from "jsqr";`, "jsqr.js");
copyFileSync(new URL("phaser/dist/phaser.min.js", nm), new URL("vendor/phaser.min.js", pub));
for (const [pkg, file] of [["baloo-2", "baloo-2-latin-700-normal"], ["baloo-2", "baloo-2-latin-800-normal"], ["nunito", "nunito-latin-700-normal"], ["nunito", "nunito-latin-900-normal"]])
  copyFileSync(new URL(`@fontsource/${pkg}/files/${file}.woff2`, nm), new URL(`fonts/${file}.woff2`, pub));
// NOTICE.txt ditulis tangan; perbarui versinya bila dependensi naik.
writeFileSync(new URL("vendor/NOTICE.txt", pub), `phaser.min.js  - Phaser ${read("phaser")}, MIT, https://phaser.io
three.js       - three.js ${read("three")}, MIT, https://threejs.org
firebase.js    - Firebase JS SDK ${read("firebase")}, Apache-2.0, https://github.com/firebase/firebase-js-sdk
jsqr.js        - jsQR ${read("jsqr")}, Apache-2.0, https://github.com/cozmo/jsQR
qrcode.js      - qrcode-generator ${read("qrcode-generator")}, MIT, https://github.com/kazuhikoarase/qrcode-generator
Font di ../fonts: Baloo 2 dan Nunito, SIL Open Font License 1.1 (via Fontsource)
`);
