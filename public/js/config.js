// ============================================================================
//  KONFIGURASI: satu-satunya berkas yang perlu Anda isi di frontend.
//  Nilai di bawah BUKAN rahasia (memang tampil di browser). Jangan pernah
//  menaruh kunci Gemini atau kunci rahasia lain di folder ini.
// ============================================================================

// Project Firebase: family-game-hub-36661. Analytics sengaja tidak dipakai
// karena pemainnya anak-anak. Isi null bila hanya memakai Firebase Hosting.
export const firebaseConfig = {
  apiKey: "AIzaSyBE3T1mKOkfWLdrPRo_MGB0-j9nP5d1FWs",
  authDomain: "family-game-hub-36661.firebaseapp.com",
  databaseURL: "https://family-game-hub-36661-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "family-game-hub-36661",
  appId: "1:1082997266441:web:88dd38a809e375675200d8",
};

// Opsional: site key reCAPTCHA Enterprise untuk App Check (lihat README). null = tidak dipakai.
export const appCheckSiteKey = null;

// Emulator dipakai otomatis saat halaman dibuka dari port emulator Hosting.
export const emulator = { hostingPort: "5050", projectId: "demo-fantasy-kart", auth: 9099, database: 9000 };
