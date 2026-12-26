# Checklist pengujian

## Sudah dijalankan (26 Desember 2026)
Lingkungan: Chrome headless ukuran HP, emulator Auth/Functions/Hosting resmi, dan **database mini** (`tests/e2e/mini-rtdb.mjs`) yang mengevaluasi `database.rules.json` lewat targaryen.

- [x] 22 uji unit: rules, klaim skor, checkpoint, misi AI, filter nama, fisika, interpolasi, pengiriman posisi
- [x] 6 pemain masuk satu room; mulai ditolak bila sendirian
- [x] Arena, koin, dan timer sama di semua layar
- [x] Kart pemain lain bergerak tanpa teleport
- [x] Skor dihitung server; ubah skor/host/status, teleport, dan klaim jarak jauh ditolak
- [x] Muat ulang di tengah balapan: skor utuh; pemain putus lalu tersambung lagi
- [x] Timer habis, hasil sama di semua layar, main lagi, balapan kedua
- [x] Host menutup browser: host pindah dan dapat mengakhiri balapan
- [x] Kontrol sentuh, joystick, tombol panah, dan keyboard menggerakkan kart

## Belum diuji
- [ ] Emulator Realtime Database resmi (dijalankan oleh GitHub Actions `Uji` setelah push)
- [ ] Project Firebase sungguhan: deploy, App Check, Cloud Scheduler
- [ ] Gemini dengan kunci asli (baru diuji dengan respons tiruan)
- [ ] HP asli Android dan iPhone: kenyamanan, fps, suara, layar penuh

## Uji di HP asli
1. [ ] 2 HP lewat Wi-Fi, lalu 2 HP lewat data seluler: buat room, gabung, balapan sampai hasil.
2. [ ] 6 HP sekaligus: tidak tersendat, papan skor sama.
3. [ ] Tahan GAS sambil memutar joystick; geser jempol dari GAS ke DRIFT tanpa diangkat.
4. [ ] Posisi potret menampilkan ajakan memutar HP.
5. [ ] Kunci layar 10 detik di tengah balapan, buka lagi: kembali ke balapan.
6. [ ] Mode pesawat 5 detik: muncul "Menyambung ulang", lalu pulih.
7. [ ] Dua HP mengambil koin yang sama: hanya satu yang mendapat poin.
8. [ ] Tombol suara mematikan musik, mesin, dan efek; tetap mati setelah dimuat ulang.
9. [ ] Host keluar di lobby, saat balapan, dan di layar hasil: host baru muncul.
10. [ ] Misi AI: tiap tema menghasilkan kalimat yang pantas untuk anak.
11. [ ] iPhone: suara menyala setelah sentuhan pertama, layar tidak ikut bergulir.
