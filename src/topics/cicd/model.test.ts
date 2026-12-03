import { describe, expect, it } from "vitest";
import { advance, approve, BUG, createCicdSim, push, rollback, runScenario, setMode, stepNext, visitorVersion, type CicdSim } from "./model";
import { CICD_STEPS } from "./scenarios";

const play = (key: string) => {
  const s = CICD_STEPS.find((x) => x.key === key)!;
  const sim = s.build();
  return advance(sim, s.holdAt - sim.t);
};
const versions = (sim: CicdSim) => sim.instances.map((i) => i.version).join("");

describe("CI/CD model", () => {
  it("step 1: the laptop has version 2, production still serves version 1", () => {
    const sim = play("di-laptop");
    expect(versions(sim)).toBe("11");
    expect(visitorVersion(sim)).toBe(1);
  });

  it("step 2: a pushed commit is reviewed but nothing runs or ships", () => {
    const sim = play("kode-bersama");
    expect(sim.commits[0].review).toBe("disetujui");
    expect(sim.jobs.lint.status).toBe("idle");
    expect(sim.artifacts.map((a) => a.version)).toEqual([1]);
  });

  it("step 3: a failing search test stops the pipeline before build; production keeps version 1", () => {
    const sim = play("pemeriksaan");
    expect(sim.jobs.lint.status).toBe("ok");
    expect(sim.jobs.testSearch).toEqual(expect.objectContaining({ status: "fail", note: BUG }));
    expect(sim.jobs.testEmpty.status).toBe("idle");
    expect(sim.jobs.build.status).toBe("idle");
    expect(versions(sim)).toBe("11");
  });

  it("step 4: the fix is a new commit and the checks report that revision, not the old one", () => {
    const sim = play("perbaiki");
    expect(sim.commits.map((c) => c.rev)).toEqual(["contoh-b1", "contoh-b2"]);
    for (const j of ["lint", "testSearch", "testEmpty"] as const) expect(sim.jobs[j]).toEqual(expect.objectContaining({ status: "ok", rev: "contoh-b2" }));
    expect(sim.jobs.build.status).toBe("ok");
  });

  it("step 5: one artifact is built from the checked revision", () => {
    const sim = play("paket-rilis");
    expect(sim.candidate).toEqual({ version: 2, rev: "contoh-b2" });
    expect(sim.artifacts).toHaveLength(2);
  });

  it("step 6: staging runs the same artifact; production is untouched", () => {
    const sim = play("staging");
    expect(sim.staging).toBe(2);
    expect(sim.jobs.stagingConfig.status).toBe("ok");
    expect(versions(sim)).toBe("11");
  });

  it("step 7: continuous delivery waits for approval; continuous deployment continues by itself", () => {
    const wait = play("gerbang");
    expect(wait.jobs.approval.status).toBe("wait");
    expect(versions(wait)).toBe("11");
    approve(wait);
    expect(wait.jobs.approval.status).toBe("ok");
    const auto = play("gerbang");
    setMode(auto, "deployment");
    expect(auto.jobs.approval.status).toBe("ok");
  });

  it("step 8: the rolling deployment updates one instance at a time and only routes traffic to ready ones", () => {
    const s = CICD_STEPS.find((x) => x.key === "rolling")!;
    const sim = s.build();
    let mixed = false;
    for (let t = 0; t < s.holdAt; t += 0.1) {
      advance(sim, 0.1);
      for (const i of sim.instances) if (i.traffic) expect(i.ready).toBe(true);
      // the visitor is always answered by an instance that takes traffic
      expect(sim.instances.find((i) => i.id === sim.served)!.traffic).toBe(true);
      expect(sim.instances.some((i) => i.traffic)).toBe(true);
      if (versions(sim) === "21" && sim.instances.every((i) => i.traffic)) mixed = true;
    }
    expect(mixed).toBe(true);
    expect(versions(sim)).toBe("22");
    expect(sim.jobs.rollout.status).toBe("ok");
  });

  it("step 9–10: monitoring after a bad release fails; rollback re-installs the existing version 1 artifact", () => {
    const sim = play("rollback");
    expect(sim.jobs.monitor.status).toBe("fail");
    expect(sim.jobs.rollback.status).toBe("ok");
    expect(versions(sim)).toBe("11");
    expect(sim.artifacts.filter((a) => a.version === 1)).toHaveLength(1);
  });

  it("scenarios: failing test stops, success ships, problem after release can be rolled back", () => {
    const gagal = createCicdSim({ mode: "deployment" });
    runScenario(gagal, "gagal");
    advance(gagal, 30);
    expect(versions(gagal)).toBe("11");
    const ok = createCicdSim({ mode: "deployment" });
    runScenario(ok, "berhasil");
    advance(ok, 40);
    expect(versions(ok)).toBe("22");
    expect(ok.jobs.monitor.status).toBe("ok");
    const bad = createCicdSim({ mode: "deployment" });
    runScenario(bad, "masalah");
    advance(bad, 40);
    expect(bad.jobs.monitor.status).toBe("fail");
    rollback(bad);
    advance(bad, 20);
    expect(versions(bad)).toBe("11");
  });

  it("no success is shown before the checks finish, and stepNext only brings the next event forward", () => {
    const sim = createCicdSim({ mode: "deployment" });
    push(sim, true);
    advance(sim, 2.5);
    expect(sim.jobs.build.status).toBe("idle");
    const before = sim.t;
    stepNext(sim);
    advance(sim, 0.001);
    expect(sim.t).toBeCloseTo(before + 0.001);
    expect(sim.jobs.lint.status).not.toBe("idle");
  });

  it("every scene settles", () => {
    for (const s of CICD_STEPS) expect(() => advance(s.build(), s.holdAt)).not.toThrow();
  });
});
