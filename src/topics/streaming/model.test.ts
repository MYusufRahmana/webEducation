import { describe, expect, it } from "vitest";
import { advance, chooseBitrate, createStreamSim, demandMbps, MAX_BUF, play, segmentMegabit, segmentMegabyte, shareOf, throughput, type StreamLog, type StreamSim } from "./model";
import { STREAM_STEPS } from "./scenarios";

const of = <K extends StreamLog["kind"]>(sim: StreamSim, kind: K) => sim.log.filter((e): e is Extract<StreamLog, { kind: K }> => e.kind === kind);
const play_ = (key: string) => {
  const s = STREAM_STEPS.find((x) => x.key === key)!;
  const sim = s.build();
  return advance(sim, s.holdAt - sim.t);
};
/** Run in small steps and check the invariants on the way. */
function runChecked(sim: StreamSim, seconds: number) {
  let last = sim.player.playhead;
  for (let i = 0; i < seconds * 10; i++) {
    const before = sim.player;
    const wasStopped = before.state !== "memutar";
    advance(sim, 0.1);
    const p = sim.player;
    expect(p.buffer).toBeGreaterThanOrEqual(0);
    expect(p.buffer).toBeLessThanOrEqual(MAX_BUF + 1e-6);
    expect(p.playhead).toBeGreaterThanOrEqual(last - 1e-9);
    // with nothing in reserve the playhead does not move
    if (wasStopped && p.state !== "memutar") expect(p.playhead).toBeCloseTo(last, 6);
    last = p.playhead;
  }
  return sim;
}

describe("Streaming model", () => {
  it("units: a 4-second segment at 5 Mbps is 20 megabit or 2.5 megabyte; 10,000 × 5 Mbps = 50,000 Mbps", () => {
    expect(segmentMegabit(5)).toBe(20);
    expect(segmentMegabyte(5)).toBe(2.5);
    expect(demandMbps(10000, 5)).toBe(50000);
  });

  it("the buffer stays within its limit and playback never runs on an empty buffer", () => {
    const sim = createStreamSim({ andiLink: 6 });
    play(sim);
    runChecked(sim, 60);
    expect(sim.player.state).toBe("memutar");
  });

  it("playback starts once the start threshold is reached, and the first segment is light", () => {
    const sim = play_("buffer");
    expect(sim.player.startup).not.toBeNull();
    expect(of(sim, "request")[0].bitrate).toBe(1);
  });

  it("one limited server: 10,000 viewers leave Andi about 1 Mbps, and a fixed 5 Mbps stream rebuffers", () => {
    const sim = play_("satu-server");
    expect(shareOf(sim)).toBeCloseTo(1);
    expect(throughput(sim).limit).toBe("server");
    expect(sim.player.rebuffers).toBeGreaterThan(0);
  });

  it("CDN: copies are ready before Andi is served from CDN A, with a larger share per viewer", () => {
    const sim = play_("cdn");
    expect(of(sim, "copy").map((e) => e.server)).toEqual(["A", "B", "C"]);
    expect(shareOf(sim)).toBeCloseTo(5);
    expect(sim.player.rebuffers).toBe(0);
  });

  it("a short slowdown is absorbed by the buffer; a long one stops a fixed high-bitrate stream", () => {
    const sim = STREAM_STEPS.find((s) => s.key === "melambat")!.build();
    advance(sim, 24);
    expect(sim.player.rebuffers).toBe(0); // the 6-second slowdown at 14–20 s did not stop playback
    advance(sim, 48);
    expect(sim.player.rebuffers).toBeGreaterThan(0);
  });

  it("the automatic mode rides out the same slowdown better by asking for lighter segments", () => {
    const fixed = play_("melambat");
    const auto = play_("bitrate");
    expect(auto.player.rebufferTime).toBeLessThan(fixed.player.rebufferTime);
    expect(of(auto, "request").some((e) => e.bitrate === 1)).toBe(true);
  });

  it("a new bitrate applies to the next request only; segments already in the buffer keep theirs", () => {
    const sim = createStreamSim({ andiLink: 20 });
    play(sim);
    advance(sim, 30);
    const before = sim.player.queue.map((s) => `${s.index}:${s.bitrate}`);
    sim.abr = "tinggi";
    advance(sim, 0.05);
    const after = sim.player.queue.map((s) => `${s.index}:${s.bitrate}`);
    for (const seg of after) if (before.some((b) => b.startsWith(seg.split(":")[0] + ":"))) expect(before).toContain(seg);
    expect(chooseBitrate(sim)).toBe(5);
  });

  it("the automatic rule keeps a margin and does not jump up after a single good segment", () => {
    const sim = createStreamSim({ andiLink: 4 });
    play(sim);
    advance(sim, 40);
    // 4 Mbps × 0.8 = 3.2 → never 5 Mbps on a 4 Mbps line
    expect(of(sim, "request").every((e) => e.bitrate <= 3)).toBe(true);
    const fresh = createStreamSim({ andiLink: 50 });
    play(fresh);
    advance(fresh, 1);
    expect(of(fresh, "request").slice(0, 2).every((e) => e.bitrate === 1)).toBe(true);
  });

  it("faults change the bottleneck: a full CDN limits the server share, a weak ISP limits Andi's line", () => {
    const sim = STREAM_STEPS.find((s) => s.key === "masih-buffering")!.build();
    advance(sim, 10);
    expect(throughput(sim).limit).toBe("server");
    advance(sim, 10);
    expect(throughput(sim).limit).toBe("koneksi");
  });

  it("every scene settles", () => {
    for (const s of STREAM_STEPS) expect(() => advance(s.build(), s.holdAt)).not.toThrow();
  });
});
