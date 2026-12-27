// Panduan singkat sebelum bermain. i = gambar tombol/benda, t = judul, d = penjelasan yang juga dibacakan.
const GUIDES = {
  kart: [
    { i: ["🕹️"], t: "Belok", d: "Geser joystick di kiri ke arah jalan." },
    { i: ["Gas", "Drift"], t: "Melaju", d: "Tahan Gas. Tekan Drift di tikungan tajam." },
    { i: ["🪙", "💎"], t: "Kumpulkan", d: "Ambil koin dan kristal, lalu selesaikan misinya." },
    { i: ["🏆"], t: "Menang", d: "Skor paling tinggi saat waktu habis menjadi juara." }],
  face: [
    { i: ["💬"], t: "Tanya", d: "Saat giliranmu, tekan Tanya dan pilih satu ciri wajah." },
    { i: ["🙂", "❌"], t: "Singkirkan", d: "Wajah yang tidak cocok tertutup sendiri." },
    { i: ["☝️"], t: "Tebak", d: "Boleh menebak kapan saja, tetapi hanya tiga kali." },
    { i: ["⏱️", "⭐"], t: "Cepat", d: "Makin cepat benar, makin besar poinnya." }],
  foto: [
    { i: ["🖼️"], t: "Lihat fotonya", d: "Foto makin lama makin jelas." },
    { i: ["✏️"], t: "Tulis namanya", d: "Ketik nama tokohnya, lalu tekan Jawab." },
    { i: ["💡"], t: "Petunjuk", d: "Petunjuk membantu, tetapi mengurangi poin." },
    { i: ["⏱️", "⭐"], t: "Cepat", d: "Makin cepat benar, makin besar poinnya." }],
  maze: [
    { i: ["🕹️", "👆"], t: "Jelajah", d: "Joystick kiri untuk berjalan. Geser layar kanan untuk melihat." },
    { i: ["💎", "🎁"], t: "Kumpulkan", d: "Ambil kristal dan harta di lorong." },
    { i: ["Aksi", "⚡"], t: "Pakai", d: "Tekan Aksi untuk membuka pintu. Ketuk item untuk memakainya." },
    { i: ["🚪"], t: "Keluar", d: "Temukan pintu keluar sebelum waktu habis." }],
  naga: [
    { i: ["🐣"], t: "Si Kecil", d: "Ketuk tombol besar secepatnya." },
    { i: ["🦊"], t: "Penjelajah", d: "Pilih gambar yang disebut Pemandu." },
    { i: ["🦉"], t: "Pemandu", d: "Lihat petunjuk rahasia, lalu ucapkan ke teman." },
    { i: ["🤝", "🐲"], t: "Kerja sama", d: "Selesaikan tiga misi untuk mengantar naga pulang." }],
  runner: [
    { i: ["🕹️"], t: "Lari", d: "Geser joystick untuk berlari." },
    { i: ["⬆️", "🛝"], t: "Lompat dan luncur", d: "Lompati lubang dan batang merah. Luncur di bawah palang rendah." },
    { i: ["🚩"], t: "Titik simpan", d: "Kalau jatuh, kamu kembali ke bendera terakhir." },
    { i: ["🏁", "🧊"], t: "Menang", d: "Finis lebih dulu. Di mode Eliminasi, jangan sampai jatuh!" }],
  traffic: [
    { i: ["◀", "▶"], t: "Belok", d: "Mobil jalan sendiri. Tahan Kiri atau Kanan untuk pindah jalur." },
    { i: ["⬆️", "⬇️"], t: "Dua arah", d: "Dua jalur kiri searah denganmu. Di dua jalur kanan, kendaraan datang dari depan!" },
    { i: ["🪙", "🚀"], t: "Turbo", d: "Sepuluh koin memberi satu turbo. Tekan Turbo untuk melesat." },
    { i: ["💥", "🏁"], t: "Menang", d: "Kalau menabrak, mobil jadi lambat. Finis duluan atau melaju paling jauh!" }],
  arena: [
    { i: ["🕹️", "⬆️"], t: "Bergerak", d: "Joystick untuk berlari, Lompat untuk naik." },
    { i: ["⭐", "🌟"], t: "Bintang", d: "Rebut bintang. Bintang besar nilainya tiga kali." },
    { i: ["🔵"], t: "Zona bonus", d: "Berdiri di lingkaran biru untuk menambah poin." },
    { i: ["⚡", "💥"], t: "Kemampuan", d: "Tekan tombol kemampuan bila menyala. Yang terpental kehilangan poin." }],
  sky: [
    { i: ["🕹️"], t: "Terbang", d: "Geser joystick. Pesawat maju sendiri dan tidak bisa jatuh." },
    { i: ["⭐", "⭕"], t: "Kumpulkan", d: "Ambil bintang dan lewati cincin emas." },
    { i: ["🎯", "🛸"], t: "Drone", d: "Tahan Tembak ke arah drone. Bidikannya dibantu." },
    { i: ["⛈️", "❤️"], t: "Hati-hati", d: "Di mode Bertahan, hindari awan badai. Nyawamu tiga." }],
  superkart: [
    { i: ["◀", "▶"], t: "Belok", d: "Tekan Kiri atau Kanan. Tahan Gas untuk melaju." },
    { i: ["💨"], t: "Drift", d: "Tahan Drift sambil belok, lalu lepas supaya terdorong kencang." },
    { i: ["🎁", "🚀"], t: "Item", d: "Ambil kotak tanda tanya, lalu tekan tombol Item." },
    { i: ["🟨", "🏁"], t: "Jalan pintas", d: "Garis kuning di peta adalah jalan pintas. Awas bola dan lumpur!" }],
  moto: [
    { i: ["◀", "▶"], t: "Belok", d: "Tekan Kiri atau Kanan di sebelah kiri layar." },
    { i: ["🔥", "✋"], t: "Melaju", d: "Tahan Gas. Tekan Rem sebelum tikungan tajam." },
    { i: ["⏫", "🛹"], t: "Panah dan lompatan", d: "Injak panah biru supaya melaju. Papan miring membuatmu melompat." },
    { i: ["🏁"], t: "Finis", d: "Lewati semua gapura. Yang finis lebih dulu menang." }],
};
export const guideFor = (game, options) => GUIDES[game === "face" && options?.mode && options.mode !== "kartun" ? "foto" : game] ?? null;
export const guideKey = (game, options) => (game === "face" && options?.mode && options.mode !== "kartun" ? "foto" : game);
