import { HTTP_NOTES, INTERNAL_NOTES, NOTES } from "./respons-api/data";
import { ResponsApiPage, SLUG } from "./respons-api/Page";
import { FILTER_LABEL, HEADERS, METHODS, NOTES as MH_NOTES } from "./method-header/data";
import { MethodHeaderPage, SLUG as MH_SLUG } from "./method-header/Page";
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

/** In catalogue order: the request reference comes before the response reference. */
export const REFERENCES: ReferenceModule[] = [methodHeader, responsApi];

/** The simulation that the response reference replaced lived at ?topik=request-gagal. */
const ALIASES: Record<string, string> = { "request-gagal": "respons-api" };
export const referenceBySlug = (slug: string) => REFERENCES.find((r) => r.slug === (ALIASES[slug] ?? slug)) ?? null;
