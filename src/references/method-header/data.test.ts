import { describe, expect, it } from "vitest";
import { CASES, findNotes, HEADERS, METHODS, NOTES, QUIZ, SAFETY } from "./data";
import { noteById as responseNote } from "../respons-api/data";
import { search } from "../../state/search";
import { catalog } from "../../topics";

describe("HTTP Method & Header reference", () => {
  it("covers the seven methods and the header groups from the brief", () => {
    expect(METHODS.map((m) => m.name)).toEqual(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
    expect(HEADERS.map((h) => h.name)).toEqual(["Content-Type", "Accept", "Authorization", "Cookie", "Set-Cookie", "Cache-Control", "ETag", "If-None-Match", "Retry-After", "Location", "Allow", "Origin", "Access-Control-Allow-Origin"]);
    expect(new Set(NOTES.map((n) => n.id)).size).toBe(NOTES.length);
  });

  it("matches HTTP semantics for safe and idempotent methods", () => {
    const of = (name: string) => METHODS.find((m) => m.name === name)!;
    for (const s of SAFETY) {
      expect(of(s.method).aman).toBe(s.aman);
      expect(of(s.method).idempoten).toBe(s.idem);
    }
    expect(["GET", "HEAD", "OPTIONS"].every((n) => of(n).aman && of(n).idempoten)).toBe(true);
    expect(of("POST").idempoten || of("PATCH").idempoten).toBe(false);
  });

  it("every status mentioned links to an existing Respons API note", () => {
    const codes = [...METHODS.flatMap((m) => m.hasil.map(([c]) => c)), ...HEADERS.flatMap((h) => (h.hasil ?? []).map(([c]) => c)), ...CASES.flatMap((c) => (c.status ? [c.status] : []))];
    for (const c of codes) expect(responseNote(`http-${c}`), `http-${c}`).toBeTruthy();
  });

  it("uses only documentation hosts and placeholder secrets", () => {
    const text = JSON.stringify(NOTES);
    expect(text).not.toMatch(/https?:\/\/(?!tiket\.contoh\.test)[a-z]/);
    expect(text).toContain("<access_token>");
  });

  it("finds notes by name and everyday words", () => {
    expect(findNotes("GET")[0].name).toBe("GET");
    expect(findNotes("POST")[0].name).toBe("POST");
    expect(findNotes("Content-Type")[0].name).toBe("Content-Type");
    expect(findNotes("token").map((n) => n.name)).toContain("Authorization");
    expect(findNotes("cookie").map((n) => n.name)).toEqual(expect.arrayContaining(["Cookie", "Set-Cookie"]));
    expect(findNotes("format json").map((n) => n.name)).toEqual(expect.arrayContaining(["Content-Type", "Accept"]));
    expect(findNotes("cache").map((n) => n.name)).toEqual(expect.arrayContaining(["Cache-Control", "ETag", "If-None-Match"]));
    expect(findNotes("mencoba kembali")[0].name).toBe("Retry-After");
  });

  it("each quiz answer exists among its options", () => {
    for (const q of QUIZ) expect(q.options[q.answer]).toBeTruthy();
  });

  it("sits between the API lesson and the Respons API reference, and is found by the global search", () => {
    const kom = catalog().find((c) => c.id === "komunikasi")!;
    expect(kom.lessons.map((l) => l.slug)).toEqual(["api", "method-header", "respons-api", "message-queue"]);
    const hit = search("Set-Cookie")[0];
    expect(hit.route).toEqual({ page: "lesson", slug: "method-header", step: null, item: "header-set-cookie" });
  });
});
