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

## Produksi
- [ ] App Check aktif dan `ENFORCE_APP_CHECK=true`
- [ ] Misi AI muncul dengan pesan "Misi baru dari AI siap!"
- [ ] Budget alert terpasang di Google Cloud Billing
