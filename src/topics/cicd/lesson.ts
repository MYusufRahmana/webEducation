import type { Lesson } from "../types";

/**
 * CI/CD and deployment lesson (Indonesian) for beginners. The figure is a local model of one pipeline:
 * nothing is pushed, built or deployed. Terms follow common usage (CI, continuous delivery, continuous
 * deployment, rolling deployment, rollback); tools are named only as examples.
 */

export const CICD_LESSON: Lesson = {
  category: "operasional",
  outcomes: [
    "Membedakan kode di laptop developer dengan aplikasi yang dipakai pengunjung, dan menjelaskan deployment.",
    "Menjelaskan CI, continuous delivery, dan continuous deployment, serta urutan development, staging, dan production.",
    "Menjelaskan apa yang dilakukan ketika rilis baru bermasalah, dan mengapa pipeline yang lolos belum menjamin aplikasi bebas masalah.",
  ],
  steps: [
    {
      key: "di-laptop",
      short: "Di laptop",
      title: "Fitur baru masih di laptop",
      kind: "Masalah",
      body: [
        "Andi sudah membuat pencarian konser berdasarkan kota. Fitur berjalan di {{laptop|laptopnya}}, tetapi pengunjung masih menggunakan versi lama.",
        "Agar sampai ke pengguna, kode harus diperiksa, disiapkan menjadi paket rilis, lalu dipasang pada lingkungan yang melayani pengguna. Memasang atau memperbarui aplikasi di lingkungan tujuan disebut deployment.",
      ],
      analogy: "Resep baru Andi sudah enak di meja dapurnya, tetapi cabang yang melayani pelanggan masih memakai menu lama.",
      observe: "Perubahan di laptop belum otomatis mengubah website publik. Bandingkan dua layar: laptop Andi punya kolom “Cari kota”, layar pengunjung belum.",
      changes: ["Laptop: versi 2", "Production: versi 1"],
      idea: "Kode yang berjalan di laptop belum sama dengan aplikasi yang dipakai pengunjung.",
    },
    {
      key: "kode-bersama",
      short: "Kode bersama",
      title: "Perubahan masuk ke kode bersama",
      kind: "Proses",
      body: [
        "Andi mencatat perubahan dengan Git (sebuah commit) dan mengirimkannya ke {{repo|repositori}}: tempat kode dan riwayatnya dikelola bersama. Lewat pull request, tim meninjau perubahan sebelum menggabungkannya.",
        "Kapan pemeriksaan otomatis berjalan bergantung pada pengaturan tim. Di demo ini, pemeriksaan dijalankan pada perubahan yang diajukan.",
      ],
      analogy: "Andi menulis perubahan resep di buku resep bersama, lalu rekan dapur membacanya.",
      observe: "Kode sekarang bisa diperiksa bersama, tetapi belum dirilis. Kartu commit contoh-b1 pindah ke repositori dan review menjadi “disetujui”; pekerjaan pipeline masih “Belum dimulai”.",
      idea: "Commit dan review membuat perubahan bisa dilihat dan diperiksa tim.",
    },
    {
      key: "pemeriksaan",
      short: "Pemeriksaan",
      title: "Pemeriksaan otomatis dimulai",
      kind: "Percobaan",
      body: [
        "{{checks|Pipeline}} adalah urutan pekerjaan otomatis: memeriksa kode, menjalankan tes, membuat paket, dan melakukan deployment. Tujuannya menemukan masalah sebelum perubahan mencapai pengguna.",
        "Continuous Integration (CI) adalah praktik menggabungkan perubahan kecil secara rutin ke kode bersama, disertai pemeriksaan otomatis. CI bukan sekadar mengunggah kode atau memiliki alat otomatis.",
      ],
      analogy: "Resep diperiksa dengan daftar uji: kerapian, hasil pencarian kota, dan kota yang tidak ada.",
      observe: "Tes yang gagal mencegah perubahan ini melanjutkan alur contoh. Tes pencarian menulis “Pencarian Jakarta justru mengembalikan semua kota”, build tetap “Belum dimulai”, dan production tetap versi 1. Coba “Kode sesuai”.",
      changes: ["Tes pencarian: Gagal", "Production: tetap versi 1"],
      idea: "Pemeriksaan otomatis menahan perubahan yang tidak lolos.",
    },
    {
      key: "perbaiki",
      short: "Perbaiki",
      title: "Perbaiki lalu periksa kembali",
      kind: "Proses",
      body: [
        "Andi memperbaiki pencarian dan mengirim perubahan baru: commit contoh-b2. Pemeriksaan dijalankan kembali.",
        "Hasil pemeriksaan selalu milik satu revisi. Hasil gagal dari contoh-b1 tidak dipakai untuk contoh-b2, dan sebaliknya.",
      ],
      analogy: "Resep yang dikoreksi diuji ulang dari awal, bukan memakai nilai uji resep lama.",
      observe: "Perbaikan harus diperiksa lagi. Panel pemeriksaan menulis “revisi contoh-b2”; ketiga pemeriksaan lolos, lalu panel berpindah ke build.",
      idea: "Setiap revisi baru diperiksa ulang.",
    },
    {
      key: "paket-rilis",
      short: "Build",
      title: "Siapkan paket rilis",
      kind: "Proses",
      body: [
        "Kode yang lolos disiapkan oleh {{build|build}} menjadi paket yang bisa dijalankan atau dipasang. Hasil ini disebut {{artifact|artifact}}.",
        "Artifact dapat berupa berkas hasil build atau container image, bergantung pada aplikasinya. Paket yang sama inilah yang nanti dipasang ke staging dan production.",
      ],
      analogy: "Dapur pusat menyiapkan paket menu dari resep yang lolos uji.",
      observe: "Paket rilis dibuat dari revisi kode tertentu. Build menjadi “Lolos”, kartu “Artifact versi 2 · revisi contoh-b2” muncul, dan daftar artifact kini berisi v1 (contoh-a0) dan v2 (contoh-b2).",
      changes: ["Artifact v2 · revisi contoh-b2"],
      idea: "Artifact adalah paket hasil build dari satu revisi.",
    },
    {
      key: "staging",
      short: "Staging",
      title: "Coba di staging",
      kind: "Proses",
      body: [
        "Paket dipasang ke {{staging|staging}}, lingkungan percobaan yang terpisah dari layanan pengguna. Tim memeriksa: halaman bisa dibuka, pencarian kota sesuai, dan konfigurasi lingkungan tersedia.",
        "Pemeriksaan memakai data latihan, bukan data pribadi pengguna sungguhan.",
      ],
      analogy: "Paket menu dicoba dulu di cabang percobaan sebelum dibuka di cabang pelanggan.",
      observe: "Tim mencoba versi baru tanpa langsung mengganti layanan publik. Kartu artifact pindah ke staging, pemeriksaan staging lolos satu per satu, sedangkan production tetap “A v1 · B v1”.",
      idea: "Staging memeriksa paket yang sama sebelum production.",
      more: [
        "Development: membuat dan mencoba perubahan; dipakai developer. Staging: memeriksa paket sebelum production; dipakai tim pengembang dan QA. Production: menjalankan layanan sebenarnya; dipakai pengguna aplikasi.",
        "Staging berusaha mendekati production, tetapi tidak selalu identik. Kode atau artifact bisa sama, sedangkan konfigurasi lingkungan berbeda.",
        "Rahasia seperti password database tidak boleh dimasukkan ke kode atau contoh publik; simpan sebagai konfigurasi rahasia lingkungan.",
      ],
    },
    {
      key: "gerbang",
      short: "Delivery atau deployment",
      title: "Pilih cara menuju production",
      kind: "Percobaan",
      body: [
        "Continuous Delivery: perubahan yang lolos disiapkan agar dapat dirilis, tetapi deployment ke production dapat menunggu persetujuan. Continuous Deployment: perubahan yang memenuhi seluruh pemeriksaan diterapkan ke production otomatis.",
        "Istilah CD dapat merujuk pada keduanya. Keduanya memakai otomatisasi; bedanya ada pada {{gate|gerbang keputusan}} sebelum production.",
      ],
      analogy: "Manajer cabang memberi izin membuka menu baru, atau menu dibuka otomatis setelah semua uji lolos.",
      observe: "Apakah versi baru menunggu keputusan manusia atau diterapkan otomatis? Dengan Continuous Delivery, gerbang menulis “Menunggu persetujuan”. Tekan “Setujui deployment”, atau pilih “Continuous Deployment”.",
      idea: "Delivery menyiapkan rilis; deployment otomatis juga memasangnya ke production.",
    },
    {
      key: "rolling",
      short: "Pasang versi baru",
      title: "Pasang versi baru satu per satu",
      kind: "Proses",
      body: [
        "Production punya dua instance. Dengan rolling deployment, satu instance keluar dari trafik, dipasangi versi 2, diperiksa kesiapannya, lalu menerima trafik lagi. Setelah itu instance berikutnya.",
        "Untuk sementara versi 1 dan 2 berjalan bersamaan. Aplikasi, kapasitas, dan perubahan database harus mendukung cara ini; tanpa downtime tidak terjamin di semua kondisi.",
      ],
      analogy: "Cabang mengganti menu satu konter demi satu konter, sementara konter lain tetap melayani.",
      observe: "Versi baru harus siap sebelum menerima permintaan pengguna. Instance A versi 2 baru menerima trafik setelah siap. Daftar delapan langkah menandai posisi saat ini, dan pengunjung kadang dilayani A (v2), kadang B (v1).",
      idea: "Rolling deployment memperbarui instance bergantian.",
    },
    {
      key: "pantau",
      short: "Pantau",
      title: "Periksa setelah deployment",
      kind: "Percobaan",
      body: [
        "Deployment selesai, tetapi tim tetap perlu memeriksa layanan nyata. Masalah tertentu baru terlihat saat digunakan.",
        "Tiga indikator sederhana: permintaan berhasil, waktu respons, dan hasil pemeriksaan fitur. Semua angka di demo ini simulasi, bukan pengukuran nyata.",
      ],
      analogy: "Setelah menu baru dibuka, manajer memperhatikan keluhan dan waktu tunggu pelanggan.",
      observe: "Pipeline lolos belum berarti semua kemungkinan masalah sudah teruji. Bandingkan “Versi baru sehat” dengan “Error meningkat”: angka permintaan berhasil turun dan cek fitur menjadi “gagal”.",
      idea: "Pemantauan memeriksa layanan setelah rilis.",
    },
    {
      key: "rollback",
      short: "Rollback",
      title: "Jika bermasalah, kembalikan layanan",
      kind: "Proses",
      body: [
        "Jika versi baru bermasalah, tim dapat menghentikan rollout atau mengembalikan aplikasi ke artifact sebelumnya yang masih kompatibel. Paket versi 1 sudah tersedia, jadi tidak perlu dibuat ulang.",
        "Rollback aplikasi tidak otomatis mengembalikan database atau membatalkan transaksi pengguna. Jika ada perubahan database yang tidak kompatibel, tim mungkin perlu strategi pemulihan lain.",
      ],
      analogy: "Cabang kembali ke paket menu lama, tetapi pesanan yang sudah dibuat pelanggan tetap tercatat.",
      observe: "Pemulihan juga perlu direncanakan dan diperiksa. Panel rollback memasang v1 ke A lalu B, angka pemantauan kembali normal, dan ada catatan bahwa rollback tidak mengembalikan database.",
      idea: "Rollback memasang ulang versi sebelumnya yang cocok, lalu diperiksa lagi.",
    },
    {
      key: "coba-skenario",
      short: "Coba skenario",
      title: "Coba tiga skenario dari awal",
      kind: "Percobaan",
      body: [
        "Jalankan satu skenario dari awal: “Tes gagal”, “Rilis berhasil”, atau “Masalah setelah rilis”. Pilih juga model menuju production.",
        "Gunakan “Langkah berikutnya” untuk melompat ke kejadian berikutnya, atau Jeda dan Ulangi di bawah diagram. Semua perubahan hanya terjadi pada model lokal di browser.",
      ],
      observe: "Panel di bawah stasiun selalu mengikuti kejadian yang sedang berlangsung. Pada “Masalah setelah rilis”, tombol “Kembalikan ke versi 1” muncul setelah pemantauan gagal.",
      idea: "Satu proses yang sama menghasilkan cerita berbeda bergantung hasil pemeriksaannya.",
      more: [
        "Commit: catatan perubahan kode. Repository: tempat kode dan riwayatnya dikelola. Pipeline: urutan pekerjaan otomatis. Test: pemeriksaan perilaku yang ditentukan.",
        "Build: proses menyiapkan hasil aplikasi. Artifact: paket hasil proses. Deployment: memasang versi pada lingkungan tujuan. Release: membuat perubahan tersedia kepada pengguna. Rollback: mengembalikan aplikasi ke versi sebelumnya yang sesuai.",
        "Deployment dan release dapat terjadi bersamaan pada sistem sederhana, tetapi bisa dipisahkan, misalnya dengan feature flag: kode sudah terpasang, fiturnya baru dinyalakan kemudian.",
        "Contoh alat: GitHub Actions atau GitLab CI/CD untuk pipeline, Jenkins sebagai alat otomasi, Docker untuk membangun dan menjalankan aplikasi berbasis container, serta platform hosting atau orkestrasi sebagai tempat aplikasi berjalan. Docker tidak wajib untuk CI/CD, dan Kubernetes tidak diperlukan untuk semua aplikasi.",
        "Pertanyaan: Pada continuous delivery, apakah deployment ke production harus selalu otomatis? Jawaban: Tidak. Paket dapat siap dirilis tetapi tetap menunggu persetujuan.",
        "Pertanyaan: Apakah rollback aplikasi otomatis mengembalikan semua perubahan database? Jawaban: Tidak. Perubahan data memerlukan perencanaan tersendiri.",
      ],
    },
  ],
  analogy: {
    title: "Dapur pusat dan cabang toko",
    mapping: [
      ["Resep", "Kode aplikasi"],
      ["Catatan perubahan resep", "Commit"],
      ["Buku resep bersama", "Repositori Git"],
      ["Urutan pemeriksaan & persiapan", "Pipeline"],
      ["Uji resep dengan kriteria tertentu", "Automated test"],
      ["Menyiapkan paket menu", "Build"],
      ["Paket menu siap pakai", "Artifact"],
      ["Cabang percobaan", "Staging"],
      ["Cabang yang melayani pelanggan", "Production"],
      ["Memasang paket di cabang", "Deployment"],
      ["Menu tersedia untuk pelanggan", "Release"],
      ["Kembali ke paket menu lama", "Rollback"],
    ],
    limits: [
      "Ini analogi sederhana. Pengujian otomatis hanya memeriksa hal yang telah dirancang untuk diuji, tidak seperti juru masak yang bisa mencicipi apa saja.",
      "Kode sumber (resep), artifact (paket menu), dan aplikasi yang berjalan (menu yang disajikan) adalah tiga hal berbeda.",
    ],
  },
  summary: [
    "CI membantu memeriksa perubahan saat digabungkan.",
    "CD membantu menyiapkan atau menerapkan perubahan secara konsisten.",
    "Deployment memasang aplikasi, dan pemantauan membantu memastikan layanan tetap bekerja setelahnya.",
    "Pipeline yang lolos belum menjamin aplikasi bebas masalah; rollback pun perlu direncanakan dan diperiksa.",
  ],
  check: {
    question: "Fitur sudah berjalan di laptop developer. Apakah pengguna otomatis bisa memakainya?",
    answer: "Belum. Perubahan perlu melalui proses menuju lingkungan yang melayani pengguna.",
  },
  simplifications: [
    "Semua pipeline, build, deployment, dan angka pemantauan adalah simulasi lokal; tidak ada repositori, server, atau container sungguhan.",
    "Production digambarkan dengan dua instance dan satu strategi (rolling deployment); sistem nyata memakai banyak variasi.",
    "Revisi contoh-a0, contoh-b1, dan contoh-b2 adalah label contoh, bukan hash Git sungguhan.",
  ],
};
