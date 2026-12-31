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
    { i: ["🐣"], t: "Pengetuk", d: "Ketuk tombol besar secepatnya." },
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
  trail: [
    { i: ["▲", "▼"], t: "Pindah jalur", d: "Motor jalan sendiri. Tekan Atas atau Bawah untuk pindah jalur." },
    { i: ["🚀", "🌡️"], t: "Turbo", d: "Tahan Turbo untuk melesat. Jangan sampai mesin kepanasan!" },
    { i: ["🟫", "❄️"], t: "Lumpur dan pendingin", d: "Hindari lumpur cokelat. Lewati garis biru untuk mendinginkan mesin." },
    { i: ["⛰️", "🏍️"], t: "Lompat", d: "Saat melayang, Atas dan Bawah mengatur moncong. Mendarat rata supaya tidak jatuh." }],
  atletik: [
    { i: ["👟", "👟"], t: "Lari", d: "Ketuk dua tombol Lari bergantian secepat mungkin." },
    { i: ["⬆️", "📐"], t: "Lompat jauh dan lembing", d: "Tahan tombol sebelum garis, lalu lepas saat sudutnya 45 derajat." },
    { i: ["🦘"], t: "Lompat jangkit", d: "Tekan Lompat lagi setiap kaki menyentuh tanah." },
    { i: ["🏅"], t: "Nilai", d: "Hasil terbaikmu di tiap cabang dijumlahkan. Nilai tertinggi juara!" }],
  ninja: [
    { i: ["🕹️", "⬆️"], t: "Lari dan lompat", d: "Joystick untuk berlari, Lompat untuk menyeberang." },
    { i: ["🐒"], t: "Palang gantung", d: "Lompat ke palang, kamu otomatis bergelantungan. Dorong joystick ke depan." },
    { i: ["🪵", "🔨"], t: "Awas", d: "Balok menggelinding ke samping, palu berayun. Tunggu saat yang tepat." },
    { i: ["🚩", "🏁"], t: "Finis", d: "Jatuh berarti kembali ke bendera terakhir. Lari ke atas dinding untuk menang!" }],
  hamster: [
    { i: ["🐹", "🕹️"], t: "Menggelinding", d: "Joystick menggerakkan bola. Bolanya sulit berhenti, jadi pelan di tepi." },
    { i: ["💨", "💥"], t: "Seruduk", d: "Tekan Seruduk untuk melesat dan menubruk bola lain." },
    { i: ["🏁", "⭕"], t: "Menang", d: "Lomba: finis duluan. Sumo: jangan sampai terdorong keluar panggung!" }],
  panah: [
    { i: ["◀", "▶", "👆"], t: "Membidik", d: "Pakai tombol putar atau geser jari di layar." },
    { i: ["📱"], t: "Gerakkan HP", d: "Tekan tombol di atas untuk membidik dengan menggerakkan HP." },
    { i: ["🎯"], t: "Menembak", d: "Tahan Tembak untuk memperbesar, lalu lepaskan." },
    { i: ["💨", "⭐"], t: "Nilai", d: "Makin ke tengah makin tinggi. Di galeri, bintang paling berharga." }],
  karambol: [
    { i: ["◀", "▶"], t: "Geser setrika", d: "Atur letak setrika di garismu. Hijau berarti boleh." },
    { i: ["👇", "🎯"], t: "Tarik dan lepas", d: "Tarik jari ke belakang seperti ketapel, lalu lepaskan." },
    { i: ["⚫", "⚪", "🔴"], t: "Nilai", d: "Hitam 10, putih 20, merah 50. Kalau masuk, kamu main lagi." },
    { i: ["🚫"], t: "Setrika masuk", d: "Setrika masuk lubang dikurangi 10 poin." }],
  petualang: [
    { i: ["🕹️", "⬆️"], t: "Lari dan lompat", d: "Geser joystick ke kanan. Tahan Lompat untuk melompat lebih tinggi." },
    { i: ["🍮", "🦔"], t: "Makhluk", d: "Injak puding dari atas. Jangan sentuh landak berduri!" },
    { i: ["⭐", "👟"], t: "Kotak bintang", d: "Lompat dari bawah kotak untuk membukanya." },
    { i: ["🏁", "🤝"], t: "Menang", d: "Saingan: sampai duluan. Satu tim: semua harus sampai." }],
  zuma: [
    { i: ["👆", "🎯"], t: "Menembak", d: "Sentuh arah tembakan, lalu lepaskan." },
    { i: ["🔴", "🔴", "🔴"], t: "Tiga sama", d: "Tiga bola sewarna atau lebih akan meledak." },
    { i: ["🔥", "📦"], t: "Beruntun", d: "Ledakan beruntun mengirim bola tambahan ke lawan." },
    { i: ["🕳️"], t: "Awas", d: "Jangan biarkan rantai sampai ke lubang merah." }],
  benteng: [
    { i: ["💰", "🐷"], t: "Uang", d: "Uang bertambah sendiri. Celengan membuatnya lebih cepat." },
    { i: ["👇", "🟩"], t: "Menaruh pasukan", d: "Pilih pasukan di bawah, lalu ketuk petak hijau." },
    { i: ["🏹", "🧱", "💣"], t: "Bertahan", d: "Ketapel menembak, tembok menahan, bom meledak saat didekati." },
    { i: ["💂", "🏎️", "🏰"], t: "Menyerang", d: "Prajurit, ksatria, dan mobil maju meruntuhkan benteng lawan." }],
  ekstrem: [
    { i: ["🛹", "🕹️"], t: "Meluncur", d: "Joystick mengarahkan. Naiki tanjakan atau dinding tepi untuk terbang." },
    { i: ["🌀", "🤸", "🙌"], t: "Trik", d: "Tekan Putar, Salto, atau Gaya di udara. Trik berbeda dalam satu lompatan nilainya berlipat." },
    { i: ["🛬"], t: "Mendarat", d: "Trik harus selesai sebelum menyentuh tanah, kalau tidak kamu jatuh." },
    { i: ["🌟", "✖️2"], t: "Tanjakan emas", d: "Lompat dari tanjakan yang menyala untuk nilai dua kali." }],
  olahraga: [
    { i: ["⚽", "🏀"], t: "Sepak bola dan basket", d: "Dekati bola untuk mengambilnya. Tekan Tendang atau Lempar ke arah kanan, atau Oper ke teman." },
    { i: ["🦶", "💨"], t: "Merebut", d: "Bila lawan membawa bola, dekati lalu tekan Rebut. Lari membuatmu cepat sebentar." },
    { i: ["🏏", "🟢"], t: "Memukul bisbol", d: "Tekan Pukul tepat saat lingkaran kuning mengecil dan menjadi hijau." },
    { i: ["🧤", "⚾"], t: "Menjaga bisbol", d: "Pelempar memilih jenis bola. Tekan Tangkap saat bola hampir jatuh." }],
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
  rakit: [
    { i: ["🔧", "🚗"], t: "Rakit", d: "Pilih mobil Speed, Agility, atau Balance, lalu tukar suku cadangnya sesukamu." },
    { i: ["◀", "▶", "🔥"], t: "Mengemudi", d: "Tahan Gas. Tekan Kiri atau Kanan untuk belok." },
    { i: ["🔋", "🚀"], t: "Turbo", d: "Ambil tabung biru untuk mengisi turbo, lalu tekan tombol Turbo." },
    { i: ["🟨", "🏁"], t: "Jalan pintas", d: "Garis kuning di peta adalah jalan tanah yang lebih dekat. Awas kerucut dan genangan licin!" },
    { i: ["🎢", "🦅"], t: "Trek aksi", d: "Berputar ke atas dan lompati jurang. Jangan lepas Gas sebelum melompat!" }],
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
