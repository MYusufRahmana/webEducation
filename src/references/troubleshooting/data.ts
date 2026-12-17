/**
 * Notes for "Jaringan Bermasalah? Periksa dari Sini." — Windows 10/11 commands, how to read their
 * output, and step-by-step guides for common problems. Syntax and limits follow Microsoft's command
 * documentation (ipconfig, ping, tracert, pathping, nslookup, arp, netstat, Test-NetConnection). Every
 * output here is an illustration on a fixed sample network; the site never runs a command.
 *
 * Sample network: laptop LAPTOP-ANDI at 192.168.1.25/24, gateway and DNS 192.168.1.1. Public names
 * resolve to documentation addresses (198.51.100.x, 203.0.113.x) so no real service's IP is claimed.
 */

export type Filter = "ip" | "koneksi" | "dns" | "jalur" | "port" | "wifi" | "perbaikan";
export const FILTERS: { id: Filter | "semua" | "favorit"; label: string }[] = [
  { id: "semua", label: "Semua" },
  { id: "ip", label: "Konfigurasi IP" },
  { id: "koneksi", label: "Koneksi" },
  { id: "dns", label: "DNS" },
  { id: "jalur", label: "Jalur jaringan" },
  { id: "port", label: "Port & aplikasi" },
  { id: "wifi", label: "Wi-Fi" },
  { id: "perbaikan", label: "Perbaikan sesuai kondisi" },
  { id: "favorit", label: "Favorit" },
];
export const FILTER_LABEL: Record<Filter, string> = { ip: "Konfigurasi IP", koneksi: "Koneksi", dns: "DNS", jalur: "Jalur jaringan", port: "Port & aplikasi", wifi: "Wi-Fi", perbaikan: "Perbaikan sesuai kondisi" };

/** A clickable piece of a sample output: the exact text it marks, what it means, and where to go next. */
export interface Mark {
  text: string;
  label: string;
  means: string;
  next?: string; // id of another note
}

export interface CommandNote {
  kind: "cmd";
  id: string;
  cmd: string;
  shell: "CMD" | "PowerShell";
  filter: Filter;
  action: "periksa" | "ubah";
  /** Who may run it, written for this command. */
  hak: string;
  admin: boolean;
  untuk: string;
  kapan: string;
  output: string;
  marks: Mark[];
  baca: string[];
  batas: string[];
  lanjut: string[]; // ids
  dampak?: string;
  keywords: string;
}

export interface Step {
  title: string;
  text: string;
  cmd?: string; // id of a command note
}
export interface Action {
  when: string;
  text: string;
  code?: string;
  dampak?: string;
}
export interface ProblemNote {
  kind: "problem";
  id: string;
  title: string;
  filter: Filter;
  gejala: string;
  periksa: Step[];
  arti: string[];
  tindakan: Action[];
  verifikasi: string[];
  catatan: string[];
  keywords: string;
}

export type Note = CommandNote | ProblemNote;

const SAMPLE_IP = `Wireless LAN adapter Wi-Fi:

   IPv4 Address. . . . . . . . . . . : 192.168.1.25
   Subnet Mask . . . . . . . . . . . : 255.255.255.0
   Default Gateway . . . . . . . . . : 192.168.1.1`;

const c = (id: string, cmd: string, shell: CommandNote["shell"], filter: Filter, o: Omit<CommandNote, "kind" | "id" | "cmd" | "shell" | "filter" | "action" | "hak" | "admin"> & Partial<Pick<CommandNote, "action" | "hak" | "admin">>): CommandNote => ({
  kind: "cmd",
  id: `cmd-${id}`,
  cmd,
  shell,
  filter,
  action: o.action ?? "periksa",
  hak: o.hak ?? "Pemeriksaan biasa: tidak perlu Administrator.",
  admin: o.admin ?? false,
  ...o,
});

const IP_MARKS: Mark[] = [
  { text: "192.168.1.25", label: "IPv4 Address", means: "Alamat perangkat ini di jaringan lokal tersebut. Alamat ini contoh; jaringanmu bisa memakai rentang lain." },
  { text: "255.255.255.0", label: "Subnet Mask", means: "Membantu menentukan alamat mana yang berada di jaringan lokal yang sama (di contoh: 192.168.1.x)." },
  { text: "192.168.1.1", label: "Default Gateway", means: "Jalan keluar menuju jaringan lain, biasanya router. Bukan alamat universal: setiap jaringan bisa berbeda.", next: "cmd-ping-gateway" },
];

export const COMMANDS: CommandNote[] = [
  c("ipconfig", "ipconfig", "CMD", "ip", {
    untuk: "Melihat alamat IP, subnet mask, dan gateway setiap adapter.",
    kapan: "Langkah pertama hampir semua masalah: apakah perangkat punya alamat dan gateway?",
    output: SAMPLE_IP,
    marks: IP_MARKS,
    baca: ["Cari adapter yang sedang dipakai (Wi-Fi atau Ethernet).", "Adapter tanpa IPv4 atau dengan 169.254.x.x perlu diperiksa lebih lanjut.", "IPv6 dapat ikut tampil dan tetap aktif; jangan dinonaktifkan sebagai langkah umum."],
    batas: ["Punya IP belum berarti bisa mencapai gateway atau internet."],
    lanjut: ["cmd-ipconfig-all", "cmd-ping-gateway"],
    keywords: "lihat ip alamat ip gateway subnet konfigurasi",
  }),
  c("ipconfig-all", "ipconfig /all", "CMD", "ip", {
    untuk: "Melihat konfigurasi lengkap: DHCP, server DNS, alamat fisik (MAC), dan masa sewa alamat.",
    kapan: "Saat perlu tahu apakah alamat didapat otomatis (DHCP), DNS mana yang dipakai, atau untuk mencatat bukti sebelum meminta bantuan.",
    output: `Host Name . . . . . . . . . . . . : LAPTOP-ANDI

Wireless LAN adapter Wi-Fi:

   Physical Address. . . . . . . . . : 3C-52-82-1A-2B-3C
   DHCP Enabled. . . . . . . . . . . : Yes
   IPv4 Address. . . . . . . . . . . : 192.168.1.25(Preferred)
   Subnet Mask . . . . . . . . . . . : 255.255.255.0
   Default Gateway . . . . . . . . . : 192.168.1.1
   DHCP Server . . . . . . . . . . . : 192.168.1.1
   DNS Servers . . . . . . . . . . . : 192.168.1.1`,
    marks: [
      { text: "3C-52-82-1A-2B-3C", label: "Physical Address", means: "Alamat MAC adapter. Dipakai administrator untuk mencocokkan perangkat dengan catatan DHCP." },
      { text: "Yes", label: "DHCP Enabled", means: "Konfigurasi didapat otomatis dari server DHCP. “No” berarti alamat diatur manual (statis)." },
      ...IP_MARKS,
      { text: "DNS Servers . . . . . . . . . . . : 192.168.1.1", label: "DNS Servers", means: "Resolver yang dipakai perangkat untuk menerjemahkan nama. Di rumah sering router; di kantor mengikuti kebijakan organisasi.", next: "cmd-nslookup" },
    ],
    baca: ["“(Preferred)” berarti alamat siap dipakai; “(Duplicate)” dapat menandakan konflik alamat.", "Catat adapter, IP, gateway, DHCP, DNS, dan MAC sebelum mengubah apa pun."],
    batas: ["Informasi ini milik perangkat sendiri; belum menunjukkan keadaan perangkat lain di jaringan."],
    lanjut: ["cmd-ping-gateway", "problem-ip-bentrok"],
    keywords: "lihat ip dhcp dns mac lengkap konfigurasi",
  }),
  c("hostname", "hostname", "CMD", "ip", {
    untuk: "Menampilkan nama komputer.",
    kapan: "Saat mengisi laporan atau mencocokkan perangkat dengan catatan administrator.",
    output: "LAPTOP-ANDI",
    marks: [{ text: "LAPTOP-ANDI", label: "Nama komputer", means: "Nama perangkat di jaringan. Samarkan sebelum membagikan hasil pemeriksaan di luar organisasi." }],
    baca: ["Satu baris berisi nama perangkat."],
    batas: ["Nama perangkat tidak menunjukkan apa pun tentang konektivitas."],
    lanjut: ["cmd-ipconfig-all"],
    keywords: "nama komputer hostname",
  }),
  c("getmac", "getmac /v", "CMD", "ip", {
    untuk: "Melihat alamat MAC beserta nama koneksi dan adapter.",
    kapan: "Saat perlu mencocokkan adapter dengan catatan DHCP reservation atau inventaris.",
    output: `Connection Name Network Adapter Physical Address    Transport Name
=============== =============== =================== ==========================
Wi-Fi           Intel(R) Wi-Fi  3C-52-82-1A-2B-3C   \\Device\\Tcpip_{...}`,
    marks: [
      { text: "Wi-Fi", label: "Connection Name", means: "Nama koneksi; nama inilah yang dipakai pada perintah seperti ipconfig /renew \"Wi-Fi\"." },
      { text: "3C-52-82-1A-2B-3C", label: "Physical Address", means: "Alamat MAC adapter ini." },
    ],
    baca: ["“Media disconnected” pada Transport Name berarti adapter tidak tersambung."],
    batas: ["MAC dapat diacak oleh Windows untuk jaringan Wi-Fi tertentu (alamat perangkat keras acak)."],
    lanjut: ["cmd-ipconfig-all"],
    keywords: "mac alamat fisik adapter",
  }),
  c("ping-loopback", "ping 127.0.0.1", "CMD", "koneksi", {
    untuk: "Memeriksa respons loopback: tumpukan jaringan di perangkat sendiri.",
    kapan: "Saat curiga ada masalah di dalam perangkat sendiri.",
    output: `Pinging 127.0.0.1 with 32 bytes of data:
Reply from 127.0.0.1: bytes=32 time<1ms TTL=128
Reply from 127.0.0.1: bytes=32 time<1ms TTL=128`,
    marks: [{ text: "Reply from 127.0.0.1", label: "Reply", means: "Perangkat menjawab dirinya sendiri." }],
    baca: ["Balasan dari 127.0.0.1 hampir selalu ada."],
    batas: ["Loopback berhasil tidak membuktikan kabel, Wi-Fi, atau router berfungsi."],
    lanjut: ["cmd-ping-gateway"],
    keywords: "ping loopback lokal 127",
  }),
  c("ping-gateway", "ping 192.168.1.1", "CMD", "koneksi", {
    untuk: "Memeriksa apakah gateway contoh membalas. Ganti alamatnya dengan Default Gateway dari ipconfig.",
    kapan: "Setelah perangkat punya IP: apakah jalan keluar dari jaringan lokal menjawab?",
    output: `Pinging 192.168.1.1 with 32 bytes of data:
Reply from 192.168.1.1: bytes=32 time=3ms TTL=64
Reply from 192.168.1.1: bytes=32 time=2ms TTL=64
Reply from 192.168.1.1: bytes=32 time=4ms TTL=64
Reply from 192.168.1.1: bytes=32 time=2ms TTL=64

Ping statistics for 192.168.1.1:
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss)`,
    marks: [
      { text: "time=3ms", label: "Time", means: "Waktu pergi-pulang satu pemeriksaan, bukan kecepatan download." },
      { text: "Lost = 0 (0% loss)", label: "Packet loss", means: "Berapa pemeriksaan yang tidak mendapat balasan. Bandingkan dengan beberapa sampel sebelum menyimpulkan." },
    ],
    baca: ["Reply: tujuan membalas pemeriksaan ICMP.", "Request timed out: balasan tidak diterima tepat waktu.", "Destination host unreachable: perangkat atau router melaporkan tujuan tidak dapat dicapai."],
    batas: ["Ping gagal tidak otomatis berarti perangkat mati: banyak perangkat menolak ICMP.", "Ping berhasil tidak membuktikan website atau port aplikasi bekerja."],
    lanjut: ["cmd-ping-ip", "cmd-ping-10"],
    keywords: "ping gateway router koneksi lokal",
  }),
  c("ping-ip", "ping 1.1.1.1", "CMD", "koneksi", {
    untuk: "Memeriksa balasan ICMP dari satu tujuan internet berdasarkan IP, tanpa pencarian nama.",
    kapan: "Gateway menjawab, tetapi internet terasa mati: apakah satu tujuan luar bisa dicapai tanpa DNS?",
    output: `Pinging 1.1.1.1 with 32 bytes of data:
Reply from 1.1.1.1: bytes=32 time=18ms TTL=57
Request timed out.
Reply from 1.1.1.1: bytes=32 time=19ms TTL=57
Reply from 1.1.1.1: bytes=32 time=21ms TTL=57

Ping statistics for 1.1.1.1:
    Packets: Sent = 4, Received = 3, Lost = 1 (25% loss)`,
    marks: [
      { text: "Request timed out.", label: "Request timed out", means: "Satu pemeriksaan tidak dibalas tepat waktu. Satu kejadian belum cukup untuk menyimpulkan gangguan." },
      { text: "Lost = 1 (25% loss)", label: "Packet loss", means: "Sebagian pemeriksaan tidak dibalas. Ulangi dengan lebih banyak sampel (ping -n 10)." , next: "cmd-ping-10" },
    ],
    baca: ["Berhasil ke IP tetapi gagal ke nama domain mengarah ke DNS."],
    batas: ["Hanya membuktikan satu tujuan membalas ICMP. Jaringan kantor dapat memblokir ICMP keluar."],
    lanjut: ["cmd-ping-name", "cmd-nslookup"],
    keywords: "ping internet ip luar",
  }),
  c("ping-name", "ping google.com", "CMD", "dns", {
    untuk: "Memeriksa resolusi nama sekaligus balasan ICMP dari alamat yang dipilih.",
    kapan: "Untuk membedakan: apakah nama bisa diterjemahkan, lalu apakah alamatnya membalas?",
    output: `Pinging google.com [198.51.100.14] with 32 bytes of data:
Reply from 198.51.100.14: bytes=32 time=21ms TTL=117
Reply from 198.51.100.14: bytes=32 time=20ms TTL=117`,
    marks: [{ text: "[198.51.100.14]", label: "Alamat hasil resolusi", means: "Alamat yang dipilih dari jawaban DNS (di contoh: alamat dokumentasi). Satu nama bisa punya banyak alamat.", next: "cmd-nslookup" }],
    baca: ["“Ping request could not find host” berarti nama tidak berhasil diterjemahkan."],
    batas: ["Balasan ICMP tidak membuktikan website (HTTPS) bekerja."],
    lanjut: ["cmd-nslookup", "cmd-curl"],
    keywords: "ping nama domain dns",
  }),
  c("ping-10", "ping -n 10 192.168.1.1", "CMD", "koneksi", {
    untuk: "Mengirim sepuluh pemeriksaan ke gateway contoh agar pola kehilangan terlihat.",
    kapan: "Koneksi putus-putus: bandingkan gateway dan tujuan luar dengan beberapa sampel.",
    output: `Ping statistics for 192.168.1.1:
    Packets: Sent = 10, Received = 8, Lost = 2 (20% loss),
Approximate round trip times in milli-seconds:
    Minimum = 2ms, Maximum = 148ms, Average = 31ms`,
    marks: [
      { text: "Lost = 2 (20% loss)", label: "Packet loss", means: "Kehilangan ke gateway lokal sering menunjuk ke Wi-Fi atau jaringan rumah, bukan ISP.", next: "cmd-wlan" },
      { text: "Maximum = 148ms", label: "Waktu tertinggi", means: "Lonjakan waktu sesekali; bandingkan dengan sampel lain dan dengan koneksi kabel." },
    ],
    baca: ["Bedakan latency (waktu), packet loss (kehilangan), dan throughput (kecepatan unduh)."],
    batas: ["Ping bukan tes bandwidth."],
    lanjut: ["cmd-wlan", "cmd-pathping"],
    keywords: "ping 10 kali putus putus lambat packet loss",
  }),
  c("tracert", "tracert google.com", "CMD", "jalur", {
    untuk: "Melihat hop yang membalas sepanjang pemeriksaan menuju tujuan.",
    kapan: "Tujuan luar tidak terjangkau atau lambat: sampai mana jawaban masih ada?",
    output: `Tracing route to google.com [198.51.100.14]
over a maximum of 30 hops:

  1     2 ms     1 ms     2 ms  192.168.1.1
  2     8 ms     7 ms     9 ms  10.20.0.1
  3    12 ms    11 ms    13 ms  198.51.100.1
  4     *        *        *     Request timed out.
  5    21 ms    20 ms    22 ms  198.51.100.14

Trace complete.`,
    marks: [
      { text: "  1     2 ms     1 ms     2 ms  192.168.1.1", label: "Hop 1", means: "Biasanya gateway. Tiga angka adalah tiga pengukuran pergi-pulang yang berbeda; jangan dijumlahkan antarhop." },
      { text: "  4     *        *        *     Request timed out.", label: "Tanda bintang", means: "Hop ini tidak membalas pemeriksaan dalam batas waktu. Karena hop 5 tetap membalas, paket tetap diteruskan." },
    ],
    baca: ["Router dapat membatasi balasan diagnostik sambil tetap meneruskan trafik.", "Lihat juga materi Routing untuk cara kerja hop dan TTL."],
    batas: ["Kehilangan respons pada satu hop saja belum cukup untuk menetapkan sumber gangguan."],
    lanjut: ["cmd-tracert-d", "cmd-pathping"],
    keywords: "tracert hop jalur rute",
  }),
  c("tracert-d", "tracert /d google.com", "CMD", "jalur", {
    untuk: "Melacak tanpa mencoba mengubah IP setiap hop menjadi nama, sehingga hasil keluar lebih cepat.",
    kapan: "Tracert biasa lama karena menunggu pencarian nama setiap hop.",
    output: `  1     2 ms     1 ms     2 ms  192.168.1.1
  2     8 ms     7 ms     9 ms  10.20.0.1
  3    12 ms    11 ms    13 ms  198.51.100.1`,
    marks: [{ text: "10.20.0.1", label: "IP hop", means: "Alamat router yang membalas. Tanpa /d, tracert juga mencoba menampilkan namanya." }],
    baca: ["Isinya sama seperti tracert, hanya tanpa nama hop."],
    batas: ["Sama seperti tracert: tanda bintang di satu hop belum membuktikan gangguan."],
    lanjut: ["cmd-pathping"],
    keywords: "tracert cepat tanpa nama",
  }),
  c("pathping", "pathping google.com", "CMD", "jalur", {
    untuk: "Mengumpulkan statistik respons di setiap hop. Bisa memerlukan beberapa menit.",
    kapan: "Koneksi putus-putus dan perlu data kehilangan per hop yang lebih panjang.",
    output: `Computing statistics for 250 seconds...
            Source to Here   This Node/Link
Hop  RTT    Lost/Sent = Pct  Lost/Sent = Pct  Address
  0                                           LAPTOP-ANDI [192.168.1.25]
                                0/ 100 =  0%   |
  1    3ms     0/ 100 =  0%     0/ 100 =  0%  192.168.1.1
                                0/ 100 =  0%   |
  2   10ms    12/ 100 = 12%    12/ 100 = 12%  10.20.0.1`,
    marks: [
      { text: "Computing statistics for 250 seconds...", label: "Lama pemeriksaan", means: "Pathping menunggu beberapa menit untuk mengumpulkan statistik." },
      { text: "12/ 100 = 12%", label: "Kehilangan di hop", means: "Router bisa sengaja membatasi balasan. Kehilangan yang berlanjut ke hop-hop berikutnya lebih bermakna daripada di satu hop saja." },
    ],
    baca: ["Kolom “This Node/Link” membantu membedakan kehilangan di satu router dengan kehilangan yang menurun ke hop berikutnya."],
    batas: ["Tetap berbasis balasan diagnostik; belum mengukur kecepatan aplikasi."],
    lanjut: ["cmd-ping-10"],
    keywords: "pathping statistik putus putus hop",
  }),
  c("nslookup", "nslookup google.com", "CMD", "dns", {
    untuk: "Memeriksa jawaban DNS dari server yang dipakai alat ini.",
    kapan: "Nama domain gagal dibuka, padahal IP tujuan bisa dijangkau.",
    output: `Server:  router.lokal
Address:  192.168.1.1

Non-authoritative answer:
Name:    google.com
Addresses:  2001:db8::14
          198.51.100.14`,
    marks: [
      { text: "Address:  192.168.1.1", label: "Server/Address", means: "Resolver yang dipakai nslookup untuk pertanyaan ini." },
      { text: "Non-authoritative answer:", label: "Non-authoritative", means: "Jawaban datang dari resolver (cache), bukan langsung dari server pemilik domain. Ini tidak otomatis berarti kesalahan." },
      { text: "2001:db8::14", label: "Beberapa alamat", means: "Satu nama bisa punya beberapa alamat, termasuk IPv6. Alamat di contoh adalah alamat dokumentasi." },
    ],
    baca: ["“Non-existent domain” (NXDOMAIN) berarti nama tidak ada; “timed out” berarti resolver tidak menjawab tepat waktu. Dua kondisi ini berbeda.", "Lihat juga materi DNS."],
    batas: ["Hasil nslookup tidak selalu sama dengan browser yang memakai cache sendiri atau Secure DNS."],
    lanjut: ["cmd-nslookup-server", "cmd-displaydns"],
    keywords: "dns nslookup nama domain resolver",
  }),
  c("nslookup-server", "nslookup google.com 1.1.1.1", "CMD", "dns", {
    untuk: "Membandingkan jawaban melalui resolver tertentu, tanpa mengubah pengaturan DNS perangkat.",
    kapan: "Curiga resolver bawaan bermasalah dan ingin membandingkan.",
    output: `Server:  one.one.one.one
Address:  1.1.1.1

Non-authoritative answer:
Name:    google.com
Address:  198.51.100.14`,
    marks: [{ text: "Address:  1.1.1.1", label: "Resolver pembanding", means: "Pertanyaan dikirim ke resolver ini, hanya untuk perintah ini." }],
    baca: ["Jika resolver pembanding menjawab tetapi resolver bawaan tidak, masalah lebih mungkin di resolver bawaan."],
    batas: ["Di jaringan kantor, ikuti kebijakan organisasi: permintaan DNS langsung ke resolver luar mungkin memang dibatasi."],
    lanjut: ["cmd-displaydns"],
    keywords: "dns bandingkan resolver 1.1.1.1",
  }),
  c("displaydns", "ipconfig /displaydns", "CMD", "dns", {
    untuk: "Membaca cache DNS lokal Windows.",
    kapan: "Curiga perangkat masih memakai jawaban DNS lama.",
    output: `    google.com
    ----------------------------------------
    Record Name . . . . . : google.com
    Record Type . . . . . : 1
    Time To Live  . . . . : 212
    Data Length . . . . . : 4
    Section . . . . . . . : Answer
    A (Host) Record . . . : 198.51.100.14`,
    marks: [
      { text: "Time To Live  . . . . : 212", label: "Time To Live", means: "Sisa detik sebelum catatan ini kedaluwarsa dari cache." },
      { text: "A (Host) Record . . . : 198.51.100.14", label: "A record", means: "Alamat IPv4 yang tersimpan di cache untuk nama ini." },
    ],
    baca: ["Daftar bisa panjang; cari nama domain yang bermasalah."],
    batas: ["Browser dapat memakai cache sendiri; cache Windows bukan satu-satunya."],
    lanjut: ["cmd-flushdns"],
    keywords: "cache dns lokal",
  }),
  c("arp", "arp -a", "CMD", "ip", {
    untuk: "Melihat pemetaan IPv4 ke alamat MAC yang sudah diketahui di jaringan lokal.",
    kapan: "Membantu administrator mencocokkan alamat dengan perangkat, misalnya saat curiga IP bentrok.",
    output: `Interface: 192.168.1.25 --- 0x12
  Internet Address      Physical Address      Type
  192.168.1.1           a0-b1-c2-d3-e4-f5     dynamic
  192.168.1.40          70-8b-cd-12-34-56     dynamic`,
    marks: [
      { text: "192.168.1.1           a0-b1-c2-d3-e4-f5", label: "IP → MAC", means: "Perangkat dengan IP ini terakhir dikenali memakai MAC ini." },
      { text: "dynamic", label: "Type", means: "Pemetaan dipelajari otomatis dan bisa kedaluwarsa." },
    ],
    baca: ["Hanya berisi perangkat yang baru berkomunikasi dengan komputer ini."],
    batas: ["Petunjuk, bukan bukti tunggal IP bentrok. Menghapus entri (arp -d) memerlukan Administrator dan biasanya tidak perlu."],
    lanjut: ["problem-ip-bentrok"],
    keywords: "arp mac ip bentrok tabel",
  }),
  c("route", "route print", "CMD", "jalur", {
    untuk: "Membaca tabel rute perangkat: ke mana paket dikirim untuk setiap tujuan.",
    kapan: "VPN aktif atau ada beberapa adapter, dan lalu lintas tidak keluar lewat jalur yang diharapkan.",
    output: `IPv4 Route Table
===========================================================================
Active Routes:
Network Destination        Netmask          Gateway       Interface  Metric
          0.0.0.0          0.0.0.0      192.168.1.1     192.168.1.25     35
      192.168.1.0    255.255.255.0         On-link      192.168.1.25    291`,
    marks: [
      { text: "0.0.0.0          0.0.0.0      192.168.1.1", label: "Rute bawaan", means: "Semua tujuan yang tidak cocok dengan rute lain dikirim ke gateway 192.168.1.1." },
      { text: "On-link", label: "On-link", means: "Tujuan di jaringan lokal yang sama; dikirim langsung tanpa gateway." },
    ],
    baca: ["Metric lebih kecil lebih diutamakan jika ada beberapa rute serupa."],
    batas: ["Hanya menunjukkan keputusan perangkat ini, bukan router di luar."],
    lanjut: ["cmd-tracert"],
    keywords: "rute tabel routing vpn gateway",
  }),
  c("netstat", "netstat -ano", "CMD", "port", {
    untuk: "Melihat koneksi, port lokal, dan PID proses pemiliknya.",
    kapan: "Memeriksa apakah sebuah port sedang dipakai, dan oleh proses apa.",
    output: `  Proto  Local Address          Foreign Address        State           PID
  TCP    0.0.0.0:135            0.0.0.0:0              LISTENING       1024
  TCP    127.0.0.1:3000         0.0.0.0:0              LISTENING       8412
  TCP    192.168.1.25:51544     203.0.113.10:443       ESTABLISHED     5120`,
    marks: [
      { text: "127.0.0.1:3000", label: "Local Address", means: "Alamat dan port lokal. 127.0.0.1 berarti hanya bisa diakses dari perangkat ini sendiri." },
      { text: "203.0.113.10:443", label: "Foreign Address", means: "Alamat dan port lawan bicara." },
      { text: "LISTENING", label: "LISTENING", means: "Menunggu koneksi TCP masuk." },
      { text: "ESTABLISHED", label: "ESTABLISHED", means: "Koneksi TCP sudah terbentuk." },
      { text: "8412", label: "PID", means: "Identitas proses. Buka Task Manager → tab Details, lalu cari kolom PID untuk mengenali aplikasinya. Jangan menghentikan proses yang belum dikenali." },
    ],
    baca: ["Tambahan -b menampilkan nama program, tetapi memerlukan CMD sebagai Administrator."],
    batas: ["Port LISTENING belum tentu bisa diakses perangkat lain: periksa alamat bind dan firewall."],
    lanjut: ["cmd-listen3000", "problem-port"],
    keywords: "netstat port pid proses koneksi listening",
  }),
  c("wlan", "netsh wlan show interfaces", "CMD", "wifi", {
    untuk: "Melihat status dan informasi koneksi Wi-Fi: sinyal, kanal, dan laju sambungan.",
    kapan: "Wi-Fi lambat atau putus-putus.",
    output: `    Name                   : Wi-Fi
    State                  : connected
    SSID                   : Rumah-Andi
    Radio type             : 802.11ac
    Channel                : 44
    Receive rate (Mbps)    : 173.3
    Signal                 : 52%`,
    marks: [
      { text: "Signal                 : 52%", label: "Signal", means: "Kekuatan sinyal yang diterima. Nilai rendah sering terkait jarak atau penghalang." },
      { text: "Receive rate (Mbps)    : 173.3", label: "Laju sambungan", means: "Laju radio antara perangkat dan access point, bukan kecepatan internet." },
    ],
    baca: ["Bandingkan dengan koneksi kabel jika tersedia."],
    batas: ["Pada versi Windows tertentu, nama jaringan (SSID) baru tampil bila izin lokasi aktif."],
    lanjut: ["cmd-ping-10"],
    keywords: "wifi sinyal lambat wlan wi-fi",
  }),
  c("curl", "curl.exe -I --connect-timeout 5 --max-time 15 https://example.com", "CMD", "port", {
    untuk: "Memeriksa respons header HTTP lewat HTTPS. Ditulis curl.exe agar tidak tertukar dengan alias di Windows PowerShell tertentu.",
    kapan: "Nama dan port bisa dijangkau, tetapi website tetap gagal dibuka.",
    output: `HTTP/1.1 200 OK
Content-Type: text/html; charset=UTF-8
Date: Wed, 17 Dec 2026 08:00:00 GMT`,
    marks: [{ text: "HTTP/1.1 200 OK", label: "Status HTTP", means: "Server memberi respons HTTP. Arti setiap status ada di modul Respons API." }],
    baca: ["HTTP 500 berarti server menjawab, tetapi layanannya gagal.", "Kegagalan DNS, koneksi, dan TLS terjadi di tahap yang berbeda dan pesannya berbeda.", "-I memakai method HEAD; sebagian endpoint tidak mendukungnya."],
    batas: ["Jangan memakai -k (melewati verifikasi TLS) sebagai perbaikan umum."],
    lanjut: ["cmd-tnc"],
    keywords: "curl https website http header status",
  }),
  c("tnc", "Test-NetConnection example.com -Port 443", "PowerShell", "port", {
    untuk: "Memeriksa apakah koneksi TCP ke port 443 dapat dibentuk.",
    kapan: "Website tertentu tidak terbuka: apakah port HTTPS-nya bisa dicapai?",
    output: `ComputerName     : example.com
RemoteAddress    : 203.0.113.10
RemotePort       : 443
InterfaceAlias   : Wi-Fi
SourceAddress    : 192.168.1.25
TcpTestSucceeded : True`,
    marks: [{ text: "TcpTestSucceeded : True", label: "TcpTestSucceeded", means: "Koneksi TCP ke port berhasil dibentuk." }],
    baca: ["False berarti koneksi TCP tidak terbentuk; periksa DNS, rute, firewall, atau layanan di tujuan."],
    batas: ["True belum menjamin login, TLS, atau fungsi aplikasi berhasil."],
    lanjut: ["cmd-curl"],
    keywords: "port 443 tcp test koneksi powershell",
  }),
  c("getnetip", "Get-NetIPConfiguration", "PowerShell", "ip", {
    untuk: "Membaca konfigurasi jaringan aktif dalam bentuk ringkas.",
    kapan: "Alternatif ipconfig di PowerShell, sekaligus melihat profil jaringan.",
    output: `InterfaceAlias       : Wi-Fi
IPv4Address          : 192.168.1.25
IPv4DefaultGateway   : 192.168.1.1
DNSServer            : 192.168.1.1`,
    marks: IP_MARKS,
    baca: ["Adapter tanpa IPv4DefaultGateway tidak bisa keluar dari jaringan lokal."],
    batas: ["Sama seperti ipconfig: punya alamat belum berarti bisa mencapai tujuan."],
    lanjut: ["cmd-ping-gateway"],
    keywords: "lihat ip konfigurasi powershell",
  }),
  c("listen3000", "Get-NetTCPConnection -State Listen -LocalPort 3000", "PowerShell", "port", {
    untuk: "Melihat listener TCP lokal pada port 3000 beserta prosesnya.",
    kapan: "Aplikasi lokal di port 3000 tidak bisa dibuka.",
    output: `LocalAddress  LocalPort  RemoteAddress  RemotePort  State   OwningProcess
------------  ---------  -------------  ----------  -----   -------------
127.0.0.1     3000       0.0.0.0        0           Listen  8412`,
    marks: [
      { text: "127.0.0.1", label: "Alamat bind", means: "Hanya bisa diakses dari perangkat ini. Agar bisa dibuka perangkat lain, aplikasi harus mendengar di alamat interface jaringan, sesuai konfigurasinya." },
      { text: "8412", label: "OwningProcess (PID)", means: "Identitas proses. Kenali lewat Task Manager → Details sebelum melakukan apa pun." },
    ],
    baca: ["Tidak ada hasil berarti tidak ada proses yang mendengar di port itu."],
    batas: ["Listener ada belum berarti firewall mengizinkan akses dari perangkat lain."],
    lanjut: ["problem-port"],
    keywords: "port 3000 listen aplikasi lokal",
  }),
  c("flushdns", "ipconfig /flushdns", "CMD", "perbaikan", {
    action: "ubah",
    hak: "Dapat memerlukan CMD sebagai Administrator, bergantung pada perangkat dan kebijakan.",
    admin: true,
    untuk: "Menghapus cache DNS lokal Windows.",
    kapan: "Gejala sesuai cache lokal: nama sudah berpindah alamat, tetapi perangkat masih memakai jawaban lama.",
    output: `Windows IP Configuration

Successfully flushed the DNS Resolver Cache.`,
    marks: [{ text: "Successfully flushed the DNS Resolver Cache.", label: "Berhasil", means: "Cache lokal kosong; nama akan ditanyakan ulang saat dibutuhkan." }],
    baca: ["Setelahnya, ulangi pemeriksaan yang tadi gagal."],
    batas: ["Tidak mengganti server DNS dan tidak menjamin memperbaiki seluruh masalah akses.", "Tidak menyelesaikan dua perangkat yang memakai IP sama."],
    lanjut: ["cmd-nslookup"],
    dampak: "Menghapus cache DNS lokal. Pencarian nama berikutnya sedikit lebih lama.",
    keywords: "flush dns cache hapus",
  }),
  c("release", 'ipconfig /release "Wi-Fi"', "CMD", "perbaikan", {
    action: "ubah",
    hak: "Memerlukan kondisi dan hak akses yang sesuai; dapat memerlukan CMD sebagai Administrator.",
    admin: true,
    untuk: "Melepas alamat yang didapat dari DHCP pada adapter Wi-Fi.",
    kapan: "Hanya bila pelepasan memang diperlukan, sebelum meminta alamat baru.",
    output: `Wireless LAN adapter Wi-Fi:

   Connection-specific DNS Suffix  . :
   IPv4 Address. . . . . . . . . . . :`,
    marks: [{ text: "IPv4 Address. . . . . . . . . . . :", label: "Tanpa alamat", means: "Adapter sudah melepas alamatnya; koneksi terputus sampai alamat baru didapat." }],
    baca: ["Ganti “Wi-Fi” dengan nama adapter perangkatmu (lihat getmac /v)."],
    batas: ["Jangan dijalankan pada adapter yang dipakai sesi bantuan jarak jauh tanpa rencana pemulihan."],
    lanjut: ["cmd-renew"],
    dampak: "Memutus koneksi adapter ini sementara.",
    keywords: "release dhcp lepas alamat",
  }),
  c("renew", 'ipconfig /renew "Wi-Fi"', "CMD", "perbaikan", {
    action: "ubah",
    hak: "Memerlukan kondisi dan hak akses yang sesuai; dapat memerlukan CMD sebagai Administrator.",
    admin: true,
    untuk: "Meminta konfigurasi DHCP baru atau memperpanjang sewa alamat adapter Wi-Fi.",
    kapan: "Alamat dari DHCP bermasalah, misalnya 169.254.x.x atau konflik alamat.",
    output: `Wireless LAN adapter Wi-Fi:

   IPv4 Address. . . . . . . . . . . : 192.168.1.26
   Subnet Mask . . . . . . . . . . . : 255.255.255.0
   Default Gateway . . . . . . . . . : 192.168.1.1`,
    marks: [{ text: "192.168.1.26", label: "Alamat baru", means: "Alamat dari DHCP; bisa sama atau berbeda dengan sebelumnya." }],
    baca: ["Ganti “Wi-Fi” dengan nama adapter perangkatmu.", "Jika muncul pesan tidak dapat menghubungi server DHCP, periksa router atau layanan DHCP."],
    batas: ["Tidak menyelesaikan konflik bila alamat statis perangkat lain tumpang tindih dengan pool DHCP."],
    lanjut: ["cmd-ipconfig-all"],
    dampak: "Koneksi dapat terputus sebentar selama adapter mendapat konfigurasi baru.",
    keywords: "renew dhcp perbarui alamat ip",
  }),
];

/* ---------------------------------------------------------------- problem guides */
const p = (id: string, filter: Filter, o: Omit<ProblemNote, "kind" | "id" | "filter">): ProblemNote => ({ kind: "problem", id: `problem-${id}`, filter, ...o });

export const PROBLEMS: ProblemNote[] = [
  p("ip-bentrok", "ip", {
    title: "Dua Perangkat Memakai Alamat yang Sama.",
    gejala: "Windows menampilkan peringatan konflik alamat, atau koneksi tidak stabil. Contoh: laptop Andi dan printer sama-sama memakai 192.168.1.25. Gejala saja belum membuktikan IP bentrok.",
    periksa: [
      { title: "Lihat konfigurasi lengkap", text: "Catat adapter aktif, IP, gateway, status DHCP, dan MAC.", cmd: "cmd-ipconfig-all" },
      { title: "Otomatis atau manual?", text: "DHCP Enabled: Yes berarti otomatis; No berarti statis." },
      { title: "Periksa notifikasi dan log", text: "Peringatan konflik alamat di Windows dan log yang relevan." },
      { title: "Cocokkan di sisi administrator", text: "Administrator membandingkan dengan DHCP lease, reservation, dan inventaris perangkat." },
      { title: "Petunjuk tambahan", text: "arp -a dapat memberi petunjuk pemetaan IP–MAC, tetapi bukan bukti tunggal.", cmd: "cmd-arp" },
    ],
    arti: ["IP bentrok terjadi ketika dua perangkat memakai alamat IPv4 yang sama di jaringan lokal yang sama.", "Ping yang tidak dibalas tidak membuktikan sebuah IP kosong: banyak perangkat menolak ICMP."],
    tindakan: [
      { when: "Perangkat memakai DHCP", text: "Perbarui sewa alamat secara bertahap. Coba renew lebih dulu.", code: 'ipconfig /renew "Wi-Fi"', dampak: "Koneksi dapat terputus sebentar." },
      { when: "Jika pelepasan memang diperlukan", text: "Lepas alamat, lalu minta lagi. Ganti nama adapter sesuai perangkat.", code: 'ipconfig /release "Wi-Fi"\nipconfig /renew "Wi-Fi"', dampak: "Memutus koneksi sementara. Jangan lakukan pada adapter yang dipakai bantuan jarak jauh tanpa rencana pemulihan." },
      { when: "Perangkat memakai IP statis", text: "Jangan mengganti IP secara acak. Tentukan alamat unik sesuai subnet dan pencatatan jaringan, berkoordinasi dengan administrator. Gunakan DHCP reservation bila sesuai." },
      { when: "Untuk administrator", text: "Atur pool DHCP serta pengecualian/reservasi agar tidak tumpang tindih dengan alokasi statis." },
    ],
    verifikasi: ["Peringatan konflik tidak muncul lagi.", "ipconfig /all menunjukkan alamat “(Preferred)” dan koneksi stabil."],
    catatan: ["Menghapus cache DNS tidak menyelesaikan dua perangkat yang memakai IP sama.", "Pembaruan DHCP tidak menjamin selesai bila alamat statis perangkat lain tumpang tindih dengan pool DHCP."],
    keywords: "ip bentrok konflik duplicate alamat sama",
  }),
  p("wifi-no-internet", "koneksi", {
    title: "Wi-Fi tersambung, tetapi tidak bisa internet",
    gejala: "Ikon Wi-Fi tersambung, tetapi website tidak terbuka.",
    periksa: [
      { title: "Perangkat lain juga bermasalah?", text: "Jika semua perangkat gagal, masalah lebih mungkin di router atau penyedia internet." },
      { title: "Baca IP dan gateway", text: "Pastikan ada IPv4 dan Default Gateway.", cmd: "cmd-ipconfig" },
      { title: "Respons gateway", text: "Apakah gateway menjawab?", cmd: "cmd-ping-gateway" },
      { title: "Satu tujuan luar berdasarkan IP", text: "Tanpa DNS.", cmd: "cmd-ping-ip" },
      { title: "DNS", text: "Apakah nama bisa diterjemahkan?", cmd: "cmd-nslookup" },
      { title: "Layanan HTTPS", text: "Apakah port 443 dan respons HTTP berhasil?", cmd: "cmd-tnc" },
    ],
    arti: ["Gateway menjawab tetapi tujuan luar tidak: masalah di luar jaringan lokal atau kebijakan jaringan.", "IP luar menjawab tetapi nama gagal: mengarah ke DNS."],
    tindakan: [
      { when: "Jaringan hotel/kampus/kafe", text: "Periksa captive portal: halaman login jaringan yang harus dibuka di browser." },
      { when: "VPN atau proxy aktif", text: "Coba pahami dulu apakah lalu lintas diarahkan lewat VPN/proxy; ikuti kebijakan organisasi." },
      { when: "Semua perangkat di rumah gagal", text: "Restart router bersama hanya dengan persetujuan pemilik jaringan; bedakan dengan restart perangkat pribadi." },
    ],
    verifikasi: ["Ulangi pemeriksaan yang tadi gagal, lalu buka website yang sama."],
    catatan: ["Jangan langsung menyimpulkan ISP rusak dari satu ping gagal."],
    keywords: "wifi tersambung tidak bisa internet no internet",
  }),
  p("apipa", "ip", {
    title: "Mendapat IP 169.254.x.x",
    gejala: "ipconfig menunjukkan alamat seperti 169.254.18.7 dan tidak ada gateway.",
    periksa: [
      { title: "Adapter aktif", text: "Pastikan adapter yang benar sedang dipakai.", cmd: "cmd-getmac" },
      { title: "Kabel atau Wi-Fi", text: "Periksa sambungan fisik atau status Wi-Fi.", cmd: "cmd-wlan" },
      { title: "DHCP", text: "DHCP Enabled dan DHCP Server di ipconfig /all.", cmd: "cmd-ipconfig-all" },
    ],
    arti: ["Kemungkinan fallback IPv4 link-local ketika konfigurasi DHCP tidak diperoleh; ini indikasi, bukan diagnosis mutlak."],
    tindakan: [
      { when: "Perangkat memakai DHCP", text: "Minta konfigurasi baru.", code: 'ipconfig /renew "Wi-Fi"', dampak: "Koneksi dapat terputus sebentar." },
      { when: "Banyak perangkat mendapat 169.254", text: "Periksa layanan DHCP router serta ketersediaan lease (pool bisa penuh)." },
    ],
    verifikasi: ["ipconfig menunjukkan alamat di subnet jaringan dan Default Gateway terisi."],
    catatan: ["Jangan memasukkan IP statis sembarangan untuk “memperbaiki” 169.254."],
    keywords: "169.254 apipa dhcp gagal tidak dapat ip",
  }),
  p("dns", "dns", {
    title: "IP tujuan dapat dijangkau, nama domain gagal",
    gejala: "ping 1.1.1.1 berhasil, tetapi nama domain tidak bisa dibuka.",
    periksa: [
      { title: "Tanya DNS", text: "Lihat resolver dan jawabannya.", cmd: "cmd-nslookup" },
      { title: "Bandingkan resolver", text: "Hanya bila kebijakan jaringan mengizinkan.", cmd: "cmd-nslookup-server" },
      { title: "Cache", text: "Apakah perangkat masih memakai jawaban lama?", cmd: "cmd-displaydns" },
      { title: "VPN dan browser", text: "VPN atau pengaturan Secure DNS di browser dapat memakai resolver lain." },
    ],
    arti: ["NXDOMAIN: nama tidak ada. Timeout: resolver tidak menjawab tepat waktu."],
    tindakan: [{ when: "Gejala sesuai cache lokal", text: "Hapus cache DNS lokal.", code: "ipconfig /flushdns", dampak: "Menghapus cache DNS lokal; tidak mengganti server DNS dan tidak menjamin memperbaiki seluruh masalah akses." }],
    verifikasi: ["nslookup menjawab, lalu buka nama domain yang sama di browser."],
    catatan: ["Mengganti server DNS bukan resep untuk semua masalah. Lihat juga materi DNS."],
    keywords: "dns domain gagal nama tidak bisa dibuka",
  }),
  p("lambat", "wifi", {
    title: "Internet lambat atau putus-putus",
    gejala: "Video sering berhenti, panggilan video putus, atau halaman lambat dimuat.",
    periksa: [
      { title: "Gateway dengan beberapa sampel", text: "Kehilangan di sini menunjuk ke jaringan lokal atau Wi-Fi.", cmd: "cmd-ping-10" },
      { title: "Tujuan luar dengan beberapa sampel", text: "Bandingkan dengan hasil gateway.", cmd: "cmd-ping-ip" },
      { title: "Sinyal Wi-Fi", text: "Kekuatan sinyal dan laju sambungan.", cmd: "cmd-wlan" },
      { title: "Statistik per hop", text: "Bila perlu data lebih panjang.", cmd: "cmd-pathping" },
    ],
    arti: ["Latency (waktu), packet loss (kehilangan), dan throughput (kecepatan) adalah tiga hal berbeda.", "Kehilangan ke gateway lokal mengarah ke Wi-Fi atau perangkat jaringan rumah."],
    tindakan: [
      { when: "Wi-Fi lemah", text: "Dekatkan perangkat, kurangi penghalang, atau bandingkan dengan kabel jika tersedia." },
      { when: "Banyak perangkat memakai jaringan", text: "Periksa aktivitas lain, misalnya unduhan besar atau backup." },
    ],
    verifikasi: ["Ulangi ping -n 10 ke gateway dan tujuan luar, lalu bandingkan."],
    catatan: ["Ping bukan tes bandwidth."],
    keywords: "wifi lambat putus putus internet lemot",
  }),
  p("website", "port", {
    title: "Website tertentu tidak terbuka",
    gejala: "Website lain normal, satu website gagal.",
    periksa: [
      { title: "Ejaan dan DNS", text: "Periksa penulisan alamat dan jawaban DNS.", cmd: "cmd-nslookup" },
      { title: "Koneksi TCP 443", text: "Apakah port HTTPS bisa dicapai?", cmd: "cmd-tnc" },
      { title: "Respons HTTP", text: "Apa status yang dikirim server?", cmd: "cmd-curl" },
    ],
    arti: ["Bedakan gangguan umum (banyak website) dengan gangguan satu layanan.", "HTTP 5xx berarti server menjawab tetapi gagal; lihat modul Respons API."],
    tindakan: [{ when: "Peringatan sertifikat", text: "Periksa tanggal dan jam perangkat, proxy, atau filter organisasi berdasarkan bukti; jangan melewati peringatan sertifikat." }],
    verifikasi: ["Buka ulang website setelah penyebab ditemukan."],
    catatan: ["Jangan memakai curl -k sebagai perbaikan umum."],
    keywords: "website tidak terbuka situs tertentu https sertifikat",
  }),
  p("port", "port", {
    title: "Aplikasi lokal di port 3000 tidak bisa dibuka",
    gejala: "http://localhost:3000 atau alamat perangkat dengan port 3000 tidak terbuka.",
    periksa: [
      { title: "Aplikasinya berjalan?", text: "Lihat terminal atau log aplikasi." },
      { title: "Listener dan PID", text: "Apakah ada proses yang mendengar di port 3000?", cmd: "cmd-listen3000" },
      { title: "Alamat bind", text: "127.0.0.1 hanya bisa diakses dari perangkat sendiri.", cmd: "cmd-netstat" },
    ],
    arti: ["Tidak ada listener: aplikasi belum berjalan atau memakai port lain.", "Listener di 127.0.0.1: perangkat lain tidak bisa mengaksesnya."],
    tindakan: [
      { when: "Perlu diakses perangkat lain", text: "Ubah konfigurasi aplikasi agar mendengar di alamat interface yang sesuai, lalu buat aturan firewall yang spesifik untuk port itu." },
      { when: "Port dipakai proses lain", text: "Kenali proses lewat PID di Task Manager sebelum menghentikannya." },
    ],
    verifikasi: ["Buka ulang alamat dan port yang sama."],
    catatan: ["Jangan mematikan seluruh firewall atau menghentikan proses tanpa mengenali pemiliknya."],
    keywords: "port 3000 localhost aplikasi lokal tidak bisa dibuka",
  }),
  p("printer", "koneksi", {
    title: "Komputer tidak bisa mengakses printer",
    gejala: "Dokumen tidak tercetak atau printer jaringan tidak ditemukan.",
    periksa: [
      { title: "IP printer dan subnet", text: "Pastikan printer berada di subnet yang sama, misalnya 192.168.1.x.", cmd: "cmd-ipconfig" },
      { title: "Koneksi", text: "Ping ke IP printer sebagai salah satu petunjuk.", cmd: "cmd-ping-gateway" },
      { title: "Antrean dan layanan", text: "Periksa antrean cetak dan layanan printer di Windows." },
    ],
    arti: ["Ping yang gagal bukan bukti tunggal printer mati."],
    tindakan: [
      { when: "IP printer berubah", text: "Gunakan DHCP reservation dan perbarui konfigurasi port printer bila perlu." },
      { when: "Curiga bentrok", text: "Ikuti panduan IP bentrok." },
    ],
    verifikasi: ["Cetak halaman uji."],
    catatan: ["Printer yang IP-nya berubah-ubah sering menjadi penyebab berulang."],
    keywords: "printer tidak bisa cetak jaringan",
  }),
];

export const NOTES: Note[] = [...COMMANDS, ...PROBLEMS];
export const noteById = (id: string) => NOTES.find((n) => n.id === id) ?? null;
export const titleOf = (n: Note) => (n.kind === "cmd" ? n.cmd : n.title);
export const shortOf = (n: Note) => (n.kind === "cmd" ? n.untuk : n.gejala);

/* ---------------------------------------------------------------- search */
export const normalise = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
const searchText = (n: Note) => normalise(n.kind === "cmd" ? `${n.cmd} ${n.keywords} ${n.untuk} ${n.kapan} ${FILTER_LABEL[n.filter]}` : `${n.title} ${n.keywords} ${n.gejala} ${FILTER_LABEL[n.filter]}`);
export function findNotes(query: string, list: Note[] = NOTES): Note[] {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  if (!words.length) return list;
  const q = normalise(query).trim();
  return list
    .filter((n) => words.every((w) => searchText(n).includes(w)))
    .map((n) => ({ n, score: (normalise(titleOf(n)) === q ? 10 : 0) + (normalise(titleOf(n)).includes(q) ? 4 : 0) + (normalise(n.keywords).includes(q) ? 2 : 0) }))
    .sort((a, b) => b.score - a.score)
    .map(({ n }) => n);
}

/* ---------------------------------------------------------------- other sections */
export const ORDER: [string, string, Filter][] = [
  ["Terhubung", "Wi-Fi atau kabel tersambung?", "wifi"],
  ["Punya alamat", "Ada IPv4, subnet, gateway?", "ip"],
  ["Bisa mencapai gateway", "Jalan keluar menjawab?", "koneksi"],
  ["Bisa mencapai tujuan", "Satu tujuan luar terjangkau?", "jalur"],
  ["Nama bisa diterjemahkan", "DNS menjawab?", "dns"],
  ["Layanan bisa diakses", "Port dan aplikasi menjawab?", "port"],
];

export const QUIZ: { q: string; options: string[]; answer: number; why: string }[] = [
  { q: "Apakah ping berhasil berarti website pasti normal?", options: ["Ya", "Tidak"], answer: 1, why: "Ping hanya menguji balasan ICMP; website memerlukan DNS, port 443, TLS, dan aplikasinya." },
  { q: "Apakah IP yang tidak membalas ping pasti kosong?", options: ["Ya", "Tidak"], answer: 1, why: "Banyak perangkat dan firewall menolak ICMP walaupun alamatnya dipakai." },
  { q: "Apakah flushdns menyelesaikan IP bentrok?", options: ["Ya", "Tidak"], answer: 1, why: "flushdns hanya menghapus cache nama; IP bentrok terjadi pada alamat perangkat." },
  { q: "Apakah TCP 443 berhasil berarti login aplikasi berhasil?", options: ["Ya", "Tidak"], answer: 1, why: "Koneksi TCP baru tahap awal; TLS, autentikasi, dan aplikasi masih bisa gagal." },
];

export const REPORT_TEMPLATE = `Gejala:
Waktu kejadian:
Perangkat terdampak:
Hasil pemeriksaan (sudah disamarkan):
Perubahan yang dilakukan:
Hasil akhir:`;

export const FINAL_NOTES = [
  "Latihan berfokus pada IPv4, tetapi IPv6 dapat tetap aktif dan memengaruhi hasil. Jangan menonaktifkan IPv6 sebagai langkah umum.",
  "Reset jaringan, Winsock reset, reboot router, atau penggantian DNS bukan resep untuk semua masalah.",
  "Bedakan restart perangkat pribadi dengan tindakan pada router bersama.",
  "Samarkan nama komputer, alamat, dan informasi jaringan organisasi sebelum membagikan hasil pemeriksaan.",
  "Setelah melakukan perubahan, verifikasi kembali gejala awal.",
];

/** Meaning of each line in the sample configuration. */
export const SAMPLE_CONFIG = `IPv4 Address    : 192.168.1.25
Subnet Mask     : 255.255.255.0
Default Gateway : 192.168.1.1
DHCP Enabled    : Yes
DNS Servers     : 192.168.1.1`;
export const CONFIG_TERMS: [string, string][] = [
  ["IP", "Alamat perangkat pada jaringan tersebut."],
  ["Subnet mask", "Membantu menentukan alamat mana yang termasuk jaringan lokal."],
  ["Gateway", "Jalan keluar menuju jaringan lain, biasanya router."],
  ["DNS", "Membantu mencari alamat berdasarkan nama."],
  ["DHCP", "Mekanisme mendapatkan konfigurasi secara otomatis."],
];

/** Short reading guides for the outputs met most often. `cmd` opens the matching note. */
export const READING: { id: string; title: string; cmd: string; points: [string, string][]; limit: string }[] = [
  {
    id: "ping",
    title: "Ping",
    cmd: "cmd-ping-gateway",
    points: [
      ["Reply", "Tujuan membalas pemeriksaan ICMP."],
      ["Time", "Waktu pergi-pulang, bukan kecepatan download."],
      ["Request timed out", "Balasan tidak diterima tepat waktu."],
      ["Destination host unreachable", "Perangkat atau router melaporkan tujuan tidak dapat dicapai."],
      ["Packet loss", "Sebagian pemeriksaan tidak mendapat balasan."],
    ],
    limit: "Ping gagal tidak otomatis berarti perangkat mati. Ping berhasil tidak membuktikan website atau port aplikasinya bekerja. Loopback berhasil juga tidak membuktikan kabel, Wi-Fi, atau router berfungsi.",
  },
  {
    id: "tracert",
    title: "Tracert dan pathping",
    cmd: "cmd-tracert",
    points: [
      ["Hop", "Satu langkah pada jejak pemeriksaan, biasanya satu router."],
      ["Tiga angka", "Tiga pengukuran pergi-pulang yang berbeda ke hop yang sama."],
      ["Tanda *", "Tidak ada balasan pemeriksaan dalam batas waktu."],
      ["Waktu antarhop", "Jangan dijumlahkan: setiap angka sudah dihitung dari perangkatmu."],
      ["Router membatasi balasan", "Router dapat membatasi balasan diagnostik sambil tetap meneruskan trafik."],
    ],
    limit: "Kehilangan respons pada satu hop saja belum cukup untuk menetapkan sumber gangguan.",
  },
  {
    id: "nslookup",
    title: "Nslookup",
    cmd: "cmd-nslookup",
    points: [
      ["Server/Address awal", "Resolver yang digunakan untuk pertanyaan ini."],
      ["Beberapa alamat", "Satu nama dapat dijawab dengan beberapa alamat, termasuk IPv6."],
      ["Non-authoritative answer", "Jawaban dari cache resolver; tidak otomatis berarti kesalahan."],
      ["NXDOMAIN dan timeout", "Dua kondisi berbeda: nama tidak ada, atau resolver tidak menjawab tepat waktu."],
    ],
    limit: "Hasil nslookup tidak selalu persis sama dengan browser yang memakai cache sendiri atau Secure DNS.",
  },
  {
    id: "tnc",
    title: "Test-NetConnection",
    cmd: "cmd-tnc",
    points: [
      ["TcpTestSucceeded : True", "Koneksi TCP ke port berhasil dibentuk."],
      ["TcpTestSucceeded : False", "Koneksi TCP tidak terbentuk; periksa DNS, rute, firewall, atau layanan tujuan."],
    ],
    limit: "True belum menjamin login, TLS, atau fungsi aplikasi berhasil.",
  },
  {
    id: "netstat",
    title: "Netstat",
    cmd: "cmd-netstat",
    points: [
      ["Local Address", "Alamat dan port lokal."],
      ["Foreign Address", "Alamat dan port lawan."],
      ["LISTENING", "Menunggu koneksi TCP."],
      ["ESTABLISHED", "Koneksi TCP terbentuk."],
      ["PID", "Identitas proses; kenali lewat Task Manager → Details."],
    ],
    limit: "Port yang LISTENING belum tentu dapat diakses perangkat lain; periksa alamat bind dan firewall.",
  },
  {
    id: "curl",
    title: "Curl",
    cmd: "cmd-curl",
    points: [
      ["HTTP 500", "Server memberikan respons HTTP, tetapi layanannya mengalami kegagalan."],
      ["Gagal sebelum ada status", "Kegagalan DNS, koneksi, dan TLS terjadi di tahap berbeda dengan pesan berbeda."],
      ["-I", "Memakai method HEAD; sebagian endpoint tidak mendukungnya."],
    ],
    limit: "Jangan memakai -k untuk melewati verifikasi TLS sebagai perbaikan umum.",
  },
];
