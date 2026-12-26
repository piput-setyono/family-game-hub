# Lima game 3D: arsitektur dan status

| Tahap | Isi | Status |
|---|---|---|
| 1. Fondasi | Engine 3D bersama, aset Blender, Taman 3D sebagai adegan uji | Selesai; HP fisik belum diuji |
| 2. Multiplayer Core | Room, daftar pemain, host, presence, reconnect | Sudah ada dan dipakai empat game lama. **Belum:** gaya karakter di room, sinkron posisi 3D (x, y, z), aturan database untuk itu |
| 3. Moto Rush 3D | Game pertama | Belum dimulai |
| 4. Empat game berikutnya | Super Kart Battle, Sky Fighter 3D, Crazy Runner 3D, Hero Arena 3D | Belum dimulai |
| 5. Finalisasi | Integrasi, uji HP, optimasi, dokumentasi | Belum dimulai |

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

## Aset
`pip install bpy`, lalu `python scripts/blender/build_models.py`. Semua model memakai satu palet 16 warna tanpa tekstur gambar: karakter diganti warna tanpa menggandakan geometri, dan benda yang sama digambar dengan satu draw call.

## Tingkat grafis
| | Rendah (bawaan) | Sedang | Tinggi |
|---|---|---|---|
| Rasio piksel paling tinggi | 1 | 1,5 | 2 |
| Antialias / bayangan realtime | - / - | ya / - | ya / ya |

Resolusi turun otomatis sampai 60% bila berat, lalu naik perlahan. Bila Sedang/Tinggi tetap berat, tingkatnya diturunkan ke Rendah.
