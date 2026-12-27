# Lima game 3D: arsitektur dan status

| Tahap | Isi | Status |
|---|---|---|
| 1. Fondasi | Engine 3D bersama, aset Blender, Taman 3D sebagai adegan uji | Selesai; HP fisik belum diuji |
| 2. Multiplayer Core | Room, host, presence, reconnect, gaya karakter di room, sinkron posisi 3D sekitar 8x per detik dengan interpolasi, aturan database | Selesai |
| 3. Moto Rush 3D | Tiga trek, checkpoint, lompatan, pemacu, bantuan mengemudi, peringkat, rekor | Selesai; HP fisik belum diuji |
| 4. Empat game berikutnya | Super Kart Battle, Sky Fighter 3D, Crazy Runner 3D, Hero Arena 3D | Selesai; HP fisik belum diuji |
| 5. Finalisasi | Integrasi, optimasi, dokumentasi | Selesai; tersisa uji di HP dan tablet fisik |

## Letak berkas dibanding struktur acuan
Folder situs tetap `public/`, karena game yang sudah berjalan, uji, dan alur penerbitan memakainya.

| Acuan | Di repo ini |
|---|---|
| `assets/models/...` | `public/assets/models/...` |
| `js/app.js`, `js/firebase.js` | `public/js/main.js`, `public/js/firebase/client.js` |
| `js/core/*` | `public/js/core/*` (nama berkas sama, ditambah `arcade-physics`, `character`, `avatar`, `palette`, `scenery`) |
| `js/multiplayer/*` | `public/js/net/*` (room, presence, reconnect, sync) dan `public/js/backend/*` (aturan permainan) |
| `js/games/*` | `public/js/games/*` |
| `css/*` | `public/style.css` |

## Membuat game baru di atas fondasi
Sebuah adegan adalah kelas dengan `load(progress)`, `step(dt)` (tetap 60x per detik), `frame(alpha, dt)`, `quality(spec)`, dan `destroy()`, dijalankan oleh `engine.start(Adegan)`. Contoh lengkap: `public/js/games/taman/scene.js`.

- **Kamera:** `cameras.set("chase" | "follow" | "iso" | "orbit", { ...penyesuaian })`.
- **Kontrol:** `input.setLayout({ stick, look, buttons })`, lalu `input.move()`, `held(id)`, `take(id)`.
- **Fisika:** `ArcadeWorld` dengan `stepRunner`, `stepVehicle`, `stepFlyer`. Murni, jadi bisa diuji tanpa browser. Rapier.js belum diperlukan.
- **Rintangan bergerak** adalah fungsi waktu (`world.setTime`), sehingga dengan jam server semua HP melihat posisi yang sama tanpa mengirim data.

## Data multiplayer game 3D
| Jalur | Isi | Yang menulis |
|---|---|---|
| `players/$uid/look` | Gaya karakter, 8 angka | Pemain itu |
| `players/$uid/ride` | Kendaraan yang dipilih (`shared/rides.js`) | Pemain itu |
| `p3/$uid` | x, y, z, arah, laju; dalam meter | Pemain itu; lompatan jauh ditolak |
| `live/scores/$uid` | Kemajuan (gerbang, putaran terbaik, waktu finis) | HP pemain itu, hanya saat ada kejadian |
| `live/*` (bintang, item, dorongan) | Benda bersama: siapa yang mengambil dan kapan; lewat transaksi, jadi satu benda untuk satu pemain | Pemain di room |
| `records/$game/$kunci` | Rekor waktu | Siapa pun yang login, hanya bila lebih cepat |

Aturan database sudah mencakup kelima game (`moto`, `superkart`, `sky`, `runner`, `arena`). Tanpa server tepercaya, pemain yang paham pemrograman tetap bisa memalsukan waktunya; ini bukan sistem server-authoritative.

Game balap berikutnya bisa memakai ulang `shared/track3d.js`, `core/track-world.js`, `core/rider.js`, dan `net/track3d.js`.

## Aset
`pip install bpy`, lalu `python scripts/blender/build_models.py`. Semua model memakai satu palet 16 warna tanpa tekstur gambar: karakter diganti warna tanpa menggandakan geometri, dan benda yang sama digambar dengan satu draw call.

## Tingkat grafis
| | Rendah (bawaan) | Sedang | Tinggi |
|---|---|---|---|
| Rasio piksel paling tinggi | 1 | 1,5 | 2 |
| Antialias / bayangan realtime | - / - | ya / - | ya / ya |

Resolusi turun otomatis sampai 60% bila berat, lalu naik perlahan. Bila Sedang/Tinggi tetap berat, tingkatnya diturunkan ke Rendah.

## Yang perlu diisi saat menambah game
`shared/games.js` (daftar dan pengaturan), `shared/guides.js` (panduan awal), `shared/rides.js` (bila ada kendaraan atau pesawat), adegan dan sesi di `games/`, serta aturan di `backend/`.

## Jalan Raya 3D (`traffic`)
Jalan lurus empat jalur, lajur kiri. Lalu lintas adalah fungsi waktu dan benih acak (`shared/traffic.js`), jadi sama di semua HP tanpa data tambahan. Aturan database membatasi posisi ±400 m, sehingga posisi dilipat dengan `pack` saat dikirim dan dibuka dengan `unpack` saat diterima. Game berjalan dengan aturan database sebelumnya; aturan terbaru hanya menambah penyimpanan rekor waktu dan indeks peringkatnya.

## Motocross 3D (`trail`) dan sirkuit
Gerak dihitung sebagai jarak dan jalur (`shared/trail.js`), lalu dipetakan ke lintasan `Track3D`, sehingga peringkat, gerbang, dan peta kecil memakai kode balap yang sama. Sirkuit baru cukup satu baris: `loop(jari-jari, jumlah lekukan, kedalaman lekukan, jumlah titik, pelebaran, tinggi bukit)`. Posisi harus tetap di dalam ±400 m.

## Juara Atletik 3D (`atletik`)
Jadwal giliran adalah fungsi waktu (`schedule`), jadi semua pemain bertanding serentak tanpa wasit. Hasil terbaik tiap cabang diubah menjadi nilai 0-110 lalu dijumlahkan.

## Dunia Lompat (`petualang`), Rantai Warna (`zuma`), Perang Benteng (`benteng`)
Dunia Lompat memakai pelari Crazy Runner dengan kamera samping; makhluk adalah fungsi waktu dan yang sudah diinjak dicatat sekali di `live/foes`. Rantai Warna berjalan di HP masing-masing; hanya skor dan gangguan yang dikirim. Perang Benteng hanya mengirim pembelian (`live/units`); setiap HP menghitung pertempuran sendiri per 0,1 detik dan menghitung ulang dari simpanan bila ada pembelian yang datang terlambat.

## Taman Trik (`ekstrem`)
Medan adalah fungsi tinggi murni (`shared/ekstrem.js`); trik dikirim sebagai tanda bit sehingga HP lain memutar animasi yang sama. Tanjakan emas berpindah menurut waktu server.

## Olahraga Bola (`olahraga`)
Sepak bola dan basket: bola adalah satu catatan bernomor urut di `live/ball/b` (`g3Next`), dan selama bebas lintasannya dihitung sama di semua HP. Pemain komputer dijalankan HP pengatur, lalu posisinya dikirim sekitar 6 kali per detik; bila pengatur keluar, HP lain mengambil alih. Bisbol memakai jadwal lemparan menurut waktu; hanya pilihan lempar, ayunan, dan tangkapan yang dikirim (`live/p`, `live/s`, `live/c`). Tidak ada wasit di server, jadi hasil bergantung pada kejujuran HP pemain.
