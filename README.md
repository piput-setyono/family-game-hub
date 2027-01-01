# Family Game Hub

Kumpulan game web untuk dimainkan bersama dari HP masing-masing, dalam satu sistem room. Beranda menampilkan 14 kartu dalam enam kelompok; satu kartu bisa berisi beberapa jenis permainan (susunannya di `public/js/shared/catalog.js`):

| Kelompok | Kartu |
|---|---|
| Balapan | **Balap Seru** (Super Kart, Moto Rush, Motocross, Jalan Raya), **Balap Mobil Rakitan** |
| Petualangan | **Lari & Lompat** (Crazy Runner, Ninja Warrior, Dunia Lompat, Bola Hamster), **Labirin Rahasia** |
| Aksi | **Arena Jagoan** (Rebut Bintang, Sumo Bola), **Jagoan Langit** |
| Olahraga | **Olahraga Bola** (sepak bola, basket), **Pesta Olahraga** (Atletik, Jago Bidik, Bisbol), **Taman Trik** |
| Strategi dan teka-teki | **Perang Benteng**, **Rantai Warna**, **Karambol** |
| Game klasik | **Kart Racing**, **Tebak Wajah**, **Naga Kecil** |

Di atas daftar kartu ada dua dunia yang berdiri sendiri: **Tameria: Forest Companions** (`public/monster/`) dan **Dunia Gangsing** (`public/gangsing/`).

Isi tiap permainan:

| Game | Pemain | Isi |
|---|---|---|
| **Kart Racing** | 1-8 | Balapan 2,5D: koin, kristal, drift, booster, misi |
| **Tebak Wajah** | 1-8 | Papan 20 wajah kartun: bergiliran bertanya ya/tidak, singkirkan, lalu tebak. Ada juga mode foto dengan bank soal host |
| **Labirin Rahasia** | 1-8 | Labirin 3D sudut pandang orang pertama: item, jebakan, pintu rahasia, empat mode |
| **Naga Kecil** | 1-8 | Kerja sama usia campuran (5-20 tahun): tiga misi beranimasi, waktu tim dicatat |
| **Moto Rush 3D** | 1-8 | Balap motor 3D: tikungan, tanjakan, papan lompat, pemacu, sembilan sirkuit |
| **Super Kart Battle** | 1-8 | Balap kart 3D: drift, item, jalan pintas, rintangan bergerak |
| **Balap Mobil Rakitan** | 1-8 | Rakit mobil dari suku cadang, lalu balapan sendiri, lawan komputer, atau bareng |
| **Jagoan Langit** | 1-8 | Pesawat mainan: bintang, cincin, dan drone. Mode Tim dan Bertahan |
| **Crazy Runner 3D** | 1-8 | Lomba lari rintangan dengan tiga kesulitan, atau Eliminasi di ubin runtuh |
| **Arena Jagoan** | 1-8 | Rebutan bintang, zona bonus, tiga kemampuan. Mode Bebas dan Tim |
| **Jalan Raya 3D** | 1-8 | Menyalip di jalan empat jalur dua arah: koin, turbo, tiga tempat. Mode Lomba dan Kejar jarak |
| **Motocross 3D** | 1-8 | Balap tanah empat jalur: gundukan, lumpur, turbo, suhu mesin; delapan sirkuit 400 m sampai 10 km |
| **Juara Atletik 3D** | 1-8 | Lari, gawang, lompat jauh, lompat jangkit, lembing; per cabang atau Pancalomba |
| **Ninja Warrior 3D** | 1-8 | Balap rintangan tiga babak: palang gantung, balok gelinding, trampolin, dinding |
| **Bola Hamster 3D** | 1-8 | Bola menggelinding yang saling bertubrukan: lomba lintasan atau sumo |
| **Jago Bidik 3D** | 1-8 | Papan sasaran atau galeri tembak; bidik dengan tombol putar, geseran, atau gyroscope |
| **Karambol** | 1-4 | Bergiliran, tampilan 2D atau 3D, perorangan, tim, atau lawan komputer |
| **Dunia Lompat 3D** | 1-8 | Lari dan lompat dari samping di tiga dunia: koin, kotak bintang, makhluk. Saingan atau satu tim |
| **Rantai Warna 3D** | 1-8 | Tembak bola supaya tiga warna sama bertemu; ledakan beruntun mengganggu lawan |
| **Perang Benteng 3D** | 1-8 | Beli dan taruh pasukan dengan uang, beberapa ronde; antar tim atau bersama melawan komputer |
| **Taman Trik 3D** | 1-8 | Papan luncur, BMX, atau sepatu roda: tanjakan, rel, putaran, dan salto di tiga taman. Bebas dan Tim |
| **Olahraga Bola 3D** | 1-8 | Sepak bola, basket, dan bisbol; tim lawan tim atau bersama melawan komputer |

![Tebak Wajah](docs/tebak-wajah.png)
![Maze Room](docs/maze.png)
![Naga Kecil](docs/naga.png)
![Kart Racing](docs/balapan.png)

Cara kerja game 3D dijelaskan di [docs/GAME-3D.md](docs/GAME-3D.md).

![Moto Rush 3D](docs/moto.png)
![Super Kart Battle](docs/superkart.png)
![Sky Fighter 3D](docs/sky.png)
![Crazy Runner 3D](docs/runner.png)
![Hero Arena 3D](docs/arena.png)
![Jalan Raya 3D](docs/jalan.png)
![Motocross 3D](docs/motocross.png)
![Juara Atletik 3D](docs/atletik.png)
![Taman 3D](docs/taman.png)

## Pengaturan semua game (⚙️ di beranda)

Kode: `core/prefs.js` (pilihan pemain, disimpan di HP), `games/common/race-layout.js` (susunan tombol), `ui/settings.js` (layar pengaturan).

- **Cara menyetir balapan.** *Kiri dan kanan layar* (bawaan): belok di pojok kiri dan kanan, Rem dan Drift/Turbo di atasnya. *Setir di kiri*: kedua tombol belok di kiri, sisanya di kanan. *Miringkan HP*: tanpa tombol belok; bila sensornya mati, tombol belok muncul lagi.
- **Gas otomatis** menyala sejak awal dan mengendur sedikit di tikungan tajam. Bisa dimatikan.
- **Kamera**: sesuai game, belakang, mata pemain, atau dari atas. Tombol 📷 saat bermain mengganti kamera untuk game itu saja. Game dengan kamera khusus (atletik, panah, karambol, bisbol, petualang, zuma, benteng, Maze Room, dan Kart klasik 2D) tidak ikut berubah.
- **Sensor gerak** (`core/tilt.js`): di balapan mengikuti cara menyetir; di pesawat, hamster, panah, dan lainnya mengikuti pilihannya sendiri. Dihitung dari arah gravitasi sehingga tidak melenceng. iPhone/iPad meminta izin lewat ketukan. Kunci rotasi layar supaya tampilan tidak berputar.

## Obrolan suara

Tekan **🎙️ Mengobrol dengan suara** di lobby, atau ikon mikrofon di layar permainan. Suara mengalir langsung antar perangkat (WebRTC, terenkripsi), hanya untuk anggota room, dan tidak direkam. Realtime Database hanya dipakai untuk saling menemukan. Tidak ada server perantara berbayar, jadi sebagian jaringan seluler atau kantor bisa menolak sambungan; pakai Wi-Fi bila itu terjadi. Alamat IP saling terlihat oleh perangkat di room yang sama, seperti panggilan langsung lainnya, jadi bagikan kode room hanya kepada orang yang dikenal.

## Tameria: Forest Companions
Game berlanjut tentang memelihara dan menangkap monster, di `public/monster/`. Halamannya terpisah dari room, tetapi memakai fondasi 3D (`public/js/core/`), Firebase, dan Kartu Petualang yang sama, sehingga mudah dipindah ke repo sendiri bila pemakainya bertambah.

| Tahap | Status |
|---|---|
| 1. Foundation: pulau yang bisa dijelajahi, tiga kamera, tiga tingkat grafis, pengukur kelancaran | Selesai (60 FPS di HP pemilik) |
| 2. Monster dan simpanan: Fenara, Kiwora, level, skill, latihan, progres di HP dan akun | Selesai |
| 3. Private Island: makan, bermain, tidur, mandi, elus, buah, bond | Selesai |
| 4. Battle: melawan monster liar bersama dua pendamping otomatis, hindaran, hadiah, tingkat skill | Selesai |
| 5. Hutan Hijau: Kiwora, Pinguard, dan Swalvolt liar, menangkap, koleksi 10 slot, melepas | Selesai |
| 6. Breeding: tiga resep dan induk sejenis, anak level 1 dengan status di atas kedua induk, telur 3 menit menurut jam server, Kiwipin, Kiwivolt, Volpin | Selesai |
| 7a. Evolusi Fenara tiga tahap dan Power Fusion | Selesai |
| 7a+. Perasaan hewan, hati (Jengkel −15% sampai Sangat disayang +10% Serang dan Tahan; turun satu tingkat tiap tiga kali terlambat), sifat evolusi menurut cara merawat, level per tahap, merawat teman hutan, dan "Mimpi" (latihan terpandu tiap fitur, `js/dream.js`; memakai salinan simpanan sehingga tidak mengubah apa pun) | Selesai |
| 7b. Lutrin dan Tunara, masing-masing tiga tahap; bisa dicoba dari Buku Panduan | Selesai |
| 7c. Voltki, Batura, Ermira, dan satu kali memilih ulang | Selesai |
| 7d. Konsep baru 18 bentuk: Fenara-Tribara-Pancaflare, Lutrin-Selkara-Elasmora, Tunara-Kijora-Sylvelk, Voltki-Caravolt-Voltaris, Batura-Armadix-Gorilith, Ermira-Arctira-Borealup. Bentuk Hewan Utama (`scripts/blender/main_pets.py`): siluet, sayap, dan gerak khas tiap spesies; kulit bertekstur dan corak elemen serta sifat pada bentuk dewasa (`js/entities/pet-material.js`) | Selesai |
| 7f. Bentuk 18 Hewan Utama mengikuti lembar gambar rujukan (tampak depan dan belakang) | Selesai |
| 7e. Hewan Hutan menjadi enam unggas (Kiwora, Pinguard, Swalvolt; persilangan Kiwipin, Kiwivolt, Volpin); Swalvolt selalu terbang, perisai air tembus pandang, efek baru Cepat dan Perisai Balas. Id lama di `species.js` dipertahankan untuk simpanan pemain | Selesai |
| 8a. Berkunjung: membuka pulau untuk teman, berteman, dan melihat pulau teman walau pemiliknya tidak bermain | Selesai |
| 8b. Hutan Bersama: sampai 8 pemain per tempat, sapaan bergambar, Bintang Jatuh yang dikumpulkan bersama | Selesai |
| 8c. Tanding Persahabatan: semua disamakan ke level 50, riwayat, hadiah makanan tiga kali sehari, pita dan topi | Selesai |
| 9. Rilis: Peta jelajah (Gua Kristal, Danau Air Terjun, Lembah Api, Pulau Langit) dengan Penjaga dan bahan, bisa dijelajahi bersama; tujuh lagu latar; panduan main bersama dan peta di Buku Panduan | Selesai; FPS di beberapa HP masih perlu dicoba |
| Pulau hidup: hewan utama dan hutan berkeliaran bebas; tombol Panggil (hewan utama ikut 45 detik); darah terbawa dari pertarungan dan pulih penuh dengan tidur walau ditinggal; 39 jurus dengan gambar berbeda (`data/skill-fx.js`); petunjuk elemen (Ampuh, Kurang mempan, 👍 👎) di pertarungan, kartu, dan Buku Panduan | Selesai |

Bermain bersama memakai room Hub yang sudah ada (`rooms/{kode}/live`), jadi aturan database lama sudah cukup. Hanya kunjungan saat pemiliknya tidak bermain yang perlu node baru `islands/{pid}`. Dalam tanding, tiap HP menghitung hewannya sendiri dan saling percaya: ini cukup untuk keluarga, tetapi bukan perlindungan dari kecurangan.

Progres ditulis ke HP lebih dulu, lalu ke `saves/{pid}/monster` bila pemain memakai Kartu Petualang. Dua perangkat yang bentrok tidak saling menimpa: pemain memilih progres yang diteruskan.

`data/` berisi angka dan tata letak murni; `systems/` berisi aturan permainan; `scenes/` menggambar dengan Three.js. `npm run check` menggagalkan build bila `data/` atau `systems/` mengenal Three.js, Firebase, atau DOM.

## Tamu, akun tersimpan, dan Kartu Petualang
- **Tamu** langsung main. Namanya boleh diganti kapan saja dan boleh sama dengan pemain lain.
- **Simpan profil** (halaman Profil) mengunci nama yang unik: besar kecil huruf dan spasi diabaikan. Pemain tersimpan bertanda ★. Tidak ada tanggal lahir, email, atau kata sandi yang diminta.
- **Kartu Petualang** terdiri dari dua gambar terpisah. Sisi depan (foto dengan sembilan pilihan pose, nama, nomor, poin, QR ke game) boleh dibagikan. Sisi belakang, **Kunci Akun**, dipakai untuk masuk di perangkat lain: pindai dengan kamera, pilih gambarnya, atau ketik 12 hurufnya.
- Kartu tersebar? "Buat yang baru" mematikan kunci lama dan mengeluarkan semua perangkat lain. Kalau kartunya hilang dan tidak ada perangkat yang masih masuk, minta admin.
- Satu perangkat bisa menyimpan sampai delapan pemain, misalnya kakak dan adik.

**Admin** membuka `public/admin.html` dan masuk dengan Google. Admin bisa mencari pemain, mengunduh ulang kartunya, mengganti kunci atau nama, dan menghapus akun. Siapa adminnya ditentukan oleh aturan database, bukan oleh halaman itu.

## Room yang sedang buka
Beranda menampilkan room yang sedang buka beserta nama pembuatnya, jadi teman cukup menekan **Gabung**. Daftar ini terlihat oleh siapa pun yang membuka game. Pengatur bisa menutup room lewat tombol **Room terlihat di beranda** di lobby; room tertutup hanya bisa dimasuki dengan kode, QR, atau tautan.

## Mengaktifkan (sekali saja, bisa dari HP, tanpa kartu)

Game memakai paket gratis **Spark**: hanya login anonim dan Realtime Database. Tidak ada Cloud Functions.

1. Buka [Firebase Console](https://console.firebase.google.com/project/family-game-hub-36661).
2. **Authentication** > Sign-in method > **Anonymous** > aktifkan. Untuk halaman admin, aktifkan juga **Google**, lalu di tab Settings > **Authorized domains** tambahkan `piput-setyono.github.io`.
3. **Realtime Database** > tab **Rules** > hapus isinya, tempel seluruh isi [`database.rules.json`](database.rules.json), ganti setiap `EMAIL_ADMIN` dengan alamat Gmail admin > **Publish**. Jangan simpan alamat itu di repo ini karena repo ini publik. Setiap kali berkas itu berubah, tempel ulang.
4. **GitHub Pages**: Settings > Pages > Source: **GitHub Actions**. Game terbit di `https://piput-setyono.github.io/family-game-hub/`.

Dengan komputer, langkah 3 bisa diganti `npx firebase login` lalu `npm run deploy` (ganti `EMAIL_ADMIN` dulu di salinan lokal, jangan di-commit).

Batas paket gratis: 100 koneksi bersamaan dan 10 GB unduhan per bulan ([harga Firebase](https://firebase.google.com/pricing)).

**App Check (opsional, disarankan bila tautan disebar luas):** Firebase Console > App Check > web app > reCAPTCHA Enterprise, domain `piput-setyono.github.io`. Isi `appCheckSiteKey` di `public/js/config.js`, lalu aktifkan *Enforce* untuk Realtime Database.

## Coba di komputer (tanpa project Firebase)

Perlu [Node.js 22](https://nodejs.org) dan [Java 25](https://adoptium.net).

```bash
npm install
npm start        # http://localhost:5050, HP di Wi-Fi yang sama memakai alamat yang tercetak
```
Dua tab biasa dianggap pemain yang sama; pakai jendela penyamaran untuk pemain kedua.

## Cara main

**Pertama kali.** Pemain mengisi nama panggilan, memilih hewan (untuk Kart dan game 2D), dan mengatur karakter 3D. Ini hanya ditanyakan sekali di tiap HP; tautan atau QR undangan langsung masuk ke room sesudahnya. Mengubahnya lagi: ketuk nama di beranda (Profil). Di lobby pemain hanya memilih yang berkaitan dengan game itu, misalnya tipe motor atau peran.
**Panduan.** Empat gambar singkat yang juga dibacakan muncul sebelum pertama kali memainkan tiap game, dan bisa dibuka lagi lewat tombol *Cara main* di lobby.

**Balap Mobil Rakitan.** Tiga jenis mobil: Speed, Agility, dan Balance. Tiap mobil terdiri dari rangka, bodi, mesin, ban, suspensi, sayap, turbo, dan cat; suku cadangnya boleh dicampur. Ban punya dua jenis tambahan: off-road untuk jalan tanah dan hujan untuk genangan. Rakitan tersimpan di HP. Bila dikemudikan sama baiknya, selisih waktu antar rakitan paling besar sekitar 11%. Model dibuat oleh `scripts/blender/build_models.py rakit`, foto kartunya oleh `part_photos.py`. Mode dan format terpisah:

- *Sendiri*: Latihan, Kejar Waktu (medali dan waktu terbaik), Jalan-jalan, Lawan Bayangan. *Lawan Komputer*: 2 sampai 6 mobil, empat tingkat. Kedua mode berjalan di HP itu saja; setelah bengkel terbuka, tidak perlu internet.
- *Main Bareng*: room biasa, sampai delapan mobil, slot kosong bisa diisi komputer.
- Format *Sirkuit* (6 lintasan) atau *Sprint* (4 jalur). Tiga di antaranya trek aksi (🎢): putaran 360 derajat dan lompatan melewati jurang. Yang jatuh diangkat ke seberang dan berhenti sebentar.

Komputer memakai `stepCar()` yang sama dengan pemain; tingkat kepintaran hanya mengubah keputusan (setir, gas, rem, turbo, jalan pintas), bukan angka mobil. Kode: `shared/rakit.js` (suku cadang, lintasan, pengendali, hasil), `shared/rakit-ai.js`, `shared/rakit-mode.js` (slot dan mode), `games/rakit/`, `ui/garage.js`. Waktu terbaik dan bayangan hanya tersimpan di HP itu.

**Pemain komputer.** Ada di Moto Rush, Super Kart, Trail, Balap Jalan Raya, Lari Rintangan, Ninja, Petualang (saingan), Sumo Bola, Arena Jagoan, dan Jagoan Langit. Di lobby, pengatur memilih *Pemain komputer* (0 sampai ruang penuh; *Otomatis* berarti 3 bila sendirian dan tidak ada bila bersama teman) dan *Kepintaran komputer* (mudah, sedang, sulit). Komputer digerakkan aturan biasa di HP pengatur, tanpa layanan AI; bila pengatur pergi, HP pengatur baru meneruskannya. Komputer tidak mendapat poin klasemen atau rekor, dan mengalahkannya juga tidak menambah poin. Kode: `shared/bots.js`, `games/common/bot-crew.js`, `games/common/bot-brains.js`.

**Room.** Pilih game > Buat room > bagikan kode, tautan, atau QR. Pemain menekan *Aku siap*. **Pengatur** (host) adalah orang yang paling awal masuk; bila ia terputus, pemain berikutnya menggantikan sampai ia kembali. Pengatur bisa mengganti game, mengubah pengaturan, dan mengeluarkan pemain. Setelah selesai, semua kembali ke lobby yang sama.

**Tebak Wajah.** Pemain yang mendapat giliran menekan *Tanya* dan memilih satu ciri; game menjawab Ya/Tidak dan wajah yang tidak cocok tertutup. Siapa pun boleh *Tebak* kapan saja (3 kesempatan, salah -10). Makin cepat makin besar poinnya. *Petunjuk* mengurangi poin 15%.
Mode foto: host mengisi **Bank soal** lewat unggahan, alamat gambar, atau pencarian Wikipedia (hanya gambar berlisensi bebas, kredit disimpan). *Isi cepat* mengusulkan tokoh per kategori; host memeriksa sebelum menyimpan.

**Maze Room.** HP: joystick kiri, geser layar kanan untuk melihat, tombol Lari/Aksi/Peta, ketuk item untuk memakainya. Komputer: WASD, mouse, Shift, E, 1-3, Tab.
Mode: Survival, Race to Exit, Treasure Hunt, Team Maze. Jalan keluar selalu bisa dicapai tanpa kunci; kunci hanya membuka ruang hadiah.

**Screentime.** Dinyalakan dari Pengaturan di beranda dengan PIN 4 angka: lama sekali main, jumlah main sehari, dan jeda antar main. Aturannya di `js/shared/screentime.js`, tampilannya di `js/ui/screentime.js`, dan berlaku di hub, Tameria, serta Dunia Gangsing. Yang dihitung hanya layar bermain yang disentuh atau dimiringkan; layar mati atau diam 20 detik tidak dihitung, kecuali balapan yang berjalan sendiri (gas otomatis atau bantuan) dan tanding gangsing yang sedang ditonton. Semuanya tersimpan di HP itu, jadi menghapus data browser atau mengubah jam HP bisa melewatinya. PIN yang lupa dihapus dari halaman Admin di HP yang sama. Sisa waktu terlihat di kiri atas semua layar bermain (⏸️ saat tidak dihitung, kuning di 5 menit terakhir, merah di 1 menit terakhir). Layar kunci membedakan "sedang jeda" dengan hitung mundur dan "jatah hari ini habis".

**Dunia Gangsing.** Berjalan di Kampung Gangsing, belanja di Toko, merakit dan menaikkan level di Bengkel, melihat semua bentuk di Balai Koleksi, ikut turnamen di Panggung, lalu bertanding di Arena: 1 lawan 1, 2 lawan 2, atau ramai-ramai 3 sampai 8 gangsing, melawan komputer atau bareng teman di kampung. Katalognya 24 bilah, 16 inti, 16 kaki, dan 4 peluncur (`data/parts.js`); 16 komponen dimiliki sejak awal. Enam Roh terpisah dari Bilah: Roh menentukan Jurus, Pamungkas, dan satu manfaat kecil (`PERK`), sedangkan Bilah hanya memberi angka, bentuk, dan jejak cahaya saat berputar (`entities/`).

- **Tanding**: `systems/battle.js`, 30 langkah per detik, hasil sama bila masukannya sama. `tests/unit/gangsing.test.mjs` menjaga keseimbangan. Bila angka komponen atau aturan tanding diubah, naikkan `RULES` di `systems/save.js` supaya dua HP dengan versi berbeda tidak berduel.
- **Pamungkas**: 100 Tenaga Roh, sekali tiap ronde; semua gangsing berhenti selama adegannya (`ULTRA.HOLD`).
- **Online**: `systems/netplay.js` menyamakan 2 sampai 8 HP hanya dengan mengirim masukan. Kursi kosong dimainkan komputer di dalam mesin tanding, jadi tidak perlu dikirim. Pemain yang keluar dicatat satu kali di `x`, lalu gangsingnya berputar sendiri di semua HP. Ruang kumpul ada di `live/g`, tanding di `live/d` (`net/crowd.js`).
- **Arena**: enam tema di `scenes/arenas.js`, hanya tampilan. **Turnamen**: `systems/cup.js`, bagan dari satu benih; bareng teman di `systems/league.js` dan `net/league.js` (`live/p`), 4 atau 8 kursi, dan yang pergi dianggap kalah.
- **Level dan evolusi**: level semua komponen menambah paling banyak 2% (`bonus`); tampilan Bilah berubah di level 4, 7, dan 10. Evolusi Roh (Kristal Roh) memperkuat jurus 2% tiap tingkat, dan sejak tingkat Hebat jurusnya punya akibat tambahan (`GROW`). Semuanya berlaku juga antarpemain lewat kartu pemain. Upgrade penuh menang sekitar 62 dari 100 pertandingan melawan pemain baru yang sama terampil.
- **Hiasan**: `data/hias.js`, dibeli dengan Kristal Roh, tanpa kekuatan. Animasi jurus dan efek menang di `entities/effects.js`.
- **Pencapaian**: `FEATS` di `systems/growth.js`, dibayar sekali. **Gaya komputer** (`STYLES`) mengikuti jenis Kaki.
- **Kemajuan**: `systems/growth.js` (harga, level 1-10, empat tingkat evolusi, hadiah, misi harian).
- **Simpanan**: selalu di HP (`dg.simpan`). Pemain yang punya akun Kartu Petualang juga tersimpan di `saves/<pid>/gangsing` lewat `net/cloud.js`, memakai aturan database yang sudah ada. Semua dihitung di HP pemain, jadi bukan perlindungan dari kecurangan.
**Kampung bersama dan duel.** Sampai 8 pemain terlihat di satu kampung (room `KMPG2` sampai `KMPG5`, memakai sambungan yang sama dengan Tameria, tanpa aturan database baru). Papan Hadir menunjukkan siapa yang ada; ajak tanding dari sana atau dengan mendekati pemain. Dalam duel, tiap HP menghitung ronde yang sama dan hanya mengirim masukan (`js/systems/netplay.js`): tombol sendiri langsung berlaku, masukan lawan ditebak lalu dihitung ulang saat kabarnya tiba. Ini bukan perlindungan penuh dari kecurangan. Sambungan dilepas setelah layar ditinggal 90 detik supaya jatah 100 sambungan gratis tidak habis.

**Usia 5 sampai 20 tahun, paling banyak 8 pemain** (Karambol 4, karena papannya bersisi empat). Pemula: tingkat Mudah, kelas Santai, dan tombol Bantuan. Remaja: tingkat dan komputer **Ahli**, kelas **Kilat** (Moto Rush, Super Kart), dan sirkuit panjang.
**Sirkuit panjang.** Moto Rush, Super Kart, Motocross, dan Balap Mobil Rakitan punya sirkuit 2, 5, dan 10 km. Sirkuit 10 km dibatasi satu putaran dan 5 km dua putaran. Bentuknya dibuat `shared/long-track.js`, dan `core/tiles.js` hanya menggambar petak di sekitar pemain. Kart Racing klasik memakai satu lintasan 2D-nya.

**Moto Rush 3D.** HP mendatar: Kiri/Kanan, Rem, Gas, dan Ulang (kembali ke jalan). Komputer: panah atau WASD, R. Lewati gapura berurutan; papan panah biru memberi laju, papan miring untuk melompat.
Tiga tipe motor (Klasik cepat berangkat, Sport paling kencang, Trail lincah) berselisih kurang dari 5% waktu tempuh.
Tombol **Bantuan** di layar balap berlaku untuk HP itu saja: *ringan* (belok dibantu, bawaan), *penuh* (motor berjalan sendiri, untuk yang baru belajar), atau *tanpa*. Pemain yang tertinggal jauh sedikit lebih cepat (paling banyak 8%). Balapan ditutup 45 detik setelah pemain pertama finis. Rekor disimpan per trek dan jumlah putaran.

**Naga Kecil.** Tiap pemain memilih peran di lobby: Pengetuk (paling mudah) mengetuk tombol besar, Penjelajah memilih, Pemandu (menantang) membaca petunjuk rahasia lalu mengucapkannya. Peran kosong, atau yang ditinggal keluar, dirangkap otomatis.
Misi: Bangun jembatan, Beri makan naga, Terbang pulang. Salah pilih hanya menambah 3 detik; tidak ada kalah. Jam berhenti selama cerita dan sorak. Rekor dipisah menurut kesulitan dan jumlah pemain. Ada mode Santai tanpa jam. Tombol keluar harus ditahan sekitar 1 detik.

| Item | Efek | Bobot muncul |
|---|---|---|
| ⚡ Lari kilat / 🛡️ Perisai | lebih cepat 8 dtk / menahan satu gangguan (30 dtk) | 5 / 4 |
| 🗺️ Peta / 🧭 Kompas / 👁️ Mata elang | 15 dtk | 3 / 3 / 3 |
| 🕸️ Jaring / 🌫️ Kabut / 🪤 Jebakan | lawan melambat 6 dtk / pandangan pendek 8 dtk / terjebak 3 dtk | 3 / 3 / 3 |
| 🌀 Pusing / 🎭 Tipuan / 🔒 Gembok | kontrol terbalik 4,5 dtk / kompas palsu 12 dtk / pintu terkunci 12 dtk | 2 / 2 / 2 |

Setelah terkena gangguan, pemain kebal 7 detik supaya tidak dikeroyok.

**Peringkat.** Skor mentah tidak dicampur. Tiap permainan bernilai 0-100 poin: 60% dari urutan, 40% dari perbandingan dengan skor tertinggi. Main sendiri tidak memberi poin.

**iPad dan iPhone.** Layar penuh otomatis hanya dipakai di Android; Safari menambahkan tombol dan peringatan yang mengganggu. Untuk tampilan penuh: Bagikan > Tambahkan ke Layar Utama, lalu buka dari ikonnya.

## Struktur
```
public/js/
  main.js  config.js         alur platform; konfigurasi
  backend/                   aturan permainan: room, mulai, skor, hasil, peringkat (menulis ke database)
  firebase/ net/ audio/ ui/  login, room, presence, sinkronisasi, suara, lobby, hasil
  game/  games/kart/         Kart Racing (Phaser 3)
  games/face/  games/maze/   Tebak Wajah; Maze Room (Three.js)
  core/                      fondasi 3D: engine, renderer, kamera, input, aset, audio, performa, fisika, karakter
  games/moto/                Moto Rush 3D; aturannya di shared/moto.js dan shared/track3d.js
  games/taman/               Taman 3D, adegan uji fondasi
  games/naga/  shared/naga.js  Naga Kecil: adegan SVG dan aturan misi
  shared/                    konstanta, lintasan, labirin, papan wajah
public/assets/models/        model GLB, dibuat oleh scripts/blender/build_models.py
database.rules.json          aturan keamanan database
tests/                       uji unit dan uji multiplayer di browser
```

## Keamanan dan batasannya
Tanpa server, tiap HP menghitung skornya sendiri. Aturan database tetap membatasi siapa boleh menulis apa:
- Orang di luar room tidak bisa mengubah apa pun. Hanya pengatur yang bisa memulai, mengubah pengaturan, dan mengeluarkan pemain.
- Pemain hanya bisa menggerakkan dirinya sendiri dan tidak bisa melompat jauh. Kunci akun hanya bisa dibaca oleh orang yang sudah tahu kuncinya, dan oleh admin. Profil hanya bisa naik paling banyak 100 poin per permainan.
- **Yang tidak dicegah:** pemain yang paham pemrograman bisa mengubah skor di room-nya atau mengintip jawaban Tebak Wajah lewat alat pengembang browser. Cukup untuk keluarga dan kelas, tidak untuk lomba berhadiah.
- Bila sinyal hilang mendadak, Firebase bisa butuh sekitar satu menit untuk menandai pemain offline.
- Room dihapus saat kosong. Room yang ditinggalkan dibersihkan setelah 2 jam, saat ada orang lain membuat room.
- Versi dengan server (Cloud Functions, perlu paket Blaze) ada di riwayat git, commit `c479a21`.

## Pengujian
```bash
npm run check                    # sintaks, id ganda, kebocoran kunci, uji unit
npm run test:e2e                 # semua game di browser, emulator resmi
FK_SKIP_KART=1 FK_GAMES=maze FK_PLAYERS=3 npm run test:e2e
FK_DB=mini npm run test:e2e      # RTDB tiruan bila emulator tidak bisa diunduh
```
Belum diuji: HP fisik dan pencarian Wikipedia langsung. Lihat [checklist](docs/CHECKLIST.md) dan [audit awal](docs/AUDIT.md).

## Lisensi pihak ketiga
Phaser dan three.js (MIT), qrcode-generator (MIT), jsQR (Apache-2.0), Firebase JS SDK (Apache-2.0), font Baloo 2 dan Nunito (SIL OFL). Gambar, suara, dan musik dibuat oleh kode di repo ini.
