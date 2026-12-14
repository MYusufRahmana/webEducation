/**
 * Video-on-demand streaming simulation for the fictional service "Layar". Pure and deterministic.
 *
 * Andi's player fetches the episode in 4-second segments. A segment's size is bitrate × 4 s; it fills the
 * buffer by 4 s when it has fully arrived, and playback drains the buffer second by second. Andi's
 * download rate is the narrowest point on the way: his own connection, or his fair share of the
 * capacity of the server that serves his group of viewers. The automatic mode is a simple, documented
 * rule (throughput estimate with a safety margin, buffer guard, upgrade only after stable segments) —
 * a teaching simplification, not Netflix's algorithm. Every number is simulated, never measured.
 */

export const SEG = 4; // seconds per segment (simplification)
export const BITRATES = [1, 3, 5] as const; // Mbps
export type Bitrate = (typeof BITRATES)[number];
export const START_AT = 8; // buffer seconds before playback starts
export const RESUME_AT = 8; // buffer seconds before playback resumes after rebuffering
export const MAX_BUF = 20; // buffer limit: no download beyond this
export const MARGIN = 0.8; // pick a bitrate at most 80% of the estimated throughput
export const NOMINAL = 5; // Mbps per viewer used for server load
export const SPLIT = { A: 0.4, B: 0.35, C: 0.25 } as const;
export const EPISODE = 45 * 60;

export type Mode = "tunggal" | "cdn";
export type Abr = "otomatis" | "tinggi";
export type Level = "rendah" | "sedang" | "tinggi";
export type Fault = null | "cdn" | "isp" | "wifi" | "perangkat";
export type PlayerState = "idle" | "menyiapkan" | "memutar" | "mengisi";
export type ServerId = "A" | "B" | "C";

export interface Segment {
  index: number;
  bitrate: Bitrate;
}
export interface Download {
  index: number;
  bitrate: Bitrate;
  size: number; // megabit
  got: number; // megabit
  startedAt: number;
}
export interface Player {
  state: PlayerState;
  buffer: number; // seconds received but not yet played
  playhead: number; // seconds played
  pressedAt: number | null;
  startup: number | null;
  next: number; // index of the next segment to request (1-based)
  downloading: Download | null;
  queue: Segment[]; // segments in the buffer, oldest first
  playedInFirst: number; // seconds already played of queue[0]
  estimate: number | null; // Mbps
  stable: number; // consecutive segments that would allow a higher bitrate
  last: Bitrate | null;
  rebuffers: number;
  rebufferTime: number;
}
export interface CdnServer {
  id: ServerId;
  copy: "none" | "copying" | "ready";
  copyUntil: number;
}

export type StreamLog =
  | { at: number; kind: "request"; index: number; bitrate: Bitrate }
  | { at: number; kind: "segment"; index: number; bitrate: Bitrate; seconds: number }
  | { at: number; kind: "state"; state: PlayerState }
  | { at: number; kind: "copy"; server: ServerId };

type Action = { at: number; run: (sim: StreamSim) => void };

export interface StreamSim {
  t: number;
  mode: Mode;
  viewers: number;
  capacity: Level;
  andiLink: number; // Mbps
  slow: boolean;
  fault: Fault;
  abr: Abr;
  servers: CdnServer[];
  player: Player;
  script: Action[];
  log: StreamLog[];
}

export interface StreamSeed {
  mode?: Mode;
  viewers?: number;
  capacity?: Level;
  andiLink?: number;
  abr?: Abr;
  copies?: boolean;
  play?: boolean;
  script?: Action[];
}

export function createStreamSim(seed: StreamSeed = {}): StreamSim {
  const ready = seed.copies ?? true;
  const sim: StreamSim = {
    t: 0,
    mode: seed.mode ?? "cdn",
    viewers: seed.viewers ?? 1000,
    capacity: seed.capacity ?? "sedang",
    andiLink: seed.andiLink ?? 20,
    slow: false,
    fault: null,
    abr: seed.abr ?? "otomatis",
    servers: (["A", "B", "C"] as ServerId[]).map((id) => ({ id, copy: ready ? "ready" : "none", copyUntil: 0 })),
    player: blankPlayer(),
    script: [...(seed.script ?? [])].sort((a, b) => a.at - b.at),
    log: [],
  };
  if (seed.play) play(sim);
  return sim;
}
export const blankPlayer = (): Player => ({ state: "idle", buffer: 0, playhead: 0, pressedAt: null, startup: null, next: 1, downloading: null, queue: [], playedInFirst: 0, estimate: null, stable: 0, last: null, rebuffers: 0, rebufferTime: 0 });

/* ---------------------------------------------------------------- capacity */
const LEVEL: Record<Level, number> = { rendah: 0.5, sedang: 1, tinggi: 2 };
/** Capacity in Mbps: one central server, or each CDN server. */
export const capacityOf = (sim: StreamSim) => (sim.mode === "tunggal" ? 10_000 : 20_000) * LEVEL[sim.capacity];
export const viewersOn = (sim: StreamSim, id: ServerId | "O") => (id === "O" ? sim.viewers : Math.max(1, Math.round(sim.viewers * SPLIT[id as ServerId])));
/** Andi is served by the central server, or by CDN A when it holds a copy. */
export const andiServer = (sim: StreamSim): ServerId | "O" => (sim.mode === "tunggal" || sim.servers[0].copy !== "ready" ? "O" : "A");
/** Load as demand (viewers × nominal bitrate) over capacity. */
export const loadOf = (sim: StreamSim, id: ServerId | "O") => (viewersOn(sim, id) * NOMINAL) / (id === "O" && sim.mode === "cdn" ? 10_000 * LEVEL[sim.capacity] : capacityOf(sim));
/** A fair share of the server's capacity for one viewer, in Mbps. */
export function shareOf(sim: StreamSim) {
  const id = andiServer(sim);
  const cap = id === "O" && sim.mode === "cdn" ? 10_000 * LEVEL[sim.capacity] : capacityOf(sim);
  return (cap / viewersOn(sim, id)) * (sim.fault === "cdn" ? 0.25 : 1);
}
/** Andi's own path: his line, slowed by a short outage, a weak ISP or a noisy Wi-Fi. */
export function linkOf(sim: StreamSim) {
  let r = sim.andiLink;
  if (sim.slow) r *= 0.1;
  if (sim.fault === "isp") r *= 0.2;
  if (sim.fault === "wifi") r *= 0.25 + 0.2 * Math.sin(sim.t * 1.7);
  return r;
}
/** Andi's download rate: the narrowest point on the way, and what it is. */
export function throughput(sim: StreamSim): { rate: number; limit: "koneksi" | "server" } {
  const link = linkOf(sim);
  const share = shareOf(sim);
  return link <= share ? { rate: link, limit: "koneksi" } : { rate: share, limit: "server" };
}

/* ---------------------------------------------------------------- the player */
export function play(sim: StreamSim) {
  const p = sim.player;
  if (p.state !== "idle") return;
  p.state = "menyiapkan";
  p.pressedAt = sim.t;
  sim.log.push({ at: sim.t, kind: "state", state: "menyiapkan" });
}

/** The simple automatic rule. Changing it only affects the next request, never a segment already fetched. */
export function chooseBitrate(sim: StreamSim): Bitrate {
  const p = sim.player;
  if (sim.abr === "tinggi") return 5;
  if (p.estimate === null) return 1; // start light: playback can begin sooner
  const safe = p.estimate * MARGIN;
  let pick: Bitrate = 1;
  for (const b of BITRATES) if (b <= safe) pick = b;
  if (p.buffer < 6 && p.state !== "menyiapkan") pick = 1; // little in reserve: be careful
  const last = p.last ?? 1;
  if (pick > last && (p.stable < 2 || p.buffer < 12)) return last; // go up only after stable segments
  return pick;
}

function request(sim: StreamSim) {
  const p = sim.player;
  const bitrate = chooseBitrate(sim);
  p.downloading = { index: p.next, bitrate, size: bitrate * SEG, got: 0, startedAt: sim.t };
  p.next += 1;
  sim.log.push({ at: sim.t, kind: "request", index: p.downloading.index, bitrate });
}

function arrive(sim: StreamSim) {
  const p = sim.player;
  const d = p.downloading!;
  p.queue.push({ index: d.index, bitrate: d.bitrate });
  p.buffer += SEG;
  const measured = d.size / Math.max(0.05, sim.t - d.startedAt);
  p.estimate = p.estimate === null ? measured : 0.6 * p.estimate + 0.4 * measured;
  const higher = BITRATES.find((b) => b > d.bitrate);
  p.stable = higher && measured * MARGIN >= higher ? p.stable + 1 : 0;
  p.last = d.bitrate;
  p.downloading = null;
  sim.log.push({ at: sim.t, kind: "segment", index: d.index, bitrate: d.bitrate, seconds: SEG });
}

function setState(sim: StreamSim, s: PlayerState) {
  if (sim.player.state === s) return;
  sim.player.state = s;
  sim.log.push({ at: sim.t, kind: "state", state: s });
}

/** A device problem stalls the picture for one second in every three, even with data in reserve. */
export const deviceStalled = (sim: StreamSim) => sim.fault === "perangkat" && sim.t % 3 < 1;

function tick(sim: StreamSim, dt: number) {
  for (const s of sim.servers) if (s.copy === "copying" && sim.t >= s.copyUntil) (s.copy = "ready"), sim.log.push({ at: sim.t, kind: "copy", server: s.id });
  const p = sim.player;
  if (p.state === "idle") return;
  // downloading: never past the buffer limit
  if (!p.downloading && p.buffer + SEG <= MAX_BUF && p.playhead + p.buffer < EPISODE) request(sim);
  if (p.downloading) {
    p.downloading.got += throughput(sim).rate * dt;
    if (p.downloading.got >= p.downloading.size) arrive(sim);
  }
  // playback
  if (p.state === "menyiapkan" && p.buffer >= START_AT) {
    p.startup = sim.t - (p.pressedAt ?? sim.t);
    setState(sim, "memutar");
  }
  if (p.state === "mengisi") {
    p.rebufferTime += dt;
    if (p.buffer >= RESUME_AT) setState(sim, "memutar");
    return;
  }
  if (p.state === "memutar") {
    if (deviceStalled(sim)) return;
    const step = Math.min(dt, p.buffer);
    p.playhead += step;
    p.buffer -= step;
    p.playedInFirst += step;
    while (p.queue.length && p.playedInFirst >= SEG - 1e-9) {
      p.queue.shift();
      p.playedInFirst -= SEG;
    }
    if (p.buffer <= 1e-9) {
      p.buffer = 0;
      p.rebuffers += 1;
      setState(sim, "mengisi");
    }
  }
}

export function advance(sim: StreamSim, dt: number): StreamSim {
  const until = sim.t + Math.max(0, dt);
  const STEP = 0.05;
  while (sim.t < until - 1e-9) {
    while (sim.script.length && sim.script[0].at <= sim.t + 1e-9) sim.script.shift()!.run(sim);
    const h = Math.min(STEP, until - sim.t);
    tick(sim, h);
    sim.t += h;
  }
  while (sim.script.length && sim.script[0].at <= sim.t + 1e-9) sim.script.shift()!.run(sim);
  return sim;
}

/* ---------------------------------------------------------------- actions used by steps and buttons */
export function distribute(sim: StreamSim) {
  sim.servers.forEach((s, i) => {
    s.copy = "copying";
    s.copyUntil = sim.t + 1.6 + i * 0.6;
  });
}
export function setViewers(sim: StreamSim, n: number) {
  sim.viewers = n;
}
export function restart(sim: StreamSim) {
  sim.player = blankPlayer();
  play(sim);
}
/** The three comparison scenarios of step 9. */
export function scenario(sim: StreamSim, k: 1 | 2 | 3) {
  sim.mode = k === 1 ? "tunggal" : "cdn";
  sim.abr = k === 3 ? "otomatis" : "tinggi";
  for (const s of sim.servers) s.copy = "ready";
  restart(sim);
}

/* ---------------------------------------------------------------- reading */
export const segmentMegabit = (b: number) => b * SEG;
export const segmentMegabyte = (b: number) => (b * SEG) / 8;
/** Average demand for all viewers, in Mbps (before overhead). */
export const demandMbps = (viewers: number, bitrate: number) => viewers * bitrate;
export const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
