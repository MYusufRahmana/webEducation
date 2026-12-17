import { HTTP_NOTES, INTERNAL_NOTES, NOTES } from "./respons-api/data";
import { ResponsApiPage, SLUG } from "./respons-api/Page";
import { FILTER_LABEL, HEADERS, METHODS, NOTES as MH_NOTES } from "./method-header/data";
import { MethodHeaderPage, SLUG as MH_SLUG } from "./method-header/Page";
import { COMMANDS as TJ_COMMANDS, FILTER_LABEL as TJ_FILTER, NOTES as TJ_NOTES, PROBLEMS as TJ_PROBLEMS } from "./troubleshooting/data";
import { SLUG as TJ_SLUG, TroubleshootingPage } from "./troubleshooting/Page";
import { CATEGORY_LABEL as SQL_CATEGORY, NOTES as SQL_NOTES } from "./sql/data";
import { SLUG as SQL_SLUG, SqlPage } from "./sql/Page";
import type { ReferenceModule } from "./types";

export const methodHeader: ReferenceModule = {
  slug: MH_SLUG,
  category: "komunikasi",
  title: "HTTP Method & Header: Cara Membaca Permintaan API",
  shortName: "Method & Header",
  summary: "Catatan referensi tentang bagian-bagian request: method, endpoint, header, dan body. Cari GET, Content-Type, token, cookie, atau cache, lalu lihat contoh dan kesalahan umumnya.",
  level: "Referensi",
  minutes: 10,
  countLabel: `${METHODS.length + HEADERS.length} catatan`,
  image: (theme) => `${import.meta.env.BASE_URL}method-header-${theme}.png`,
  searchEntries: () =>
    MH_NOTES.map((n) => ({
      title: n.kind === "method" ? `Method ${n.name}` : `Header ${n.name}`,
      snippet: n.arti,
      text: `${n.keywords} ${n.pengingat} ${FILTER_LABEL[n.filter]}`,
      item: n.id,
    })),
  Page: MethodHeaderPage,
};

export const responsApi: ReferenceModule = {
  slug: SLUG,
  category: "komunikasi",
  title: "Respons API: Arti Kode dan Cara Menanganinya",
  shortName: "Respons API",
  summary: "Catatan referensi untuk frontend, backend, dan QA: arti status HTTP dan kode internal aplikasi, contoh respons, serta tindakan yang tepat. Cari langsung kode yang kamu temui.",
  level: "Referensi",
  minutes: 10,
  countLabel: `${HTTP_NOTES.length + INTERNAL_NOTES.length} catatan`,
  image: (theme) => `${import.meta.env.BASE_URL}respons-api-${theme}.png`,
  searchEntries: () =>
    NOTES.map((n) => ({
      title: n.kind === "http" ? `HTTP ${n.code} ${n.name}` : `Kode internal ${n.code} ${n.name}`,
      snippet: n.arti,
      text: `${n.keywords} ${n.kind === "http" ? n.contoh : `HTTP ${n.http} ${n.area}`}`,
      item: n.id,
    })),
  Page: ResponsApiPage,
};

export const troubleshooting: ReferenceModule = {
  slug: TJ_SLUG,
  category: "jaringan",
  title: "Jaringan Bermasalah? Periksa dari Sini.",
  shortName: "Troubleshooting Jaringan",
  summary: "Kumpulan perintah Windows, cara membaca hasil, dan langkah penanganan masalah jaringan: IP, gateway, DNS, jalur, port, Wi-Fi, dan IP bentrok.",
  level: "Referensi",
  minutes: 12,
  countLabel: `${TJ_COMMANDS.length + TJ_PROBLEMS.length} catatan`,
  image: (theme) => `${import.meta.env.BASE_URL}troubleshooting-jaringan-${theme}.png`,
  searchEntries: () =>
    TJ_NOTES.map((n) => ({
      title: n.kind === "cmd" ? `${n.shell}: ${n.cmd}` : `Masalah: ${n.title}`,
      snippet: n.kind === "cmd" ? n.untuk : n.gejala,
      text: `${n.keywords} ${TJ_FILTER[n.filter]}`,
      item: n.id,
    })),
  Page: TroubleshootingPage,
};

export const sqlBackend: ReferenceModule = {
  slug: SQL_SLUG,
  category: "data",
  title: "SQL untuk Backend: Dari Mencari Data sampai Menyimpan Pesanan",
  shortName: "SQL untuk Backend",
  summary: "Catatan SQL (PostgreSQL) dengan satu kasus toko tiket konser: membaca, menyaring, JOIN, merangkum, menulis data, transaksi, query berparameter, error umum, dan performa dasar.",
  level: "Referensi",
  minutes: 15,
  countLabel: `${SQL_NOTES.length} catatan`,
  image: (theme) => `${import.meta.env.BASE_URL}sql-backend-${theme}.png`,
  searchEntries: () =>
    SQL_NOTES.map((n) => ({
      title: `SQL: ${n.title}`,
      snippet: n.untuk,
      text: `${n.keyword} ${n.keywords} ${SQL_CATEGORY[n.category]}`,
      item: n.id,
    })),
  Page: SqlPage,
};

/** In catalogue order: the request reference comes before the response reference. */
export const REFERENCES: ReferenceModule[] = [methodHeader, responsApi, troubleshooting, sqlBackend];

/** The simulation that the response reference replaced lived at ?topik=request-gagal. */
const ALIASES: Record<string, string> = { "request-gagal": "respons-api" };
export const referenceBySlug = (slug: string) => REFERENCES.find((r) => r.slug === (ALIASES[slug] ?? slug)) ?? null;
