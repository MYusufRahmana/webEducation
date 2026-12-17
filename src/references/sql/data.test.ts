import { describe, expect, it } from "vitest";
import { cancelOrder, EXERCISES, findNotes, insertOrder, noteById, NOTES, runSteps, seed, type Db, type Result, type Sim } from "./data";
import { fragmentForColumn } from "./Page";

const readOf = (id: string): Result => {
  const sim = noteById(id)!.sim as Extract<Sim, { kind: "read" }>;
  return sim.run(seed());
};

describe("sql notes", () => {
  it("has unique ids and every explained fragment appears in its query", () => {
    expect(new Set(NOTES.map((n) => n.id)).size).toBe(NOTES.length);
    for (const n of NOTES) for (const [f] of n.parts) expect(n.sql, `${n.id}: ${f}`).toContain(f);
  });
  it("covers all ten categories", () => {
    expect(new Set(NOTES.map((n) => n.category)).size).toBe(10);
  });
  it("matches the results stated in the brief", () => {
    expect(readOf("join-inner").rows).toEqual([[1001, "Andi", "Konser Senja", 2, 700000]]);
    expect(readOf("ringkas-group-by").rows).toEqual([[1, "Andi", 950000]]);
    expect(readOf("filter-where").rows).toEqual([[101, "Konser Senja", 350000]]);
    expect(readOf("filter-and").rows.map((r) => r[0])).toEqual([1001, 1003]);
    expect(readOf("join-tanpa-pasangan").rows).toEqual([[3, "Citra"]]);
    expect(readOf("ringkas-count-left").rows.map((r) => r[2])).toEqual([2, 1, 0]);
    expect(readOf("ringkas-coalesce").rows.map((r) => r[2])).toEqual([950000, 0, 0]);
    expect(readOf("join-left").rows).toContainEqual([3, "Citra", null]);
    expect(readOf("backend-parameter").rows.map((r) => r[0])).toEqual([1003, 1001]);
    expect(readOf("ringkas-count").rows).toEqual([[3, 2]]);
  });
  it("OR without parentheses lets Budi's order in", () => {
    const n = noteById("filter-or")!;
    expect(readOf("filter-or").rows.map((r) => r[0])).toEqual([1001, 1003]);
    expect(n.compare!.run(seed()).rows.map((r) => r[0])).toEqual([1001, 1002, 1003]);
  });
  it("writes change only what they target", () => {
    const ins = insertOrder(seed());
    expect(ins.tag).toBe("INSERT 0 1");
    expect(ins.db.pesanan).toHaveLength(4);
    expect(insertOrder(ins.db).tag).toMatch(/duplicate key/);
    const up = cancelOrder(seed());
    expect(up.tag).toBe("UPDATE 1");
    expect(up.db.pesanan.find((p) => p.id === 1002)!.status).toBe("dibatalkan");
    expect(cancelOrder(seed(), 1001).tag).toBe("UPDATE 0");
    const del = noteById("tulis-delete")!.sim as Extract<Sim, { kind: "write" }>;
    const before = del.prepare!(seed());
    expect(del.run(before).tag).toBe("DELETE 1");
    expect(del.run(seed()).tag).toBe("DELETE 0");
  });
  it("rollback restores the order, commit keeps the change", () => {
    const last = (id: string) => {
      const steps = runSteps(noteById(id)!.sim as Extract<Sim, { kind: "steps" }>, seed());
      return steps.filter((s) => s.result).map((s) => s.result!.rows[0][1]);
    };
    expect(last("transaksi-rollback")).toEqual(["dibatalkan", "menunggu_pembayaran"]);
    expect(last("transaksi-commit")).toEqual(["dibatalkan"]);
  });
  it("never mutates the seed", () => {
    const s: Db = seed();
    cancelOrder(s);
    insertOrder(s);
    expect(s).toEqual(seed());
  });
  it("finds the search phrases of the brief", () => {
    const ids = (q: string) => findNotes(q).map((n) => n.id);
    expect(ids("cari pesanan").length).toBeGreaterThan(0);
    expect(ids("gabung tabel")).toContain("join-inner");
    expect(ids("jumlah pembelian").length).toBeGreaterThan(0);
    expect(ids("ubah status")).toContain("tulis-update");
    expect(ids("data kosong")).toContain("error-bukan-error");
    expect(ids("duplicate key")[0]).toBe("error-duplicate");
    expect(ids("JOIN")[0]).toBe("join-inner");
    expect(ids("HAVING")[0]).toBe("ringkas-having");
  });
  it("maps result columns back to the query", () => {
    const n = noteById("join-inner")!;
    const r = fragmentForColumn(n.sql, "total")!;
    expect(n.sql.slice(r.start, r.end)).toBe("p.jumlah * p.harga_satuan AS total");
    const c = noteById("ringkas-coalesce")!;
    const rc = fragmentForColumn(c.sql, "total_dibayar")!;
    expect(c.sql.slice(rc.start, rc.end)).toBe("COALESCE(SUM(p.jumlah * p.harga_satuan), 0) AS total_dibayar");
    const l = noteById("join-left")!;
    const rl = fragmentForColumn(l.sql, "nama")!;
    expect(l.sql.slice(rl.start, rl.end)).toBe("u.nama");
    const d = noteById("filter-distinct")!;
    const rd = fragmentForColumn(d.sql, "pengguna_id")!;
    expect(d.sql.slice(rd.start, rd.end)).toBe("pengguna_id");
    // every read note's columns can be found
    for (const x of NOTES) if (x.sim?.kind === "read" && !x.sql.includes("*")) for (const col of x.sim.run(seed()).columns) expect(fragmentForColumn(x.sql, col), `${x.id}: ${col}`).not.toBeNull();
  });
  it("has eight exercises that each point to an existing note", () => {
    expect(EXERCISES).toHaveLength(8);
    for (const e of EXERCISES) expect(noteById(e.note!)).not.toBeNull();
  });
});
