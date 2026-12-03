/**
 * Notes for "HTTP Method & Header: Cara Membaca Permintaan API". Semantics follow MDN's HTTP references
 * (methods and headers) and RFC 9110; examples use a fictional concert-ticket API on a documentation
 * domain (api.contoh.test) that is never contacted. Statuses link to the Respons API reference instead
 * of being explained again here.
 */

export type Filter = "method" | "format" | "auth" | "cache" | "kontrol" | "cors";

export const FILTERS: { id: Filter | "semua" | "favorit"; label: string }[] = [
  { id: "semua", label: "Semua" },
  { id: "method", label: "Method" },
  { id: "format", label: "Format Data" },
  { id: "auth", label: "Autentikasi & Sesi" },
  { id: "cache", label: "Cache" },
  { id: "kontrol", label: "Kontrol Respons" },
  { id: "cors", label: "CORS" },
  { id: "favorit", label: "Favorit" },
];

/** A status mentioned in a note: its code and what it would mean here. Links to the Respons API note. */
export type Outcome = [status: number, text: string];

export interface MethodNote {
  kind: "method";
  id: string;
  name: string;
  filter: "method";
  pengingat: string;
  contoh: string;
  arti: string;
  kapan: string;
  request: string;
  hasil: Outcome[];
  salah: string[];
  aman: boolean;
  idempoten: boolean;
  keywords: string;
}

export interface HeaderNote {
  kind: "header";
  id: string;
  name: string;
  filter: Exclude<Filter, "method">;
  arah: "Request" | "Response" | "Request dan response";
  arti: string;
  nilai: string;
  kejadian: string;
  salah: string[];
  pengingat: string;
  hasil?: Outcome[];
  note?: string;
  keywords: string;
}

export type Note = MethodNote | HeaderNote;

const HOST = "Host: api.contoh.test";
const m = (name: string, o: Omit<MethodNote, "kind" | "id" | "name" | "filter">): MethodNote => ({ kind: "method", id: `method-${name.toLowerCase()}`, name, filter: "method", ...o });
const h = (name: string, filter: HeaderNote["filter"], o: Omit<HeaderNote, "kind" | "id" | "name" | "filter">): HeaderNote => ({ kind: "header", id: `header-${name.toLowerCase()}`, name, filter, ...o });

export const METHODS: MethodNote[] = [
  m("GET", {
    pengingat: "Ambil informasi.",
    contoh: "Melihat daftar konser.",
    arti: "Meminta representasi resource. GET hanya untuk mengambil data, bukan mengubahnya.",
    kapan: "Melihat daftar konser, detail Konser Senja, atau riwayat pesanan.",
    request: `GET /api/konser/101 HTTP/1.1\n${HOST}\nAccept: application/json`,
    hasil: [[200, "data konser dikirim"], [304, "salinan cache masih berlaku"], [404, "konser tidak ditemukan"]],
    salah: ["GET tidak dipakai untuk mengurangi stok, membuat pembelian, atau mengubah status pesanan.", "Body pada GET tidak punya arti yang disepakati; banyak server mengabaikan atau menolaknya.", "Jangan meletakkan token atau password di URL."],
    aman: true,
    idempoten: true,
    keywords: "ambil lihat baca daftar detail read",
  }),
  m("POST", {
    pengingat: "Kirim untuk diproses sesuai layanan.",
    contoh: "Membuat pesanan.",
    arti: "Mengirim data untuk diproses oleh endpoint. Arti pemrosesannya ditentukan layanan.",
    kapan: "Membuat pesanan, mengirim formulir, atau memeriksa kode kupon.",
    request: `POST /api/pesanan HTTP/1.1\n${HOST}\nContent-Type: application/json\n\n{\n  "konser_id": 101,\n  "jumlah": 2\n}`,
    hasil: [[201, "pesanan dibuat"], [200, "hasil proses dikirim, misalnya cek kupon"], [202, "diterima untuk diproses"], [400, "body tidak valid"], [409, "konflik, misalnya kursi sudah diambil"]],
    salah: ["POST tidak selalu berarti membuat data; cek kupon pun bisa memakai POST.", "Mengulang POST yang sama bisa membuat pesanan ganda. Gunakan mekanisme pencegahan duplikasi yang disediakan API.", "Status hasilnya tidak selalu 201."],
    aman: false,
    idempoten: false,
    keywords: "kirim buat pesanan baru formulir create submit",
  }),
  m("PUT", {
    pengingat: "Buat atau ganti representasi pada alamat tujuan.",
    contoh: "Mengganti seluruh data profil yang dapat ditulis.",
    arti: "Membuat atau mengganti representasi resource pada alamat tujuan dengan isi body, sesuai kontrak.",
    kapan: "Mengganti seluruh data profil latihan yang hanya punya dua field yang dapat ditulis: nama dan telepon.",
    request: `PUT /api/profil/saya HTTP/1.1\n${HOST}\nContent-Type: application/json\n\n{\n  "nama": "Andi",\n  "telepon": "081234567890"\n}`,
    hasil: [[200, "diganti, representasi baru dikirim"], [204, "diganti tanpa body"], [201, "resource baru dibuat di alamat itu"]],
    salah: ["Jangan menganggap field yang tidak dikirim pasti dipertahankan.", "Pembeda PUT dan PATCH bukan jumlah field, melainkan mengganti dibanding menerapkan perubahan.", "Mengirim PUT yang sama dua kali menghasilkan keadaan yang sama."],
    aman: false,
    idempoten: true,
    keywords: "ganti ubah profil replace update seluruh",
  }),
  m("PATCH", {
    pengingat: "Ubah sebagian sesuai format patch yang disepakati.",
    contoh: "Mengubah nomor telepon.",
    arti: "Menerapkan perubahan sebagian pada resource. Isi body adalah instruksi perubahan dalam format patch yang disepakati.",
    kapan: "Mengubah nomor telepon profil. Endpoint contoh menyepakati JSON Merge Patch.",
    request: `PATCH /api/profil/saya HTTP/1.1\n${HOST}\nContent-Type: application/merge-patch+json\n\n{\n  "telepon": "089876543210"\n}`,
    hasil: [[200, "perubahan diterapkan, representasi dikirim"], [204, "perubahan diterapkan tanpa body"], [415, "format patch tidak didukung"], [422, "perubahan tidak dapat diterapkan"]],
    salah: ["JSON biasa bukan satu-satunya format PATCH; ada JSON Merge Patch dan JSON Patch.", "Arti null bergantung format: pada JSON Merge Patch, null berarti menghapus field.", "PATCH tidak dijamin idempoten oleh methodnya."],
    aman: false,
    idempoten: false,
    keywords: "ubah sebagian edit telepon partial update merge",
  }),
  m("DELETE", {
    pengingat: "Minta penghapusan resource sesuai kontrak.",
    contoh: "Menghapus alamat tersimpan.",
    arti: "Meminta server menghapus resource pada alamat tujuan, sesuai aturan layanan.",
    kapan: "Menghapus alamat pengiriman tersimpan nomor 15.",
    request: `DELETE /api/alamat/15 HTTP/1.1\n${HOST}`,
    hasil: [[204, "dihapus tanpa body"], [200, "dihapus, ada keterangan di body"], [202, "penghapusan dijadwalkan"], [404, "alamat sudah tidak ada"]],
    salah: ["DELETE tidak otomatis berarti semua salinan (backup, arsip, log) dihapus permanen.", "Menghapus alamat yang sama dua kali tidak menghapus dua alamat; respons kedua dapat berbeda, misalnya 404."],
    aman: false,
    idempoten: true,
    keywords: "hapus buang remove alamat",
  }),
  m("HEAD", {
    pengingat: "Ambil header seperti GET, tanpa body respons.",
    contoh: "Memeriksa metadata file.",
    arti: "Sama seperti GET, tetapi server hanya mengirim status dan header, tanpa body.",
    kapan: "Memeriksa ukuran atau versi file e-tiket (Content-Length, ETag) tanpa mengunduhnya.",
    request: `HEAD /api/tiket/TKT-001.pdf HTTP/1.1\n${HOST}`,
    hasil: [[200, "header file dikirim tanpa isi file"], [404, "file tidak ditemukan"]],
    salah: ["Header respons HEAD sebaiknya sama dengan GET untuk resource yang sama; hanya body yang tidak ada."],
    aman: true,
    idempoten: true,
    keywords: "metadata header saja ukuran file cek",
  }),
  m("OPTIONS", {
    pengingat: "Tanyakan opsi komunikasi yang didukung.",
    contoh: "Dipakai juga dalam preflight CORS tertentu.",
    arti: "Meminta informasi opsi komunikasi yang didukung target, misalnya method yang boleh dipakai.",
    kapan: "Browser mengirimnya otomatis sebagai preflight sebelum request lintas origin tertentu.",
    request: `OPTIONS /api/pesanan HTTP/1.1\n${HOST}\nOrigin: https://tiket.contoh.test\nAccess-Control-Request-Method: POST\nAccess-Control-Request-Headers: content-type`,
    hasil: [[204, "opsi dijawab lewat header, tanpa body"], [200, "opsi dijawab"]],
    salah: ["Tidak semua request lintas origin memerlukan preflight.", "Kode frontend biasanya tidak mengirim preflight sendiri; browser yang melakukannya."],
    aman: true,
    idempoten: true,
    keywords: "preflight cors opsi didukung",
  }),
];

export const HEADERS: HeaderNote[] = [
  h("Content-Type", "format", {
    arah: "Request dan response",
    arti: "Memberi tahu format body yang sedang dikirim.",
    nilai: "Content-Type: application/json",
    kejadian: "Frontend mengirim pesanan dalam JSON; backend menjawab dalam JSON juga.",
    salah: ["Body berupa JSON, tetapi format yang diberitahukan tidak sesuai.", "Mengatur multipart/form-data secara manual saat memakai FormData: boundary yang dibutuhkan jadi hilang. Biarkan browser yang menambahkannya."],
    pengingat: "Jelaskan isi kirimanmu.",
    hasil: [[415, "format body tidak didukung"]],
    keywords: "format json body tipe isi media",
  }),
  h("Accept", "format", {
    arah: "Request",
    arti: "Menyatakan jenis respons yang dapat diterima klien.",
    nilai: "Accept: application/json",
    kejadian: "Aplikasi meminta detail Konser Senja dalam JSON.",
    salah: ["Accept adalah preferensi atau kemampuan klien, bukan jaminan server mengembalikan format itu.", "Tertukar dengan Content-Type. Content-Type: yang dikirim. Accept: yang ingin diterima."],
    pengingat: "Yang ingin diterima.",
    keywords: "format json terima respons diharapkan",
  }),
  h("Authorization", "auth", {
    arah: "Request",
    arti: "Membawa kredensial sesuai skema autentikasi, misalnya Bearer.",
    nilai: "Authorization: Bearer <access_token>",
    kejadian: "Andi membuka riwayat pesanannya setelah login.",
    salah: ["Menempelkan token sungguhan ke tiket bug, log, atau demo.", "Meletakkan token di URL.", "Header tidak terenkripsi tanpa perlindungan transport seperti HTTPS."],
    pengingat: "Bukti identitas; jaga kerahasiaannya.",
    hasil: [[401, "kredensial tidak ada atau tidak valid"], [403, "identitas diterima, tetapi izin tidak cukup"]],
    note: "<access_token> diganti token latihan yang valid. Demo ini tidak meminta dan tidak menyimpan token apa pun. Lihat juga materi keamanan terkait.",
    keywords: "token login bearer kredensial autentikasi masuk",
  }),
  h("Cookie", "auth", {
    arah: "Request",
    arti: "Membawa cookie yang disimpan browser untuk situs itu, sesuai aturan cookie.",
    nilai: "Cookie: tema=gelap; sesi=<id-sesi>",
    kejadian: "Browser mengirim cookie saat Andi membuka halaman pesanan.",
    salah: ["Tidak semua cookie adalah token login; ada cookie preferensi seperti tema.", "Cookie berflag HttpOnly tidak bisa dibaca JavaScript.", "Tertukar dengan Set-Cookie."],
    pengingat: "Yang dikirim browser.",
    keywords: "cookie sesi login browser",
  }),
  h("Set-Cookie", "auth", {
    arah: "Response",
    arti: "Meminta browser menyimpan atau memperbarui cookie, dengan aturan yang menyertainya.",
    nilai: "Set-Cookie: sesi=<id-sesi>; HttpOnly; Secure; SameSite=Lax; Path=/",
    kejadian: "Setelah Andi login, server meminta browser menyimpan cookie sesi.",
    salah: ["Set-Cookie dikirim server; Cookie dikirim browser.", "Browser dapat menolak cookie yang tidak memenuhi aturan, misalnya Secure tanpa HTTPS."],
    pengingat: "Yang diminta server untuk disimpan.",
    keywords: "cookie sesi simpan login server",
  }),
  h("Cache-Control", "cache", {
    arah: "Request dan response",
    arti: "Memberikan aturan penyimpanan dan pemakaian ulang cache.",
    nilai: "Cache-Control: public, max-age=3600",
    kejadian: "Poster Konser Senja boleh disimpan cache selama satu jam. Halaman pembayaran pribadi memakai no-store.",
    salah: ["no-cache bukan “jangan simpan”: salinan boleh disimpan, tetapi harus divalidasi dulu sebelum dipakai ulang.", "no-store: cache diminta tidak menyimpan request/response yang tercakup.", "Data pembayaran pribadi bukan contoh cache publik."],
    pengingat: "Aturan menyimpan dan memakai ulang.",
    keywords: "cache simpan no-cache no-store max-age",
  }),
  h("ETag", "cache", {
    arah: "Response",
    arti: "Validator versi representasi. Berubah ketika representasinya berubah.",
    nilai: 'ETag: "poster-v3"',
    kejadian: "Server mengirim ETag bersama poster Konser Senja.",
    salah: ["Format nilainya ditentukan server; bukan wajib checksum.", "Tanda kutip termasuk bagian nilai."],
    pengingat: "Label versi.",
    keywords: "versi cache validator etag",
  }),
  h("If-None-Match", "cache", {
    arah: "Request",
    arti: "Mengirim validator. Jika representasi belum berubah, server dapat menjawab 304 tanpa body.",
    nilai: 'If-None-Match: "poster-v3"',
    kejadian: "Browser memeriksa apakah poster masih versi yang sama sebelum mengunduh ulang.",
    salah: ["Respons 304 tidak membawa body; klien memakai salinan yang disimpan."],
    pengingat: "Masih versi ini?",
    hasil: [[304, "belum berubah, pakai salinan"], [200, "sudah berubah, versi baru dikirim"]],
    keywords: "cache validasi etag versi kondisi",
  }),
  h("Retry-After", "kontrol", {
    arah: "Response",
    arti: "Menunjukkan kapan atau berapa lama perlu menunggu sebelum mencoba kembali.",
    nilai: "Retry-After: 30",
    kejadian: "Andi terlalu sering menekan “Cek ketersediaan”; server menjawab 429 dan meminta menunggu 30 detik.",
    salah: ["Mencoba ulang terus-menerus tanpa jeda.", "Nilainya bisa berupa jumlah detik atau tanggal HTTP."],
    pengingat: "Tunggu sebelum mencoba lagi.",
    hasil: [[429, "terlalu banyak permintaan"], [503, "layanan sementara tidak tersedia"]],
    keywords: "mencoba kembali tunggu retry ulang batas",
  }),
  h("Location", "kontrol", {
    arah: "Response",
    arti: "Menunjukkan lokasi yang berkaitan dengan respons, misalnya resource baru atau tujuan pengalihan.",
    nilai: "Location: /api/pesanan/TKT-001",
    kejadian: "Setelah pesanan dibuat, server menunjuk alamat pesanan baru.",
    salah: ["Pada 201 menunjuk resource baru; pada 3xx menunjuk tujuan pengalihan. Artinya bergantung status."],
    pengingat: "Ke mana selanjutnya.",
    hasil: [[201, "alamat resource baru"], [301, "tujuan pindah permanen"], [302, "tujuan pengalihan sementara"]],
    keywords: "lokasi alamat baru redirect pengalihan",
  }),
  h("Allow", "kontrol", {
    arah: "Response",
    arti: "Menyatakan method yang didukung resource.",
    nilai: "Allow: GET, HEAD",
    kejadian: "Frontend mengirim POST ke /api/konser/101 dan menerima 405 dengan Allow: GET, HEAD.",
    salah: ["Mengulang method yang sama tanpa membaca Allow."],
    pengingat: "Method yang diterima.",
    hasil: [[405, "method tidak didukung endpoint"]],
    keywords: "method didukung diizinkan 405",
  }),
  h("Origin", "cors", {
    arah: "Request",
    arti: "Asal (skema, host, port) yang memulai request, dalam konteks browser.",
    nilai: "Origin: https://tiket.contoh.test",
    kejadian: "Website tiket di tiket.contoh.test memanggil API di api.contoh.test, origin yang berbeda.",
    salah: ["Origin diisi browser; JavaScript tidak dapat mengaturnya bebas.", "Origin bukan bukti identitas pengguna."],
    pengingat: "Dari mana request dimulai.",
    keywords: "cors asal lintas origin domain",
  }),
  h("Access-Control-Allow-Origin", "cors", {
    arah: "Response",
    arti: "Menyatakan origin mana yang boleh membaca respons melalui mekanisme CORS di browser.",
    nilai: "Access-Control-Allow-Origin: https://tiket.contoh.test",
    kejadian: "API mengizinkan website tiket membaca respons dari origin lain.",
    salah: ["CORS adalah mekanisme browser, bukan pengganti autentikasi dan otorisasi.", "Request tetap bisa sampai ke server walau browser memblokir pembacaan respons.", "Jangan menonaktifkan keamanan browser; atur kebijakannya di server."],
    pengingat: "Siapa yang boleh membaca.",
    keywords: "cors izin origin diblokir browser",
  }),
];

export const NOTES: Note[] = [...METHODS, ...HEADERS];
export const noteById = (id: string) => NOTES.find((n) => n.id === id) ?? null;
export const FILTER_LABEL: Record<Filter, string> = { method: "Method", format: "Format Data", auth: "Autentikasi & Sesi", cache: "Cache", kontrol: "Kontrol Respons", cors: "CORS" };

/* ---------------------------------------------------------------- search */
export const normalise = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
export const searchText = (n: Note) => normalise(`${n.name} ${n.keywords} ${n.arti} ${n.pengingat} ${FILTER_LABEL[n.filter]} ${n.kind === "method" ? n.kapan : `${n.nilai} ${n.kejadian}`}`);

/** Notes matching every word; an exact name comes first. */
export function findNotes(query: string, list: Note[] = NOTES): Note[] {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  if (!words.length) return list;
  const q = normalise(query).trim();
  return list
    .filter((n) => words.every((w) => searchText(n).includes(w)))
    .map((n) => ({ n, score: (normalise(n.name) === q ? 10 : 0) + (normalise(n.name).includes(q) ? 4 : 0) }))
    .sort((a, b) => b.score - a.score)
    .map(({ n }) => n);
}

/* ---------------------------------------------------------------- the other sections */
export const ANALOGY: [string, string][] = [
  ["Method", "jenis layanan yang diminta"],
  ["Endpoint", "loket atau layanan tujuan"],
  ["Header", "keterangan tambahan pada formulir"],
  ["Body", "rincian data yang disampaikan"],
];

/** The annotated request: each line belongs to one part. */
export const ANATOMY: { part: string; label: string; text: string; note: string }[] = [
  { part: "method", label: "Method", text: "POST", note: "Meminta pembuatan pesanan pada endpoint ini." },
  { part: "endpoint", label: "Endpoint", text: "/api/pesanan", note: "Alamat layanan yang dituju." },
  { part: "version", label: "Versi", text: "HTTP/1.1", note: "Representasi teks HTTP/1.1 untuk belajar. Versi HTTP lain tidak selalu ditampilkan dalam bentuk yang sama." },
  { part: "host", label: "Host", text: "Host: api.contoh.test", note: "Nama host tujuan pada contoh HTTP/1.1." },
  { part: "content-type", label: "Content-Type", text: "Content-Type: application/json", note: "Format body yang dikirim." },
  { part: "accept", label: "Accept", text: "Accept: application/json", note: "Format respons yang diharapkan klien." },
  { part: "body", label: "Body", text: '{\n  "konser_id": 101,\n  "jumlah": 2\n}', note: "Bagian setelah baris kosong: data yang dikirim." },
];

export const PROFILE_BEFORE = '{\n  "nama": "Andi",\n  "telepon": "081234567890"\n}';
export const PATCH_AFTER = '{\n  "nama": "Andi",\n  "telepon": "089876543210"\n}';

export const SAFETY: { method: string; aman: boolean; idem: boolean }[] = [
  { method: "GET", aman: true, idem: true },
  { method: "HEAD", aman: true, idem: true },
  { method: "OPTIONS", aman: true, idem: true },
  { method: "PUT", aman: false, idem: true },
  { method: "DELETE", aman: false, idem: true },
  { method: "POST", aman: false, idem: false },
  { method: "PATCH", aman: false, idem: false },
];

export const CASES: { title: string; status: number | null; text: string }[] = [
  { title: "POST ke endpoint yang hanya mendukung GET", status: 405, text: "Dapat menerima 405. Baca header Allow untuk method yang didukung." },
  { title: "Format body tidak didukung", status: 415, text: "Dapat menerima 415. Periksa Content-Type dan isi body." },
  { title: "JSON rusak", status: 400, text: "Dapat menerima 400. Periksa koma, tanda kutip, dan kurung." },
  { title: "Kredensial tidak ada atau tidak valid", status: 401, text: "Dapat menerima 401. Periksa header Authorization atau sesi." },
  { title: "Izin tidak mencukupi", status: 403, text: "Dapat menerima 403. Login ulang tidak otomatis menambah izin." },
  { title: "Respons kosong 204", status: 204, text: "Jangan memaksakan parsing JSON pada body kosong." },
  { title: "CORS diblokir browser", status: null, text: "Tidak otomatis berarti backend mengirim 500. Browser menahan pembacaan respons; periksa header CORS di server." },
];

export const QUIZ: { q: string; options: string[]; answer: number; why: string }[] = [
  { q: "Method untuk melihat daftar konser?", options: ["GET", "POST", "DELETE"], answer: 0, why: "Melihat daftar hanya mengambil informasi tanpa mengubah keadaan resource." },
  { q: "Header yang menjelaskan bahwa body yang dikirim berformat JSON?", options: ["Accept", "Content-Type", "Location"], answer: 1, why: "Content-Type menjelaskan format isi yang dikirim; Accept menyatakan format yang ingin diterima." },
  { q: "Server meminta browser menyimpan cookie sesi. Header apa yang dipakai server?", options: ["Cookie", "Set-Cookie", "Authorization"], answer: 1, why: "Set-Cookie dikirim server dalam response; Cookie dikirim browser dalam request." },
  { q: "Salinan boleh disimpan, tetapi harus divalidasi dulu sebelum dipakai ulang. Direktif apa?", options: ["no-store", "no-cache", "max-age=3600"], answer: 1, why: "no-cache mewajibkan validasi sebelum pemakaian ulang; no-store meminta cache tidak menyimpan sama sekali." },
  { q: "Bolehkah status pesanan diubah lewat GET?", options: ["Boleh, kalau cepat", "Tidak", "Boleh jika ada body"], answer: 1, why: "GET adalah method aman: tidak dimaksudkan untuk mengubah keadaan resource." },
];

export const ACCURACY = [
  "Nama field header HTTP tidak peka huruf besar-kecil; nilai header mempunyai aturan masing-masing.",
  "Tidak semua header dapat diatur bebas oleh JavaScript di browser, misalnya Origin dan Cookie.",
  "Jangan mengatur Content-Type multipart/form-data secara manual saat memakai FormData; browser perlu menambahkan boundary.",
  "Header tidak otomatis terenkripsi tanpa perlindungan transport seperti HTTPS.",
  "Jangan meletakkan password atau token rahasia di URL.",
  "Contoh di sini adalah kontrak latihan; pemetaan status akhir mengikuti kontrak setiap endpoint.",
  "Autentikasi sengaja tidak ditampilkan di semua potongan agar fokus pada method. Endpoint pribadi tetap memerlukan autentikasi dan otorisasi.",
];

export const REMINDERS: [string, string][] = [
  ["Method", "mau melakukan apa?"],
  ["Endpoint", "layanan mana yang dituju?"],
  ["Header", "informasi tambahan apa yang diperlukan?"],
  ["Body", "data apa yang dikirim?"],
  ["Status", "bagaimana hasil permintaannya?"],
];
