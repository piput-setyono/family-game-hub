# Checklist pengujian

## Otomatis
- [ ] `npm run check` (sintaks, rahasia di frontend, 23 uji unit)
- [ ] `npm run test:e2e` (2-6 browser memainkan balapan penuh di emulator)

## Di HP sungguhan (belum dilakukan, perlu Anda jalankan)
- [ ] 2 HP, lalu 6 HP, masuk ke room yang sama
- [ ] Pemain ke-7 ditolak dengan pesan "Room sudah penuh"
- [ ] Joystick + Gas dua jempol; geser jempol dari Gas ke Drift
- [ ] Tombol 🕹️ mengganti joystick menjadi tombol kiri/kanan
- [ ] Posisi potret menampilkan "Putar HP-mu"
- [ ] Koin yang diambil satu pemain hilang di HP lain
- [ ] Satu HP memakai data seluler, yang lain Wi-Fi: kart tetap halus
- [ ] Mode pesawat 10 detik saat balapan, lalu kembali
- [ ] Tutup tab host: host berpindah (bisa sampai sekitar 1 menit bila sinyal hilang mendadak)
- [ ] Hasil sama di semua HP; "Main lagi" bekerja
- [ ] iPhone Safari dan Android Chrome; suara bisa dimatikan
- [ ] HP lama tetap lancar (target minimal 30 fps)

## Tebak Wajah dan Maze Room di HP sungguhan
- [ ] Tebak Wajah potret dan mendatar; giliran berpindah; kesempatan menebak habis setelah 3 kali
- [ ] Bank soal: unggah dari galeri, cari di Wikipedia, Isi cepat
- [ ] Maze: joystick + geser pandangan + Lari bersamaan; lancar di HP lama
- [ ] Maze: jaring, kabut, dan jebakan terasa di HP lawan
- [ ] Ganti game di lobby tanpa ada pemain yang keluar
- [ ] QR dipindai dengan kamera HP

## Sebelum dibagikan
- [ ] Login Anonymous aktif dan aturan database terbaru sudah ditempel
- [ ] App Check aktif bila tautan disebar luas

## Naga Kecil (game kerja sama)

- [x] Tiga misi selesai dari tombol layar pada 2, 3, dan 6 pemain; hasil sama di semua HP (E2E, RTDB tiruan)
- [x] Salah pilih +3 detik; ketukan Si Kecil tidak pernah menghukum; mendarat harus bersamaan (uji unit)
- [x] Muat ulang halaman kembali ke misi yang sama; peran yang ditinggalkan dirangkap (E2E)
- [x] Rekor hanya bisa diganti waktu yang lebih cepat (uji aturan)
- [ ] Belum diuji: HP fisik, suara pembaca bahasa Indonesia, dan batas waktu bintang dengan anak-anak

## Tahap 1: fondasi 3D (Taman 3D)

- [x] Empat kamera, tiga jenis gerak, dan enam animasi karakter berjalan lewat sentuhan, termasuk dua jari sekaligus (E2E)
- [x] Gagal memuat aset: pesan jelas dan tombol coba lagi; konteks WebGL yang hilang dipulihkan (E2E)
- [x] Buka-tutup berulang tidak meninggalkan kanvas atau kontrol; gaya karakter tersimpan (E2E)
- [x] Grafis Rendah: sekitar 30 draw call dan 75 ribu segitiga dengan 6 karakter (diukur di browser uji)
- [x] Fisika, resolusi adaptif, gaya karakter, dan isi GLB (uji unit)
- [ ] Belum diuji: FPS, panas, dan kenyamanan kontrol di HP fisik

## Tahap 2 dan 3: posisi 3D di room dan Moto Rush 3D

- [x] Balapan penuh dengan 3 dan 6 pemain di browser terpisah; hasil sama di semua HP (E2E)
- [x] Gaya karakter 3D terlihat di lobby, balapan, dan hasil semua pemain (E2E)
- [x] Muat ulang di tengah balapan melanjutkan dari gerbang terakhir (E2E)
- [x] Ketiga trek bisa diselesaikan lewat fisika asli, lengkap dengan lompatan (uji unit)
- [x] Gerbang harus berurutan; posisi yang melompat jauh ditolak database (uji unit dan aturan)
- [x] Grafis Rendah dengan 6 pemain: sekitar 35 draw call dan 135 ribu segitiga
- [ ] Belum diuji: FPS dan kenyamanan kontrol di HP fisik, jaringan seluler yang buruk
- [x] Pemain baru dari tautan undangan: nama dan karakter diatur sekali lalu masuk room; panduan muncul sebelum tiap game baru dan tertutup saat permainan dimulai (E2E)
- [x] Motor yang menabrak pagar atau papan miring dari arah mana pun jalan lagi dalam 1,6 detik (uji unit); tombol Gas tetap hidup saat sistem menyela sentuhan (E2E)
- [ ] Kaca pembesar Safari dicegah lewat kode; perlu dipastikan di iPad asli

## Tahap 4: Super Kart, Sky Fighter, Crazy Runner, Hero Arena

- [x] Tiap game dimainkan 3 pemain di browser terpisah dari lobby sampai hasil, di semua mode; hasil sama di semua HP (E2E)
- [x] Satu bintang, item, atau drone hanya didapat satu pemain (E2E)
- [x] Crazy Runner: ketiga lintasan bisa diselesaikan lewat fisika asli (uji unit); yang jatuh kembali ke bendera terakhir (E2E)
- [x] Hero Arena: Dorong mementalkan lawan di HP lain; bintang dan zona selalu bisa dicapai (E2E dan uji unit)
- [ ] Belum diuji: FPS dan kenyamanan kontrol di HP dan tablet fisik, serta room 7-8 pemain

## Jalan Raya 3D

- [x] Lomba dan Kejar jarak dimainkan 3 pemain di browser terpisah; lalu lintas dan hasil sama di semua HP (E2E)
- [x] Ketiga tingkat bisa diselesaikan di sisi sendiri; menghindar selalu lebih cepat daripada menerobos (uji unit)
- [x] Berjalan juga dengan aturan database sebelumnya, hanya rekor waktunya tidak tersimpan (E2E)
- [ ] Belum diuji: HP dan tablet fisik, room 6 pemain

## Motocross 3D, Juara Atletik 3D, dan sirkuit tambahan

- [x] Lima sirkuit Motocross di tiga tingkat rintangan selalu bisa diselesaikan; turbo terus-menerus membuat mesin mogok (uji unit dan E2E)
- [x] Lima cabang atletik dimainkan 3 pemain sampai hasil Pancalomba (E2E)
- [x] Enam sirkuit Moto Rush dan enam sirkuit Super Kart rapi dan bisa diselesaikan (uji unit)
- [ ] Belum diuji: HP dan tablet fisik, room 6 pemain

## Obrolan suara, Ninja Warrior, Bola Hamster, Jago Bidik, Karambol

- [x] Suara sampai antar 3 browser di lobby dan selama permainan; ditutup saat keluar room (E2E, mikrofon tiruan)
- [x] Keempat game dimainkan 2-3 pemain sampai hasil di semua mode (E2E); lintasan bisa diselesaikan dan karambol bisa dihabiskan (uji unit)
- [ ] Belum diuji: mikrofon dan gyroscope di HP dan iPad sungguhan, sambungan suara lewat jaringan seluler

## Menyetir dengan memiringkan HP

- [x] Arah benar di empat posisi layar dan beberapa kerebahan (uji unit)
- [x] Delapan game berbelok mengikuti sensor tiruan; pilihan diingat antar game (E2E)
- [ ] Belum diuji: sensor dan izin gerak di HP dan iPad sungguhan

## Dunia Lompat, Rantai Warna, Perang Benteng

- [x] Ketiga dunia lompat bisa diselesaikan; makhluk yang diinjak hilang di semua HP (uji unit dan E2E)
- [x] Rantai Warna: tiga jalur, tiga tingkat, dan gangguan ke lawan (uji unit dan E2E)
- [x] Perang Benteng dihitung persis sama di semua HP walau data datang terlambat (uji unit dan E2E)
- [ ] Belum diuji: HP dan iPad sungguhan, tingkat kesulitan bersama anak-anak

## Taman Trik dan Olahraga Bola

- [x] Tiga alat dan tiga taman; mendarat rapi lebih untung daripada asal pencet (uji unit dan E2E)
- [x] Sepak bola, basket, dan bisbol dimainkan sampai hasil; pemain komputer sama di semua HP (uji unit dan E2E)
- [x] Mode bersama melawan komputer (E2E)
- [ ] Belum diuji: HP dan iPad sungguhan, jaringan lambat, room 6 pemain
