# Family Game Hub

Tiga game web untuk dimainkan bersama dari HP masing-masing, dalam satu sistem room:

| Game | Pemain | Isi |
|---|---|---|
| **Kart Racing** | 2-6 | Balapan 2,5D: koin, kristal, drift, booster, misi dari Gemini |
| **Tebak Wajah** | 1-20 | Papan 20 wajah kartun: bergiliran bertanya ya/tidak, singkirkan, lalu tebak. Ada juga mode foto dengan bank soal host |
| **Maze Room** | 1-8 | Labirin 3D sudut pandang orang pertama: item, jebakan, pintu rahasia, empat mode |

![Tebak Wajah](docs/tebak-wajah.png)
![Maze Room](docs/maze.png)
![Kart Racing](docs/balapan.png)

## Mengaktifkan backend (sekali saja)

Konfigurasi web Firebase (`family-game-hub-36661`) sudah terpasang di `public/js/config.js`. Yang belum bisa dilakukan dari repo:

1. **[Firebase Console](https://console.firebase.google.com/project/family-game-hub-36661)**
   - Tingkatkan ke paket **Blaze** (syarat Cloud Functions; ada kuota gratis). Pasang *budget alert*.
   - **Authentication** > Sign-in method > aktifkan **Anonymous**.
   - **Realtime Database**: pastikan sudah dibuat di Singapore (asia-southeast1).
2. **Deploy.** Dari HP pun bisa lewat [Cloud Shell](https://shell.cloud.google.com/?project=family-game-hub-36661) dengan akun Google pemilik project:
   ```bash
   git clone https://github.com/piput-setyono/fantasy-kart && cd fantasy-kart
   npm install
   npx firebase login --no-localhost
   npm run setup
   ```
   `npm run setup` meminta kunci Gemini (disimpan di Secret Manager, tidak masuk repo), lalu men-deploy aturan database dan fungsi. Tanpa kunci, ketik `kosong`: game memakai misi dan daftar soal bawaan.
3. **GitHub Pages**: Settings > Pages > Source: **GitHub Actions**. Repo privat memerlukan paket berbayar; repo publik gratis. Halaman terbit di `https://piput-setyono.github.io/fantasy-kart/`.

### App Check (sebelum dibagikan ke umum)
Firebase Console > App Check > web app > **reCAPTCHA Enterprise**, domain `piput-setyono.github.io`. Tempel site key ke `appCheckSiteKey` di `public/js/config.js`, hapus `functions/.env`, lalu `npm run setup -- --tanpa-kunci`. Selama site key belum diisi, skrip mematikan pemeriksaan App Check di Functions.

## Coba di komputer (tanpa project Firebase)

Perlu [Node.js 22](https://nodejs.org) dan [Java 25](https://adoptium.net).

```bash
npm install
npm start        # http://localhost:5050, HP di Wi-Fi yang sama memakai alamat yang tercetak
```
Dua tab biasa dianggap pemain yang sama; pakai jendela penyamaran untuk pemain kedua.

## Cara main

**Room.** Pilih game > Buat room > bagikan kode, tautan, atau QR. Pemain menekan *Aku siap*. Host bisa mengganti game, mengubah pengaturan, dan mengeluarkan pemain. Setelah selesai, semua kembali ke lobby yang sama.

**Tebak Wajah.** Pemain yang mendapat giliran menekan *Tanya* dan memilih satu ciri; server menjawab Ya/Tidak dan wajah yang tidak cocok tertutup. Siapa pun boleh *Tebak* kapan saja (3 kesempatan, salah -10). Makin cepat makin besar poinnya. *Petunjuk* mengurangi poin 15%.
Mode foto: host mengisi **Bank soal** lewat unggahan, alamat gambar, atau pencarian Wikipedia (hanya gambar berlisensi bebas, kredit disimpan). *Isi cepat* mengusulkan tokoh per kategori; host memeriksa sebelum menyimpan.

**Maze Room.** HP: joystick kiri, geser layar kanan untuk melihat, tombol Lari/Aksi/Peta, ketuk item untuk memakainya. Komputer: WASD, mouse, Shift, E, 1-3, Tab.
Mode: Survival, Race to Exit, Treasure Hunt, Team Maze. Jalan keluar selalu bisa dicapai tanpa kunci; kunci hanya membuka ruang hadiah.

| Item | Efek | Bobot muncul |
|---|---|---|
| ⚡ Lari kilat / 🛡️ Perisai | lebih cepat 8 dtk / menahan satu gangguan (30 dtk) | 5 / 4 |
| 🗺️ Peta / 🧭 Kompas / 👁️ Mata elang | 15 dtk | 3 / 3 / 3 |
| 🕸️ Jaring / 🌫️ Kabut / 🪤 Jebakan | lawan melambat 6 dtk / pandangan pendek 8 dtk / terjebak 3 dtk | 3 / 3 / 3 |
| 🌀 Pusing / 🎭 Tipuan / 🔒 Gembok | kontrol terbalik 4,5 dtk / kompas palsu 12 dtk / pintu terkunci 12 dtk | 2 / 2 / 2 |

Setelah terkena gangguan, pemain kebal 7 detik supaya tidak dikeroyok.

**Peringkat.** Skor mentah tidak dicampur. Tiap permainan bernilai 0-100 poin: 60% dari urutan, 40% dari perbandingan dengan skor tertinggi. Main sendiri tidak memberi poin.

## Struktur
```
public/js/
  main.js  config.js         alur platform; konfigurasi
  firebase/ net/ audio/ ui/  sistem bersama: login, room, presence, sinkronisasi, lobby, hasil, peringkat
  game/  games/kart/         Kart Racing (Phaser 3)
  games/face/                Tebak Wajah: sesi, gambar wajah kartun, bank soal
  games/maze/                Maze Room: dunia Three.js, fisika, kontrol, sesi
  shared/                    SALINAN functions/shared (npm run sync)
functions/
  shared/                    aturan yang dipakai klien dan server
  src/rooms.js match.js      room, host, kick, hasil, profil, peringkat
  src/race*.js mission*.js   Kart Racing
  src/face*.js               Tebak Wajah
  src/maze*.js               Maze Room
database.rules.json          aturan keamanan
tests/                       uji unit dan uji multiplayer di browser
```

## Keamanan
- Skor, status, hasil, dan pengaturan hanya ditulis Cloud Functions. Klien hanya menulis posisi, status online, status siap, dan karakternya sendiri.
- Tebak Wajah: jawaban dan foto utuh ada di `secret/`, yang tertutup bagi klien. Foto dikirim sebagian demi sebagian.
- Maze Room: server menghitung jarak lewat lorong, jadi menembus tembok atau melompat ditolak.
- Kunci Gemini hanya di Secret Manager. `npm run check` menolak kunci yang terselip di repo.

### Batasan
- Gerak dihitung di HP pemain. Teleport dan klaim mustahil ditolak, tetapi klien yang dimodifikasi masih bisa mengabaikan efek (misalnya kabut) atau melihat denah labirin.
- Bila sinyal hilang mendadak, Firebase bisa butuh sekitar satu menit untuk menandai pemain offline.
- Filter kata sederhana, bukan moderasi penuh. Nama panggilan tampil di peringkat.

## Pengujian
```bash
npm run check                    # sintaks, id ganda, kebocoran kunci, uji unit
npm run test:e2e                 # ketiga game di browser, emulator resmi
FK_SKIP_KART=1 FK_GAMES=maze FK_PLAYERS=3 npm run test:e2e
FK_DB=mini npm run test:e2e      # RTDB tiruan bila emulator tidak bisa diunduh
```
Belum diuji: HP fisik, project Firebase asli, Gemini asli, dan pencarian Wikipedia langsung. Lihat [checklist](docs/CHECKLIST.md) dan [audit awal](docs/AUDIT.md).

## Lisensi pihak ketiga
Phaser dan three.js (MIT), qrcode-generator (MIT), Firebase JS SDK (Apache-2.0), font Baloo 2 dan Nunito (SIL OFL). Gambar, suara, dan musik dibuat oleh kode di repo ini.
