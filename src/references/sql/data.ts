/**
 * Notes for "SQL untuk Backend" — PostgreSQL syntax, one concert-ticket dataset.
 *
 * There is no SQL engine here. Each example carries a small hand-written JavaScript function that
 * performs the same work on the seed data, so every result table is computed from the same rows
 * and stays consistent. The page labels these results "Simulasi query".
 */

export type Val = string | number | null;
export type Row = Record<string, Val>;
export type TableName = "pengguna" | "konser" | "pesanan";
export type Db = Record<TableName, Row[]>;
export interface Result {
  columns: string[];
  rows: Val[][];
}

export const TABLE_COLUMNS: Record<TableName, string[]> = {
  pengguna: ["id", "nama", "email"],
  konser: ["id", "nama", "kota", "harga"],
  pesanan: ["id", "pengguna_id", "konser_id", "jumlah", "harga_satuan", "status"],
};

export const SEED: Db = {
  pengguna: [
    { id: 1, nama: "Andi", email: "andi@example.com" },
    { id: 2, nama: "Budi", email: "budi@example.com" },
    { id: 3, nama: "Citra", email: null },
  ],
  konser: [
    { id: 101, nama: "Konser Senja", kota: "Jakarta", harga: 350000 },
    { id: 102, nama: "Konser Pagi", kota: "Bandung", harga: 250000 },
  ],
  pesanan: [
    { id: 1001, pengguna_id: 1, konser_id: 101, jumlah: 2, harga_satuan: 350000, status: "dibayar" },
    { id: 1002, pengguna_id: 2, konser_id: 101, jumlah: 1, harga_satuan: 350000, status: "menunggu_pembayaran" },
    { id: 1003, pengguna_id: 1, konser_id: 102, jumlah: 1, harga_satuan: 250000, status: "dibayar" },
  ],
};
export const seed = (): Db => JSON.parse(JSON.stringify(SEED));

/* ---------------------------------------------------------------- tiny helpers for the simulations */
const n = (v: Val) => Number(v);
const pick = (rows: Row[], cols: string[], as: string[] = cols): Result => ({ columns: as, rows: rows.map((r) => cols.map((c) => r[c] ?? null)) });
const byId = (a: Row, b: Row) => n(a.id) - n(b.id);
const user = (db: Db, id: Val) => db.pengguna.find((u) => u.id === id)!;
const concert = (db: Db, id: Val) => db.konser.find((k) => k.id === id)!;
const total = (p: Row) => n(p.jumlah) * n(p.harga_satuan);
const table = (db: Db, t: TableName): Result => pick([...db[t]].sort(byId), TABLE_COLUMNS[t]);
export const tableOf = table;

/** Result of a write: the new data, PostgreSQL's command tag, and RETURNING rows if any. */
export interface WriteOutcome {
  db: Db;
  tag: string;
  returning?: Result;
}

export function insertOrder(db: Db): WriteOutcome {
  if (db.pesanan.some((p) => p.id === 1004)) return { db, tag: 'ERROR: duplicate key value violates unique constraint "pesanan_pkey"' };
  const next = JSON.parse(JSON.stringify(db)) as Db;
  next.pesanan.push({ id: 1004, pengguna_id: 2, konser_id: 102, jumlah: 1, harga_satuan: 250000, status: "menunggu_pembayaran" });
  return { db: next, tag: "INSERT 0 1", returning: { columns: ["id", "status"], rows: [[1004, "menunggu_pembayaran"]] } };
}
export function cancelOrder(db: Db, id = 1002): { db: Db; tag: string; changed: Row[] } {
  const next = JSON.parse(JSON.stringify(db)) as Db;
  const changed = next.pesanan.filter((p) => p.id === id && p.status === "menunggu_pembayaran");
  for (const p of changed) p.status = "dibatalkan";
  return { db: next, tag: `UPDATE ${changed.length}`, changed };
}
export function deleteOrder(db: Db): WriteOutcome {
  const next = JSON.parse(JSON.stringify(db)) as Db;
  const gone = next.pesanan.filter((p) => p.id === 1004 && p.status === "menunggu_pembayaran");
  next.pesanan = next.pesanan.filter((p) => !gone.includes(p));
  return { db: next, tag: `DELETE ${gone.length}`, returning: { columns: ["id"], rows: gone.map((p) => [p.id]) } };
}

/* ---------------------------------------------------------------- note types */
export type Category = "dasar" | "baca" | "filter" | "join" | "ringkasan" | "tulis" | "transaksi" | "backend" | "error" | "performa";
export const CATEGORY_LABEL: Record<Category, string> = {
  dasar: "Dasar database",
  baca: "Membaca data",
  filter: "Filter & urutan",
  join: "Relasi & JOIN",
  ringkasan: "Ringkasan data",
  tulis: "Menulis data",
  transaksi: "Transaksi",
  backend: "SQL dari backend",
  error: "Error & troubleshooting",
  performa: "Performa dasar",
};
export const FILTERS: { id: Category | "semua" | "favorit"; label: string }[] = [
  { id: "semua", label: "Semua" },
  ...(Object.keys(CATEGORY_LABEL) as Category[]).map((id) => ({ id, label: CATEGORY_LABEL[id] })),
  { id: "favorit", label: "Favorit" },
];

export type Label = "baca" | "ubah" | "struktur" | "transaksi" | "postgres";
export const LABEL_TEXT: Record<Label, string> = { baca: "Membaca data", ubah: "Mengubah data", struktur: "Mengubah struktur", transaksi: "Transaksi", postgres: "PostgreSQL" };

export interface Step {
  sql: string;
  /** Explains this step in one line. */
  note?: string;
}

export type Sim =
  /** A query that reads: compute the result from data. */
  | { kind: "read"; run: (db: Db) => Result; param?: string }
  /** A change: before/after of one table. `prepare` sets up a prerequisite from the seed. */
  | { kind: "write"; table: TableName; prepare?: (db: Db) => Db; prepareNote?: string; run: (db: Db) => WriteOutcome }
  /** Several statements in order; BEGIN keeps a snapshot that ROLLBACK restores. */
  | { kind: "steps"; steps: (Step & { run?: (db: Db) => { db?: Db; tag?: string; result?: Result } })[] }
  /** What PostgreSQL or a driver prints, written out as an illustration. */
  | { kind: "message"; text: string; title?: string };

export interface Note {
  id: string;
  title: string;
  /** Short keyword for the list badge, e.g. SELECT, JOIN, 23505. */
  keyword: string;
  category: Category;
  labels: Label[];
  untuk: string;
  kapan: string;
  sql: string;
  lang?: "sql" | "js";
  /** Fragments of `sql` with their meaning; clicking one highlights it in the query. */
  parts: [string, string][];
  sim?: Sim;
  /** A second query to compare against, with what it shows. */
  compare?: { label: string; sql: string; run: (db: Db) => Result; note: string };
  hasil: string;
  /** For changes: which rows are targeted and what happens. */
  sasaran?: string;
  dampak?: string;
  /** For errors: first things to check. */
  cek?: string[];
  salah: string[];
  pengingat: string;
  keywords: string;
  related?: "database-index" | "respons-api" | "api";
}

/* ---------------------------------------------------------------- the notes */
const ORDER_JOIN_1001 = `SELECT
    p.id AS pesanan_id,
    u.nama AS pembeli,
    k.nama AS konser,
    p.jumlah,
    p.jumlah * p.harga_satuan AS total
FROM pesanan AS p
JOIN pengguna AS u
    ON u.id = p.pengguna_id
JOIN konser AS k
    ON k.id = p.konser_id
WHERE p.id = 1001;`;

const TOTAL_PER_USER = `SELECT
    u.id,
    u.nama,
    SUM(p.jumlah * p.harga_satuan) AS total_dibayar
FROM pengguna AS u
JOIN pesanan AS p
    ON p.pengguna_id = u.id
WHERE p.status = 'dibayar'
GROUP BY u.id, u.nama;`;

const INSERT_1004 = `INSERT INTO pesanan (
    id, pengguna_id, konser_id,
    jumlah, harga_satuan, status
)
VALUES (
    1004, 2, 102,
    1, 250000, 'menunggu_pembayaran'
)
RETURNING id, status;`;

const UPDATE_1002 = `UPDATE pesanan
SET status = 'dibatalkan'
WHERE id = 1002
  AND status = 'menunggu_pembayaran'
RETURNING id, status;`;

const statusOf = (db: Db, id: number): Result => pick(db.pesanan.filter((p) => p.id === id), ["id", "status"]);

const usersLeftOrders = (db: Db) => {
  const out: Val[][] = [];
  for (const u of [...db.pengguna].sort(byId)) {
    const mine = db.pesanan.filter((p) => p.pengguna_id === u.id).sort(byId);
    if (!mine.length) out.push([u.id, u.nama, null]);
    for (const p of mine) out.push([u.id, u.nama, p.id]);
  }
  return out;
};

export const NOTES: Note[] = [
  /* ------------------------------------------------ dasar */
  {
    id: "dasar-tabel",
    title: "Tabel, baris, dan kolom",
    keyword: "TABEL",
    category: "dasar",
    labels: ["baca"],
    untuk: "Tabel menyimpan kelompok catatan dengan struktur yang sama. Setiap baris adalah satu catatan, dan setiap kolom adalah satu bagian informasinya.",
    kapan: "Saat pertama kali melihat isi tabel dan memahami bentuk datanya.",
    sql: "SELECT *\nFROM pengguna;",
    parts: [
      ["SELECT *", "Ambil semua kolom. Cocok untuk eksplorasi, bukan untuk kode aplikasi."],
      ["FROM pengguna", "Tabel sumber: pengguna."],
    ],
    sim: { kind: "read", run: (db) => table(db, "pengguna") },
    hasil: "Tiga baris: Andi, Budi, dan Citra. Setiap baris memiliki kolom id, nama, dan email.",
    salah: ["Menganggap urutan baris tetap tanpa ORDER BY.", "Menganggap analogi arsip menjelaskan semua perilaku database; analogi hanya penyederhanaan."],
    pengingat: "Tabel = kumpulan baris, setiap baris dibaca lewat kolomnya.",
    keywords: "tabel baris kolom row column dasar database arsip",
  },
  {
    id: "dasar-primary-key",
    title: "Primary key",
    keyword: "PK",
    category: "dasar",
    labels: ["struktur"],
    untuk: "Primary key adalah kolom yang nilainya unik dan tidak boleh kosong, sehingga setiap baris bisa ditunjuk dengan pasti.",
    kapan: "Saat merancang tabel, dan saat mencari satu baris tertentu (misalnya pesanan 1001).",
    sql: `CREATE TABLE konser (
    id    integer PRIMARY KEY,
    nama  text NOT NULL,
    kota  text NOT NULL,
    harga integer NOT NULL CHECK (harga >= 0)
);`,
    parts: [
      ["id    integer PRIMARY KEY", "Kolom id menjadi primary key: unik dan wajib terisi."],
      ["CREATE TABLE konser", "Membuat tabel baru. Ini mengubah struktur, jalankan hanya di lingkungan latihan."],
    ],
    hasil: "Tabel konser dibuat. Menyisipkan dua baris dengan id yang sama akan ditolak dengan error duplicate key.",
    dampak: "Membuat tabel baru di schema yang aktif.",
    salah: ["Membuat ID baru dengan MAX(id) + 1: dua request bersamaan bisa mendapat angka yang sama.", "Mengubah nilai primary key yang sudah dirujuk tabel lain."],
    pengingat: "Primary key menunjuk tepat satu baris.",
    keywords: "primary key pk kunci utama unik id",
  },
  {
    id: "dasar-foreign-key",
    title: "Foreign key",
    keyword: "FK",
    category: "dasar",
    labels: ["struktur"],
    untuk: "Foreign key menghubungkan baris ke baris di tabel lain. Pesanan menyimpan pengguna_id yang harus ada di tabel pengguna.",
    kapan: "Saat dua tabel saling berhubungan, misalnya pesanan milik seorang pengguna untuk satu konser.",
    sql: `CREATE TABLE pesanan (
    id           integer PRIMARY KEY,
    pengguna_id  integer NOT NULL REFERENCES pengguna (id),
    konser_id    integer NOT NULL REFERENCES konser (id),
    jumlah       integer NOT NULL CHECK (jumlah > 0),
    harga_satuan integer NOT NULL CHECK (harga_satuan >= 0),
    status       text NOT NULL
        CHECK (status IN ('menunggu_pembayaran', 'dibayar', 'dibatalkan'))
);`,
    parts: [
      ["REFERENCES pengguna (id)", "pengguna_id harus berisi id yang ada di tabel pengguna."],
      ["REFERENCES konser (id)", "konser_id harus berisi id yang ada di tabel konser."],
      ["harga_satuan integer", "Harga saat pesanan dibuat. Harga konser boleh berubah tanpa mengubah pesanan lama."],
    ],
    hasil: "Pesanan dengan pengguna_id 9 akan ditolak karena pengguna 9 tidak ada.",
    dampak: "Membuat tabel baru di schema yang aktif.",
    salah: ["Menyimpan nama pengguna di pesanan alih-alih id-nya, sehingga data mudah tidak sinkron.", "Menghapus pengguna yang masih punya pesanan lalu bingung saat ditolak."],
    pengingat: "Foreign key menjaga agar hubungan antartabel tetap benar.",
    keywords: "foreign key fk relasi references hubungan",
  },
  {
    id: "dasar-null",
    title: "NULL: nilai belum diketahui",
    keyword: "NULL",
    category: "dasar",
    labels: ["baca"],
    untuk: "NULL berarti nilai tidak ada atau belum diketahui. NULL bukan teks kosong dan bukan angka nol.",
    kapan: "Saat kolom opsional, seperti email Citra, belum diisi.",
    sql: "SELECT id, nama, email\nFROM pengguna;",
    parts: [["email", "Kolom opsional. Pada Citra nilainya NULL."]],
    sim: { kind: "read", run: (db) => table(db, "pengguna") },
    hasil: "Email Citra tampil sebagai NULL.",
    salah: ["Membandingkan dengan = NULL. Gunakan IS NULL.", "Menganggap NULL sama dengan ''."],
    pengingat: "NULL artinya tidak diketahui, bukan kosong atau nol.",
    keywords: "null kosong data kosong email opsional",
  },
  {
    id: "dasar-constraint",
    title: "NOT NULL dan CHECK",
    keyword: "CHECK",
    category: "dasar",
    labels: ["struktur"],
    untuk: "Constraint adalah aturan kolom yang dijaga database. NOT NULL mewajibkan nilai, CHECK membatasi nilai yang boleh disimpan.",
    kapan: "Saat aturan data harus berlaku untuk semua aplikasi yang menulis ke tabel, bukan hanya di satu endpoint.",
    sql: `jumlah integer NOT NULL CHECK (jumlah > 0),
status text NOT NULL
    CHECK (status IN ('menunggu_pembayaran', 'dibayar', 'dibatalkan'))`,
    parts: [
      ["NOT NULL", "Nilai wajib diisi."],
      ["CHECK (jumlah > 0)", "Jumlah tiket harus lebih dari nol."],
      ["CHECK (status IN ('menunggu_pembayaran', 'dibayar', 'dibatalkan'))", "Status hanya boleh salah satu dari tiga nilai."],
    ],
    hasil: "Pesanan dengan jumlah 0 atau status 'lunas' ditolak oleh database.",
    salah: ["Hanya memvalidasi di frontend. Validasi backend dan constraint database tetap dibutuhkan."],
    pengingat: "Constraint adalah pagar terakhir sebelum data salah tersimpan.",
    keywords: "constraint not null check aturan kolom validasi",
  },

  /* ------------------------------------------------ baca */
  {
    id: "baca-select",
    title: "SELECT dan FROM",
    keyword: "SELECT",
    category: "baca",
    labels: ["baca"],
    untuk: "SELECT menyebutkan informasi yang ingin diambil, FROM menyebutkan tabel sumbernya. Query ini tidak mengubah data.",
    kapan: "Setiap kali backend perlu membaca data, misalnya daftar konser di halaman utama.",
    sql: "SELECT id, nama, kota\nFROM konser;",
    parts: [
      ["SELECT id, nama, kota", "Kolom yang diambil, sesuai urutan yang ditulis."],
      ["FROM konser", "Tabel sumber."],
      [";", "Akhir statement."],
    ],
    sim: { kind: "read", run: (db) => pick([...db.konser].sort(byId), ["id", "nama", "kota"]) },
    hasil: "Dua baris konser dengan tiga kolom. Kolom harga tidak ikut karena tidak diminta.",
    salah: ["Lupa koma di antara nama kolom.", "Menganggap SELECT mengubah data."],
    pengingat: "SELECT: ambil kolom. FROM: pilih sumber.",
    keywords: "select from ambil data baca cari konser daftar",
  },
  {
    id: "baca-select-star",
    title: "SELECT * untuk eksplorasi",
    keyword: "SELECT *",
    category: "baca",
    labels: ["baca"],
    untuk: "SELECT * mengambil semua kolom. Berguna saat mengenali tabel di konsol.",
    kapan: "Eksplorasi di lingkungan latihan. Di kode aplikasi, pilih kolom yang benar-benar dipakai.",
    sql: "SELECT *\nFROM konser;",
    parts: [["*", "Semua kolom, dalam urutan definisi tabel."]],
    sim: { kind: "read", run: (db) => table(db, "konser") },
    hasil: "Semua kolom konser: id, nama, kota, harga.",
    salah: ["Memakai SELECT * di endpoint: kolom sensitif yang ditambahkan kemudian bisa ikut terkirim, dan data yang dibaca lebih banyak dari kebutuhan."],
    pengingat: "Bintang untuk melihat-lihat, daftar kolom untuk aplikasi.",
    keywords: "select star bintang semua kolom",
  },
  {
    id: "baca-alias",
    title: "Kolom hitungan dan alias AS",
    keyword: "AS",
    category: "baca",
    labels: ["baca"],
    untuk: "SELECT dapat menghitung nilai dari kolom lain. AS memberi nama pada hasilnya.",
    kapan: "Saat butuh total pesanan dari jumlah × harga_satuan tanpa menyimpannya di tabel.",
    sql: "SELECT id, jumlah, harga_satuan,\n       jumlah * harga_satuan AS total\nFROM pesanan\nORDER BY id;",
    parts: [
      ["jumlah * harga_satuan AS total", "Menghitung total per baris dan menamai kolomnya total."],
      ["ORDER BY id", "Hasil diurutkan menurut id."],
    ],
    sim: { kind: "read", run: (db) => ({ columns: ["id", "jumlah", "harga_satuan", "total"], rows: [...db.pesanan].sort(byId).map((p) => [p.id, p.jumlah, p.harga_satuan, total(p)]) }) },
    hasil: "Total 1001 = 700000, 1002 = 350000, 1003 = 250000.",
    salah: ["Menghitung total dari harga konser saat ini. Gunakan harga_satuan yang tercatat saat membeli."],
    pengingat: "AS memberi nama yang mudah dibaca pada kolom hasil.",
    keywords: "alias as hitung total kolom hitungan",
  },

  /* ------------------------------------------------ filter */
  {
    id: "filter-where",
    title: "WHERE: saring baris",
    keyword: "WHERE",
    category: "filter",
    labels: ["baca"],
    untuk: "WHERE memilih baris yang memenuhi kondisi. Baris lain tidak masuk hasil.",
    kapan: "Mencari data tertentu, misalnya konser di Jakarta.",
    sql: "SELECT id, nama, harga\nFROM konser\nWHERE kota = 'Jakarta';",
    parts: [
      ["WHERE kota = 'Jakarta'", "Hanya baris dengan kota Jakarta."],
      ["'Jakarta'", "Teks ditulis dalam tanda kutip tunggal."],
    ],
    sim: { kind: "read", run: (db) => pick(db.konser.filter((k) => k.kota === "Jakarta"), ["id", "nama", "harga"]) },
    hasil: "Satu baris: 101, Konser Senja, 350000.",
    salah: ['Memakai tanda kutip ganda: "Jakarta" dibaca PostgreSQL sebagai nama kolom.', "Perbandingan teks dengan = membedakan huruf besar dan kecil."],
    pengingat: "WHERE memilih baris.",
    keywords: "where filter saring cari konser jakarta kondisi",
  },
  {
    id: "filter-and",
    title: "AND: semua kondisi terpenuhi",
    keyword: "AND",
    category: "filter",
    labels: ["baca"],
    untuk: "AND menggabungkan kondisi; baris harus memenuhi semuanya.",
    kapan: "Menampilkan pesanan milik pengguna tertentu dengan status tertentu, misalnya pesanan Andi yang sudah dibayar.",
    sql: "SELECT id, jumlah, status\nFROM pesanan\nWHERE pengguna_id = 1\n  AND status = 'dibayar';",
    parts: [
      ["pengguna_id = 1", "Milik Andi (id 1)."],
      ["AND status = 'dibayar'", "Sekaligus sudah dibayar."],
    ],
    sim: { kind: "read", run: (db) => pick(db.pesanan.filter((p) => p.pengguna_id === 1 && p.status === "dibayar").sort(byId), ["id", "jumlah", "status"]) },
    hasil: "Pesanan 1001 dan 1003.",
    salah: ["Mengira urutan hasil pasti 1001 lalu 1003. Tambahkan ORDER BY bila urutan penting."],
    pengingat: "AND: semua kondisi harus benar.",
    keywords: "and dan kondisi pesanan andi dibayar cari pesanan",
  },
  {
    id: "filter-or",
    title: "OR dan tanda kurung",
    keyword: "OR",
    category: "filter",
    labels: ["baca"],
    untuk: "OR menerima baris yang memenuhi salah satu kondisi. AND dikerjakan lebih dulu daripada OR, jadi kelompokkan dengan tanda kurung.",
    kapan: "Mencari pesanan Andi yang dibayar atau masih menunggu pembayaran.",
    sql: "SELECT id, pengguna_id, status\nFROM pesanan\nWHERE pengguna_id = 1\n  AND (status = 'dibayar' OR status = 'menunggu_pembayaran')\nORDER BY id;",
    parts: [
      ["(status = 'dibayar' OR status = 'menunggu_pembayaran')", "Tanda kurung memastikan OR dihitung sebagai satu kelompok."],
      ["pengguna_id = 1", "Kondisi ini berlaku untuk kedua status."],
    ],
    sim: { kind: "read", run: (db) => pick(db.pesanan.filter((p) => p.pengguna_id === 1 && (p.status === "dibayar" || p.status === "menunggu_pembayaran")).sort(byId), ["id", "pengguna_id", "status"]) },
    compare: {
      label: "Tanpa tanda kurung",
      sql: "SELECT id, pengguna_id, status\nFROM pesanan\nWHERE pengguna_id = 1\n  AND status = 'dibayar' OR status = 'menunggu_pembayaran'\nORDER BY id;",
      run: (db) => pick(db.pesanan.filter((p) => (p.pengguna_id === 1 && p.status === "dibayar") || p.status === "menunggu_pembayaran").sort(byId), ["id", "pengguna_id", "status"]),
      note: "Dibaca sebagai (Andi DAN dibayar) ATAU menunggu. Pesanan Budi 1002 ikut masuk.",
    },
    hasil: "Dengan tanda kurung: 1001 dan 1003. Tanpa tanda kurung, pesanan 1002 milik Budi ikut tampil.",
    salah: ["Mencampur AND dan OR tanpa tanda kurung."],
    pengingat: "Campur AND dan OR? Pakai tanda kurung.",
    keywords: "or atau tanda kurung kondisi prioritas",
  },
  {
    id: "filter-in",
    title: "IN: salah satu dari daftar",
    keyword: "IN",
    category: "filter",
    labels: ["baca"],
    untuk: "IN memeriksa apakah nilai termasuk dalam daftar. Lebih ringkas daripada banyak OR.",
    kapan: "Mengambil beberapa pesanan sekaligus berdasarkan id.",
    sql: "SELECT id, status\nFROM pesanan\nWHERE id IN (1001, 1003)\nORDER BY id;",
    parts: [["IN (1001, 1003)", "Sama dengan id = 1001 OR id = 1003."]],
    sim: { kind: "read", run: (db) => pick(db.pesanan.filter((p) => p.id === 1001 || p.id === 1003).sort(byId), ["id", "status"]) },
    hasil: "Pesanan 1001 dan 1003.",
    salah: ["Membuat daftar IN dari input dengan menyambung teks. Kirim sebagai parameter, misalnya = ANY($1) di PostgreSQL."],
    pengingat: "IN: cocok dengan salah satu nilai di daftar.",
    keywords: "in daftar beberapa nilai",
  },
  {
    id: "filter-between",
    title: "BETWEEN: rentang inklusif",
    keyword: "BETWEEN",
    category: "filter",
    labels: ["baca"],
    untuk: "BETWEEN memilih nilai di dalam rentang. Kedua batasnya ikut (inklusif).",
    kapan: "Mencari konser dengan harga di rentang tertentu.",
    sql: "SELECT id, nama, harga\nFROM konser\nWHERE harga BETWEEN 250000 AND 350000\nORDER BY harga;",
    parts: [["BETWEEN 250000 AND 350000", "Sama dengan harga >= 250000 AND harga <= 350000."]],
    sim: { kind: "read", run: (db) => pick(db.konser.filter((k) => n(k.harga) >= 250000 && n(k.harga) <= 350000).sort((a, b) => n(a.harga) - n(b.harga)), ["id", "nama", "harga"]) },
    hasil: "Kedua konser masuk karena 250000 dan 350000 tepat di batas.",
    salah: ["Memakai BETWEEN untuk rentang waktu sampai “akhir hari”. Untuk timestamp, >= awal AND < awal berikutnya lebih aman."],
    pengingat: "BETWEEN menyertakan kedua batasnya.",
    keywords: "between rentang harga inklusif",
  },
  {
    id: "filter-like",
    title: "LIKE dan ILIKE",
    keyword: "ILIKE",
    category: "filter",
    labels: ["baca", "postgres"],
    untuk: "LIKE mencocokkan pola teks; % berarti teks apa pun. ILIKE adalah fitur PostgreSQL yang tidak membedakan huruf besar dan kecil.",
    kapan: "Pencarian nama sederhana, misalnya konser yang mengandung kata “senja”.",
    sql: "SELECT id, nama\nFROM konser\nWHERE nama ILIKE '%senja%';",
    parts: [
      ["ILIKE", "Khusus PostgreSQL: tidak membedakan huruf besar/kecil."],
      ["'%senja%'", "% di depan dan belakang: kata boleh berada di mana saja."],
    ],
    sim: { kind: "read", run: (db) => pick(db.konser.filter((k) => String(k.nama).toLowerCase().includes("senja")), ["id", "nama"]) },
    compare: {
      label: "Dengan LIKE",
      sql: "SELECT id, nama\nFROM konser\nWHERE nama LIKE '%senja%';",
      run: (db) => pick(db.konser.filter((k) => String(k.nama).includes("senja")), ["id", "nama"]),
      note: "LIKE membedakan huruf: “senja” tidak cocok dengan “Senja”, jadi hasilnya kosong.",
    },
    hasil: "ILIKE menemukan Konser Senja; LIKE dengan huruf kecil tidak menemukan apa pun.",
    salah: ["Menganggap ILIKE tersedia di semua database.", "Pola diawali % biasanya tidak bisa memakai indeks B-tree biasa."],
    pengingat: "LIKE membedakan huruf; ILIKE (PostgreSQL) tidak.",
    keywords: "like ilike pola cari nama teks pencarian",
  },
  {
    id: "filter-is-null",
    title: "IS NULL dan IS NOT NULL",
    keyword: "IS NULL",
    category: "filter",
    labels: ["baca"],
    untuk: "IS NULL memeriksa nilai yang tidak ada. Perbandingan = NULL tidak pernah bernilai benar.",
    kapan: "Mencari pengguna yang belum mengisi email.",
    sql: "SELECT id, nama\nFROM pengguna\nWHERE email IS NULL;",
    parts: [["email IS NULL", "Benar untuk baris yang emailnya tidak ada."]],
    sim: { kind: "read", run: (db) => pick(db.pengguna.filter((u) => u.email === null), ["id", "nama"]) },
    compare: {
      label: "Dengan = NULL",
      sql: "SELECT id, nama\nFROM pengguna\nWHERE email = NULL;",
      run: () => ({ columns: ["id", "nama"], rows: [] }),
      note: "email = NULL menghasilkan NULL (tidak diketahui), bukan benar, sehingga tidak ada baris yang lolos. Ini bukan error.",
    },
    hasil: "Citra (id 3). Gunakan IS NOT NULL untuk kebalikannya: Andi dan Budi.",
    salah: ["Menulis = NULL atau != NULL."],
    pengingat: "Untuk NULL, pakai IS NULL.",
    keywords: "is null is not null kosong data kosong email",
  },
  {
    id: "filter-distinct",
    title: "DISTINCT: nilai unik",
    keyword: "DISTINCT",
    category: "filter",
    labels: ["baca"],
    untuk: "DISTINCT menghapus baris hasil yang persis sama.",
    kapan: "Mengetahui pengguna mana saja yang pernah memesan.",
    sql: "SELECT DISTINCT pengguna_id\nFROM pesanan\nORDER BY pengguna_id;",
    parts: [["DISTINCT pengguna_id", "Setiap pengguna_id hanya muncul sekali."]],
    sim: { kind: "read", run: (db) => ({ columns: ["pengguna_id"], rows: [...new Set(db.pesanan.map((p) => n(p.pengguna_id)))].sort((a, b) => a - b).map((v) => [v]) }) },
    hasil: "1 dan 2. Andi punya dua pesanan tetapi muncul sekali.",
    salah: ["Memakai DISTINCT untuk menutupi JOIN yang keliru. Perbaiki kondisi JOIN-nya."],
    pengingat: "DISTINCT merapikan hasil, bukan memperbaiki JOIN.",
    keywords: "distinct unik duplikat",
  },
  {
    id: "filter-order-by",
    title: "ORDER BY: urutkan",
    keyword: "ORDER BY",
    category: "filter",
    labels: ["baca"],
    untuk: "ORDER BY mengurutkan hasil. Tanpa ORDER BY, urutan baris tidak dijamin.",
    kapan: "Menampilkan konser dari yang termahal.",
    sql: "SELECT id, nama, harga\nFROM konser\nORDER BY harga DESC, id;",
    parts: [
      ["harga DESC", "Harga dari besar ke kecil."],
      [", id", "Penentu urutan bila harga sama, sehingga urutannya deterministik."],
    ],
    sim: { kind: "read", run: (db) => pick([...db.konser].sort((a, b) => n(b.harga) - n(a.harga) || byId(a, b)), ["id", "nama", "harga"]) },
    hasil: "Konser Senja (350000) lalu Konser Pagi (250000).",
    salah: ["Mengandalkan urutan “biasanya” tanpa ORDER BY."],
    pengingat: "ORDER BY mengurutkan; tambahkan kolom unik agar urutan pasti.",
    keywords: "order by urut urutkan asc desc",
  },
  {
    id: "filter-limit-offset",
    title: "LIMIT dan OFFSET: pagination",
    keyword: "LIMIT",
    category: "filter",
    labels: ["baca"],
    untuk: "LIMIT membatasi jumlah baris yang dikembalikan, OFFSET melewati sejumlah baris. Bersama ORDER BY, keduanya membentuk halaman.",
    kapan: "Endpoint daftar dengan parameter halaman, misalnya 10 konser per halaman.",
    sql: "SELECT id, nama, harga\nFROM konser\nORDER BY id\nLIMIT 10 OFFSET 0;",
    parts: [
      ["ORDER BY id", "Urutan deterministik agar halaman tidak saling tumpang tindih."],
      ["LIMIT 10", "Paling banyak 10 baris."],
      ["OFFSET 0", "Halaman pertama; halaman kedua memakai OFFSET 10."],
    ],
    sim: { kind: "read", run: (db) => pick([...db.konser].sort(byId).slice(0, 10), ["id", "nama", "harga"]) },
    hasil: "Dua konser, karena datanya baru dua.",
    salah: ["Pagination tanpa ORDER BY.", "Menganggap LIMIT selalu mengurangi seluruh pekerjaan database; pengurutan atau penyaringan bisa tetap memproses banyak baris.", "OFFSET besar menjadi mahal karena baris yang dilewati tetap dibaca."],
    pengingat: "WHERE memilih baris. ORDER BY mengurutkan. LIMIT membatasi hasil.",
    keywords: "limit offset pagination halaman paging",
  },
  {
    id: "filter-keyset",
    title: "Keyset pagination (lanjutan)",
    keyword: "KEYSET",
    category: "filter",
    labels: ["baca"],
    untuk: "Alih-alih melewati baris dengan OFFSET, ambil baris setelah id terakhir yang sudah ditampilkan. Catatan lanjutan, opsional.",
    kapan: "Daftar panjang atau scroll tanpa akhir, ketika OFFSET besar mulai lambat.",
    sql: "SELECT id, nama, harga\nFROM konser\nWHERE id > 101\nORDER BY id\nLIMIT 10;",
    parts: [["WHERE id > 101", "101 adalah id terakhir di halaman sebelumnya."]],
    sim: { kind: "read", run: (db) => pick(db.konser.filter((k) => n(k.id) > 101).sort(byId).slice(0, 10), ["id", "nama", "harga"]) },
    hasil: "Konser 102 saja.",
    salah: ["Memakai kolom yang tidak unik sebagai penanda tanpa kolom penentu tambahan."],
    pengingat: "Keyset: lanjutkan dari penanda terakhir, bukan melompati baris.",
    keywords: "keyset cursor pagination lanjutan seek",
  },

  /* ------------------------------------------------ join */
  {
    id: "join-inner",
    title: "JOIN: gabungkan pesanan, pembeli, dan konser",
    keyword: "JOIN",
    category: "join",
    labels: ["baca"],
    untuk: "JOIN menghubungkan baris dari beberapa tabel berdasarkan kondisi ON. Pertanyaan: pesanan 1001 dibuat siapa dan untuk konser apa?",
    kapan: "Halaman detail pesanan yang menampilkan nama pembeli dan nama konser.",
    sql: ORDER_JOIN_1001,
    parts: [
      ["FROM pesanan AS p", "Mulai dari tabel pesanan, diberi alias p."],
      ["JOIN pengguna AS u", "Gabungkan tabel pengguna dengan alias u."],
      ["ON u.id = p.pengguna_id", "Pasangan: id pengguna sama dengan pengguna_id pesanan."],
      ["ON k.id = p.konser_id", "Pasangan konser: id konser sama dengan konser_id pesanan."],
      ["p.jumlah * p.harga_satuan AS total", "Total dihitung dari harga saat membeli."],
      ["WHERE p.id = 1001", "Hanya pesanan 1001."],
    ],
    sim: {
      kind: "read",
      run: (db) => ({
        columns: ["pesanan_id", "pembeli", "konser", "jumlah", "total"],
        rows: db.pesanan.filter((p) => p.id === 1001).map((p) => [p.id, user(db, p.pengguna_id).nama, concert(db, p.konser_id).nama, p.jumlah, total(p)]),
      }),
    },
    hasil: "1001 — Andi — Konser Senja — 2 — 700000.",
    salah: ["Lupa ON atau memakai kolom yang salah sehingga setiap pesanan dipasangkan dengan semua pengguna.", "Nama kolom ambigu (id ada di tiga tabel) tanpa alias."],
    pengingat: "JOIN menghubungkan data; ON menentukan pasangannya.",
    keywords: "join inner join gabung tabel nama pembeli konser relasi",
  },
  {
    id: "join-rows",
    title: "Baris bertambah setelah JOIN",
    keyword: "1 : N",
    category: "join",
    labels: ["baca"],
    untuk: "Satu pengguna bisa mempunyai beberapa pesanan, jadi JOIN dapat menghasilkan beberapa baris untuk pengguna yang sama. Itu belum tentu duplikasi yang salah.",
    kapan: "Saat hasil JOIN terlihat “dobel” dan perlu dipastikan apakah memang wajar.",
    sql: "SELECT u.nama, p.id AS pesanan_id\nFROM pengguna AS u\nJOIN pesanan AS p\n    ON p.pengguna_id = u.id\nORDER BY u.id, p.id;",
    parts: [
      ["ON p.pengguna_id = u.id", "Setiap pesanan dipasangkan dengan pemiliknya."],
      ["ORDER BY u.id, p.id", "Diurutkan agar pola satu pengguna banyak pesanan terlihat."],
    ],
    sim: { kind: "read", run: (db) => ({ columns: ["nama", "pesanan_id"], rows: usersLeftOrders(db).filter((r) => r[2] !== null).map((r) => [r[1], r[2]]) }) },
    hasil: "Andi muncul dua kali (1001 dan 1003) karena memang punya dua pesanan. Citra tidak muncul karena belum punya pesanan.",
    salah: ["Langsung menambahkan DISTINCT tanpa memeriksa apakah JOIN-nya benar.", "Menjumlahkan kolom dari tabel “satu” setelah JOIN ke tabel “banyak”, sehingga nilainya terhitung berulang."],
    pengingat: "Baris berulang setelah JOIN bisa wajar; periksa relasinya dulu.",
    keywords: "join duplikat baris bertambah satu ke banyak",
  },
  {
    id: "join-left",
    title: "LEFT JOIN: baris kiri tetap tampil",
    keyword: "LEFT JOIN",
    category: "join",
    labels: ["baca"],
    untuk: "LEFT JOIN menampilkan semua baris tabel kiri, termasuk yang tidak mempunyai pasangan. Kolom dari tabel kanan berisi NULL bila tidak ada pasangan.",
    kapan: "Daftar semua pengguna beserta pesanannya, termasuk pengguna yang belum memesan.",
    sql: "SELECT u.id, u.nama, p.id AS pesanan_id\nFROM pengguna AS u\nLEFT JOIN pesanan AS p\n    ON p.pengguna_id = u.id\nORDER BY u.id, p.id;",
    parts: [
      ["FROM pengguna AS u", "Tabel kiri: semua pengguna dipertahankan."],
      ["LEFT JOIN pesanan AS p", "Tabel kanan: pesanan, bila ada."],
    ],
    sim: { kind: "read", run: (db) => ({ columns: ["id", "nama", "pesanan_id"], rows: usersLeftOrders(db) }) },
    compare: {
      label: "Dengan INNER JOIN",
      sql: "SELECT u.id, u.nama, p.id AS pesanan_id\nFROM pengguna AS u\nJOIN pesanan AS p\n    ON p.pengguna_id = u.id\nORDER BY u.id, p.id;",
      run: (db) => ({ columns: ["id", "nama", "pesanan_id"], rows: usersLeftOrders(db).filter((r) => r[2] !== null) }),
      note: "INNER JOIN hanya menampilkan baris yang mempunyai pasangan, jadi Citra hilang.",
    },
    hasil: "Empat baris. Citra tampil dengan pesanan_id NULL.",
    salah: ["Menaruh kondisi tabel kanan di WHERE (misalnya p.status = 'dibayar') sehingga LEFT JOIN berubah perilaku seperti INNER JOIN. Taruh di ON bila baris kiri harus tetap tampil."],
    pengingat: "LEFT JOIN: semua baris kiri tetap ada.",
    keywords: "left join outer join pengguna tanpa pesanan gabung tabel",
  },
  {
    id: "join-tanpa-pasangan",
    title: "Pengguna yang belum punya pesanan",
    keyword: "IS NULL",
    category: "join",
    labels: ["baca"],
    untuk: "Gabungkan LEFT JOIN dengan IS NULL pada kolom kunci tabel kanan untuk menemukan baris tanpa pasangan.",
    kapan: "Mengirim pengingat ke pengguna yang belum pernah membeli.",
    sql: "SELECT u.id, u.nama\nFROM pengguna AS u\nLEFT JOIN pesanan AS p\n    ON p.pengguna_id = u.id\nWHERE p.id IS NULL;",
    parts: [["WHERE p.id IS NULL", "Pilih baris yang tidak menemukan pesanan."]],
    sim: { kind: "read", run: (db) => ({ columns: ["id", "nama"], rows: usersLeftOrders(db).filter((r) => r[2] === null).map((r) => [r[0], r[1]]) }) },
    hasil: "Citra (id 3).",
    salah: ["Memeriksa kolom yang memang boleh NULL (misalnya kolom opsional) alih-alih primary key tabel kanan."],
    pengingat: "LEFT JOIN + IS NULL = cari yang tidak punya pasangan.",
    keywords: "tanpa pesanan belum memesan not exists anti join citra",
  },

  /* ------------------------------------------------ ringkasan */
  {
    id: "ringkas-count",
    title: "COUNT(*) dan COUNT(kolom)",
    keyword: "COUNT",
    category: "ringkasan",
    labels: ["baca"],
    untuk: "COUNT(*) menghitung baris. COUNT(kolom) hanya menghitung nilai yang tidak NULL.",
    kapan: "Menampilkan jumlah pengguna dan berapa yang sudah mengisi email.",
    sql: "SELECT COUNT(*) AS semua,\n       COUNT(email) AS punya_email\nFROM pengguna;",
    parts: [
      ["COUNT(*) AS semua", "Semua baris: 3."],
      ["COUNT(email) AS punya_email", "Email Citra NULL sehingga tidak dihitung: 2."],
    ],
    sim: { kind: "read", run: (db) => ({ columns: ["semua", "punya_email"], rows: [[db.pengguna.length, db.pengguna.filter((u) => u.email !== null).length]] }) },
    hasil: "semua = 3, punya_email = 2.",
    salah: ["Memakai COUNT(kolom_opsional) untuk menghitung baris."],
    pengingat: "COUNT(*) menghitung baris; COUNT(kolom) melewati NULL.",
    keywords: "count hitung jumlah baris jumlah pembelian",
  },
  {
    id: "ringkas-sum",
    title: "SUM: jumlahkan nilai",
    keyword: "SUM",
    category: "ringkasan",
    labels: ["baca"],
    untuk: "SUM menjumlahkan nilai dari banyak baris menjadi satu angka.",
    kapan: "Menghitung total pembayaran yang sudah masuk.",
    sql: "SELECT SUM(jumlah * harga_satuan) AS total_dibayar\nFROM pesanan\nWHERE status = 'dibayar';",
    parts: [
      ["SUM(jumlah * harga_satuan)", "Total setiap pesanan dijumlahkan."],
      ["WHERE status = 'dibayar'", "Hanya pesanan yang sudah dibayar."],
    ],
    sim: { kind: "read", run: (db) => ({ columns: ["total_dibayar"], rows: [[db.pesanan.filter((p) => p.status === "dibayar").reduce((s, p) => s + total(p), 0)]] }) },
    hasil: "950000 (700000 + 250000).",
    salah: ["Lupa bahwa SUM tanpa baris menghasilkan NULL, bukan 0."],
    pengingat: "SUM menjumlahkan; tanpa baris hasilnya NULL.",
    keywords: "sum jumlah total pembayaran jumlah pembelian",
  },
  {
    id: "ringkas-avg",
    title: "AVG, MIN, dan MAX",
    keyword: "AVG",
    category: "ringkasan",
    labels: ["baca"],
    untuk: "MIN dan MAX mengambil nilai terkecil dan terbesar, AVG menghitung rata-rata.",
    kapan: "Menampilkan rentang harga konser.",
    sql: "SELECT MIN(harga) AS termurah,\n       MAX(harga) AS termahal,\n       AVG(harga) AS rata_rata\nFROM konser;",
    parts: [
      ["MIN(harga) AS termurah", "Harga terendah."],
      ["MAX(harga) AS termahal", "Harga tertinggi."],
      ["AVG(harga) AS rata_rata", "Pada kolom integer, PostgreSQL mengembalikan numeric dengan banyak desimal."],
    ],
    sim: {
      kind: "read",
      run: (db) => {
        const h = db.konser.map((k) => n(k.harga));
        return { columns: ["termurah", "termahal", "rata_rata"], rows: [[Math.min(...h), Math.max(...h), `${(h.reduce((a, b) => a + b, 0) / h.length).toFixed(10)}`]] };
      },
    },
    hasil: "250000, 350000, dan 300000.0000000000. Gunakan ROUND(AVG(harga)) bila ingin angka bulat.",
    salah: ["Rata-rata kolom yang berisi NULL: baris NULL tidak ikut dihitung."],
    pengingat: "MIN/MAX mencari ujung, AVG mencari rata-rata.",
    keywords: "avg min max rata rata termurah termahal",
  },
  {
    id: "ringkas-group-by",
    title: "GROUP BY: total per pengguna",
    keyword: "GROUP BY",
    category: "ringkasan",
    labels: ["baca"],
    untuk: "GROUP BY mengelompokkan baris yang nilainya sama, lalu fungsi agregat dihitung per kelompok.",
    kapan: "Laporan total pembayaran setiap pengguna.",
    sql: TOTAL_PER_USER,
    parts: [
      ["WHERE p.status = 'dibayar'", "Disaring sebelum pengelompokan: hanya pesanan dibayar."],
      ["GROUP BY u.id, u.nama", "Satu kelompok per pengguna."],
      ["SUM(p.jumlah * p.harga_satuan) AS total_dibayar", "Dijumlahkan per kelompok."],
    ],
    sim: {
      kind: "read",
      run: (db) => {
        const rows: Val[][] = [];
        for (const u of [...db.pengguna].sort(byId)) {
          const paid = db.pesanan.filter((p) => p.pengguna_id === u.id && p.status === "dibayar");
          if (paid.length) rows.push([u.id, u.nama, paid.reduce((s, p) => s + total(p), 0)]);
        }
        return { columns: ["id", "nama", "total_dibayar"], rows };
      },
    },
    hasil: "Andi: 950000. Budi belum masuk karena pesanannya belum dibayar; Citra belum punya pesanan.",
    salah: ["Menampilkan kolom yang tidak dikelompokkan dan bukan agregat (PostgreSQL menolaknya).", "Mengira urutan kelompok pasti; tambahkan ORDER BY."],
    pengingat: "GROUP BY: kelompokkan, lalu hitung per kelompok.",
    keywords: "group by kelompok total per pengguna jumlah pembelian laporan",
  },
  {
    id: "ringkas-having",
    title: "HAVING: saring kelompok",
    keyword: "HAVING",
    category: "ringkasan",
    labels: ["baca"],
    untuk: "WHERE menyaring baris sebelum pengelompokan, HAVING menyaring kelompok sesudahnya.",
    kapan: "Mencari pengguna yang memiliki minimal dua pesanan.",
    sql: "SELECT pengguna_id, COUNT(*) AS jumlah_pesanan\nFROM pesanan\nGROUP BY pengguna_id\nHAVING COUNT(*) >= 2;",
    parts: [["HAVING COUNT(*) >= 2", "Hanya kelompok dengan dua baris atau lebih."]],
    sim: {
      kind: "read",
      run: (db) => {
        const ids = [...new Set(db.pesanan.map((p) => n(p.pengguna_id)))].sort((a, b) => a - b);
        return { columns: ["pengguna_id", "jumlah_pesanan"], rows: ids.map((id) => [id, db.pesanan.filter((p) => p.pengguna_id === id).length]).filter((r) => n(r[1]) >= 2) };
      },
    },
    hasil: "pengguna_id 1 (Andi) dengan 2 pesanan.",
    salah: ["Menulis agregat di WHERE, misalnya WHERE COUNT(*) >= 2."],
    pengingat: "WHERE untuk baris, HAVING untuk kelompok.",
    keywords: "having saring kelompok agregat",
  },
  {
    id: "ringkas-count-left",
    title: "Menghitung pesanan termasuk yang nol",
    keyword: "COUNT(p.id)",
    category: "ringkasan",
    labels: ["baca"],
    untuk: "Dengan LEFT JOIN, hitung kolom dari tabel kanan seperti COUNT(p.id) agar pengguna tanpa pesanan mendapat 0.",
    kapan: "Menampilkan jumlah pesanan setiap pengguna, termasuk yang belum pernah membeli.",
    sql: "SELECT u.id, u.nama, COUNT(p.id) AS jumlah_pesanan\nFROM pengguna AS u\nLEFT JOIN pesanan AS p\n    ON p.pengguna_id = u.id\nGROUP BY u.id, u.nama\nORDER BY u.id;",
    parts: [
      ["COUNT(p.id) AS jumlah_pesanan", "p.id NULL untuk Citra, sehingga tidak dihitung: 0."],
      ["LEFT JOIN pesanan AS p", "Citra tetap ada di hasil."],
    ],
    sim: { kind: "read", run: (db) => ({ columns: ["id", "nama", "jumlah_pesanan"], rows: [...db.pengguna].sort(byId).map((u) => [u.id, u.nama, db.pesanan.filter((p) => p.pengguna_id === u.id).length]) }) },
    compare: {
      label: "Dengan COUNT(*)",
      sql: "SELECT u.id, u.nama, COUNT(*) AS jumlah_pesanan\nFROM pengguna AS u\nLEFT JOIN pesanan AS p\n    ON p.pengguna_id = u.id\nGROUP BY u.id, u.nama\nORDER BY u.id;",
      run: (db) => ({ columns: ["id", "nama", "jumlah_pesanan"], rows: [...db.pengguna].sort(byId).map((u) => [u.id, u.nama, Math.max(1, db.pesanan.filter((p) => p.pengguna_id === u.id).length)]) }),
      note: "COUNT(*) menghitung baris hasil LEFT JOIN, termasuk baris Citra yang berisi NULL, sehingga Citra terhitung 1.",
    },
    hasil: "Andi 2, Budi 1, Citra 0.",
    salah: ["Memakai COUNT(*) setelah LEFT JOIN."],
    pengingat: "Setelah LEFT JOIN, hitung kolom dari tabel kanan.",
    keywords: "count left join nol pesanan jumlah pembelian",
  },
  {
    id: "ringkas-coalesce",
    title: "COALESCE: ganti NULL dengan nilai",
    keyword: "COALESCE",
    category: "ringkasan",
    labels: ["baca"],
    untuk: "SUM tanpa baris menghasilkan NULL. COALESCE mengambil nilai pertama yang tidak NULL, misalnya 0.",
    kapan: "Menampilkan total dibayar setiap pengguna, termasuk yang totalnya belum ada.",
    sql: "SELECT u.id, u.nama,\n       COALESCE(SUM(p.jumlah * p.harga_satuan), 0) AS total_dibayar\nFROM pengguna AS u\nLEFT JOIN pesanan AS p\n    ON p.pengguna_id = u.id\n   AND p.status = 'dibayar'\nGROUP BY u.id, u.nama\nORDER BY u.id;",
    parts: [
      ["COALESCE(SUM(p.jumlah * p.harga_satuan), 0) AS total_dibayar", "Jika SUM menghasilkan NULL, tampilkan 0."],
      ["AND p.status = 'dibayar'", "Kondisi status di ON, sehingga Budi dan Citra tetap tampil."],
    ],
    sim: {
      kind: "read",
      run: (db) => ({ columns: ["id", "nama", "total_dibayar"], rows: [...db.pengguna].sort(byId).map((u) => [u.id, u.nama, db.pesanan.filter((p) => p.pengguna_id === u.id && p.status === "dibayar").reduce((s, p) => s + total(p), 0)]) }),
    },
    compare: {
      label: "Tanpa COALESCE",
      sql: "SELECT u.id, u.nama,\n       SUM(p.jumlah * p.harga_satuan) AS total_dibayar\nFROM pengguna AS u\nLEFT JOIN pesanan AS p\n    ON p.pengguna_id = u.id\n   AND p.status = 'dibayar'\nGROUP BY u.id, u.nama\nORDER BY u.id;",
      run: (db) => ({
        columns: ["id", "nama", "total_dibayar"],
        rows: [...db.pengguna].sort(byId).map((u) => {
          const paid = db.pesanan.filter((p) => p.pengguna_id === u.id && p.status === "dibayar");
          return [u.id, u.nama, paid.length ? paid.reduce((s, p) => s + total(p), 0) : null];
        }),
      }),
      note: "Budi dan Citra mendapat NULL karena tidak ada pesanan dibayar untuk dijumlahkan.",
    },
    hasil: "Andi 950000, Budi 0, Citra 0.",
    salah: ["Mengganti NULL dengan 0 di semua tempat. Kadang “belum ada data” perlu dibedakan dari nol."],
    pengingat: "COALESCE memberi nilai pengganti untuk NULL.",
    keywords: "coalesce null nol data kosong sum",
  },

  /* ------------------------------------------------ tulis */
  {
    id: "tulis-insert",
    title: "INSERT: tambahkan pesanan",
    keyword: "INSERT",
    category: "tulis",
    labels: ["ubah", "postgres"],
    untuk: "INSERT menambahkan baris baru. RETURNING merupakan sintaks yang didukung PostgreSQL untuk mengembalikan kolom dari baris yang baru dibuat.",
    kapan: "Endpoint pembelian membuat pesanan baru.",
    sql: INSERT_1004,
    parts: [
      ["INSERT INTO pesanan", "Tabel tujuan."],
      ["id, pengguna_id, konser_id,\n    jumlah, harga_satuan, status", "Sebutkan kolom secara eksplisit agar urutan nilai jelas."],
      ["1004, 2, 102,\n    1, 250000, 'menunggu_pembayaran'", "Nilai sesuai urutan kolom. ID ditulis manual hanya untuk latihan."],
      ["RETURNING id, status", "PostgreSQL: kembalikan kolom dari baris yang dibuat."],
    ],
    sim: { kind: "write", table: "pesanan", run: insertOrder },
    sasaran: "Tabel pesanan: satu baris baru dengan id 1004.",
    dampak: "Menambah satu baris. Menjalankannya dua kali ditolak karena id 1004 sudah ada.",
    hasil: "INSERT 0 1, dengan RETURNING 1004 dan menunggu_pembayaran.",
    salah: ["Membuat ID dengan MAX(id) + 1. Di aplikasi nyata gunakan identity/sequence atau pembuat ID yang dirancang.", "Tidak menyebutkan nama kolom, sehingga query rusak saat struktur tabel berubah."],
    pengingat: "INSERT: tambahkan.",
    keywords: "insert tambah pesanan baru buat pesanan returning simpan pesanan",
  },
  {
    id: "tulis-cek-dulu",
    title: "Baca target sebelum mengubah",
    keyword: "CEK",
    category: "tulis",
    labels: ["baca"],
    untuk: "Sebelum UPDATE atau DELETE, jalankan SELECT dengan kondisi yang sama untuk melihat baris yang akan terkena.",
    kapan: "Setiap kali akan mengubah atau menghapus data secara manual.",
    sql: "SELECT id, pengguna_id, status\nFROM pesanan\nWHERE id = 1002\n  AND status = 'menunggu_pembayaran';",
    parts: [["WHERE id = 1002\n  AND status = 'menunggu_pembayaran'", "Kondisi yang sama persis dengan UPDATE yang akan dijalankan."]],
    sim: { kind: "read", run: (db) => pick(db.pesanan.filter((p) => p.id === 1002 && p.status === "menunggu_pembayaran"), ["id", "pengguna_id", "status"]) },
    hasil: "Satu baris: 1002 milik Budi, masih menunggu pembayaran. Urutan aman: 1) SELECT dengan kondisi yang sama, 2) periksa cakupan dan keadaannya, 3) jalankan perubahan, 4) periksa hasil dan jumlah baris terdampak.",
    salah: ["Menganggap SELECT sebelumnya menjamin data tidak berubah. Perubahan bersamaan bisa terjadi di antaranya; bila konsistensi menuntut, gunakan transaksi dan mekanisme concurrency yang sesuai."],
    pengingat: "Lihat dulu yang akan diubah, dengan kondisi yang sama.",
    keywords: "cek sebelum update delete select dulu aman",
  },
  {
    id: "tulis-update",
    title: "UPDATE: ubah status pesanan",
    keyword: "UPDATE",
    category: "tulis",
    labels: ["ubah", "postgres"],
    untuk: "UPDATE mengubah kolom pada baris yang dipilih WHERE. Kondisi status membatasi perubahan pada keadaan yang diharapkan.",
    kapan: "Membatalkan pesanan yang belum dibayar.",
    sql: UPDATE_1002,
    parts: [
      ["SET status = 'dibatalkan'", "Nilai baru."],
      ["WHERE id = 1002", "Target: pesanan 1002."],
      ["AND status = 'menunggu_pembayaran'", "Hanya jika masih menunggu. Pesanan yang sudah dibayar tidak ikut berubah."],
      ["RETURNING id, status", "PostgreSQL: tampilkan baris yang berubah."],
    ],
    sim: { kind: "write", table: "pesanan", run: (db) => { const r = cancelOrder(db); return { db: r.db, tag: r.tag, returning: pick(r.changed, ["id", "status"]) }; } },
    sasaran: "Pesanan 1002, hanya jika statusnya masih menunggu_pembayaran.",
    dampak: "Mengubah status satu baris menjadi dibatalkan.",
    hasil: "UPDATE 1; status 1002 menjadi dibatalkan. Nol baris berubah berarti id atau kondisinya tidak cocok.",
    salah: ["UPDATE tanpa WHERE: semua baris berubah.", "Mengabaikan jumlah baris terdampak.", "Lupa bahwa di aplikasi nyata perubahan status tetap mengikuti hak akses dan aturan bisnis."],
    pengingat: "UPDATE: ubah, selalu dengan WHERE yang tepat.",
    keywords: "update ubah status batalkan pesanan",
  },
  {
    id: "tulis-update-nol",
    title: "UPDATE 0: tidak ada baris yang cocok",
    keyword: "UPDATE 0",
    category: "tulis",
    labels: ["ubah"],
    untuk: "Jika kondisi WHERE tidak cocok dengan baris mana pun, UPDATE berhasil dijalankan tetapi mengubah nol baris. Ini bukan error SQL.",
    kapan: "Endpoint pembatalan dipanggil untuk pesanan yang sudah dibayar.",
    sql: "UPDATE pesanan\nSET status = 'dibatalkan'\nWHERE id = 1001\n  AND status = 'menunggu_pembayaran';",
    parts: [["AND status = 'menunggu_pembayaran'", "Pesanan 1001 sudah dibayar, jadi kondisi ini tidak cocok."]],
    sim: { kind: "write", table: "pesanan", run: (db) => { const r = cancelOrder(db, 1001); return { db: r.db, tag: r.tag }; } },
    sasaran: "Pesanan 1001 jika masih menunggu pembayaran.",
    dampak: "Tidak ada baris yang berubah.",
    hasil: "UPDATE 0. Backend sebaiknya memeriksa jumlah baris terdampak lalu memberi respons yang sesuai, misalnya 409 atau 404 sesuai kontrak API.",
    salah: ["Menganggap perubahan berhasil hanya karena query tidak error."],
    pengingat: "Periksa jumlah baris terdampak, bukan hanya ada tidaknya error.",
    keywords: "update 0 nol baris tidak berubah affected rows ubah status",
    related: "respons-api",
  },
  {
    id: "tulis-delete",
    title: "DELETE: hapus baris latihan",
    keyword: "DELETE",
    category: "tulis",
    labels: ["ubah", "postgres"],
    untuk: "DELETE menghapus baris yang dipilih WHERE. Contoh ini memakai pesanan latihan 1004.",
    kapan: "Menghapus data latihan, atau data yang memang boleh dihapus menurut aturan bisnis.",
    sql: "DELETE FROM pesanan\nWHERE id = 1004\n  AND status = 'menunggu_pembayaran'\nRETURNING id;",
    parts: [
      ["WHERE id = 1004", "Target: pesanan latihan 1004."],
      ["AND status = 'menunggu_pembayaran'", "Hanya jika belum dibayar."],
      ["RETURNING id", "PostgreSQL: tampilkan baris yang terhapus."],
    ],
    sim: { kind: "write", table: "pesanan", prepare: (db) => insertOrder(db).db, prepareNote: "Prasyarat: pesanan 1004 sudah dibuat lewat contoh INSERT.", run: deleteOrder },
    sasaran: "Pesanan 1004 yang masih menunggu pembayaran.",
    dampak: "Menghapus satu baris secara permanen setelah transaksi di-commit.",
    hasil: "DELETE 1; pesanan 1004 hilang. Tanpa prasyarat, hasilnya DELETE 0.",
    salah: ["DELETE tanpa WHERE.", "Menghapus pesanan yang sudah dibayar. Banyak aplikasi memakai status dibatalkan alih-alih menghapus."],
    pengingat: "DELETE: hapus baris, setelah memastikan targetnya.",
    keywords: "delete hapus pesanan baris",
  },
  {
    id: "tulis-delete-truncate-drop",
    title: "DELETE, TRUNCATE, dan DROP",
    keyword: "DROP",
    category: "tulis",
    labels: ["ubah", "struktur"],
    untuk: "Ketiganya berbeda cakupan. DELETE menghapus baris terpilih, TRUNCATE mengosongkan seluruh tabel, DROP menghapus tabelnya beserta struktur.",
    kapan: "Memilih perintah yang tepat. Bagian ini catatan perbandingan, bukan rangkaian untuk dicoba.",
    sql: "DELETE FROM pesanan\nWHERE id = 1004;",
    parts: [["WHERE id = 1004", "DELETE memakai WHERE untuk memilih baris. TRUNCATE dan DROP tidak mempunyai WHERE."]],
    sasaran: "DELETE: baris yang cocok. TRUNCATE: semua baris tabel. DROP: tabel dan strukturnya.",
    dampak: "TRUNCATE dan DROP berdampak pada seluruh tabel; jangan dijalankan di database aplikasi tanpa prosedur dan cadangan.",
    hasil: "DELETE memeriksa constraint per baris. TRUNCATE ditolak bila tabel masih dirujuk foreign key kecuali ikut di-TRUNCATE. DROP menghapus tabel; query lain yang memakainya akan error.",
    salah: ["Mencoba ketiganya berurutan di data yang sama.", "Memakai TRUNCATE untuk “membersihkan sedikit data”."],
    pengingat: "DELETE baris, TRUNCATE isi tabel, DROP tabelnya.",
    keywords: "delete truncate drop hapus tabel kosongkan",
  },

  /* ------------------------------------------------ transaksi */
  {
    id: "transaksi-rollback",
    title: "BEGIN dan ROLLBACK: coba lalu batalkan",
    keyword: "ROLLBACK",
    category: "transaksi",
    labels: ["transaksi", "ubah"],
    untuk: "BEGIN memulai transaksi. Perubahan di dalamnya sudah terlihat di transaksi yang sama, tetapi ROLLBACK membatalkan semua yang belum di-commit.",
    kapan: "Mencoba perubahan dengan aman di lingkungan latihan, atau membatalkan langkah ketika ada yang gagal.",
    sql: "BEGIN;\n\nUPDATE pesanan\nSET status = 'dibatalkan'\nWHERE id = 1002\n  AND status = 'menunggu_pembayaran';\n\nSELECT id, status\nFROM pesanan\nWHERE id = 1002;\n\nROLLBACK;\n\n-- periksa kembali setelah transaksi\nSELECT id, status\nFROM pesanan\nWHERE id = 1002;",
    parts: [
      ["BEGIN;", "Mulai transaksi."],
      ["ROLLBACK;", "Batalkan perubahan yang belum di-commit."],
    ],
    sim: {
      kind: "steps",
      steps: [
        { sql: "BEGIN;", note: "Transaksi dimulai." },
        { sql: "UPDATE pesanan … WHERE id = 1002 …;", note: "Perubahan dibuat di dalam transaksi.", run: (db) => cancelOrder(db) },
        { sql: "SELECT id, status FROM pesanan WHERE id = 1002;", note: "Di transaksi yang sama, perubahan sudah terlihat.", run: (db) => ({ result: statusOf(db, 1002) }) },
        { sql: "ROLLBACK;", note: "Perubahan dibatalkan." },
        { sql: "SELECT id, status FROM pesanan WHERE id = 1002;", note: "Status kembali seperti data awal.", run: (db) => ({ result: statusOf(db, 1002) }) },
      ],
    },
    hasil: "Di dalam transaksi status menjadi dibatalkan; setelah ROLLBACK kembali menunggu_pembayaran.",
    salah: ["Mengira ROLLBACK membatalkan pembayaran di layanan eksternal. Transaksi database hanya mencakup database itu.", "Lupa menutup transaksi, sehingga lock tertahan."],
    pengingat: "ROLLBACK: batalkan perubahan yang belum di-commit.",
    keywords: "begin rollback transaksi batalkan coba",
  },
  {
    id: "transaksi-commit",
    title: "COMMIT: simpan transaksi",
    keyword: "COMMIT",
    category: "transaksi",
    labels: ["transaksi", "ubah"],
    untuk: "COMMIT menyimpan semua perubahan transaksi sekaligus. Setelah COMMIT, perubahan terlihat oleh koneksi lain.",
    kapan: "Semua langkah satu proses berhasil dan perlu disimpan bersama.",
    sql: "BEGIN;\n\nUPDATE pesanan\nSET status = 'dibatalkan'\nWHERE id = 1002\n  AND status = 'menunggu_pembayaran';\n\nCOMMIT;\n\nSELECT id, status\nFROM pesanan\nWHERE id = 1002;",
    parts: [["COMMIT;", "Simpan perubahan transaksi."]],
    sim: {
      kind: "steps",
      steps: [
        { sql: "BEGIN;", note: "Transaksi dimulai." },
        { sql: "UPDATE pesanan … WHERE id = 1002 …;", note: "UPDATE 1.", run: (db) => cancelOrder(db) },
        { sql: "COMMIT;", note: "Perubahan disimpan." },
        { sql: "SELECT id, status FROM pesanan WHERE id = 1002;", note: "Status tetap dibatalkan.", run: (db) => ({ result: statusOf(db, 1002) }) },
      ],
    },
    hasil: "Pesanan 1002 tersimpan sebagai dibatalkan.",
    salah: ["Menjalankan langkah berkaitan di luar transaksi, sehingga sebagian tersimpan dan sebagian gagal."],
    pengingat: "COMMIT: simpan transaksi.",
    keywords: "commit simpan transaksi",
  },
  {
    id: "transaksi-batas",
    title: "Batas transaksi: pembayaran dan stok",
    keyword: "BATAS",
    category: "transaksi",
    labels: ["transaksi"],
    untuk: "Transaksi menjaga beberapa perubahan database tersimpan bersama atau tidak sama sekali. Transaksi tidak mengendalikan sistem di luar database dan tidak otomatis menyelesaikan perebutan stok.",
    kapan: "Merancang alur pembelian yang membuat pesanan sekaligus mengurangi stok.",
    sql: "BEGIN;\n-- 1. kurangi stok dengan syarat stok cukup\n-- 2. periksa jumlah baris terdampak\n-- 3. hanya jika berhasil, buat pesanan\nCOMMIT;",
    parts: [["-- 2. periksa jumlah baris terdampak", "Jika pengurangan stok mengubah 0 baris, stok tidak cukup: ROLLBACK dan jangan buat pesanan."]],
    hasil: "Catatan lanjutan, tanpa contoh siap jalan. Pola amannya: pembaruan stok bersyarat, pastikan baris terdampak = 1, baru INSERT pesanan, lalu COMMIT. Jika gagal, ROLLBACK.",
    salah: ["Menjalankan UPDATE stok bersyarat lalu INSERT pesanan tanpa memeriksa apakah UPDATE berhasil.", "Menganggap ROLLBACK membatalkan tagihan di payment gateway."],
    pengingat: "Transaksi melindungi data di database, bukan sistem di luarnya.",
    keywords: "transaksi stok pembayaran concurrency perebutan race condition",
  },

  /* ------------------------------------------------ backend */
  {
    id: "backend-parameter",
    title: "Query berparameter: riwayat pesanan",
    keyword: "$1",
    category: "backend",
    labels: ["baca", "postgres"],
    untuk: "Request API → validasi & otorisasi → query berparameter → database → respons API. $1 adalah placeholder; nilainya dikirim terpisah melalui driver PostgreSQL.",
    kapan: "Pengguna yang sudah login membuka riwayat pesanannya.",
    sql: "SELECT id, konser_id, jumlah, status\nFROM pesanan\nWHERE pengguna_id = $1\nORDER BY id DESC;",
    parts: [
      ["$1", "Placeholder parameter. Nilainya diambil dari identitas login yang sudah diverifikasi, bukan dari input bebas."],
      ["ORDER BY id DESC", "Pesanan terbaru di atas."],
    ],
    sim: { kind: "read", param: "Simulasi dengan $1 = 1 (Andi sedang login).", run: (db) => pick(db.pesanan.filter((p) => p.pengguna_id === 1).sort((a, b) => byId(b, a)), ["id", "konser_id", "jumlah", "status"]) },
    hasil: "1003 lalu 1001. Query ini tidak bisa langsung ditempel ke konsol SQL tanpa menyiapkan parameternya.",
    salah: ["Mengambil pengguna_id dari query string sehingga pengguna bisa membaca pesanan orang lain.", "Menyambung input ke string SQL."],
    pengingat: "Nilai dari luar selalu menjadi parameter.",
    keywords: "parameter placeholder $1 riwayat pesanan backend endpoint driver cari pesanan",
    related: "api",
  },
  {
    id: "backend-injection",
    title: "Jangan menyambung input ke SQL",
    keyword: "INJECTION",
    category: "backend",
    labels: ["baca"],
    untuk: "Jika input digabung langsung ke teks SQL, input bisa mengubah arti query (SQL injection). Dengan parameter, input selalu diperlakukan sebagai nilai.",
    kapan: "Setiap kali query memakai data dari request.",
    lang: "js",
    sql: `// Berbahaya: input menjadi bagian teks SQL
const sql = "SELECT id, nama FROM pengguna WHERE nama = '" + input + "'";

// Aman: query dan nilai dikirim terpisah (contoh driver node-postgres)
const hasil = await db.query(
  "SELECT id, nama FROM pengguna WHERE nama = $1",
  [input]
);`,
    parts: [
      ["'\" + input + \"'", "Penyambungan string: sumber SQL injection."],
      ["[input]", "Nilai dikirim terpisah dari teks query."],
    ],
    hasil: "Dengan parameter, input seperti ' OR '1'='1 dicari sebagai nama apa adanya dan tidak menemukan baris.",
    salah: ["Mengandalkan escape manual.", "Mengira ORM pasti aman: raw query di ORM juga rawan bila menyusun input secara tidak aman."],
    pengingat: "Teks query tetap, nilai dikirim sebagai parameter.",
    keywords: "sql injection parameter keamanan orm raw query string input",
  },
  {
    id: "backend-allowlist",
    title: "Urutan dinamis: pakai allowlist",
    keyword: "ALLOWLIST",
    category: "backend",
    labels: ["baca"],
    untuk: "Parameter hanya untuk nilai. Nama kolom, nama tabel, dan arah ASC/DESC tidak bisa dikirim sebagai $1, jadi petakan pilihan pengguna ke daftar yang diizinkan.",
    kapan: "Endpoint daftar konser dengan pilihan urutan ?urut=harga.",
    lang: "js",
    sql: `const URUTAN = { harga: "harga", nama: "nama", terbaru: "id" };
const arah = req.query.arah === "turun" ? "DESC" : "ASC";
const kolom = URUTAN[req.query.urut] ?? "id";

const hasil = await db.query(
  \`SELECT id, nama, harga FROM konser ORDER BY \${kolom} \${arah}, id LIMIT $1\`,
  [10]
);`,
    parts: [
      ["const URUTAN = { harga: \"harga\", nama: \"nama\", terbaru: \"id\" };", "Hanya nilai di daftar ini yang bisa masuk ke query."],
      ["?? \"id\"", "Pilihan tidak dikenal kembali ke urutan aman."],
      ["LIMIT $1", "Nilai tetap dikirim sebagai parameter."],
    ],
    hasil: "?urut=harga&arah=turun menghasilkan ORDER BY harga DESC, id. Input lain tidak pernah masuk ke teks SQL.",
    salah: ["Menyisipkan req.query.urut langsung ke ORDER BY."],
    pengingat: "Nilai → parameter; nama kolom dan arah → allowlist.",
    keywords: "allowlist order by dinamis sort kolom urut injection",
  },
  {
    id: "backend-endpoint",
    title: "Dari endpoint ke query",
    keyword: "API",
    category: "backend",
    labels: ["baca"],
    untuk: "Setiap endpoint biasanya memetakan ke satu jenis query. Hasil query lalu diterjemahkan menjadi respons API yang sesuai.",
    kapan: "Merancang endpoint pesanan dan menentukan respons untuk setiap hasil query.",
    sql: `-- GET   /pesanan            → SELECT … WHERE pengguna_id = $1
-- POST  /pesanan            → INSERT … RETURNING id
-- PATCH /pesanan/1002/batal → UPDATE … WHERE id = $1 AND status = 'menunggu_pembayaran'`,
    parts: [
      ["SELECT … WHERE pengguna_id = $1", "Daftar kosong tetap respons berhasil, misalnya 200 dengan array kosong."],
      ["INSERT … RETURNING id", "Pesanan dibuat: 201. Duplicate key atau foreign key violation dipetakan ke respons 4xx yang sesuai kontrak."],
      ["UPDATE … WHERE id = $1 AND status = 'menunggu_pembayaran'", "UPDATE 0: pesanan tidak ada atau statusnya sudah berubah (404 atau 409 sesuai kontrak)."],
    ],
    hasil: "Backend membaca hasil query (baris, jumlah terdampak, atau kode error) lalu memilih respons. Detail error mentah hanya masuk log, bukan ke pengguna.",
    salah: ["Mengirim pesan error database apa adanya ke pengguna.", "Mengembalikan 500 untuk hasil kosong yang wajar."],
    pengingat: "Hasil query diterjemahkan, bukan diteruskan mentah.",
    keywords: "endpoint api respons status kode backend rest",
    related: "respons-api",
  },

  /* ------------------------------------------------ error */
  ...errorNotes(),

  /* ------------------------------------------------ performa */
  {
    id: "performa-index",
    title: "Indeks untuk pencarian",
    keyword: "INDEX",
    category: "performa",
    labels: ["struktur"],
    untuk: "Indeks yang sesuai membantu database menemukan baris tanpa membaca seluruh tabel. Indeks memakan ruang dan menambah pekerjaan saat menulis data.",
    kapan: "Query riwayat pesanan per pengguna sering dipanggil dan tabelnya sudah besar.",
    sql: "CREATE INDEX pesanan_pengguna_id_idx\n    ON pesanan (pengguna_id);",
    parts: [["ON pesanan (pengguna_id)", "Kolom yang sering dipakai di WHERE pengguna_id = $1."]],
    dampak: "Menambah struktur indeks; setiap INSERT/UPDATE pada kolom itu juga memperbarui indeks. Pada tabel produksi besar, pertimbangkan CREATE INDEX CONCURRENTLY.",
    hasil: "Tidak semua query memakai indeks. Pada data sedikit, membaca tabel langsung (Seq Scan) bisa menjadi pilihan yang wajar.",
    salah: ["Menambah indeks untuk setiap kolom.", "Mengira indeks pasti dipakai setelah dibuat."],
    pengingat: "Indeks membantu membaca, dengan biaya saat menulis.",
    keywords: "index indeks lambat performa cepat",
    related: "database-index",
  },
  {
    id: "performa-explain",
    title: "EXPLAIN: lihat rencana",
    keyword: "EXPLAIN",
    category: "performa",
    labels: ["baca", "postgres"],
    untuk: "EXPLAIN menampilkan rencana yang dipilih database tanpa menjalankan query.",
    kapan: "Query terasa lambat dan perlu tahu apakah database membaca seluruh tabel atau memakai indeks.",
    sql: "EXPLAIN\nSELECT id, status\nFROM pesanan\nWHERE pengguna_id = 1;",
    parts: [["EXPLAIN", "Tampilkan rencana; query tidak dijalankan."]],
    sim: { kind: "message", title: "Hasil ilustrasi · angka biaya di perangkatmu akan berbeda", text: "Seq Scan on pesanan  (cost=0.00..1.04 rows=1 width=36)\n  Filter: (pengguna_id = 1)" },
    hasil: "Seq Scan berarti tabel dibaca langsung. Dengan tiga baris, itu wajar.",
    salah: ["Menyimpulkan dari data latihan yang kecil; rencana bisa berubah pada data besar."],
    pengingat: "EXPLAIN melihat rencana tanpa menjalankan.",
    keywords: "explain rencana query plan lambat seq scan",
    related: "database-index",
  },
  {
    id: "performa-explain-analyze",
    title: "EXPLAIN ANALYZE benar-benar menjalankan",
    keyword: "ANALYZE",
    category: "performa",
    labels: ["baca", "postgres"],
    untuk: "EXPLAIN ANALYZE menjalankan statement lalu menampilkan waktu nyata setiap langkah. Pada UPDATE atau DELETE, datanya benar-benar berubah.",
    kapan: "Mengukur query SELECT yang lambat. Untuk latihan awal, cukup gunakan SELECT.",
    sql: "EXPLAIN ANALYZE\nSELECT id, status\nFROM pesanan\nWHERE pengguna_id = 1;",
    parts: [["EXPLAIN ANALYZE", "Menjalankan query dan mengukur waktunya."]],
    sim: { kind: "message", title: "Hasil ilustrasi · waktu di perangkatmu akan berbeda", text: "Seq Scan on pesanan  (cost=0.00..1.04 rows=1 width=36) (actual time=0.010..0.011 rows=2 loops=1)\n  Filter: (pengguna_id = 1)\n  Rows Removed by Filter: 1\nPlanning Time: 0.060 ms\nExecution Time: 0.025 ms" },
    hasil: "rows=2 nyata dibanding perkiraan rows=1 menunjukkan selisih estimasi; pada data besar, selisih seperti ini bisa menjelaskan rencana yang kurang tepat.",
    salah: ["Menjalankan EXPLAIN ANALYZE pada UPDATE/DELETE di data penting. Jika perlu, bungkus dalam BEGIN … ROLLBACK."],
    pengingat: "ANALYZE menjalankan query sungguhan.",
    keywords: "explain analyze waktu eksekusi lambat",
    related: "database-index",
  },
  {
    id: "performa-n-plus-1",
    title: "N+1 query",
    keyword: "N+1",
    category: "performa",
    labels: ["baca"],
    untuk: "N+1 terjadi saat satu query daftar diikuti satu query tambahan untuk setiap item. Dengan 100 pesanan, terjadi 101 query.",
    kapan: "Halaman daftar pesanan yang menampilkan nama konser terasa lambat walaupun setiap query cepat.",
    sql: "-- N+1: 1 query daftar, lalu 1 query per pesanan\nSELECT id, konser_id FROM pesanan WHERE pengguna_id = $1;\nSELECT nama FROM konser WHERE id = $1;  -- diulang untuk setiap pesanan\n\n-- Satu query dengan JOIN\nSELECT p.id, k.nama AS konser\nFROM pesanan AS p\nJOIN konser AS k ON k.id = p.konser_id\nWHERE p.pengguna_id = $1;",
    parts: [
      ["-- diulang untuk setiap pesanan", "Inilah “+N”: jumlah query ikut bertambah dengan jumlah data."],
      ["JOIN konser AS k ON k.id = p.konser_id", "Nama konser diambil sekaligus."],
    ],
    hasil: "Untuk Andi: pola N+1 menjalankan 3 query, versi JOIN 1 query. Alternatif lain: WHERE id = ANY($1) untuk mengambil semua konser sekaligus.",
    salah: ["Tidak menyadari ORM memuat relasi secara malas (lazy loading) di dalam perulangan."],
    pengingat: "Query di dalam perulangan? Curigai N+1.",
    keywords: "n+1 n plus 1 orm lazy loading lambat perulangan",
  },
];

/** Error notes share a shape: a triggering query, what PostgreSQL prints, and first checks. */
function errorNotes(): Note[] {
  const e = (id: string, title: string, keyword: string, o: { arti: string; kapan: string; sql: string; pesan: string; cek: string[]; parts: [string, string][]; salah: string[]; pengingat: string; keywords: string; hasil?: string }): Note => ({
    id: `error-${id}`,
    title,
    keyword,
    category: "error",
    labels: ["baca"],
    untuk: o.arti,
    kapan: o.kapan,
    sql: o.sql,
    parts: o.parts,
    sim: { kind: "message", title: "Hasil ilustrasi · pesan dari PostgreSQL", text: o.pesan },
    hasil: o.hasil ?? "Query ditolak; tidak ada data yang berubah.",
    cek: o.cek,
    salah: [...o.salah, "Menampilkan pesan error, query, atau struktur tabel mentah kepada pengguna aplikasi. Catat di log, kirim pesan umum ke pengguna."],
    pengingat: o.pengingat,
    keywords: o.keywords,
  });
  return [
    e("syntax", "Syntax error", "42601", {
      arti: "Instruksi tidak sesuai sintaks SQL. PostgreSQL menunjukkan posisi tempat ia mulai bingung.",
      kapan: "Query baru ditulis atau diubah, lalu langsung ditolak.",
      sql: "SELECT id nama, FROM konser;",
      pesan: 'ERROR:  syntax error at or near "FROM"\nLINE 1: SELECT id nama, FROM konser;\n                        ^',
      cek: ["Kata kunci dan ejaannya.", "Koma berlebih atau kurang.", "Tanda kutip yang tidak tertutup.", "Posisi yang ditunjuk tanda ^, lalu bagian sebelumnya."],
      parts: [["nama, FROM", "Koma sebelum FROM membuat PostgreSQL menunggu kolom berikutnya."]],
      salah: ["Mencari kesalahan hanya di posisi ^; penyebabnya sering sedikit sebelumnya."],
      pengingat: "Syntax error: periksa tepat sebelum posisi yang ditunjuk.",
      keywords: "syntax error sintaks salah tulis koma kutip",
    }),
    e("relation", "Relation does not exist", "42P01", {
      arti: "Tabel atau schema tidak ditemukan dari koneksi saat ini.",
      kapan: "Query jalan di satu lingkungan tetapi gagal di lingkungan lain, atau setelah deploy.",
      sql: "SELECT id, status\nFROM pesanans;",
      pesan: 'ERROR:  relation "pesanans" does not exist\nLINE 2: FROM pesanans;\n             ^',
      cek: ["Database yang sedang aktif.", "Schema dan search_path (misalnya latihan_tiket).", "Ejaan nama tabel.", "Migrasi sudah dijalankan."],
      parts: [["pesanans", "Nama tabelnya pesanan, bukan pesanans."]],
      salah: ["Terhubung ke database yang salah karena variabel lingkungan berbeda."],
      pengingat: "Tabel tidak ditemukan: cek database, schema, nama, dan migrasi.",
      keywords: "relation does not exist table not found tabel tidak ditemukan schema migrasi",
    }),
    e("column", "Column does not exist", "42703", {
      arti: "Kolom yang dirujuk tidak ada di tabel atau alias tersebut.",
      kapan: "Kode memakai kolom lama setelah schema berubah, atau salah alias.",
      sql: "SELECT id, harga\nFROM pesanan;",
      pesan: 'ERROR:  column "harga" does not exist\nLINE 1: SELECT id, harga\n                   ^',
      cek: ["Nama kolom (pesanan memakai harga_satuan).", "Alias tabel yang dipakai.", "Versi schema di lingkungan tersebut."],
      parts: [["harga", "Kolom harga ada di konser; di pesanan namanya harga_satuan."]],
      salah: ["Memakai alias kolom dari SELECT di WHERE pada level query yang sama."],
      pengingat: "Kolom tidak ditemukan: cek nama, alias, dan versi schema.",
      keywords: "column does not exist kolom tidak ditemukan alias",
    }),
    e("duplicate", "Duplicate key", "23505", {
      arti: "Nilai melanggar aturan unik, misalnya primary key yang sudah dipakai.",
      kapan: "INSERT dengan id yang sudah ada, atau email yang harus unik dipakai dua kali.",
      sql: "INSERT INTO pesanan (id, pengguna_id, konser_id, jumlah, harga_satuan, status)\nVALUES (1001, 2, 102, 1, 250000, 'menunggu_pembayaran');",
      pesan: 'ERROR:  duplicate key value violates unique constraint "pesanan_pkey"\nDETAIL:  Key (id)=(1001) already exists.',
      cek: ["Primary key atau unique constraint yang disebut.", "Apakah request terkirim dua kali (retry, klik ganda).", "Cara aplikasi membuat ID."],
      parts: [["VALUES (1001", "Pesanan 1001 sudah ada di data awal."]],
      salah: ["Membuat ID dengan MAX(id) + 1."],
      pengingat: "Duplicate key: nilai unik sudah dipakai.",
      keywords: "duplicate key unique pkey 23505 sudah ada",
    }),
    e("foreign-key", "Foreign key violation", "23503", {
      arti: "Hubungan data tidak memenuhi aturan: baris induk tidak ada, atau baris yang dihapus masih dirujuk.",
      kapan: "Membuat pesanan untuk pengguna yang tidak ada, atau menghapus pengguna yang masih punya pesanan.",
      sql: "INSERT INTO pesanan (id, pengguna_id, konser_id, jumlah, harga_satuan, status)\nVALUES (1005, 9, 101, 1, 350000, 'menunggu_pembayaran');",
      pesan: 'ERROR:  insert or update on table "pesanan" violates foreign key constraint "pesanan_pengguna_id_fkey"\nDETAIL:  Key (pengguna_id)=(9) is not present in table "pengguna".',
      cek: ["Baris induk yang dirujuk (pengguna 9).", "Data terkait yang masih ada saat menghapus."],
      parts: [["1005, 9, 101", "Pengguna 9 tidak ada."]],
      salah: ["Menghapus foreign key agar error hilang."],
      pengingat: "Foreign key violation: pasangan datanya tidak ada atau masih dipakai.",
      keywords: "foreign key violation fkey 23503 relasi induk",
    }),
    e("check", "NOT NULL / CHECK violation", "23514", {
      arti: "Nilai tidak memenuhi aturan kolom: wajib diisi (NOT NULL, kode 23502) atau di luar batas (CHECK, kode 23514).",
      kapan: "Validasi backend terlewat dan nilai tidak wajar sampai ke database.",
      sql: "INSERT INTO pesanan (id, pengguna_id, konser_id, jumlah, harga_satuan, status)\nVALUES (1006, 1, 101, 0, 350000, 'menunggu_pembayaran');",
      pesan: 'ERROR:  new row for relation "pesanan" violates check constraint "pesanan_jumlah_check"\nDETAIL:  Failing row contains (1006, 1, 101, 0, 350000, menunggu_pembayaran).',
      cek: ["Field wajib yang kosong.", "Batas nilai pada constraint yang disebut.", "Validasi di backend sebelum query."],
      parts: [["101, 0, 350000", "jumlah 0 melanggar CHECK (jumlah > 0)."]],
      salah: ["Mengandalkan constraint sebagai satu-satunya validasi tanpa pesan yang ramah di backend."],
      pengingat: "Constraint menolak nilai di luar aturan kolom.",
      keywords: "not null check violation 23502 23514 constraint wajib batas",
    }),
    e("permission", "Permission denied", "42501", {
      arti: "Akun database yang dipakai tidak mempunyai izin untuk operasi tersebut.",
      kapan: "Aplikasi memakai akun baca saja lalu mencoba menulis, atau izin belum diberikan setelah tabel baru dibuat.",
      sql: "DELETE FROM pesanan\nWHERE id = 1004;",
      pesan: "ERROR:  permission denied for table pesanan",
      cek: ["Role yang dipakai koneksi.", "Izin yang diperlukan (SELECT, INSERT, UPDATE, DELETE).", "Apakah memang operasi ini seharusnya diizinkan."],
      parts: [["DELETE FROM pesanan", "Role baca-saja tidak boleh DELETE."]],
      salah: ["Memakai akun superuser untuk aplikasi agar error hilang."],
      pengingat: "Permission denied: periksa role dan izinnya, jangan menaikkan hak sembarangan.",
      keywords: "permission denied izin role hak akses grant",
    }),
    e("lambat", "Query lambat", "LAMBAT", {
      arti: "Query berhasil, tetapi membutuhkan waktu lebih lama dari yang diharapkan.",
      kapan: "Endpoint mulai timeout setelah data bertambah.",
      sql: "SELECT id, konser_id, jumlah, status\nFROM pesanan\nWHERE pengguna_id = $1\nORDER BY id DESC;",
      pesan: "ERROR:  canceling statement due to statement timeout",
      hasil: "Pesan ini muncul bila statement_timeout diatur; tanpa batas waktu, query hanya terasa lambat.",
      cek: ["Bentuk query dan jumlah data yang diproses.", "Rencana eksekusi dengan EXPLAIN.", "Indeks yang sesuai.", "Kemungkinan menunggu lock dari transaksi lain.", "Pola N+1 di kode."],
      parts: [["WHERE pengguna_id = $1", "Tanpa indeks yang sesuai, database bisa membaca seluruh pesanan."]],
      salah: ["Langsung menambah indeks tanpa melihat rencana."],
      pengingat: "Query lambat: lihat rencana, volume, indeks, dan lock.",
      keywords: "query lambat timeout performa slow",
    }),
    e("deadlock", "Deadlock", "40P01", {
      arti: "Dua transaksi saling menunggu sumber daya yang dikunci pihak lain. PostgreSQL membatalkan salah satunya.",
      kapan: "Dua proses memperbarui baris yang sama dalam urutan berbeda pada saat bersamaan.",
      sql: "-- Transaksi A: UPDATE pesanan 1001, lalu 1002\n-- Transaksi B: UPDATE pesanan 1002, lalu 1001",
      pesan: "ERROR:  deadlock detected\nDETAIL:  Process 4120 waits for ShareLock on transaction 801; blocked by process 4188.\nProcess 4188 waits for ShareLock on transaction 800; blocked by process 4120.",
      hasil: "Satu transaksi dibatalkan; transaksi lain bisa melanjutkan.",
      cek: ["Urutan operasi pada transaksi yang terlibat.", "Panjang transaksi.", "Strategi mengulang transaksi yang dibatalkan."],
      parts: [["lalu 1002", "Urutan berlawanan dengan transaksi B."]],
      salah: ["Menganggap deadlock sebagai bug database. Biasanya urutan penguncian di aplikasi perlu diseragamkan."],
      pengingat: "Deadlock: seragamkan urutan perubahan dan siapkan pengulangan.",
      keywords: "deadlock lock saling menunggu transaksi 40p01",
    }),
    e("koneksi", "Koneksi gagal", "KONEKSI", {
      arti: "Backend tidak berhasil terhubung ke server database, jadi query belum pernah dijalankan.",
      kapan: "Aplikasi baru dijalankan, server database dipindah, atau jaringan bermasalah.",
      sql: "-- Belum ada query yang terkirim; kegagalan terjadi saat membuka koneksi.",
      pesan: 'connection to server at "db.internal.example" (192.0.2.10), port 5432 failed: Connection refused\n\tIs the server running on that host and accepting TCP/IP connections?',
      hasil: "Pesan berasal dari driver/klien, bukan dari query.",
      cek: ["Host dan port.", "Kredensial (tanpa menampilkannya di log).", "Pengaturan TLS.", "Layanan database berjalan dan bisa dijangkau dari server aplikasi."],
      parts: [],
      salah: ["Mencetak connection string lengkap beserta password ke log."],
      pengingat: "Koneksi gagal: query belum jalan; cek host, port, kredensial, TLS, dan layanan.",
      keywords: "koneksi gagal connection refused host port kredensial tls",
    }),
    {
      id: "error-bukan-error",
      title: "Nol baris dan NULL bukan error",
      keyword: "0 BARIS",
      category: "error",
      labels: ["baca"],
      untuk: "SELECT tanpa hasil, UPDATE yang memengaruhi nol baris, dan agregat bernilai NULL adalah hasil yang sah. SQL-nya tidak gagal.",
      kapan: "Endpoint mengembalikan data kosong dan perlu dipastikan apakah itu masalah.",
      sql: "SELECT id, nama\nFROM konser\nWHERE kota = 'Surabaya';",
      parts: [["WHERE kota = 'Surabaya'", "Tidak ada konser di Surabaya pada data awal."]],
      sim: { kind: "read", run: (db) => pick(db.konser.filter((k) => k.kota === "Surabaya"), ["id", "nama"]) },
      hasil: "Nol baris. Bandingkan dengan UPDATE 0 dan SUM yang menghasilkan NULL di catatan lain.",
      salah: ["Mengubah hasil kosong menjadi respons 500."],
      pengingat: "Hasil kosong adalah jawaban, bukan kegagalan.",
      keywords: "data kosong nol baris tidak ada hasil null bukan error",
    },
  ];
}

/* ---------------------------------------------------------------- search */
export const noteById = (id: string) => NOTES.find((n) => n.id === id) ?? null;
export const normalise = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
const searchText = (x: Note) => normalise(`${x.title} ${x.keyword} ${x.keywords} ${x.untuk} ${CATEGORY_LABEL[x.category]}`);
export function findNotes(query: string, list: Note[] = NOTES): Note[] {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  if (!words.length) return list;
  const q = normalise(query).trim();
  return list
    .filter((x) => words.every((w) => searchText(x).includes(w)))
    .map((x) => ({ x, score: (normalise(x.keyword) === q ? 10 : 0) + (normalise(x.title).includes(q) ? 4 : 0) + (normalise(x.keywords).includes(q) ? 2 : 0) }))
    .sort((a, b) => b.score - a.score)
    .map(({ x }) => x);
}

/* ---------------------------------------------------------------- practice setup */
export const SCHEMA = "latihan_tiket";
export const SETUP_SQL = `-- Jalankan di database latihan, bukan database aplikasi.
CREATE SCHEMA IF NOT EXISTS latihan_tiket;
SET search_path TO latihan_tiket;

CREATE TABLE pengguna (
    id    integer PRIMARY KEY,
    nama  text NOT NULL,
    email text
);

CREATE TABLE konser (
    id    integer PRIMARY KEY,
    nama  text NOT NULL,
    kota  text NOT NULL,
    harga integer NOT NULL CHECK (harga >= 0)
);

CREATE TABLE pesanan (
    id           integer PRIMARY KEY,
    pengguna_id  integer NOT NULL REFERENCES pengguna (id),
    konser_id    integer NOT NULL REFERENCES konser (id),
    jumlah       integer NOT NULL CHECK (jumlah > 0),
    harga_satuan integer NOT NULL CHECK (harga_satuan >= 0),
    status       text NOT NULL
        CHECK (status IN ('menunggu_pembayaran', 'dibayar', 'dibatalkan'))
);`;

export const SEED_SQL = `SET search_path TO latihan_tiket;

INSERT INTO pengguna (id, nama, email) VALUES
    (1, 'Andi', 'andi@example.com'),
    (2, 'Budi', 'budi@example.com'),
    (3, 'Citra', NULL);

INSERT INTO konser (id, nama, kota, harga) VALUES
    (101, 'Konser Senja', 'Jakarta', 350000),
    (102, 'Konser Pagi', 'Bandung', 250000);

INSERT INTO pesanan (id, pengguna_id, konser_id, jumlah, harga_satuan, status) VALUES
    (1001, 1, 101, 2, 350000, 'dibayar'),
    (1002, 2, 101, 1, 350000, 'menunggu_pembayaran'),
    (1003, 1, 102, 1, 250000, 'dibayar');`;

/** Returns the three practice tables to the seed rows. Only touches the practice schema. */
export const RESET_SQL = `-- Hanya untuk schema latihan_tiket: kosongkan tiga tabel latihan lalu isi ulang data awal.
SET search_path TO latihan_tiket;

BEGIN;

TRUNCATE pesanan, konser, pengguna;

${SEED_SQL.replace("SET search_path TO latihan_tiket;\n\n", "")}

COMMIT;`;

/* ---------------------------------------------------------------- exercises */
export interface Exercise {
  q: string;
  answer: string;
  /** The note that explains it; its simulation is shown unless `result` is given. */
  note?: string;
  /** Result of this exact answer on the seed data, when it differs from the note's example. */
  result?: (db: Db) => Result;
  why: string;
}
export const EXERCISES: Exercise[] = [
  { q: "Cari konser di Jakarta.", answer: "SELECT id, nama, harga\nFROM konser\nWHERE kota = 'Jakarta';", note: "filter-where", why: "WHERE memilih baris dengan kota Jakarta: hanya Konser Senja (101)." },
  { q: "Tampilkan pesanan Andi yang sudah dibayar.", answer: "SELECT id, jumlah, status\nFROM pesanan\nWHERE pengguna_id = 1\n  AND status = 'dibayar';", note: "filter-and", why: "Dua kondisi digabung AND: 1001 dan 1003." },
  { q: "Gabungkan nama pembeli dengan nama konser.", answer: "SELECT p.id, u.nama AS pembeli, k.nama AS konser\nFROM pesanan AS p\nJOIN pengguna AS u ON u.id = p.pengguna_id\nJOIN konser AS k ON k.id = p.konser_id\nORDER BY p.id;", note: "join-inner", result: (db) => ({ columns: ["id", "pembeli", "konser"], rows: [...db.pesanan].sort(byId).map((p) => [p.id, user(db, p.pengguna_id).nama, concert(db, p.konser_id).nama]) }), why: "JOIN dengan ON yang tepat: 1001 Andi Konser Senja, 1002 Budi Konser Senja, 1003 Andi Konser Pagi." },
  { q: "Tampilkan pengguna yang belum mempunyai pesanan.", answer: "SELECT u.id, u.nama\nFROM pengguna AS u\nLEFT JOIN pesanan AS p ON p.pengguna_id = u.id\nWHERE p.id IS NULL;", note: "join-tanpa-pasangan", why: "LEFT JOIN mempertahankan semua pengguna, IS NULL memilih yang tanpa pasangan: Citra." },
  { q: "Hitung total pembayaran Andi.", answer: "SELECT SUM(jumlah * harga_satuan) AS total_dibayar\nFROM pesanan\nWHERE pengguna_id = 1\n  AND status = 'dibayar';", note: "ringkas-group-by", result: (db) => ({ columns: ["total_dibayar"], rows: [[db.pesanan.filter((p) => p.pengguna_id === 1 && p.status === "dibayar").reduce((x, p) => x + total(p), 0)]] }), why: "700000 + 250000 = 950000, memakai harga_satuan saat membeli." },
  { q: "Ubah pesanan yang masih menunggu menjadi dibatalkan.", answer: UPDATE_1002, note: "tulis-update", why: "WHERE id dan kondisi status membatasi target; RETURNING menunjukkan 1002 kini dibatalkan (UPDATE 1)." },
  { q: "Coba perubahan dalam transaksi, lalu batalkan.", answer: "BEGIN;\nUPDATE pesanan SET status = 'dibatalkan'\nWHERE id = 1002 AND status = 'menunggu_pembayaran';\nSELECT id, status FROM pesanan WHERE id = 1002;\nROLLBACK;\n\nSELECT id, status FROM pesanan WHERE id = 1002;", note: "transaksi-rollback", why: "Setelah ROLLBACK, 1002 kembali menunggu_pembayaran." },
  { q: "Jelaskan mengapa input pengguna harus menjadi parameter.", answer: "SELECT id, nama FROM pengguna WHERE nama = $1;\n-- nilai input dikirim terpisah melalui driver", note: "backend-injection", result: () => ({ columns: ["id", "nama"], rows: [] }), why: "Parameter membuat input selalu diperlakukan sebagai nilai, sehingga tidak bisa mengubah arti query (SQL injection). Contoh: input ' OR '1'='1 dicari sebagai nama apa adanya, jadi hasilnya nol baris." },
];

export const REMINDERS: [string, string][] = [
  ["SELECT", "ambil kolom."],
  ["FROM", "pilih sumber."],
  ["WHERE", "saring baris."],
  ["JOIN", "hubungkan data."],
  ["GROUP BY", "kelompokkan."],
  ["ORDER BY", "urutkan."],
  ["INSERT", "tambahkan."],
  ["UPDATE", "ubah."],
  ["DELETE", "hapus baris."],
  ["COMMIT", "simpan transaksi."],
  ["ROLLBACK", "batalkan perubahan yang belum di-commit."],
];

export const ANALOGY: [string, string][] = [
  ["Database", "kumpulan arsip."],
  ["Tabel", "kelompok catatan dengan struktur tertentu."],
  ["Baris", "satu catatan."],
  ["Kolom", "bagian informasi pada catatan."],
  ["Query", "instruksi untuk membaca atau mengelola catatan."],
];

/** Runs a "steps" simulation from a given start. BEGIN keeps a snapshot, ROLLBACK restores it. */
export function runSteps(sim: Extract<Sim, { kind: "steps" }>, start: Db) {
  let db = start;
  let snapshot: Db | null = null;
  return sim.steps.map((s) => {
    const head = s.sql.trim().toUpperCase();
    let tag: string | undefined;
    let result: Result | undefined;
    if (head.startsWith("BEGIN")) {
      snapshot = db;
      tag = "BEGIN";
    } else if (head.startsWith("ROLLBACK")) {
      db = snapshot ?? db;
      snapshot = null;
      tag = "ROLLBACK";
    } else if (head.startsWith("COMMIT")) {
      snapshot = null;
      tag = "COMMIT";
    } else if (s.run) {
      const out = s.run(db);
      if (out.db) db = out.db;
      tag = out.tag;
      result = out.result;
    }
    return { sql: s.sql, note: s.note, tag, result, db };
  });
}
