import { describe, expect, it } from "vitest";
import { COMMANDS, findNotes, noteById, NOTES, PROBLEMS, QUIZ, READING } from "./data";
import { splitMarks } from "./Page";

describe("troubleshooting notes", () => {
  it("has the 23 commands of the brief plus condition-based fixes, each id unique", () => {
    expect(COMMANDS.filter((c) => c.action === "periksa")).toHaveLength(23);
    expect(new Set(NOTES.map((n) => n.id)).size).toBe(NOTES.length);
  });
  it("labels PowerShell commands and keeps curl as curl.exe", () => {
    const ps = COMMANDS.filter((c) => c.shell === "PowerShell").map((c) => c.cmd.split(" ")[0]);
    expect(ps.sort()).toEqual(["Get-NetIPConfiguration", "Get-NetTCPConnection", "Test-NetConnection"]);
    expect(COMMANDS.find((c) => c.id === "cmd-curl")!.cmd.startsWith("curl.exe ")).toBe(true);
  });
  it("never suggests -k, disabling IPv6 or the whole firewall", () => {
    for (const c of COMMANDS) expect(c.cmd).not.toMatch(/\s-k\b|--insecure/);
    const all = JSON.stringify(NOTES);
    expect(all).not.toMatch(/netsh advfirewall set .* off|Disable-NetAdapterBinding/i);
  });
  it("only checks need no administrator, and every change explains its impact", () => {
    for (const c of COMMANDS) {
      if (c.action === "periksa") expect(c.admin).toBe(false);
      else expect(c.dampak).toBeTruthy();
    }
  });
  it("finds every mark in its sample output without overlaps", () => {
    for (const c of COMMANDS) {
      const parts = splitMarks(c.output, c.marks);
      const marked = parts.filter((p) => typeof p !== "string");
      expect(marked.length, c.id).toBe(c.marks.filter((m) => c.output.includes(m.text)).length);
      expect(parts.map((p) => (typeof p === "string" ? p : p.text)).join("")).toBe(c.output);
    }
    // every mark of a note whose output it was written for is present
    for (const c of COMMANDS.filter((x) => x.id !== "cmd-getnetip")) for (const m of c.marks) expect(c.output, `${c.id}: ${m.text}`).toContain(m.text);
  });
  it("links only to notes that exist", () => {
    const ids: string[] = [];
    for (const c of COMMANDS) ids.push(...c.lanjut, ...c.marks.flatMap((m) => (m.next ? [m.next] : [])));
    for (const p of PROBLEMS) ids.push(...p.periksa.flatMap((s) => (s.cmd ? [s.cmd] : [])));
    ids.push(...READING.map((r) => r.cmd));
    for (const id of ids) expect(noteById(id), id).not.toBeNull();
  });
  it("uses documentation addresses for public answers", () => {
    for (const c of COMMANDS) for (const ip of c.output.match(/\b\d{1,3}(\.\d{1,3}){3}\b/g) ?? []) expect(ip, `${c.id} ${ip}`).toMatch(/^(192\.168\.1\.|127\.0\.0\.1|10\.20\.0\.|198\.51\.100\.|203\.0\.113\.|255\.255\.255\.0|0\.0\.0\.0|1\.1\.1\.1)/);
  });
  it("answers the search phrases of the brief", () => {
    const top = (q: string) => findNotes(q).map((n) => n.id);
    expect(top("lihat IP")).toContain("cmd-ipconfig");
    expect(top("IP bentrok")).toContain("problem-ip-bentrok");
    expect(top("DNS")).toContain("cmd-nslookup");
    expect(top("port 3000")).toContain("cmd-listen3000");
    expect(top("port 3000")).toContain("problem-port");
    expect(top("Wi-Fi lambat")).toContain("problem-lambat");
    expect(top("tracert")[0]).toBe("cmd-tracert");
    expect(top("netstat")[0]).toBe("cmd-netstat");
  });
  it("has four practice questions, all answered no", () => {
    expect(QUIZ).toHaveLength(4);
    for (const q of QUIZ) expect(q.options[q.answer]).toBe("Tidak");
  });
});
