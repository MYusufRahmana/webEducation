import { createStreamSim, distribute, play, setViewers, type StreamSim } from "./model";

/**
 * Ten scenes in virtual seconds (the lesson runs the clock at 2×). Each builds its own state; Andi always
 * watches from Jakarta and his group is served by CDN A (or by the single server in scene 2).
 */
export type StreamPartKey = "origin" | "cdn" | "single" | "viewers" | "device" | "buffer" | "segments" | "bitrate" | "path" | "demand";

export interface StreamStepConfig {
  key: string;
  highlight: StreamPartKey[];
  build: () => StreamSim;
  holdAt: number;
}

const at = (t: number, run: (s: StreamSim) => void) => ({ at: t, run });
const slow = (on: boolean) => (s: StreamSim) => void (s.slow = on);

export const STREAM_STEPS: StreamStepConfig[] = [
  {
    key: "rilis",
    highlight: ["viewers", "device"],
    build: () => createStreamSim({ viewers: 1, copies: false, script: [1, 10, 100, 1000, 10000].map((n, i) => at(0.4 + i * 1.1, (s) => setViewers(s, n))) }),
    holdAt: 7,
  },
  {
    key: "satu-server",
    highlight: ["single", "viewers"],
    build: () => createStreamSim({ mode: "tunggal", viewers: 100, abr: "tinggi", script: [at(0.5, play), at(6, (s) => setViewers(s, 1000)), at(12, (s) => setViewers(s, 10000))] }),
    holdAt: 40,
  },
  {
    key: "cdn",
    highlight: ["cdn", "origin"],
    build: () => createStreamSim({ viewers: 10000, copies: false, script: [at(0.6, distribute), at(4.2, play)] }),
    holdAt: 22,
  },
  { key: "segmen", highlight: ["segments", "device"], build: () => createStreamSim({ andiLink: 6, script: [at(0.6, play)] }), holdAt: 18 },
  { key: "buffer", highlight: ["buffer", "device"], build: () => createStreamSim({ andiLink: 6, script: [at(0.6, play)] }), holdAt: 30 },
  {
    key: "melambat",
    highlight: ["buffer", "path"],
    build: () => createStreamSim({ andiLink: 7, abr: "tinggi", script: [at(0.6, play), at(14, slow(true)), at(20, slow(false)), at(26, slow(true)), at(58, slow(false))] }),
    holdAt: 72,
  },
  {
    key: "bitrate",
    highlight: ["bitrate", "buffer"],
    build: () => createStreamSim({ andiLink: 7, abr: "otomatis", script: [at(0.6, play), at(14, slow(true)), at(20, slow(false)), at(26, slow(true)), at(58, slow(false))] }),
    holdAt: 72,
  },
  { key: "banyak-penonton", highlight: ["cdn", "demand"], build: () => createStreamSim({ viewers: 10000, script: [at(0.6, play)] }), holdAt: 24 },
  { key: "bandingkan", highlight: [], build: () => createStreamSim({ viewers: 10000, abr: "otomatis", script: [at(0.6, play)] }), holdAt: 80 },
  {
    key: "masih-buffering",
    highlight: ["path"],
    build: () =>
      createStreamSim({
        viewers: 1000,
        script: [at(0.6, play), at(8, (s) => void (s.fault = "cdn")), at(18, (s) => void (s.fault = "isp")), at(28, (s) => void (s.fault = "wifi")), at(38, (s) => void (s.fault = "perangkat")), at(48, (s) => void (s.fault = null))],
      }),
    holdAt: 52,
  },
];
