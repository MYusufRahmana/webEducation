import type { FigureStageProps } from "../types";
import {
  approve,
  CHECKS,
  latest,
  progressOf,
  push,
  RECOVERY,
  rollback,
  ROLLOUT,
  runScenario,
  setMode,
  STAGING_CHECKS,
  startMonitor,
  stepNext,
  visitorVersion,
  type CicdSim,
  type JobId,
  type Spot,
  type Status,
} from "./model";
import { esc, floor, makeFrame, partAttrs, type Visual } from "../../figure/system/iso";
import { SystemStage, type SystemSpec } from "../../figure/system/SystemStage";

/*
 * One step, one focus. The six stations stay in place as a simple row (a column on a phone): icon,
 * short name and one status. Below them a single wide panel shows only what the step is about — the two
 * screens, the commit, the checks, the artifact, staging, the gate, the rollout, monitoring or the
 * rollback — in large type. Every status is written in words with an icon; colour only helps.
 */
const F = makeFrame([[0, 0, 0], [30, 0, 0], [0, 30, 0], [30, 30, 0]], 21);
const [OX, OY] = (() => {
  const [vx, vy, vw, vh] = F.viewBox;
  return [vx + (vw - 940) / 2, vy + (vh - 400) / 2];
})();
const r1 = (n: number) => Math.round(n * 10) / 10;
const X = (x: number) => r1(OX + x);
const Y = (y: number) => r1(OY + y);
const narrowNow = () => typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Layout {
  narrow: boolean;
  W: number;
  stations: Record<Spot, Box>;
  panelY: number;
}
const SPOTS: Spot[] = ["laptop", "repo", "checks", "build", "staging", "production"];
function layout(narrow: boolean, buttonRows: number): Layout {
  const top = 14 + buttonRows * 34 + (buttonRows ? 8 : 0);
  if (!narrow) {
    const y = Math.max(54, top + 6);
    const stations = Object.fromEntries(SPOTS.map((s, i) => [s, { x: i * 160, y, w: 146, h: 76 }])) as Record<Spot, Box>;
    return { narrow, W: 946, stations, panelY: y + 98 };
  }
  const y = top + 6;
  const stations = Object.fromEntries(SPOTS.map((s, i) => [s, { x: 0, y: y + i * 62, w: 360, h: 50 }])) as Record<Spot, Box>;
  return { narrow, W: 360, stations, panelY: y + 6 * 62 + 14 };
}

/* ---------------------------------------------------------------- words */
const STATUS_TEXT: Record<Status, string> = { idle: "Belum dimulai", run: "Berjalan", ok: "Lolos", fail: "Gagal", wait: "Menunggu persetujuan" };
const STATUS_ICON: Record<Status, string> = { idle: "○", run: "◐", ok: "✓", fail: "✗", wait: "⏸" };
const NAME: Record<Spot, [string, string]> = {
  laptop: ["Laptop Andi", "Meja resep"],
  repo: ["Repositori", "Buku resep"],
  checks: ["Pemeriksaan", "Uji resep"],
  build: ["Build", "Dapur pusat"],
  staging: ["Staging", "Cabang coba"],
  production: ["Production", "Cabang utama"],
};
const JOB: Record<JobId, [string, string]> = {
  lint: ["Struktur dan kualitas kode", "Kerapian resep"],
  testSearch: ["Tes: pencarian kota", "Uji: hasil cari kota"],
  testEmpty: ["Tes: kota tidak ditemukan", "Uji: kota yang tidak ada"],
  build: ["Build artifact", "Siapkan paket menu"],
  deployStaging: ["Pasang artifact di staging", "Pasang paket di cabang coba"],
  stagingPage: ["Halaman bisa dibuka", "Cabang bisa melayani"],
  stagingSearch: ["Pencarian kota sesuai (data latihan)", "Menu kota sesuai"],
  stagingConfig: ["Konfigurasi lingkungan tersedia", "Perlengkapan cabang ada"],
  approval: ["Gerbang ke production", "Izin buka di cabang utama"],
  rollout: ["Rolling deployment", "Ganti konter satu per satu"],
  monitor: ["Pemantauan", "Pantau pelanggan"],
  rollback: ["Rollback ke versi 1", "Kembali ke paket menu v1"],
};
const CONCERTS: [string, string][] = [
  ["Konser Senja", "Jakarta"],
  ["Malam Jazz", "Bandung"],
  ["Akustik Pagi", "Jakarta"],
];
function agg(sim: CicdSim, jobs: JobId[]): Status {
  const s = jobs.map((j) => sim.jobs[j].status);
  if (s.includes("fail")) return "fail";
  if (s.includes("run")) return "run";
  if (s.includes("wait")) return "wait";
  if (s.every((x) => x === "ok")) return "ok";
  if (s.some((x) => x === "ok")) return "run";
  return "idle";
}
function wrap(text: string, n: number) {
  const out: string[] = [];
  let cur = "";
  for (const word of text.split(" ")) {
    if ((cur + " " + word).trim().length > n) (out.push(cur.trim()), (cur = ""));
    cur += " " + word;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/* ---------------------------------------------------------------- drawing helpers */
const t = (x: number, y: number, text: string, cls = "cd-t") => `<text class="sys-card-text ${cls}" x="${r1(x)}" y="${r1(y)}">${esc(text)}</text>`;
function pill(x: number, y: number, w: number, status: Status | "neutral", text: string, big = false) {
  const h = big ? 28 : 24;
  const icon = status === "neutral" ? "" : `<text class="cd-pill-icon" x="11" y="${h / 2 + 5}">${STATUS_ICON[status]}</text>`;
  return `<g class="cd-status" data-status="${status}" transform="translate(${r1(x)} ${r1(y)})"><rect width="${r1(w)}" height="${h}" rx="${h / 2}"/>${icon}<text class="cd-pill-text" x="${status === "neutral" ? 12 : 27}" y="${h / 2 + 5}">${esc(text)}</text></g>`;
}
/** A job line: icon, name, and the status in words. */
function jobRow(x: number, y: number, w: number, status: Status, label: string) {
  return `<g class="cd-job" data-status="${status}"><rect x="${r1(x)}" y="${r1(y - 17)}" width="${r1(w)}" height="26" rx="7"/><text class="cd-row-icon" x="${r1(x + 10)}" y="${r1(y + 1)}">${STATUS_ICON[status]}</text>${t(x + 30, y + 1, label)}${t(x + w - 10, y + 1, STATUS_TEXT[status], "cd-t strong cd-right")}</g>`;
}
function button(key: string, action: string, x: number, y: number, label: string, primary = false, disabled = false) {
  const w = label.length * 6.8 + 28;
  return `<g class="sys-pill fig-button${primary ? " primary" : ""}${disabled ? " disabled" : ""}" data-key="${key}"${disabled ? "" : ` data-action="${action}" role="button" tabindex="0"`} aria-label="${esc(label)}"${disabled ? ' aria-disabled="true"' : ""} transform="translate(${X(x)} ${Y(y - 14)})"><rect class="sys-pill-drop" x="1.5" y="2.5" width="${r1(w)}" height="28" rx="14"/><rect class="fig-button-bg" width="${r1(w)}" height="28" rx="14"/><text x="${r1(w / 2)}" y="18.5">${esc(label)}</text></g>`;
}

/* ---------------------------------------------------------------- stations */
function stationStatus(sim: CicdSim, spot: Spot, A: boolean): [Status | "neutral", string] {
  const c = latest(sim);
  switch (spot) {
    case "laptop":
      return ["neutral", A ? "Resep v2" : "Versi 2"];
    case "repo":
      return c ? [c.review === "disetujui" ? "ok" : "run", c.review === "disetujui" ? "Disetujui" : "Review"] : ["idle", "Belum ada"];
    case "checks": {
      const s = agg(sim, CHECKS);
      return [s, STATUS_TEXT[s]];
    }
    case "build": {
      const s = sim.jobs.build.status;
      return [s, s === "ok" ? `${A ? "Paket" : "Artifact"} v2` : STATUS_TEXT[s]];
    }
    case "staging": {
      const s = agg(sim, ["deployStaging", ...STAGING_CHECKS]);
      return [s, s === "idle" ? `Versi ${sim.staging}` : s === "ok" ? `Lolos · v${sim.staging}` : STATUS_TEXT[s]];
    }
    case "production": {
      const vs = [...new Set(sim.instances.map((i) => i.version))].map((v) => `v${v}`).join("+");
      if (sim.jobs.rollback.status === "run") return ["run", `Pulihkan · ${vs}`];
      if (sim.jobs.rollout.status === "run") return ["run", `Rollout · ${vs}`];
      if (sim.jobs.approval.status === "wait") return ["wait", "Menunggu"];
      if (sim.jobs.monitor.status === "fail") return ["fail", `Bermasalah · ${vs}`];
      return ["ok", `Melayani ${vs}`];
    }
  }
}
const ICON: Record<Spot, string> = {
  laptop: '<rect x="-7" y="-6" width="14" height="9" rx="1.5"/><path d="M-9 5h18"/>',
  repo: '<circle cx="-4" cy="-5" r="2"/><circle cx="-4" cy="5" r="2"/><circle cx="5" cy="-1" r="2"/><path d="M-4-3v6M-4-1c0-3 4-2 7-1"/>',
  checks: '<path d="M-6 0l4 4 8-8"/>',
  build: '<path d="M-7-3l7-4 7 4v7l-7 4-7-4z"/><path d="M-7-3l7 4 7-4M0 1v7"/>',
  staging: '<rect x="-7" y="-6" width="14" height="12" rx="2"/><path d="M-4 0h8M-4-3h5M-4 3h3"/>',
  production: '<rect x="-7" y="-7" width="14" height="5.5" rx="1.5"/><rect x="-7" y="1.5" width="14" height="5.5" rx="1.5"/>',
};
function station(sim: CicdSim, spot: Spot, L: Layout, v: Visual, focus: Spot[]) {
  const A = v.analogy;
  const b = L.stations[spot];
  const [status, text] = stationStatus(sim, spot, A);
  const on = focus.includes(spot);
  let body = `<g class="cd-icon" transform="translate(20 ${L.narrow ? 25 : 22})"><circle r="12"/>${ICON[spot]}</g>`;
  if (!L.narrow) {
    body += t(40, 27, NAME[spot][A ? 1 : 0], "cd-name");
    body += pill(8, 42, b.w - 16, status, text);
  } else {
    body += t(42, 31, NAME[spot][A ? 1 : 0], "cd-name");
    const w = text.length * 7 + 40;
    body += pill(b.w - w - 10, 13, w, status, text);
  }
  return `<g class="sys-pill sys-card cd-station" data-key="st-${spot}"${on ? " data-focus" : ""}${partAttrs(spot, v)} transform="translate(${X(b.x)} ${Y(b.y)})"><rect class="sys-pill-drop" x="2" y="3" width="${b.w}" height="${b.h}" rx="10"/><rect class="sys-card-bg" width="${b.w}" height="${b.h}" rx="10"/>${body}</g>`;
}
function arrow(L: Layout, a: Spot, b: Spot, lit: boolean) {
  const A = L.stations[a];
  const B = L.stations[b];
  const [x1, y1, x2, y2] = L.narrow ? [A.x + 20, A.y + A.h, B.x + 20, B.y] : [A.x + A.w, A.y + A.h / 2, B.x, B.y + B.h / 2];
  const head = L.narrow ? `M${X(x2 - 5)} ${Y(y2 - 7)}L${X(x2)} ${Y(y2)}L${X(x2 + 5)} ${Y(y2 - 7)}` : `M${X(x2 - 7)} ${Y(y2 - 5)}L${X(x2)} ${Y(y2)}L${X(x2 - 7)} ${Y(y2 + 5)}`;
  return `<g class="cd-arrow${lit ? " on" : ""}" data-key="ar-${a}"><path d="M${X(x1)} ${Y(y1)}L${X(x2)} ${Y(y2)}"/><path class="head" d="${head}"/></g>`;
}
function tokenPos(L: Layout, from: Spot, to: Spot, k: number): [number, number] {
  const A = L.stations[from];
  const B = L.stations[to];
  const [x1, y1, x2, y2] = L.narrow ? [A.x + 20, A.y + A.h + 6, B.x + 20, B.y - 6] : [A.x + A.w / 2, A.y + A.h + 10, B.x + B.w / 2, B.y + B.h + 10];
  const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  return [x1 + (x2 - x1) * e, y1 + (y2 - y1) * e];
}

/* ---------------------------------------------------------------- focus panels */
type Focus = "screens" | "commit" | "checks" | "artifact" | "staging" | "gate" | "rollout" | "monitor" | "rollback";
const FOCUS_SPOTS: Record<Focus, Spot[]> = {
  screens: ["laptop", "production"],
  commit: ["laptop", "repo"],
  checks: ["checks"],
  artifact: ["build"],
  staging: ["staging"],
  gate: ["staging", "production"],
  rollout: ["production"],
  monitor: ["production"],
  rollback: ["production"],
};
/** What is happening now: used by the steps that run several stages and by the sandbox. */
function liveFocus(sim: CicdSim): Focus {
  const j = sim.jobs;
  if (j.rollback.status !== "idle") return "rollback";
  if (j.monitor.status !== "idle") return "monitor";
  if (j.rollout.status !== "idle") return "rollout";
  if (j.approval.status === "wait") return "gate";
  if (agg(sim, ["deployStaging", ...STAGING_CHECKS]) !== "idle") return "staging";
  if (j.build.status !== "idle") return "artifact";
  if (agg(sim, CHECKS) !== "idle") return "checks";
  if (sim.commits.length) return "commit";
  return "screens";
}
const SCENE_FOCUS: (Focus | null)[] = ["screens", "commit", "checks", null, "artifact", "staging", "gate", "rollout", "monitor", null, null];

function miniSite(x: number, y: number, w: number, version: 1 | 2, broken: boolean) {
  const rows = version === 2 ? CONCERTS.filter(([, k]) => k === "Jakarta") : CONCERTS;
  let s = `<g class="cd-site" transform="translate(${r1(x)} ${r1(y)})"><rect class="cd-site-bg" width="${r1(w)}" height="122" rx="9"/><rect class="cd-site-bar" width="${r1(w)}" height="26" rx="9"/>${t(12, 18, "Konser Senja", "cd-t strong")}`;
  let yy = 46;
  if (version === 2) {
    s += `<rect class="cd-site-search" x="10" y="${yy - 15}" width="${r1(w - 20)}" height="22" rx="6"/>` + t(18, yy + 1, "Cari kota: Jakarta ▾");
    yy += 27;
  } else {
    s += t(12, yy, "Semua konser · belum ada pencarian kota", "cd-s");
    yy += 20;
  }
  if (broken) s += t(12, yy + 4, "⚠ Hasil gagal dimuat", "cd-t strong bad");
  else
    for (const [n, k] of rows) {
      s += `<rect class="cd-site-row" x="10" y="${yy - 13}" width="${r1(w - 20)}" height="19" rx="5"/>` + t(16, yy + 1, `${n} · ${k}`, "cd-s");
      yy += 23;
    }
  return s + `</g>`;
}

function panelScreens(sim: CicdSim, W: number, A: boolean, narrow: boolean) {
  const vv = visitorVersion(sim);
  const broken = sim.health === "memburuk" && vv === 2 && sim.metrics?.feature === "gagal";
  const gap = 20;
  const w = narrow ? W - 24 : (W - 24 - gap) / 2;
  const x2 = narrow ? 12 : 12 + w + gap;
  const y2 = narrow ? 210 : 62;
  let s = t(12, 26, A ? "Yang dilihat orang" : "Dua layar, dua versi", "cd-h");
  s += t(12, 52, A ? "Meja resep Andi · versi 2" : "Laptop Andi · development · versi 2", "cd-t strong") + miniSite(12, 62, w, 2, false);
  s += t(x2, y2 - 10, `${A ? "Pelanggan" : "Pengunjung"} · production · versi ${vv}${sim.served ? ` (${A ? "konter" : "instance"} ${sim.served})` : ""}`, "cd-t strong") + miniSite(x2, y2, w, vv as 1 | 2, broken);
  return { body: s, h: (narrow ? 210 : 62) + 136 };
}

function panelCommit(sim: CicdSim, W: number, A: boolean) {
  let s = t(12, 26, A ? "Perubahan resep di buku bersama" : "Commit di repositori", "cd-h");
  let y = 60;
  if (!sim.commits.length) s += t(12, y, "Belum ada commit.", "cd-t muted");
  for (const c of sim.commits) {
    const st: Status = c.review === "disetujui" ? "ok" : "run";
    s += `<g class="cd-commit"><rect x="12" y="${y - 18}" width="${W - 24}" height="30" rx="8"/>${t(24, y + 2, c.rev, "cd-t strong cd-mono")}${t(140, y + 2, A ? "Catatan: tambah menu cari kota" : "Tambah pencarian konser berdasarkan kota")}${t(W - 24, y + 2, `${STATUS_ICON[st]} Review: ${c.review}`, "cd-t strong cd-right")}</g>`;
    y += 38;
  }
  s += t(12, y + 8, "Kode sudah bisa diperiksa bersama, tetapi belum dirilis.", "cd-t");
  s += t(12, y + 30, `Production masih menjalankan versi ${sim.instances[0].version}.`, "cd-s");
  return { body: s, h: y + 44 };
}

function panelJobs(sim: CicdSim, W: number, A: boolean, title: string, jobs: JobId[], note?: string) {
  const rev = sim.jobs.lint.rev ?? latest(sim)?.rev;
  let s = t(12, 26, title, "cd-h") + t(W - 12, 26, rev ? `revisi ${rev}` : "", "cd-s cd-right cd-mono");
  let y = 62;
  for (const j of jobs) {
    s += jobRow(12, y, W - 24, sim.jobs[j].status, JOB[j][A ? 1 : 0]);
    y += 34;
  }
  const fail = jobs.find((j) => sim.jobs[j].status === "fail");
  if (fail && sim.jobs[fail].note) {
    const lines = wrap(`${sim.jobs[fail].note}`, Math.floor((W - 48) / 7));
    s += `<g class="cd-alert"><rect x="12" y="${y - 14}" width="${W - 24}" height="${lines.length * 18 + 30}" rx="8"/>${t(24, y + 4, "✗ Pesan kegagalan", "cd-t strong bad")}${lines.map((l, i) => t(24, y + 24 + i * 18, l)).join("")}</g>`;
    y += lines.length * 18 + 40;
    if (fail === "testSearch") (s += t(12, y + 4, "Pipeline berhenti. Build dan deployment tidak dijalankan; production tetap versi 1.", "cd-t strong")), (y += 22);
  }
  if (note) (s += t(12, y + 4, note, "cd-s")), (y += 22);
  return { body: s, h: y + 6 };
}

function panelArtifact(sim: CicdSim, W: number, A: boolean, narrow: boolean) {
  const a = sim.candidate;
  let s = t(12, 26, A ? "Paket menu dari dapur pusat" : "Artifact: paket hasil build", "cd-h");
  const st = sim.jobs.build.status;
  s += jobRow(12, 62, W - 24, st, JOB.build[A ? 1 : 0]);
  const cw = narrow ? W - 24 : 300;
  if (a && st === "ok") {
    s += `<g class="cd-artifact"><rect x="12" y="84" width="${cw}" height="92" rx="10"/>${t(28, 112, `${A ? "Paket menu" : "Artifact"} versi ${a.version}`, "cd-h")}${t(28, 136, `Revisi: ${a.rev}`, "cd-t cd-mono")}${t(28, 158, A ? "Disiapkan dari resep yang lolos uji" : "Dibuat dari revisi yang lolos pemeriksaan", "cd-s")}</g>`;
  } else s += `<g class="cd-artifact" data-empty="1"><rect x="12" y="84" width="${cw}" height="92" rx="10"/>${t(28, 134, st === "run" ? "Sedang dibuat…" : "Belum ada paket baru", "cd-t muted")}</g>`;
  const nx = narrow ? 12 : cw + 36;
  const ny = narrow ? 200 : 104;
  const lines = [
    `${A ? "Paket" : "Artifact"} tersedia: ${sim.artifacts.map((x) => `v${x.version} (${x.rev})`).join(", ")}`,
    A ? "Paket yang sama dibawa ke cabang coba dan cabang utama." : "Artifact yang sama dipasang ke staging dan production.",
    "Bentuknya bisa berkas hasil build atau container image.",
  ];
  lines.forEach((l, i) => wrap(l, Math.floor((W - nx - 12) / 6.8)).forEach((w2, k) => (s += t(nx, ny + i * 26 + k * 17, w2, i === 0 ? "cd-t cd-mono" : "cd-s"))));
  return { body: s, h: narrow ? 300 : 190 };
}

function panelGate(sim: CicdSim, W: number, A: boolean, narrow: boolean) {
  let s = t(12, 26, A ? "Siapa yang membuka menu di cabang utama?" : "Gerbang menuju production", "cd-h");
  const w = narrow ? W - 24 : (W - 44) / 2;
  const opts: ["delivery" | "deployment", string, string][] = [
    ["delivery", "Continuous Delivery", A ? "Paket siap; manajer cabang memberi izin." : "Siap dirilis; deployment menunggu persetujuan."],
    ["deployment", "Continuous Deployment", A ? "Semua uji lolos → menu dibuka otomatis." : "Semua pemeriksaan lolos → deploy otomatis."],
  ];
  opts.forEach(([mode, name, desc], i) => {
    const x = narrow ? 12 : 12 + i * (w + 20);
    const y = narrow ? 44 + i * 86 : 44;
    s += `<g class="cd-option"${sim.mode === mode ? " data-on" : ""} data-action="mode:${mode}" role="button" tabindex="0" aria-pressed="${sim.mode === mode}" aria-label="${name}"><rect x="${x}" y="${y}" width="${r1(w)}" height="74" rx="10"/>${t(x + 16, y + 28, `${sim.mode === mode ? "● " : "○ "}${name}`, "cd-t strong")}${t(x + 16, y + 54, desc, "cd-s")}</g>`;
  });
  const y = narrow ? 230 : 146;
  const st = sim.jobs.approval.status;
  const text = st === "wait" ? "Siap dirilis — menunggu persetujuan" : st === "ok" ? `${sim.jobs.approval.note ?? "Disetujui"}` : "Gerbang belum dicapai";
  s += pill(12, y, Math.min(W - 24, text.length * 7.2 + 44), st === "ok" ? "ok" : st === "wait" ? "wait" : "idle", text, true);
  s += t(12, y + 52, "Keduanya memakai otomatisasi; bedanya ada pada keputusan sebelum production.", "cd-s");
  return { body: s, h: y + 66 };
}

function instancesBlock(sim: CicdSim, x: number, y: number, w: number, A: boolean) {
  let s = "";
  for (const i of sim.instances) {
    const state = !i.ready ? "◐ memasang" : i.traffic ? "✓ menerima trafik" : "○ di luar trafik";
    s += `<g class="cd-instance" data-v="${i.version}" data-traffic="${i.traffic && i.ready ? "on" : "off"}"><rect x="${x}" y="${y}" width="${r1(w)}" height="34" rx="8"/>${t(x + 14, y + 22, `${A ? "Konter" : "Instance"} ${i.id}`, "cd-t strong")}${t(x + 116, y + 22, `versi ${i.version}`, "cd-t strong cd-mono")}${t(x + w - 14, y + 22, state, "cd-t cd-right")}</g>`;
    y += 42;
  }
  return s;
}
function stepsBlock(steps: string[], current: number, done: boolean, x: number, y: number) {
  let s = "";
  steps.forEach((label, i) => {
    const st: Status = done || i < current ? "ok" : i === current ? "run" : "idle";
    s += `<g class="cd-step" data-status="${st}"><text class="cd-row-icon" x="${x}" y="${y}">${STATUS_ICON[st]}</text>${t(x + 18, y, `${i + 1}. ${label}`, "cd-s")}</g>`;
    y += 19;
  });
  return s;
}

function panelRollout(sim: CicdSim, W: number, A: boolean, narrow: boolean) {
  let s = t(12, 26, A ? "Mengganti menu satu konter demi satu konter" : "Rolling deployment di production", "cd-h");
  const lw = narrow ? W - 24 : 400;
  s += instancesBlock(sim, 12, 44, lw, A);
  const vv = visitorVersion(sim);
  s += t(12, 146, `${A ? "Pelanggan" : "Pengunjung"} saat ini dilayani ${A ? "konter" : "instance"} ${sim.served ?? "-"} · versi ${vv}`, "cd-t strong");
  const sx = narrow ? 12 : lw + 40;
  const sy = narrow ? 176 : 52;
  s += stepsBlock(ROLLOUT, sim.rolloutStep, sim.jobs.rollout.status === "ok", sx, sy);
  return { body: s, h: narrow ? 176 + ROLLOUT.length * 19 + 10 : 196 };
}

function tiles(sim: CicdSim, x: number, y: number, w: number, narrow: boolean) {
  const m = sim.metrics;
  const items: [string, string, boolean][] = [
    ["Permintaan berhasil", m ? `${m.success.toLocaleString("id-ID")}%` : "—", !!m && m.success < 98],
    ["Waktu respons", m ? `${m.latency} ms` : "—", !!m && m.latency > 300],
    ["Cek fitur pencarian", m ? m.feature : "—", !!m && m.feature === "gagal"],
  ];
  const tw = narrow ? w : (w - 24) / 3;
  return items
    .map(([label, value, bad], i) => {
      const tx = narrow ? x : x + i * (tw + 12);
      const ty = narrow ? y + i * 66 : y;
      return `<g class="cd-tile"${bad ? " data-bad" : ""}><rect x="${r1(tx)}" y="${ty}" width="${r1(tw)}" height="58" rx="9"/>${t(tx + 14, ty + 22, label, "cd-s")}${t(tx + 14, ty + 46, `${bad ? "✗ " : m ? "✓ " : ""}${value}`, "cd-h")}</g>`;
    })
    .join("");
}

function panelMonitor(sim: CicdSim, W: number, A: boolean, narrow: boolean) {
  let s = t(12, 26, A ? "Memantau pelanggan setelah menu baru dibuka" : "Pemantauan setelah deployment", "cd-h") + t(W - 12, 26, "Angka simulasi, bukan pengukuran", "cd-s cd-right");
  s += tiles(sim, 12, 44, narrow ? W - 24 : W - 24, narrow);
  const y = narrow ? 44 + 3 * 66 + 10 : 120;
  const st = sim.jobs.monitor.status;
  s += pill(12, y, 260, st, st === "fail" ? "Error meningkat" : st === "ok" ? "Versi baru sehat" : STATUS_TEXT[st], true);
  s += t(12, y + 52, "Pipeline yang lolos belum berarti semua kemungkinan masalah sudah teruji.", "cd-s");
  return { body: s, h: y + 66 };
}

function panelRollback(sim: CicdSim, W: number, A: boolean, narrow: boolean) {
  let s = t(12, 26, A ? "Kembali ke paket menu lama" : "Rollback ke artifact versi 1", "cd-h");
  const lw = narrow ? W - 24 : 400;
  s += instancesBlock(sim, 12, 44, lw, A);
  let ny = 146;
  for (const l of wrap(`${A ? "Paket menu" : "Artifact"} versi 1 (contoh-a0) sudah tersedia; tidak dibuat ulang.`, Math.floor(lw / 6.2))) (s += t(12, ny, l, "cd-s")), (ny += 16);
  ny += 4;
  for (const l of wrap("Rollback aplikasi tidak mengembalikan database atau membatalkan transaksi.", Math.floor(lw / 7.2))) (s += t(12, ny, l, "cd-t strong warn")), (ny += 18);
  const sx = narrow ? 12 : lw + 40;
  const sy = narrow ? 196 : 52;
  if (sim.jobs.rollback.status === "idle") s += t(sx, sy, sim.jobs.monitor.status === "fail" ? "Pemantauan memburuk: pulihkan layanan." : "Menunggu hasil pemantauan…", "cd-t strong");
  else s += stepsBlock(RECOVERY, sim.recoveryStep, sim.jobs.rollback.status === "ok", sx, sy);
  const m = sim.metrics;
  const my = narrow ? sy + RECOVERY.length * 19 + 10 : sy + RECOVERY.length * 19 + 8;
  if (m) s += t(sx, my, `Pemantauan (simulasi): berhasil ${m.success.toLocaleString("id-ID")}% · ${m.latency} ms · fitur ${m.feature}`, `cd-s${m.success < 98 ? " bad" : ""}`);
  return { body: s, h: narrow ? Math.max(my, ny) + 18 : Math.max(196, ny + 8) };
}

function focusPanel(sim: CicdSim, focus: Focus, L: Layout, v: Visual) {
  const A = v.analogy;
  const W = L.W;
  const n = L.narrow;
  const p =
    focus === "screens"
      ? panelScreens(sim, W, A, n)
      : focus === "commit"
        ? panelCommit(sim, W, A)
        : focus === "checks"
          ? panelJobs(sim, W, A, A ? "Uji resep otomatis" : "Pemeriksaan otomatis (CI)", CHECKS, "Tes hanya memeriksa hal yang dirancang untuk diuji.")
          : focus === "artifact"
            ? panelArtifact(sim, W, A, n)
            : focus === "staging"
              ? panelJobs(sim, W, A, A ? "Dicoba di cabang percobaan" : "Staging: lingkungan percobaan", ["deployStaging", ...STAGING_CHECKS], `Production tetap: ${sim.instances.map((i) => `${i.id} v${i.version}`).join(" · ")}.`)
              : focus === "gate"
                ? panelGate(sim, W, A, n)
                : focus === "rollout"
                  ? panelRollout(sim, W, A, n)
                  : focus === "monitor"
                    ? panelMonitor(sim, W, A, n)
                    : panelRollback(sim, W, A, n);
  const part = focus === "screens" ? "screens" : focus === "checks" || focus === "staging" ? "jobs" : focus === "monitor" ? "monitor" : focus === "artifact" ? "artifact" : focus === "gate" ? "gate" : focus === "commit" ? "repo" : "production";
  return { svg: `<g class="sys-pill sys-card cd-panel" data-key="panel-${focus}"${partAttrs(part, v)} transform="translate(${X(0)} ${Y(L.panelY)})"><rect class="sys-pill-drop" x="2" y="3" width="${W}" height="${p.h}" rx="12"/><rect class="sys-card-bg" width="${W}" height="${p.h}" rx="12"/>${p.body}</g>`, h: p.h };
}

/* ---------------------------------------------------------------- render */
function controls(sim: CicdSim, scene: number): [string, string, string, boolean?, boolean?][] {
  const items: [string, string, string, boolean?, boolean?][] = [];
  if (scene === 2) items.push(["b-ok", "push:ok", "Kode sesuai"], ["b-bug", "push:bug", "Ada kesalahan", true]);
  if ((scene === 6 || scene === 10) && sim.jobs.approval.status === "wait") items.push(["b-approve", "approve", "Setujui deployment", true]);
  if (scene === 8) items.push(["b-sehat", "health:sehat", "Versi baru sehat", sim.health === "sehat"], ["b-buruk", "health:memburuk", "Error meningkat", sim.health === "memburuk"]);
  if (scene === 9 || (scene === 10 && sim.jobs.monitor.status === "fail")) items.push(["b-rb", "rollback", "Kembalikan ke versi 1", true, sim.jobs.rollback.status !== "idle"]);
  if (scene === 10) items.push(["b-s1", "scenario:gagal", "Tes gagal"], ["b-s2", "scenario:berhasil", "Rilis berhasil"], ["b-s3", "scenario:masalah", "Masalah setelah rilis"], ["b-next", "next", "Langkah berikutnya"], ["b-mode", `mode:${sim.mode === "delivery" ? "deployment" : "delivery"}`, sim.mode === "delivery" ? "Mode: Delivery" : "Mode: Deployment"]);
  return items;
}

function render(sim: CicdSim, v: Visual) {
  const scene = v.step ?? 99;
  const narrow = narrowNow();
  const items = controls(sim, scene);
  // lay the buttons out first: their rows decide where the stations start
  const maxW = narrow ? 360 : 946;
  const rows: [string, string, string, boolean?, boolean?][][] = [];
  let rowW = 0;
  for (const it of items) {
    const w = it[2].length * 6.8 + 36;
    if (!rows.length || rowW + w > maxW) (rows.push([]), (rowW = 0));
    rows[rows.length - 1].push(it);
    rowW += w;
  }
  const L = layout(narrow, rows.length);
  const focus: Focus = SCENE_FOCUS[scene] ?? liveFocus(sim);
  const focusSpots = FOCUS_SPOTS[focus];
  const out: string[] = [];
  const lit = (a: Spot) => sim.tokens.some((tk) => tk.from === a);
  for (let i = 0; i < SPOTS.length - 1; i++) out.push(arrow(L, SPOTS[i], SPOTS[i + 1], lit(SPOTS[i])));
  for (const s of SPOTS) out.push(station(sim, s, L, v, focusSpots));

  // the gate before production
  {
    const st = L.stations.staging;
    const pr = L.stations.production;
    const text = sim.jobs.approval.status === "wait" ? "⏸ Menunggu persetujuan" : sim.mode === "delivery" ? "Gerbang: persetujuan" : "Gerbang: otomatis";
    const w = text.length * 6.6 + 20;
    const [gx, gy] = L.narrow ? [st.x + 230, st.y + st.h + 6] : [(st.x + st.w + pr.x) / 2, st.y - 14];
    out.push(`<g class="sys-pill cd-gate" data-key="gate" data-state="${sim.jobs.approval.status}"${partAttrs("gate", v)} transform="translate(${X(gx - w / 2)} ${Y(gy - 10)})"><rect width="${r1(w)}" height="20" rx="10"/><text x="${r1(w / 2)}" y="14">${esc(text)}</text></g>`);
  }

  for (const tk of sim.tokens) {
    const [x, y] = tokenPos(L, tk.from, tk.to, v.reduced ? 1 : progressOf(tk, sim.t));
    const label = tk.kind === "artifact" && v.analogy ? tk.label.replace("Artifact", "Paket") : tk.label;
    const w = label.length * 7.4 + 24;
    out.push(`<g class="cd-token" data-kind="${tk.kind}" data-key="tok-${tk.kind}-${tk.to}" transform="translate(${X(x - w / 2)} ${Y(y - 12)})"><rect width="${r1(w)}" height="24" rx="7"/><text x="${r1(w / 2)}" y="16.5">${esc(label)}</text></g>`);
  }

  const panel = focusPanel(sim, focus, L, v);
  out.push(panel.svg);

  let by = 14;
  for (const row of rows) {
    let bx = 0;
    for (const [k, a, l, p, d] of row) {
      out.push(button(k, a, bx, by, l, p, d));
      bx += l.length * 6.8 + 36;
    }
    by += 34;
  }
  // a frame tall enough for the largest panel, so the camera does not jump within a step
  const bottom = Math.max(L.panelY + panel.h, L.panelY + (narrow ? 330 : 200)) + 6;
  out.unshift(`<g class="sys-zone sys-anchor" data-key="anchor-${narrow ? "n" : "w"}-${rows.length}" aria-hidden="true"><polygon points="${X(-8)},${Y(-4)} ${X(L.W + 8)},${Y(-4)} ${X(L.W + 8)},${Y(bottom)} ${X(-8)},${Y(bottom)}"/></g>`);
  return out.join("");
}

const SPEC: SystemSpec<CicdSim> = {
  frame: F,
  floor: floor(F, [-6, -6, 36, 36]),
  render,
  cameraPad: [16, 12],
  onAction: (action, runtime) => {
    const [name, arg] = action.split(":");
    const act = (fn: (s: CicdSim) => unknown) => runtime.act(fn);
    if (name === "push")
      act((s) => {
        s.pipelineOn = true;
        s.stopAfter = "testEmpty";
        push(s, arg === "ok");
      });
    else if (name === "mode") act((s) => setMode(s, arg as CicdSim["mode"]));
    else if (name === "approve") act((s) => approve(s));
    else if (name === "health")
      act((s) => {
        s.health = arg as CicdSim["health"];
        s.metrics = null;
        s.jobs.monitor = { status: "idle" };
        startMonitor(s);
      });
    else if (name === "rollback") act((s) => rollback(s));
    else if (name === "scenario") act((s) => runScenario(s, arg as "gagal" | "berhasil" | "masalah"));
    else if (name === "next") act((s) => stepNext(s));
  },
  analogyLabel: "Analogi dapur & cabang: resep baru Andi dicatat di buku resep bersama, diuji, disiapkan menjadi paket menu di dapur pusat, dicoba di cabang percobaan, lalu dibuka di cabang utama satu konter demi satu konter. Bila pelanggan mengeluh, cabang kembali ke paket menu lama.",
  label: "Cara kerja aplikasi: commit Andi masuk ke repositori Git, pipeline CI memeriksa revisi itu, build membuat satu artifact, artifact yang sama dipasang di staging lalu di production dengan rolling deployment, pemantauan mengikuti rilis, dan rollback memasang ulang artifact versi sebelumnya.",
};

export default function CicdSystem(props: FigureStageProps) {
  return <SystemStage {...props} spec={SPEC} />;
}
