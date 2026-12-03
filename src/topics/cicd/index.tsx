import { formatNumber } from "../../content/ui";
import type { Bilingual, Lang } from "../../content/topic";
import type { DetailsProps, Metric, TopicModule } from "../types";
import type { ViewParts } from "../view-parts";
import { advance, approve, latest, push, rollback, ROLLOUT, RECOVERY, visitorVersion, type CicdLog, type CicdSim, type JobId } from "./model";
import { CICD_STEPS } from "./scenarios";
import { CICD_LESSON } from "./lesson";

const same = (text: string): Bilingual => ({ id: text, en: text });

const GLOSSARY: Record<string, { term: Bilingual; definition: Bilingual }> = {
  deployment: { term: same("Deployment"), definition: same("Proses memasang atau memperbarui aplikasi pada lingkungan tujuan, misalnya server yang melayani pengguna.") },
  ci: { term: same("CI (Continuous Integration)"), definition: same("Praktik menggabungkan perubahan kecil secara rutin ke kode bersama, disertai pemeriksaan otomatis untuk menemukan masalah lebih awal.") },
  artifact: { term: same("Artifact"), definition: same("Paket hasil build yang siap dipasang, misalnya berkas hasil build atau container image.") },
};

const PARTS: Record<string, { name: Bilingual; role: Bilingual }> = {
  laptop: { name: same("Laptop developer"), role: same("Lingkungan development: tempat Andi membuat dan mencoba perubahan.") },
  repo: { name: same("Repositori Git"), role: same("Tempat kode dan riwayat perubahannya dikelola bersama; perubahan ditinjau lewat pull request.") },
  checks: { name: same("Pemeriksaan (CI)"), role: same("Lint dan tes otomatis yang dijalankan pada revisi yang diajukan.") },
  build: { name: same("Build"), role: same("Menyiapkan paket rilis (artifact) dari satu revisi kode.") },
  artifact: { name: same("Artifact"), role: same("Paket hasil build. Paket yang sama dipasang ke staging dan production.") },
  staging: { name: same("Staging"), role: same("Lingkungan percobaan yang terpisah dari layanan pengguna.") },
  gate: { name: same("Gerbang production"), role: same("Persetujuan manusia (continuous delivery) atau otomatis (continuous deployment).") },
  production: { name: same("Production"), role: same("Lingkungan yang melayani pengguna; di sini dua instance yang diperbarui bergantian.") },
  screens: { name: same("Layar"), role: same("Website di laptop Andi dan website yang dilihat pengunjung.") },
  jobs: { name: same("Pekerjaan pipeline"), role: same("Status setiap pekerjaan: Belum dimulai, Berjalan, Lolos, Gagal, atau Menunggu persetujuan.") },
  monitor: { name: same("Pemantauan"), role: same("Indikator setelah rilis. Angka simulasi, bukan pengukuran.") },
};

const VIEW_PARTS: ViewParts = {
  laptop: { analogy: "Meja resep Andi", system: "Laptop developer", role: PARTS.laptop.role.id },
  repo: { analogy: "Buku resep bersama", system: "Repositori Git", role: PARTS.repo.role.id },
  checks: { analogy: "Pemeriksaan resep", system: "Pipeline CI", role: PARTS.checks.role.id },
  build: { analogy: "Dapur pusat", system: "Build", role: PARTS.build.role.id },
  artifact: { analogy: "Paket menu", system: "Artifact", role: PARTS.artifact.role.id },
  staging: { analogy: "Cabang percobaan", system: "Staging", role: PARTS.staging.role.id },
  production: { analogy: "Cabang pelanggan", system: "Production", role: PARTS.production.role.id },
};

const JOB_LABEL: Partial<Record<JobId, string>> = { lint: "Kualitas kode", testSearch: "Tes pencarian", testEmpty: "Tes kota tidak ditemukan", build: "Build", deployStaging: "Deploy staging", approval: "Gerbang production", rollout: "Rolling deployment", monitor: "Pemantauan", rollback: "Rollback" };

function stateTitle(sim: CicdSim) {
  if (sim.jobs.rollback.status === "run") return `Pemulihan: ${RECOVERY[sim.recoveryStep]}`;
  if (sim.jobs.rollback.status === "ok") return "Layanan kembali ke versi 1";
  if (sim.jobs.monitor.status === "fail") return "Error meningkat setelah rilis";
  if (sim.jobs.monitor.status === "run") return "Memantau versi baru";
  if (sim.jobs.monitor.status === "ok") return "Versi baru sehat";
  if (sim.jobs.rollout.status === "run") return ROLLOUT[sim.rolloutStep];
  if (sim.jobs.rollout.status === "ok") return "Production menjalankan versi 2";
  if (sim.jobs.approval.status === "wait") return "Siap dirilis — menunggu persetujuan";
  const running = (Object.keys(sim.jobs) as JobId[]).find((j) => sim.jobs[j].status === "run");
  if (running) return `Berjalan: ${JOB_LABEL[running] ?? running}`;
  if (sim.jobs.testSearch.status === "fail") return "Tes gagal — pipeline berhenti";
  if (sim.tokens.some((t) => t.kind === "commit")) return "Commit dikirim ke repositori";
  return latest(sim) ? "Menunggu langkah berikutnya" : "Versi 2 masih di laptop";
}
const readout = (sim: CicdSim, lang: Lang) => `t = ${formatNumber(lang, sim.t, 1)} dtk · simulasi lokal, tidak ada deployment sungguhan`;

function Details({ runtime }: DetailsProps<CicdSim>) {
  return (
    <div className="explore">
      <div className="control">
        <span className="control-label">Coba</span>
        <button type="button" className="button" onClick={() => runtime.act((s: CicdSim) => push(s, true))}>
          Kirim commit benar
        </button>
        <button type="button" className="button" onClick={() => runtime.act((s: CicdSim) => push(s, false))}>
          Kirim commit bermasalah
        </button>
        <button type="button" className="button" onClick={() => runtime.act((s: CicdSim) => approve(s))}>
          Setujui deployment
        </button>
        <button type="button" className="button" onClick={() => runtime.act((s: CicdSim) => rollback(s))}>
          Rollback
        </button>
      </div>
      <p className="muted small">Simulasi lokal — tidak ada repositori, server, atau deployment sungguhan.</p>
    </div>
  );
}

export const cicd: TopicModule<CicdSim> = {
  slug: "ci-cd",
  fig: "Fig 16",
  aspect: 640 / 420,
  meta: {
    category: same("Operasional"),
    title: same("Dari Kode ke Website: Bagaimana Fitur Baru Sampai ke Pengguna?"),
    summary: same("Andi menambahkan pencarian kota ke website Konser Senja. Ikuti perubahannya dari laptop, lewat pemeriksaan otomatis, build, staging, dan production, sampai rollback ketika rilis bermasalah."),
    level: same("Dasar"),
    minutes: 15,
    outcomes: { id: CICD_LESSON.outcomes, en: CICD_LESSON.outcomes },
  },
  stepContent: CICD_LESSON.steps.map((step) => ({ key: step.key, title: same(step.title), body: { id: step.body, en: step.body }, observe: { id: [step.observe], en: [step.observe] } })),
  closing: { title: same("Ringkasan"), points: { id: CICD_LESSON.summary, en: CICD_LESSON.summary }, limitsTitle: same("Batas penyederhanaan"), limits: { id: CICD_LESSON.simplifications, en: CICD_LESSON.simplifications } },
  glossary: GLOSSARY,
  parts: PARTS,
  partOrder: ["laptop", "repo", "checks", "build", "artifact", "staging", "gate", "production", "screens", "jobs", "monitor"],
  legend: [],
  dualView: true,
  analogyViewLabel: "Analogi dapur & cabang",
  systemViewLabel: "Cara kerja aplikasi",
  viewParts: VIEW_PARTS,
  viewLegend: [
    { swatch: "request", text: "commit / artifact bergerak" },
    { swatch: "response", text: "lolos" },
    { swatch: "fail", text: "gagal" },
  ],
  steps: CICD_STEPS,
  advance: (sim, dt) => {
    advance(sim, dt);
  },
  onExplore: () => undefined,
  announce: (raw) => {
    const e = raw as CicdLog;
    if (e.kind === "job" && (e.status === "fail" || e.status === "wait")) return same(`${JOB_LABEL[e.job] ?? e.job}: ${e.status === "fail" ? "gagal" : "menunggu persetujuan"}${e.note ? `. ${e.note}` : ""}.`);
    if (e.kind === "artifact") return same(`Artifact versi ${e.version} dibuat dari revisi ${e.rev}.`);
    if (e.kind === "version") return same(`${e.where === "production" ? "Production" : "Staging"} sekarang menjalankan versi ${e.version}.`);
    return null;
  },
  stateTitle: (sim) => stateTitle(sim),
  readout,
  heldNote: same("Demonstrasi selesai."),
  Details,
  loadFigure: () => import("./system"),
  loadSystem: () => import("./system"),
  fallbackImage: (theme) => `${import.meta.env.BASE_URL}ci-cd-${theme}.png`,
  lesson: CICD_LESSON,
  metrics: (sim): Metric[] => [
    { label: "Revisi terakhir", value: latest(sim)?.rev ?? null },
    { label: "Staging", value: `versi ${sim.staging}` },
    { label: "Production", value: sim.instances.map((i) => `${i.id} v${i.version}`).join(" · ") },
    { label: "Pengunjung melihat", value: `versi ${visitorVersion(sim)}` },
  ],
  docTitle: same("CI/CD · Alur"),
  shortName: "CI/CD & Deployment",
  scrollHint: same(""),
};
