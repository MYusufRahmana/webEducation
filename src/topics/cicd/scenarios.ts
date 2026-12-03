import { approve, createCicdSim, push, rollback, startBuild, startChecks, startMonitor, startRollout, startStaging, gate, type CicdSim } from "./model";

/**
 * Eleven scenes. Each starts from the point the story has reached (`from`) and shows one part of the
 * flow; `stopAfter` keeps a step from running into the next one. The last scene is a free sandbox.
 */
export type CicdPartKey = "laptop" | "repo" | "checks" | "build" | "artifact" | "staging" | "gate" | "production" | "screens" | "jobs" | "monitor";

export interface CicdStepConfig {
  key: string;
  highlight: CicdPartKey[];
  build: () => CicdSim;
  holdAt: number;
}

export const CICD_STEPS: CicdStepConfig[] = [
  { key: "di-laptop", highlight: ["laptop", "screens"], build: () => createCicdSim(), holdAt: 4 },
  { key: "kode-bersama", highlight: ["repo"], build: () => createCicdSim({ pipelineOn: false, script: [{ at: 0.6, run: (s) => void push(s, false) }] }), holdAt: 4.4 },
  { key: "pemeriksaan", highlight: ["checks", "jobs"], build: () => createCicdSim({ from: "commit", stopAfter: "testEmpty", script: [{ at: 0.6, run: startChecks }] }), holdAt: 4.6 },
  { key: "perbaiki", highlight: ["repo", "checks", "jobs"], build: () => createCicdSim({ from: "gagal", stopAfter: "build", script: [{ at: 0.6, run: (s) => void push(s, true) }] }), holdAt: 9.4 },
  { key: "paket-rilis", highlight: ["build", "artifact"], build: () => createCicdSim({ from: "diperiksa", stopAfter: "build", script: [{ at: 0.6, run: startBuild }] }), holdAt: 3.6 },
  { key: "staging", highlight: ["staging", "jobs"], build: () => createCicdSim({ from: "dibangun", stopAfter: "stagingConfig", script: [{ at: 0.6, run: startStaging }] }), holdAt: 5 },
  { key: "gerbang", highlight: ["gate", "production"], build: () => createCicdSim({ from: "staging", stopAfter: "approval", script: [{ at: 0.6, run: gate }] }), holdAt: 3.4 },
  { key: "rolling", highlight: ["production", "screens"], build: () => createCicdSim({ from: "disetujui", stopAfter: "rollout", script: [{ at: 0.6, run: startRollout }] }), holdAt: 11.6 },
  { key: "pantau", highlight: ["monitor", "screens"], build: () => createCicdSim({ from: "rilis", script: [{ at: 0.6, run: startMonitor }] }), holdAt: 5 },
  {
    key: "rollback",
    highlight: ["monitor", "production"],
    build: () => createCicdSim({ from: "rilis", health: "memburuk", script: [{ at: 0.4, run: startMonitor }, { at: 4.6, run: rollback }] }),
    holdAt: 12,
  },
  { key: "coba-skenario", highlight: [], build: () => createCicdSim({ mode: "deployment", script: [{ at: 0.6, run: (s) => void push(s, true) }] }), holdAt: 40 },
];

/** Used by the "Setujui deployment" button and the tests. */
export { approve };
