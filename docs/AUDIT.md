# Audit MVP awal

> Audit ini membahas MVP awal. Perbaikan yang menyebut Cloud Functions kini berjalan di browser dengan aturan database (paket gratis Firebase).

| # | Temuan di MVP | Dampak | Perbaikan |
|---|---|---|---|
| 1 | Posisi koin, pohon, dan spawn memakai `Math.random()` di tiap HP | Setiap pemain melihat arena berbeda | Arena tetap; koin dihasilkan dari `seed` server |
| 2 | Fungsi `update` milik scene Phaser menutupi `update` Firebase | Posisi dan skor tidak pernah tersimpan | Modul jaringan terpisah |
| 3 | Skor, status, dan timer ditulis klien | Bisa dicurangi lewat konsol browser | Hanya Cloud Functions yang menulisnya |
| 4 | Host boleh menulis seluruh room, termasuk skor pemain lain | Host bisa mengubah hasil | Host hanya memanggil callable yang memeriksa haknya |
| 5 | Semua pengguna login bisa membaca semua room | Data bocor antar-room | Baca hanya untuk anggota |
| 6 | Batas 6 pemain dicek di klien | Bisa ditembus saat masuk bersamaan | Transaksi server |
| 7 | Posisi pemain lain dipasang langsung | Kart teleport | Buffer interpolasi dengan jeda adaptif |
| 8 | Timer memakai jam HP | Waktu berbeda-beda | `.info/serverTimeOffset` |
| 9 | Rematch, reconnect, pergantian host, audio, drift, booster, rintangan belum ada | Fitur wajib kurang | Dibuat |
| 10 | Misi Gemini tidak tampil di game dan hasilnya nyaris tanpa validasi | Fitur mati; teks tidak aman bisa lolos | Tampil di lobby dan HUD; validasi ketat dan misi cadangan |
| 11 | `nodejs20` dihentikan Google 30 Okt 2026; `gemini-2.0-flash` dimatikan 1 Jun 2026 | Deploy gagal, AI selalu gagal | `nodejs22`; daftar model bisa diatur |
| 12 | Tidak ada rate limit dan pembersihan room | Biaya dan penyalahgunaan | Rate limit per pemain, room kedaluwarsa 2 jam |
| 13 | Contoh nama memakai nama orang | Mendorong anak memakai nama asli | Nama acak bawaan |
