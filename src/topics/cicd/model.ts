/**
 * CI/CD simulation for the Konser Senja ticket site. Pure and deterministic; nothing is deployed.
 *
 * A commit travels from Andi's laptop to the shared repository, the pipeline checks the revision under
 * review, a build turns that revision into one artifact, the same artifact is installed on staging and
 * then (after an approval gate, or automatically) rolled out to production one instance at a time.
 * Monitoring follows the release, and a rollback re-installs the previous artifact. Every status, version,
 * artifact and screen in the figure reads from this one state.
 */

export type JobId =
  | "lint"
  | "testSearch"
  | "testEmpty"
  | "build"
  | "deployStaging"
  | "stagingPage"
  | "stagingSearch"
  | "stagingConfig"
  | "approval"
  | "rollout"
  | "monitor"
  | "rollback";
export type Status = "idle" | "run" | "ok" | "fail" | "wait";
export type Mode = "delivery" | "deployment";
export type Health = "sehat" | "memburuk";
export type Spot = "laptop" | "repo" | "checks" | "build" | "staging" | "production";

export interface Job {
  status: Status;
  note?: string;
  rev?: string;
}
export interface Commit {
  rev: string;
  ok: boolean;
  review: "menunggu" | "disetujui";
}
export interface Artifact {
  version: 1 | 2;
  rev: string;
}
export interface Instance {
  id: "A" | "B";
  version: 1 | 2;
  ready: boolean;
  traffic: boolean;
}
export interface Token {
  kind: "commit" | "artifact";
  label: string;
  from: Spot;
  to: Spot;
  since: number;
  until: number;
}
export interface Metrics {
  success: number;
  latency: number;
  feature: "lolos" | "gagal";
}

type Event = { at: number; run: (sim: CicdSim) => void; label: string };

export type CicdLog =
  | { at: number; kind: "job"; job: JobId; status: Status; note?: string }
  | { at: number; kind: "commit"; rev: string }
  | { at: number; kind: "artifact"; version: number; rev: string }
  | { at: number; kind: "version"; where: string; version: number };

export interface CicdSim {
  t: number;
  mode: Mode;
  health: Health;
  /** Run the pipeline when a commit arrives (step 2 only shows the commit). */
  pipelineOn: boolean;
  /** Stop the demonstration after this job (each step shows one part of the flow). */
  stopAfter: JobId | null;
  commits: Commit[];
  nextRev: number;
  jobs: Record<JobId, Job>;
  artifacts: Artifact[];
  /** The artifact the pipeline is carrying forward. */
  candidate: Artifact | null;
  staging: 1 | 2;
  instances: Instance[];
  /** Index into ROLLOUT / RECOVERY of the step being done, or -1. */
  rolloutStep: number;
  recoveryStep: number;
  metrics: Metrics | null;
  /** Which production instance answered the visitor's latest request. */
  served: "A" | "B" | null;
  tokens: Token[];
  queue: Event[];
  log: CicdLog[];
}

export const JOB_ORDER: JobId[] = ["lint", "testSearch", "testEmpty", "build", "deployStaging", "stagingPage", "stagingSearch", "stagingConfig", "approval", "rollout", "monitor", "rollback"];
export const CHECKS: JobId[] = ["lint", "testSearch", "testEmpty"];
export const STAGING_CHECKS: JobId[] = ["stagingPage", "stagingSearch", "stagingConfig"];
export const BUG = "Pencarian Jakarta justru mengembalikan semua kota.";
export const V1: Artifact = { version: 1, rev: "contoh-a0" };

export const ROLLOUT = [
  "Instance A keluar dari trafik; B tetap melayani pengguna",
  "Pasang artifact versi 2 di instance A",
  "Periksa apakah A siap menerima trafik",
  "A menerima trafik: versi 1 dan 2 berjalan bersamaan",
  "Instance B keluar dari trafik",
  "Pasang artifact versi 2 di instance B",
  "Periksa apakah B siap",
  "B menerima trafik: semua instance versi 2",
];
export const RECOVERY = [
  "Hentikan rollout dan siapkan artifact versi 1 yang tersedia",
  "Instance A keluar dari trafik; pasang versi 1",
  "A siap dan menerima trafik",
  "Instance B keluar dari trafik; pasang versi 1",
  "B siap dan menerima trafik",
  "Periksa ulang layanan",
];

export const DUR = { travel: 1.3, review: 0.9, job: 1.0, test: 1.2, build: 1.5, deploy: 1.3, check: 0.7, step: 1.1, tick: 0.8 };
const EPS = 1e-9;

const blankJobs = (): Record<JobId, Job> => Object.fromEntries(JOB_ORDER.map((j) => [j, { status: "idle" }])) as Record<JobId, Job>;

export interface CicdSeed {
  mode?: Mode;
  health?: Health;
  pipelineOn?: boolean;
  stopAfter?: JobId | null;
  /** How far the story has already got before the step starts. */
  from?: "awal" | "commit" | "gagal" | "diperiksa" | "dibangun" | "staging" | "disetujui" | "rilis";
  script?: { at: number; run: (sim: CicdSim) => void }[];
}

export function createCicdSim(seed: CicdSeed = {}): CicdSim {
  const sim: CicdSim = {
    t: 0,
    mode: seed.mode ?? "delivery",
    health: seed.health ?? "sehat",
    pipelineOn: seed.pipelineOn ?? true,
    stopAfter: seed.stopAfter ?? null,
    commits: [],
    nextRev: 1,
    jobs: blankJobs(),
    artifacts: [V1],
    candidate: null,
    staging: 1,
    instances: [
      { id: "A", version: 1, ready: true, traffic: true },
      { id: "B", version: 1, ready: true, traffic: true },
    ],
    rolloutStep: -1,
    recoveryStep: -1,
    metrics: null,
    served: "A",
    tokens: [],
    queue: [],
    log: [],
  };
  const from = seed.from ?? "awal";
  const order = ["awal", "commit", "gagal", "diperiksa", "dibangun", "staging", "disetujui", "rilis"];
  const reached = (s: string) => order.indexOf(from) >= order.indexOf(s);
  if (reached("commit")) sim.commits.push({ rev: rev(sim), ok: false, review: "disetujui" });
  if (reached("gagal")) {
    for (const j of CHECKS) sim.jobs[j] = { status: "ok", rev: sim.commits[0].rev };
    sim.jobs.testSearch = { status: "fail", note: BUG, rev: sim.commits[0].rev };
  }
  if (reached("diperiksa")) {
    sim.commits.push({ rev: rev(sim), ok: true, review: "disetujui" });
    for (const j of CHECKS) sim.jobs[j] = { status: "ok", rev: latest(sim)!.rev };
  }
  if (reached("dibangun")) {
    sim.candidate = { version: 2, rev: latest(sim)!.rev };
    sim.artifacts.push(sim.candidate);
    sim.jobs.build = { status: "ok", rev: sim.candidate.rev };
  }
  if (reached("staging")) {
    sim.staging = 2;
    for (const j of ["deployStaging", ...STAGING_CHECKS] as JobId[]) sim.jobs[j] = { status: "ok" };
  }
  if (reached("disetujui")) sim.jobs.approval = { status: "ok", note: sim.mode === "delivery" ? "Disetujui" : "Otomatis" };
  if (reached("rilis")) {
    sim.instances = sim.instances.map((i) => ({ ...i, version: 2 }));
    sim.jobs.rollout = { status: "ok" };
  }
  for (const s of seed.script ?? []) sim.queue.push({ at: s.at, run: s.run, label: "skrip" });
  return sim;
}

const rev = (sim: CicdSim) => `contoh-b${sim.nextRev++}`;
export const latest = (sim: CicdSim) => sim.commits[sim.commits.length - 1] ?? null;
/** The version a visitor sees: the version of the instance that answered last. */
export const visitorVersion = (sim: CicdSim) => sim.instances.find((i) => i.id === sim.served)?.version ?? 1;
export const productionVersions = (sim: CicdSim) => sim.instances.map((i) => `${i.id} v${i.version}`).join(" · ");

function at(sim: CicdSim, delay: number, label: string, run: (sim: CicdSim) => void) {
  sim.queue.push({ at: sim.t + delay, run, label });
}
function set(sim: CicdSim, job: JobId, status: Status, note?: string) {
  sim.jobs[job] = { ...sim.jobs[job], status, note };
  sim.log.push({ at: sim.t, kind: "job", job, status, note });
}
function travel(sim: CicdSim, kind: Token["kind"], label: string, from: Spot, to: Spot) {
  sim.tokens.push({ kind, label, from, to, since: sim.t, until: sim.t + DUR.travel });
}
const stops = (sim: CicdSim, job: JobId) => sim.stopAfter === job;

/* ---------------------------------------------------------------- the flow */
/** Andi commits and pushes. `ok`: the code under review is correct. */
export function push(sim: CicdSim, ok: boolean) {
  const c: Commit = { rev: rev(sim), ok, review: "menunggu" };
  sim.commits.push(c);
  sim.log.push({ at: sim.t, kind: "commit", rev: c.rev });
  travel(sim, "commit", c.rev, "laptop", "repo");
  at(sim, DUR.travel + DUR.review, "review", (s) => {
    c.review = "disetujui";
    if (s.pipelineOn) startChecks(s);
  });
  return c;
}

/** Checks always run on the newest revision; older results are cleared, never reused. */
export function startChecks(sim: CicdSim) {
  const c = latest(sim);
  if (!c) return;
  for (const j of JOB_ORDER) if (j !== "approval" || sim.jobs.approval.status !== "ok") sim.jobs[j] = { status: "idle" };
  for (const j of CHECKS) sim.jobs[j].rev = c.rev;
  set(sim, "lint", "run");
  sim.jobs.lint.rev = c.rev;
  at(sim, DUR.job, "lint", (s) => {
    set(s, "lint", "ok");
    s.jobs.lint.rev = c.rev;
    set(s, "testSearch", "run");
    s.jobs.testSearch.rev = c.rev;
    at(s, DUR.test, "testSearch", (s2) => {
      if (!c.ok) {
        set(s2, "testSearch", "fail", BUG);
        s2.jobs.testSearch.rev = c.rev;
        return; // the pipeline stops here: nothing is built, production keeps version 1
      }
      set(s2, "testSearch", "ok");
      s2.jobs.testSearch.rev = c.rev;
      set(s2, "testEmpty", "run");
      s2.jobs.testEmpty.rev = c.rev;
      at(s2, DUR.job, "testEmpty", (s3) => {
        set(s3, "testEmpty", "ok");
        s3.jobs.testEmpty.rev = c.rev;
        if (!stops(s3, "testEmpty")) at(s3, 0.4, "build", startBuild);
      });
    });
  });
}

export function startBuild(sim: CicdSim) {
  const c = latest(sim)!;
  set(sim, "build", "run");
  at(sim, DUR.build, "build", (s) => {
    const art: Artifact = { version: 2, rev: c.rev };
    s.candidate = art;
    if (!s.artifacts.some((a) => a.version === 2 && a.rev === art.rev)) s.artifacts.push(art);
    set(s, "build", "ok");
    s.jobs.build.rev = c.rev;
    s.log.push({ at: s.t, kind: "artifact", version: 2, rev: c.rev });
    if (!stops(s, "build")) at(s, 0.3, "staging", startStaging);
  });
}

export function startStaging(sim: CicdSim) {
  if (!sim.candidate) return;
  travel(sim, "artifact", `Artifact v${sim.candidate.version}`, "build", "staging");
  set(sim, "deployStaging", "run");
  at(sim, DUR.deploy, "deployStaging", (s) => {
    s.staging = s.candidate!.version;
    set(s, "deployStaging", "ok");
    s.log.push({ at: s.t, kind: "version", where: "staging", version: s.staging });
    let delay = 0;
    for (const j of STAGING_CHECKS) {
      at(s, delay, j, (x) => set(x, j, "run"));
      delay += DUR.check;
      at(s, delay, j, (x) => set(x, j, "ok"));
    }
    if (!stops(s, "stagingConfig")) at(s, delay + 0.2, "gate", gate);
  });
}

/** The gate before production: a person approves (delivery) or the pipeline continues (deployment). */
export function gate(sim: CicdSim) {
  if (sim.jobs.approval.status === "ok") return void startRollout(sim);
  if (sim.mode === "delivery") return set(sim, "approval", "wait", "Siap dirilis — menunggu persetujuan");
  set(sim, "approval", "ok", "Otomatis setelah semua pemeriksaan lolos");
  if (!stops(sim, "approval")) at(sim, 0.3, "rollout", startRollout);
}
export function approve(sim: CicdSim) {
  if (sim.jobs.approval.status !== "wait") return;
  set(sim, "approval", "ok", "Disetujui");
  if (!stops(sim, "approval")) at(sim, 0.3, "rollout", startRollout);
}
export function setMode(sim: CicdSim, mode: Mode) {
  sim.mode = mode;
  // switching to continuous deployment while waiting: the gate opens by itself
  if (mode === "deployment" && sim.jobs.approval.status === "wait") gate(sim);
}

export function startRollout(sim: CicdSim) {
  if (!sim.candidate) sim.candidate = sim.artifacts.find((a) => a.version === 2) ?? null;
  travel(sim, "artifact", "Artifact v2", "staging", "production");
  set(sim, "rollout", "run");
  sim.rolloutStep = 0;
  const steps: ((s: CicdSim) => void)[] = [
    (s) => inst(s, "A", { traffic: false }),
    (s) => inst(s, "A", { version: 2, ready: false }),
    (s) => inst(s, "A", { ready: true }),
    (s) => inst(s, "A", { traffic: true }),
    (s) => inst(s, "B", { traffic: false }),
    (s) => inst(s, "B", { version: 2, ready: false }),
    (s) => inst(s, "B", { ready: true }),
    (s) => inst(s, "B", { traffic: true }),
  ];
  steps.forEach((fn, i) =>
    at(sim, DUR.step * (i + 1), `rollout-${i}`, (s) => {
      if (s.jobs.rollout.status !== "run") return;
      s.rolloutStep = i;
      fn(s);
      if (i === steps.length - 1) {
        set(s, "rollout", "ok");
        s.log.push({ at: s.t, kind: "version", where: "production", version: 2 });
        if (!stops(s, "rollout")) at(s, 0.4, "monitor", startMonitor);
      }
    }),
  );
}
function inst(sim: CicdSim, id: "A" | "B", patch: Partial<Instance>) {
  sim.instances = sim.instances.map((i) => (i.id === id ? { ...i, ...patch } : i));
  // an instance that leaves traffic stops answering at once; the visitor's next answer comes from a live one
  const live = sim.instances.filter((i) => i.traffic && i.ready);
  if (!live.some((i) => i.id === sim.served)) sim.served = live[0]?.id ?? null;
}

/** Simulated monitoring: four readings; numbers are a fixed recipe, never measured. */
export function startMonitor(sim: CicdSim) {
  set(sim, "monitor", "run");
  const bad = sim.health === "memburuk";
  const readings: Metrics[] = bad
    ? [
        { success: 99.4, latency: 190, feature: "lolos" },
        { success: 96.1, latency: 320, feature: "gagal" },
        { success: 91.8, latency: 480, feature: "gagal" },
        { success: 86.5, latency: 640, feature: "gagal" },
      ]
    : [
        { success: 99.6, latency: 185, feature: "lolos" },
        { success: 99.7, latency: 178, feature: "lolos" },
        { success: 99.6, latency: 182, feature: "lolos" },
        { success: 99.7, latency: 180, feature: "lolos" },
      ];
  readings.forEach((m, i) =>
    at(sim, DUR.tick * (i + 1), `monitor-${i}`, (s) => {
      if (s.jobs.monitor.status !== "run") return;
      s.metrics = m;
      if (i === readings.length - 1) set(s, "monitor", bad ? "fail" : "ok", bad ? "Error meningkat setelah rilis" : "Versi baru sehat");
    }),
  );
}

/** Re-install the previous artifact (already built), one instance at a time, then check again. */
export function rollback(sim: CicdSim) {
  if (sim.jobs.rollback.status === "run") return;
  // stop a rollout that is still going
  if (sim.jobs.rollout.status === "run") set(sim, "rollout", "fail", "Dihentikan");
  if (sim.jobs.monitor.status === "run") set(sim, "monitor", "fail", "Dihentikan untuk pemulihan");
  set(sim, "rollback", "run");
  sim.recoveryStep = 0;
  const steps: ((s: CicdSim) => void)[] = [
    () => undefined,
    (s) => inst(s, "A", { traffic: false, version: 1, ready: true }),
    (s) => inst(s, "A", { traffic: true }),
    (s) => inst(s, "B", { traffic: false, version: 1, ready: true }),
    (s) => inst(s, "B", { traffic: true }),
    (s) => (s.metrics = { success: 99.5, latency: 186, feature: "lolos" }),
  ];
  steps.forEach((fn, i) =>
    at(sim, DUR.step * (i + 1), `recovery-${i}`, (s) => {
      s.recoveryStep = i;
      fn(s);
      if (i === steps.length - 1) {
        set(s, "rollback", "ok", "Layanan kembali ke versi 1");
        s.log.push({ at: s.t, kind: "version", where: "production", version: 1 });
      }
    }),
  );
}

/** Start a whole scenario from version 1 in production. */
export function runScenario(sim: CicdSim, kind: "gagal" | "berhasil" | "masalah") {
  const fresh = createCicdSim({ mode: sim.mode });
  Object.assign(sim, { ...fresh, t: sim.t, queue: [] as Event[] });
  sim.health = kind === "masalah" ? "memburuk" : "sehat";
  push(sim, kind !== "gagal");
}

/** "Langkah berikutnya": bring the next pending event forward to now. */
export function stepNext(sim: CicdSim) {
  const next = [...sim.queue].sort((a, b) => a.at - b.at)[0];
  if (!next) return;
  const shift = next.at - sim.t;
  if (shift <= 0) return;
  for (const e of sim.queue) e.at -= shift;
  for (const tk of sim.tokens) (tk.since -= shift), (tk.until -= shift);
}

/* ---------------------------------------------------------------- time */
export function advance(sim: CicdSim, dt: number): CicdSim {
  const until = sim.t + Math.max(0, dt);
  for (let guard = 0; guard < 10000; guard++) {
    let best = -1;
    for (let i = 0; i < sim.queue.length; i++) if (sim.queue[i].at <= until + EPS && (best < 0 || sim.queue[i].at < sim.queue[best].at - EPS)) best = i;
    // the visitor keeps making requests; each goes to an instance that takes traffic
    const tickAt = Math.floor(sim.t / DUR.tick + 1) * DUR.tick;
    if (tickAt <= until + EPS && (best < 0 || tickAt < sim.queue[best].at - EPS)) {
      sim.t = tickAt;
      const live = sim.instances.filter((i) => i.traffic && i.ready);
      if (live.length) sim.served = live[Math.round(sim.t / DUR.tick) % live.length].id;
      continue;
    }
    if (best < 0) break;
    const [e] = sim.queue.splice(best, 1);
    sim.t = Math.max(sim.t, e.at);
    e.run(sim);
  }
  sim.t = until;
  sim.tokens = sim.tokens.filter((tk) => sim.t < tk.until + 0.2);
  return sim;
}

export const progressOf = (tk: Token, t: number) => Math.max(0, Math.min(1, (t - tk.since) / (tk.until - tk.since || 1)));
