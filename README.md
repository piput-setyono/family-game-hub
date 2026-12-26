# Fantasy Kart

Game balap kart multiplayer untuk 2-6 pemain, dimainkan di browser HP masing-masing. Dibuat dengan Phaser 3 dan Firebase.

Alamat rencana: **https://piput-setyono.github.io/fantasy-kart/**. Halaman ini baru bisa dipakai setelah backend Firebase dipasang (bagian B).

## A. Coba sekarang di komputer (tanpa akun Firebase)

Perlu [Node.js 22](https://nodejs.org). Java 21+ disarankan karena dipakai emulator database resmi. Tanpa Java, database uji bawaan dipakai otomatis.

```bash
npm install
npm start
```

Terminal menampilkan alamat seperti `http://192.168.1.10:5050`. Buka alamat itu di 2-6 HP pada Wi-Fi yang sama, buat room di satu HP, lalu gabung dari HP lain.

- Satu browser dihitung satu pemain. Untuk mencoba sendirian, pakai jendela penyamaran atau browser kedua.
- Jika HP tidak bisa membuka alamatnya, izinkan Node.js di firewall komputer (port 5050, 5001, 9000, 9099).

## B. Pasang online

### 1. Buat project
Buat project di [Firebase Console](https://console.firebase.google.com) dan aktifkan paket **Blaze**. Cloud Functions mewajibkan Blaze. Pasang juga *budget alert* di Google Cloud Billing.

### 2. Aktifkan layanan
- **Authentication** > Sign-in method > aktifkan **Anonymous**.
- **Realtime Database** > Create database > lokasi **Singapore (asia-southeast1)** > *locked mode*.
- **Project settings** > Your apps > tambahkan **Web app**, lalu simpan `firebaseConfig`-nya.

### 3. Hubungkan repo
```bash
npm install
npx firebase login
npx firebase use --add      # pilih project Anda
```

### 4. Simpan kunci Gemini di server
Ambil kunci di [Google AI Studio](https://aistudio.google.com/apikey), lalu jalankan:
```bash
npx firebase functions:secrets:set GEMINI_API_KEY
```
Kunci disimpan di Secret Manager dan tidak pernah sampai ke browser. Belum punya kunci? Isi `kosong`; game memakai misi bawaan.

### 5. App Check
1. Di [reCAPTCHA Enterprise](https://console.cloud.google.com/security/recaptcha) buat key tipe **Website** dengan domain `piput-setyono.github.io` dan `PROJECT_ID.web.app`.
2. Di Firebase Console > **App Check**, daftarkan web app dengan key itu.
3. Tempel *site key* ke `appCheckSiteKey` di `public/js/config.js`.
4. Setelah game berjalan normal, tekan **Enforce** untuk Realtime Database di halaman App Check.

Untuk uji awal saja, App Check bisa dimatikan: salin `functions/.env.example` menjadi `functions/.env` dan isi `ENFORCE_APP_CHECK=false`. Kembalikan ke `true` sebelum alamat game disebarkan.

### 6. Deploy
```bash
npm run deploy
```
Game langsung aktif di `https://PROJECT_ID.web.app`. Di alamat ini `firebaseConfig` terbaca otomatis.

### 7. Tampilkan di GitHub Pages
1. Isi `firebaseConfig` di `public/js/config.js` dengan nilai dari langkah 2. Nilai ini bukan rahasia.
2. Di repo: **Settings > Pages > Source: GitHub Actions**.
3. Push ke `main`. Alur `pages.yml` menerbitkan folder `public`.

GitHub Pages hanya menyajikan tampilan. Cloud Functions dan database tetap di Firebase.

## Cara main

| Aksi | HP | Keyboard |
|---|---|---|
| Kemudi | Joystick, atau tombol kiri/kanan (ganti lewat tombol di kanan layar) | Kiri/kanan atau A/D |
| Gas, rem/mundur | GAS, REM | Atas/bawah atau W/S |
| Drift, lalu turbo | Tahan DRIFT saat belok, lepas | Spasi atau Shift |

Balapan berlangsung 2 menit dan skor tertinggi menang: koin 10, kristal 30, satu putaran 50, misi 50.

## Struktur

```
public/                  Frontend (Firebase Hosting / GitHub Pages)
  js/config.js           Satu-satunya berkas konfigurasi frontend
  js/main.js             Alur beranda > lobby > balapan > hasil
  js/firebase/           Inisialisasi, login anonim, App Check, emulator
  js/net/                Room & presence, pengiriman posisi, interpolasi, antrean klaim
  js/game/               Adegan Phaser, fisika, kontrol, gambar prosedural
  js/ui/  js/audio/      Tampilan DOM; suara Web Audio
  js/shared/             SALINAN functions/shared (jangan diedit; `npm run sync`)
  vendor/  fonts/        Phaser, Firebase SDK, font (`npm run vendor`)
functions/
  shared/                Sumber asli aturan main & geometri arena
  src/                   rooms, race, race-logic, gemini, mission-logic, sanitize, guard
database.rules.json      Security Rules
tests/                   Uji unit, uji rules, uji multiplayer
```

## Arsitektur dan keamanan

| Data `rooms/{kode}/...` | Penulis |
|---|---|
| `meta` (host, status), `race` (seed, timer), `live` (skor, item), `results`, `mission` | Cloud Functions saja |
| `state/{uid}` (posisi) | Pemain itu sendiri, selama balapan |
| `presence/{uid}` | Pemain itu sendiri |
| `players/{uid}/char` | Pemain itu sendiri, di lobby |

- **Skor.** Klien hanya mengirim klaim "mengambil item X pada waktu T". Server memeriksa waktu, jarak tempuh sejak klaim terakhir, kecocokan dengan posisi, dan apakah item masih ada, lalu menghitung skor dalam transaksi. Checkpoint harus berurutan.
- **Teleport.** Security Rules menolak perpindahan yang lebih cepat dari kart tercepat.
- **Timer.** Waktu mulai dan selesai ditetapkan server. Sebelum waktu habis hanya host yang boleh mengakhiri. Sesudahnya anggota mana pun boleh memicu penutupan agar room tidak macet saat host terputus.
- **Posisi.** Maksimal 12,5 kiriman/detik, melambat otomatis saat jaringan lambat atau kart diam. Kart lain ditampilkan dengan jeda adaptif 130-450 ms.
- **Host putus.** Setelah 8 detik offline, server memilih pemain online yang paling awal bergabung.
- **Misi Gemini.** AI hanya mengusulkan jenis, target, judul, dan cerita. Server memvalidasi semuanya; bonus tetap 50. Jika gagal, misi bawaan dipakai.
- **Pembatasan.** Batas panggilan per pemain per menit, maksimal 10 instance per fungsi, room dihapus otomatis setelah 2 jam.
- **Privasi anak.** Login anonim, nama panggilan acak, tanpa chat, iklan, analitik, atau font dari pihak ketiga. Nama yang mirip nomor telepon atau berisi kata kasar ditolak.

### Batasan yang perlu diketahui
- Fisika berjalan di HP pemain. Klien yang dimodifikasi tidak bisa mengarang skor atau teleport, tetapi masih bisa "menyetir" sempurna seperti bot. Pencegahan penuh butuh server game khusus.
- Filter kata bersifat dasar, bukan moderasi lengkap.
- Panggilan pertama setelah lama sepi bisa lambat beberapa detik (*cold start*).

### Versi yang berbeda dari spesifikasi awal
- **Node 22**, bukan 20: runtime Node 20 dihentikan Google pada 30 Oktober 2026.
- **Gemini** memakai `gemini-3.5-flash-lite`, lalu `gemini-3.6-flash`, lalu `gemini-3.1-flash-lite` sebagai cadangan; `gemini-2.0-flash` sudah dimatikan. Ganti lewat `GEMINI_MODELS` di `functions/.env`.

## Pengujian

```bash
npm run check                       # sintaks, impor, kebocoran rahasia, uji unit & rules
npm run test:e2e                    # 3 browser, emulator Firebase resmi (Java 21+, Chrome)
npm run test:e2e -- --mini          # sama, tanpa Java
PLAYERS=6 npm run test:e2e          # 6 pemain (macOS/Linux)
```
Hasil dan checklist uji di HP asli: [docs/CHECKLIST.md](docs/CHECKLIST.md).

## Masalah umum

| Pesan | Penyebab |
|---|---|
| Konfigurasi Firebase belum tersedia | `firebaseConfig` di `config.js` masih `null` dan halaman tidak dibuka dari Firebase Hosting |
| Aplikasi belum terverifikasi (App Check) | Langkah 5 belum selesai, atau domain belum terdaftar di key reCAPTCHA |
| Login Anonymous belum diaktifkan | Langkah 2 |
| Selalu "Misi dari koleksi bawaan" | Kunci Gemini kosong/salah atau kuota habis; lihat `npx firebase functions:log` |
