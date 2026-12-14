import type { Lesson } from "../types";

/**
 * Video-on-demand streaming lesson (Indonesian) for beginners. The service "Layar" and the series
 * "Senja di Seoul" are fictional; Netflix is only named as a familiar example, and the figure is not its
 * architecture. References: Netflix Open Connect (openconnect.netflix.com) and RFC 9317 (operational
 * considerations for streaming media). All numbers are simulated.
 */

export const STREAM_LESSON: Lesson = {
  category: "jaringan",
  outcomes: [
    "Menjelaskan mengapa banyak penonton tidak harus mengambil video dari satu server pusat, dan peran CDN.",
    "Menjelaskan segmen video, buffer, dan penyesuaian bitrate dengan bahasa sendiri.",
    "Menjelaskan bahwa setiap penonton tetap membutuhkan kapasitas pengiriman, dan streaming tetap bisa terganggu.",
  ],
  steps: [
    {
      key: "rilis",
      short: "Episode rilis",
      title: "Episode baru dirilis pukul 20.00",
      kind: "Masalah",
      body: [
        "Episode terbaru serial fiktif “Senja di Seoul” tayang di layanan fiktif Layar, mirip cara kita menonton serial di Netflix. Andi di Jakarta ingin menontonnya.",
        "Ribuan orang lain menekan Play pada waktu yang hampir sama, dengan internet dan posisi tontonan yang berbeda.",
      ],
      analogy: "Satu film baru keluar, dan ribuan rumah memesannya pada malam yang sama.",
      observe: "Jumlah penonton bertambah, tetapi film yang diminta tetap sama. Penghitung naik dari 1 sampai 10.000.",
      idea: "Kalau 10.000 orang menekan Play, apakah satu server harus mengirim semuanya?",
    },
    {
      key: "satu-server",
      short: "Satu server",
      title: "Bagaimana jika semuanya mengambil dari satu tempat?",
      kind: "Masalah",
      body: [
        "Jika seluruh pengiriman bergantung pada {{single|satu server}} dengan kapasitas terbatas, banyaknya penonton bisa membuat kebutuhan data melampaui kemampuan pengirimannya.",
        "Di simulasi ini kapasitasnya 10 Gbps. Dengan 10.000 penonton, bagian untuk setiap penonton tinggal sekitar 1 Mbps, padahal video meminta 5 Mbps.",
      ],
      analogy: "Semua rumah mengambil kiriman dari satu gudang dengan satu pintu keluar.",
      observe: "Masalahnya adalah kapasitas pengiriman, bukan jumlah salinan film saja. Bilah kebutuhan melewati 100%, unduhan Andi “dibatasi server”, dan pemutarnya berkali-kali “Mengisi ulang buffer”.",
      idea: "Satu server punya batas kapasitas pengiriman.",
      more: ["Angka kapasitas di sini ilustrasi. Server sungguhan tidak otomatis rusak pada angka tertentu; yang terjadi adalah pengiriman per penonton melambat."],
    },
    {
      key: "cdn",
      short: "CDN",
      title: "Sebarkan salinan melalui CDN",
      kind: "Proses",
      body: [
        "Layanan menyediakan salinan video melalui beberapa server distribusi ({{cdn|CDN}}). Penonton dilayani dari server yang sesuai dengan lokasi jaringan dan kapasitasnya.",
        "Untuk konten rekaman, distribusi dapat dipersiapkan sebelum banyak orang menonton. Kebijakan penyimpanan sebenarnya berbeda menurut layanan.",
      ],
      analogy: "Gudang pusat mengirim salinan ke cabang-cabang, lalu tiap cabang melayani rumah di sekitarnya.",
      observe: "Tidak semua video harus dikirim langsung dari pusat kepada setiap penonton. Garis “distribusi salinan” menyala lebih dulu, lalu 10.000 penonton terbagi ke CDN A, B, dan C.",
      idea: "CDN menyediakan konten melalui jaringan distribusi.",
    },
    {
      key: "segmen",
      short: "Segmen",
      title: "Video datang dalam bagian kecil",
      kind: "Proses",
      body: [
        "Andi tidak menunggu seluruh episode selesai diunduh. Pemutar mengambil {{segments|segmen}}: bagian kecil video, lalu memutarnya sesuai urutan.",
        "Di simulasi ini satu segmen berdurasi 4 detik. Durasi sebenarnya dapat berbeda. Ukuran segmen = bitrate × durasi: 5 Mbps × 4 detik = 20 megabit ≈ 2,5 megabyte, sebelum overhead.",
      ],
      analogy: "Episode dikirim sebagai paket-paket bagian, bukan satu kotak besar.",
      observe: "Bagian berikutnya bisa diunduh sambil bagian sebelumnya diputar. Segmen 1, 2, dan 3 bergerak dari CDN A ke perangkat Andi.",
      idea: "Segmen memungkinkan unduhan bertahap.",
      more: ["Satu segmen bukan satu paket IP; satu segmen dikirim sebagai banyak paket jaringan."],
    },
    {
      key: "buffer",
      short: "Buffer",
      title: "Siapkan cadangan sebelum memutar",
      kind: "Proses",
      body: [
        "Pemutar mengumpulkan sedikit video terlebih dahulu. Bagian yang sudah diterima tetapi belum ditonton disebut {{buffer|buffer}}.",
        "Pemutaran dimulai setelah cadangan mencapai 8 detik. Buffer bukan tempat menyimpan seluruh film: batasnya 20 detik, jadi unduhan berhenti sejenak bila rak penuh.",
      ],
      analogy: "Rak cadangan di rumah: paket diambil dari rak secara berurutan.",
      observe: "Buffer diisi oleh unduhan dan dikurangi oleh pemutaran. Setiap segmen yang selesai menambah 4 detik ke rak, sedangkan garis putar menggerus blok pertama.",
      idea: "Buffer adalah video yang sudah diterima tetapi belum diputar.",
    },
    {
      key: "melambat",
      short: "Internet melambat",
      title: "Internet melambat, video belum tentu langsung berhenti",
      kind: "Percobaan",
      body: [
        "Andi mengalami koneksi lambat selama beberapa detik. Video masih berjalan memakai cadangan yang tersedia.",
        "Jika cadangan habis, posisi tontonan berhenti dan status berubah menjadi “Mengisi ulang buffer”. Pemutar melanjutkan setelah cadangan kembali mencapai 8 detik.",
      ],
      analogy: "Kiriman terlambat, tetapi keluarga masih bisa memakai paket di rak.",
      observe: "Gangguan singkat dapat ditahan buffer. Gangguan terlalu lama tetap bisa menghentikan video. Gangguan pertama (6 detik) tidak menghentikan tontonan; gangguan kedua yang panjang menghentikannya.",
      idea: "Buffer menahan gangguan singkat.",
    },
    {
      key: "bitrate",
      short: "Bitrate",
      title: "Minta versi video yang lebih ringan",
      kind: "Percobaan",
      body: [
        "Pemutar dapat memilih {{bitrate|bitrate}} lebih rendah agar segmen berikutnya lebih mudah diterima. Gambar mungkin lebih buram, tetapi risiko berhenti berkurang.",
        "Aturan otomatis di simulasi: perkirakan kecepatan unduhan, pilih bitrate paling tinggi yang masih di bawah 80% perkiraan itu, dan naikkan kualitas hanya setelah beberapa segmen stabil.",
      ],
      analogy: "Bila jalan macet, cabang mengirim versi paket yang lebih kecil untuk bagian cerita yang sama.",
      observe: "Dalam mode otomatis, aplikasi menyesuaikan kebutuhan data dengan kondisi pengiriman. Saat koneksi melambat, segmen baru masuk sebagai 1 Mbps; bandingkan waktu buffering dengan “Tetap tinggi”.",
      idea: "Adaptive bitrate menyesuaikan pilihan bitrate selama menonton.",
      more: ["Bitrate dan resolusi berkaitan, tetapi tidak identik; 5 Mbps tidak selalu berarti resolusi tertentu.", "Aturan otomatis ini penyederhanaan pembelajaran, bukan algoritma Netflix."],
    },
    {
      key: "banyak-penonton",
      short: "10.000 penonton",
      title: "Bagaimana jika 10.000 orang menonton?",
      kind: "Proses",
      body: [
        "CDN menyebarkan pekerjaan, tetapi setiap penonton tetap membutuhkan pengiriman. Kapasitas server dan jaringan tetap harus mencukupi.",
        "Rata-rata: 10.000 penonton × 5 Mbps = 50.000 Mbps = 50 Gbps, belum termasuk overhead. Itu bukan kebutuhan pasti satu server, dan bukan satu kiriman bersama untuk semua.",
      ],
      analogy: "Cabang memudahkan pengiriman, tetapi setiap rumah tetap menerima paketnya sendiri.",
      observe: "Cache mengurangi pengambilan dari pusat, tetapi tidak menghilangkan kebutuhan bandwidth ke penonton. Ganti jumlah penonton dan lihat beban setiap server.",
      idea: "Setiap penonton tetap membutuhkan kapasitas pengiriman.",
    },
    {
      key: "bandingkan",
      short: "Bandingkan",
      title: "Bandingkan sendiri",
      kind: "Percobaan",
      body: [
        "Coba tiga skenario: satu server terbatas, beberapa server CDN dengan kapasitas total lebih besar, atau CDN dengan buffer dan bitrate otomatis.",
        "Ubah juga jumlah penonton, kapasitas, kecepatan unduh Andi, gangguan sementara, dan mode bitrate. Semua indikator berasal dari satu model.",
      ],
      observe: "Bandingkan waktu mulai, jumlah kejadian buffering, dan lama berhenti di kartu perangkat untuk setiap skenario.",
      idea: "Kelancaran bergantung pada kapasitas, jarak pengiriman, buffer, dan pilihan bitrate bersama-sama.",
    },
    {
      key: "masih-buffering",
      short: "Masih buffering?",
      title: "Mengapa kadang masih buffering?",
      kind: "Ringkasan",
      body: [
        "Kelancaran dipengaruhi seluruh perjalanan data: server pengiriman, jaringan penyedia internet, Wi-Fi rumah, dan perangkat. Masalah pada satu bagian tetap dapat memengaruhi tontonan.",
        "Gangguan perangkat berbeda: cadangan masih ada, tetapi pemutaran tersendat.",
      ],
      analogy: "Paket bisa tertahan di cabang, di jalan, di pintu rumah, atau saat dibuka di dalam rumah.",
      observe: "Banyak server membantu, tetapi koneksi terakhir menuju perangkat juga penting. Lokasi gangguan berpindah bergantian, dan keterangan “dibatasi server/koneksi” ikut berubah.",
      idea: "Jangan menyimpulkan penyebab pasti dari satu indikator.",
      more: [
        "CDN: menyediakan konten melalui jaringan distribusi. Segmen: bagian video yang diambil bertahap. Buffer: video yang sudah diterima tetapi belum diputar.",
        "Bitrate: banyaknya data per detik video. Adaptive bitrate: penyesuaian pilihan bitrate selama menonton. Rebuffering: pemutaran berhenti untuk mengumpulkan data kembali.",
        "Menonton serial rekaman berbeda dari siaran langsung. Pada siaran langsung, bagian yang belum terjadi belum bisa disiapkan, dan menambah buffer berarti tontonan makin tertinggal dari kejadian nyata.",
        "Pertanyaan: Internet terputus lima detik. Apakah video pasti langsung berhenti? Jawaban: Tidak selalu. Video dapat berjalan selama cadangan yang bisa diputar masih tersedia.",
        "Pertanyaan: Mengapa gambar kadang lebih buram tetapi video tetap berjalan? Jawaban: Pemutar dapat memilih bitrate lebih rendah agar pengiriman lebih sesuai dengan koneksi.",
      ],
    },
  ],
  analogy: {
    title: "Gudang film dan rak cadangan",
    mapping: [
      ["Gudang pusat", "Penyimpanan asal"],
      ["Cabang distribusi", "Server CDN"],
      ["Paket berisi bagian episode", "Segmen video"],
      ["Jalur pengiriman", "Koneksi internet"],
      ["Rak cadangan di rumah", "Buffer perangkat"],
      ["Mengambil paket dari rak berurutan", "Pemutaran video"],
      ["Paket besar atau kecil untuk durasi yang sama", "Bitrate tinggi atau rendah"],
    ],
    limits: [
      "Paket digital dapat disalin; melayani satu penonton tidak menghabiskan stok film.",
      "Versi lebih ringan tetap berisi bagian cerita yang sama.",
      "Satu segmen bukan satu paket IP.",
      "Dalam simulasi, setiap penonton tetap mempunyai pengiriman sendiri.",
    ],
  },
  summary: [
    "CDN membagi pengiriman.",
    "Segmen memungkinkan unduhan bertahap, dan buffer menahan gangguan singkat.",
    "Pemilihan bitrate menyesuaikan kebutuhan data.",
    "Semuanya membantu, tetapi kelancaran tetap memerlukan kapasitas yang cukup.",
  ],
  check: {
    question: "CDN sudah menyimpan episode. Apakah 10.000 penonton tidak membutuhkan bandwidth tambahan?",
    answer: "Tetap membutuhkan. Setiap penonton menerima data melalui koneksinya masing-masing.",
  },
  simplifications: [
    "Layar dan “Senja di Seoul” fiktif. Diagram bukan arsitektur internal Netflix.",
    "Segmen 4 detik, ambang 8 detik, batas buffer 20 detik, kapasitas server, dan pembagian penonton adalah angka simulasi; waktu virtual berjalan 2× lebih cepat.",
    "Kapasitas dibagi rata ke setiap penonton dan overhead jaringan diabaikan.",
  ],
};
