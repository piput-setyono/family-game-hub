# Fantasy Kart

Game balap kart di pulau ajaib untuk 2-6 pemain, masing-masing dari HP sendiri lewat browser. Phaser 3 + Firebase + misi dari Gemini.

![Balapan](docs/balapan.png)

## Coba di komputer sendiri (tanpa akun Firebase)

Perlu [Node.js 22](https://nodejs.org) dan [Java 25](https://adoptium.net) (untuk emulator database).

```bash
npm install
npm start
```

Buka `http://localhost:5050`. HP di Wi-Fi yang sama membuka alamat `http://192.168.x.x:5050` yang tercetak di terminal. Untuk menguji dua pemain di satu komputer, pakai jendela biasa dan jendela penyamaran, karena dua tab biasa dianggap pemain yang sama.

Bila HP tidak bisa membuka, izinkan port 5050, 5001, 9000, dan 9099 di firewall komputer.

## Pasang agar bisa dimainkan dari mana saja

Halaman game boleh di GitHub Pages, tetapi multiplayer **tetap memerlukan project Firebase**. Cloud Functions mensyaratkan paket **Blaze** (perlu kartu; ada kuota gratis). Pasang *budget alert* lebih dulu.

### 1. Buat project
Di [console.firebase.google.com](https://console.firebase.google.com) buat project, lalu tingkatkan ke Blaze.

### 2. Aktifkan layanan
- **Authentication** > Sign-in method > **Anonymous**: aktifkan.
- **Realtime Database**: buat di lokasi **Singapore (asia-southeast1)**, mode terkunci.
- **Project settings** > Your apps > **Web app** (`</>`): daftarkan, salin `firebaseConfig`.

### 3. Isi konfigurasi frontend: `public/js/config.js`
- Diterbitkan lewat **GitHub Pages**: tempel hasil salinan ke `firebaseConfig`.
- Diterbitkan lewat **Firebase Hosting**: biarkan `null`, konfigurasi terisi otomatis.

Nilai `firebaseConfig` memang publik. Yang melindungi data adalah security rules, App Check, dan Cloud Functions.

### 4. Siapkan backend
```bash
npm install
npx firebase login
npx firebase use --add                      # pilih project, alias: default
cp functions/.env.example functions/.env
npx firebase functions:secrets:set GEMINI_API_KEY   # kunci dari aistudio.google.com
```
Tidak punya kunci Gemini? Isi `kosong`; game memakai misi cadangan.

### 5. App Check
1. Firebase Console > **App Check** > Apps > web app > **reCAPTCHA Enterprise**. Buat site key untuk domain Anda, misalnya `piput-setyono.github.io` dan `PROJECT_ID.web.app`.
2. Tempel site key ke `appCheckSiteKey` di `public/js/config.js`.
3. Setelah game berjalan, tekan **Enforce** untuk Realtime Database.

Untuk percobaan singkat tanpa App Check, isi `ENFORCE_APP_CHECK=false` di `functions/.env`. Kembalikan ke `true` sebelum dibagikan ke umum.

### 6. Deploy
```bash
npx firebase deploy --only database,functions            # bila halaman di GitHub Pages
npm run deploy                                           # bila memakai Firebase Hosting juga
```
GitHub Pages: repo > **Settings > Pages > Source: GitHub Actions**. Setiap push ke `main` menerbitkan folder `public/`.

## Cara main
Buat room, bagikan kode 5 huruf, host menekan **Mulai balapan**. Dalam 2 menit kumpulkan poin sebanyak mungkin.

| | Poin |
|---|---|
| Koin | 10 |
| Kristal | 30 |
| Putaran penuh | 50 |
| Misi | 50 |

HP: joystick mengarahkan, **Gas** maju, tahan **Drift** saat menikung lalu lepas untuk turbo. Tombol 🕹️ mengganti ke tombol kiri/kanan. Keyboard: panah/WASD, Spasi untuk drift.

## Struktur
```
public/            frontend statis, tanpa proses build
  js/config.js       satu-satunya berkas yang diisi
  js/firebase/       inisialisasi, login, App Check
  js/net/            room, presence, kirim posisi, antrean klaim, interpolasi
  js/game/           adegan Phaser, fisika, kontrol, gambar prosedural
  js/ui/  js/audio/  layar dan suara
  js/shared/         SALINAN dari functions/shared (npm run sync)
functions/
  shared/            konstanta dan geometri arena, dipakai klien dan server
  src/rooms.js       room, host, pembersihan
  src/race.js        start, klaim, finish, rematch, misi
  src/race-logic.js  penilaian skor (murni, teruji)
  src/gemini.js      panggilan AI; mission-logic.js memvalidasi hasilnya
database.rules.json  aturan keamanan
tests/               uji unit dan uji multiplayer di browser
```

## Cara kerja multiplayer
- **Posisi** ditulis langsung ke RTDB maksimal 12,5 kali/detik, lebih jarang saat diam atau jaringan lambat. Security rules menolak posisi milik orang lain dan lompatan yang lebih cepat dari kart tercepat.
- **Koin dan checkpoint** diklaim lewat `submitEvents`. Server memeriksa waktu, urutan, jarak tempuh, posisi, dan apakah koin sudah diambil, lalu menulis skor.
- **Pemain lain** ditampilkan 130-450 ms di belakang waktu server supaya geraknya halus.
- **Host terputus**: pemain online yang paling awal bergabung menggantikan. Setelah waktu habis, anggota mana pun boleh memicu penutupan agar room tidak macet; sebelum itu hanya host.
- **Data**: nama panggilan, karakter, dan ID anonim; dihapus saat room kosong atau 2 jam setelah aktivitas terakhir. ID login anonim tetap ada di Firebase Authentication.

### Batasan yang perlu diketahui
- Gerakan dihitung di HP pemain. Server menolak teleport dan klaim mustahil, tetapi tidak menjalankan ulang seluruh fisika; bot yang mengemudi "wajar" tetap mungkin.
- Filter kata bersifat sederhana, bukan moderasi penuh.
- Bila sinyal host hilang mendadak, Firebase bisa butuh sekitar satu menit untuk menandainya offline.

## Pengujian
```bash
npm run check         # sintaks, kebocoran rahasia, uji unit
npm run test:e2e      # balapan penuh antar-browser, emulator resmi (Java)
FK_PLAYERS=6 npm run test:e2e
FK_DB=mini npm run test:e2e   # RTDB tiruan, bila emulator tidak bisa diunduh
```
Status terakhir: uji unit dan uji multiplayer dengan 6 browser lolos memakai **RTDB tiruan** di `tests/e2e/mini-rtdb.mjs`. Uji dengan emulator resmi berjalan di GitHub Actions setelah push. HP fisik, project Firebase asli, dan kunci Gemini asli **belum diuji**; lihat [checklist](docs/CHECKLIST.md). Temuan audit awal ada di [docs/AUDIT.md](docs/AUDIT.md).

## Lisensi pihak ketiga
Phaser (MIT), Firebase JS SDK (Apache-2.0), font Baloo 2 dan Nunito (SIL OFL). Gambar, suara, dan musik dibuat oleh kode di repo ini.
