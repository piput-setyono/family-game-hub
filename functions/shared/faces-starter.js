// Daftar nama dan petunjuk (tanpa foto) sebagai titik awal bank soal bila Gemini tidak tersedia.
// Foto dicari host sendiri lewat aplikasi atau diunggah.
const q = (answer, aliases, clues, explain) => ({ answer, aliases, clues, explain });
export const STARTER = {
  nasional: [
    q("Soekarno", ["Sukarno", "Bung Karno"], ["Lahir di Surabaya", "Ikut merumuskan dasar negara", "Presiden pertama Indonesia"], "Soekarno membacakan Proklamasi Kemerdekaan pada 17 Agustus 1945 dan menjadi presiden pertama Indonesia."),
    q("Mohammad Hatta", ["Hatta", "Bung Hatta"], ["Lahir di Bukittinggi", "Dikenal sebagai Bapak Koperasi", "Wakil presiden pertama Indonesia"], "Mohammad Hatta mendampingi Soekarno sebagai proklamator dan wakil presiden pertama."),
    q("B. J. Habibie", ["Habibie", "BJ Habibie"], ["Lahir di Parepare", "Ahli pesawat terbang", "Presiden ketiga Indonesia"], "B. J. Habibie adalah insinyur penerbangan yang menjadi presiden ketiga Indonesia."),
    q("Abdurrahman Wahid", ["Gus Dur"], ["Lahir di Jombang", "Pernah memimpin Nahdlatul Ulama", "Presiden keempat Indonesia"], "Abdurrahman Wahid atau Gus Dur dikenal membela keberagaman dan menjadi presiden keempat."),
  ],
  internasional: [
    q("Nelson Mandela", ["Mandela"], ["Dipenjara selama puluhan tahun", "Menentang apartheid", "Presiden Afrika Selatan"], "Nelson Mandela memimpin perjuangan melawan apartheid dan menjadi presiden Afrika Selatan pada 1994."),
    q("Mahatma Gandhi", ["Gandhi"], ["Pernah menjadi pengacara", "Mengajarkan perlawanan tanpa kekerasan", "Tokoh kemerdekaan India"], "Mahatma Gandhi memimpin gerakan kemerdekaan India dengan cara damai."),
    q("Martin Luther King Jr.", ["Martin Luther King", "Luther King"], ["Seorang pendeta", "Terkenal dengan pidato tentang mimpi", "Tokoh hak sipil Amerika"], "Martin Luther King Jr. memperjuangkan kesetaraan hak warga di Amerika Serikat."),
    q("Kofi Annan", ["Annan"], ["Lahir di Kumasi", "Penerima Nobel Perdamaian 2001", "Sekretaris Jenderal PBB dari Ghana"], "Kofi Annan memimpin PBB pada 1997 sampai 2006."),
  ],
  pahlawan: [
    q("Pangeran Diponegoro", ["Diponegoro"], ["Berasal dari Yogyakarta", "Mengenakan sorban", "Memimpin Perang Jawa"], "Pangeran Diponegoro memimpin Perang Jawa pada 1825 sampai 1830."),
    q("Cut Nyak Dhien", ["Cut Nyak Dien", "Tjoet Nja Dhien"], ["Seorang perempuan pejuang", "Istri Teuku Umar", "Berasal dari Aceh"], "Cut Nyak Dhien melanjutkan perlawanan di Aceh setelah Teuku Umar gugur."),
    q("Sudirman", ["Jenderal Sudirman", "Soedirman"], ["Pernah menjadi guru", "Memimpin gerilya sambil ditandu", "Panglima besar pertama TNI"], "Jenderal Sudirman memimpin perang gerilya meskipun sedang sakit."),
    q("Kapitan Pattimura", ["Pattimura", "Thomas Matulessy"], ["Bernama asli Thomas Matulessy", "Merebut Benteng Duurstede", "Berasal dari Maluku"], "Pattimura memimpin perlawanan rakyat Maluku pada 1817."),
  ],
  ilmuwan: [
    q("Albert Einstein", ["Einstein"], ["Lahir di Ulm, Jerman", "Rambutnya terkenal berantakan", "Penemu teori relativitas"], "Albert Einstein merumuskan teori relativitas dan meraih Nobel Fisika 1921."),
    q("Marie Curie", ["Curie"], ["Lahir di Warsawa", "Dua kali menerima Nobel", "Meneliti radioaktivitas"], "Marie Curie menemukan polonium dan radium serta meraih Nobel di dua bidang ilmu."),
    q("Isaac Newton", ["Newton"], ["Berasal dari Inggris", "Sering dikaitkan dengan apel", "Merumuskan hukum gravitasi"], "Isaac Newton merumuskan hukum gerak dan gravitasi."),
    q("Charles Darwin", ["Darwin"], ["Berlayar dengan kapal Beagle", "Berjanggut panjang", "Mengemukakan teori evolusi"], "Charles Darwin menjelaskan evolusi melalui seleksi alam."),
  ],
  pendidikan: [
    q("Ki Hajar Dewantara", ["Hajar Dewantara", "Soewardi Soerjaningrat"], ["Hari lahirnya diperingati setiap 2 Mei", "Mendirikan Taman Siswa", "Bapak Pendidikan Nasional"], "Ki Hajar Dewantara mendirikan Taman Siswa pada 1922."),
    q("R.A. Kartini", ["Kartini", "Raden Ajeng Kartini"], ["Lahir di Jepara", "Surat-suratnya dibukukan", "Memperjuangkan pendidikan perempuan"], "Kartini memperjuangkan hak perempuan untuk bersekolah."),
    q("Dewi Sartika", ["Sartika"], ["Berasal dari Jawa Barat", "Mendirikan Sakola Istri", "Pelopor sekolah perempuan"], "Dewi Sartika mendirikan sekolah perempuan di Bandung pada 1904."),
    q("Maria Montessori", ["Montessori"], ["Seorang dokter dari Italia", "Merancang alat belajar untuk anak", "Metode belajarnya memakai namanya"], "Maria Montessori mengembangkan metode belajar yang memberi anak kebebasan bereksplorasi."),
  ],
  sejarah: [
    q("Abraham Lincoln", ["Lincoln"], ["Bertubuh tinggi dan berjanggut", "Sering memakai topi tinggi", "Presiden Amerika ke-16"], "Abraham Lincoln memimpin Amerika Serikat saat perang saudara dan menghapus perbudakan."),
    q("Napoleon Bonaparte", ["Napoleon"], ["Lahir di Korsika", "Kalah di Waterloo", "Kaisar Prancis"], "Napoleon Bonaparte menjadi kaisar Prancis pada 1804."),
    q("Leonardo da Vinci", ["da Vinci", "Leonardo"], ["Lahir di Italia", "Seniman sekaligus penemu", "Pelukis Mona Lisa"], "Leonardo da Vinci adalah seniman, ilmuwan, dan penemu zaman Renaisans."),
    q("Ratu Victoria", ["Victoria", "Queen Victoria"], ["Bertakhta lebih dari 60 tahun", "Namanya menjadi nama sebuah era", "Penguasa Britania Raya abad ke-19"], "Ratu Victoria memerintah Britania Raya dari 1837 sampai 1901."),
  ],
  populer: [
    q("Lionel Messi", ["Messi"], ["Lahir di Rosario", "Lama bermain di Barcelona", "Pesepak bola Argentina"], "Lionel Messi membawa Argentina menjuarai Piala Dunia 2022."),
    q("Cristiano Ronaldo", ["Ronaldo", "CR7"], ["Lahir di Madeira", "Identik dengan nomor 7", "Pesepak bola Portugal"], "Cristiano Ronaldo adalah salah satu pencetak gol terbanyak dalam sepak bola."),
    q("Taufik Hidayat", ["Taufik"], ["Berasal dari Bandung", "Terkenal dengan pukulan backhand", "Peraih emas bulu tangkis Athena 2004"], "Taufik Hidayat meraih emas tunggal putra pada Olimpiade Athena 2004."),
    q("Charlie Chaplin", ["Chaplin"], ["Memakai topi bundar dan tongkat", "Berkumis kecil", "Bintang film bisu"], "Charlie Chaplin adalah komedian dan pembuat film bisu yang mendunia."),
  ],
};
