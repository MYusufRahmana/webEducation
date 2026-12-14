import { formatNumber } from "../../content/ui";
import type { Bilingual, Lang } from "../../content/topic";
import type { DetailsProps, Metric, TopicModule } from "../types";
import type { ViewParts } from "../view-parts";
import { advance, chooseBitrate, play, restart, throughput, type StreamLog, type StreamSim } from "./model";
import { STREAM_STEPS } from "./scenarios";
import { STREAM_LESSON } from "./lesson";

const same = (text: string): Bilingual => ({ id: text, en: text });

const GLOSSARY: Record<string, { term: Bilingual; definition: Bilingual }> = {
  cdn: { term: same("CDN"), definition: same("Content Delivery Network: jaringan server distribusi yang menyediakan salinan konten lebih dekat ke penonton.") },
  buffer: { term: same("Buffer"), definition: same("Video yang sudah diterima tetapi belum diputar.") },
  bitrate: { term: same("Bitrate"), definition: same("Banyaknya data per detik video, misalnya 5 Mbps.") },
};

const PARTS: Record<string, { name: Bilingual; role: Bilingual }> = {
  origin: { name: same("Penyimpanan asal"), role: same("Tempat episode dan versi bitrate-nya disimpan; sumber salinan untuk CDN.") },
  single: { name: same("Satu server pusat"), role: same("Semua penonton dilayani dari satu tempat dengan kapasitas terbatas.") },
  cdn: { name: same("Server CDN"), role: same("Server distribusi yang menyimpan salinan dan melayani sebagian penonton.") },
  viewers: { name: same("Penonton"), role: same("Kelompok penonton yang dilayani setiap server.") },
  device: { name: same("Perangkat Andi"), role: same("Pemutar, buffer, dan indikator kondisi tontonan Andi.") },
  segments: { name: same("Segmen"), role: same("Bagian video 4 detik (simulasi) yang diambil bertahap.") },
  buffer: { name: same("Buffer"), role: same("Cadangan video yang sudah diterima tetapi belum diputar; dibatasi 20 detik.") },
  bitrate: { name: same("Bitrate"), role: same("Versi 1, 3, atau 5 Mbps untuk segmen yang sama.") },
  path: { name: same("Jalur data"), role: same("Server, jaringan penyedia internet, Wi-Fi rumah, dan perangkat.") },
  demand: { name: same("Kebutuhan pengiriman"), role: same("Jumlah penonton × bitrate, sebagai ilustrasi rata-rata.") },
};

const VIEW_PARTS: ViewParts = {
  origin: { analogy: "Gudang pusat", system: "Penyimpanan asal", role: PARTS.origin.role.id },
  cdn: { analogy: "Cabang distribusi", system: "Server CDN", role: PARTS.cdn.role.id },
  segments: { analogy: "Paket bagian episode", system: "Segmen video", role: PARTS.segments.role.id },
  buffer: { analogy: "Rak cadangan di rumah", system: "Buffer perangkat", role: PARTS.buffer.role.id },
  bitrate: { analogy: "Paket besar atau kecil", system: "Bitrate", role: PARTS.bitrate.role.id },
  device: { analogy: "Rumah Andi", system: "Perangkat Andi", role: PARTS.device.role.id },
};

function stateTitle(sim: StreamSim) {
  const p = sim.player;
  if (p.state === "idle") return `${sim.viewers.toLocaleString("id-ID")} penonton menekan Play`;
  if (p.state === "menyiapkan") return "Menyiapkan: mengisi cadangan awal";
  if (p.state === "mengisi") return "Mengisi ulang buffer";
  if (sim.fault === "perangkat") return "Memutar, tetapi perangkat tersendat";
  return sim.slow ? "Memutar dengan koneksi lambat" : "Memutar";
}
const readout = (sim: StreamSim, lang: Lang) => `waktu virtual ${formatNumber(lang, sim.t, 1)} dtk (2×) · simulasi, bukan pengukuran`;

function Details({ runtime }: DetailsProps<StreamSim>) {
  return (
    <div className="explore">
      <div className="control">
        <span className="control-label">Coba</span>
        <button type="button" className="button" onClick={() => runtime.act((s: StreamSim) => play(s))}>
          Putar
        </button>
        <button type="button" className="button" onClick={() => runtime.act((s: StreamSim) => void (s.slow = !s.slow))}>
          Perlambat / pulihkan
        </button>
        <button type="button" className="button" onClick={() => runtime.act((s: StreamSim) => restart(s))}>
          Mulai ulang tontonan
        </button>
      </div>
      <p className="muted small">Simulasi lokal — tidak ada video atau koneksi streaming sungguhan.</p>
    </div>
  );
}

export const streaming: TopicModule<StreamSim> = {
  slug: "streaming-video",
  fig: "Fig 17",
  aspect: 640 / 420,
  pace: 2,
  meta: {
    category: same("Jaringan"),
    title: same("10.000 Orang Menonton Film yang Sama, Mengapa Tetap Lancar?"),
    summary: same("Ikuti Andi menonton episode baru di layanan fiktif Layar: CDN membagi pengiriman, segmen dan buffer menahan gangguan, dan bitrate menyesuaikan koneksi."),
    level: same("Dasar"),
    minutes: 15,
    outcomes: { id: STREAM_LESSON.outcomes, en: STREAM_LESSON.outcomes },
  },
  stepContent: STREAM_LESSON.steps.map((step) => ({ key: step.key, title: same(step.title), body: { id: step.body, en: step.body }, observe: { id: [step.observe], en: [step.observe] } })),
  closing: { title: same("Ringkasan"), points: { id: STREAM_LESSON.summary, en: STREAM_LESSON.summary }, limitsTitle: same("Batas penyederhanaan"), limits: { id: STREAM_LESSON.simplifications, en: STREAM_LESSON.simplifications } },
  glossary: GLOSSARY,
  parts: PARTS,
  partOrder: ["origin", "single", "cdn", "viewers", "device", "segments", "buffer", "bitrate", "path", "demand"],
  legend: [],
  dualView: true,
  analogyViewLabel: "Analogi distribusi",
  systemViewLabel: "Cara kerja streaming",
  viewParts: VIEW_PARTS,
  viewLegend: [
    { swatch: "request", text: "segmen dikirim" },
    { swatch: "referral", text: "permintaan segmen" },
    { swatch: "response", text: "distribusi salinan" },
  ],
  steps: STREAM_STEPS,
  advance: (sim, dt) => {
    advance(sim, dt);
  },
  onExplore: () => undefined,
  announce: (raw) => {
    const e = raw as StreamLog;
    if (e.kind === "state") return e.state === "mengisi" ? same("Cadangan habis: mengisi ulang buffer.") : e.state === "memutar" ? same("Video diputar.") : null;
    if (e.kind === "copy") return same(`Salinan episode siap di CDN ${e.server}.`);
    return null;
  },
  stateTitle: (sim) => stateTitle(sim),
  readout,
  heldNote: same("Demonstrasi selesai."),
  Details,
  loadFigure: () => import("./system"),
  loadSystem: () => import("./system"),
  fallbackImage: (theme) => `${import.meta.env.BASE_URL}streaming-video-${theme}.png`,
  lesson: STREAM_LESSON,
  metrics: (sim): Metric[] => {
    const p = sim.player;
    return [
      { label: "Bitrate", value: p.state === "idle" ? null : `${p.last ?? chooseBitrate(sim)} Mbps` },
      { label: "Cadangan", value: p.state === "idle" ? null : `${p.buffer.toFixed(1).replace(".", ",")} dtk`, warn: p.state !== "idle" && p.buffer < 4 },
      { label: "Unduhan Andi", value: p.state === "idle" ? null : `${throughput(sim).rate.toFixed(1).replace(".", ",")} Mbps` },
      { label: "Buffering", value: p.state === "idle" ? null : `${p.rebuffers}×`, warn: p.rebuffers > 0 },
    ];
  },
  docTitle: same("Streaming Video · Alur"),
  shortName: "Streaming Video",
  scrollHint: same(""),
};
