// ============================================================================
//  KONFIGURASI: satu-satunya berkas yang perlu Anda isi di frontend.
//  Nilai di bawah BUKAN rahasia (memang tampil di browser). Kunci Gemini
//  TIDAK boleh ditaruh di sini; simpan lewat `firebase functions:secrets:set`.
// ============================================================================

// Boleh dibiarkan null bila game dibuka dari Firebase Hosting: konfigurasi
// diambil otomatis dari /__/firebase/init.json milik project Anda.
// Isi hanya jika halaman di-host di tempat lain:
// { apiKey: "...", authDomain: "...", databaseURL: "...", projectId: "...", appId: "..." }
export const firebaseConfig = null;

// Site key reCAPTCHA Enterprise untuk App Check (lihat README langkah 5).
export const appCheckSiteKey = "ISI_SITE_KEY_RECAPTCHA";

export const functionsRegion = "asia-southeast1";

// Emulator dipakai otomatis saat halaman dibuka dari port emulator Hosting.
export const emulator = { hostingPort: "5050", projectId: "demo-fantasy-kart", auth: 9099, database: 9000, functions: 5001 };
