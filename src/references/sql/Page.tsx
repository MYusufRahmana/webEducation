import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { hrefOf, Link, type Navigate } from "../../state/route";
import { CourseSidebar } from "../../components/Shell";
import { Icon } from "../../components/Icon";
import { CodeBlock, CopyButton, readFavourites, writeFavourites } from "../shared";
import "../respons-api/reference.css";
import "./sql.css";
import {
  ANALOGY,
  CATEGORY_LABEL,
  cancelOrder,
  deleteOrder,
  EXERCISES,
  FILTERS,
  findNotes,
  insertOrder,
  LABEL_TEXT,
  noteById,
  NOTES,
  REMINDERS,
  RESET_SQL,
  runSteps,
  seed,
  SEED_SQL,
  SETUP_SQL,
  tableOf,
  TABLE_COLUMNS,
  type Category,
  type Db,
  type Note,
  type Result,
  type Sim,
  type TableName,
  type Val,
} from "./data";

export const SLUG = "sql-backend";
const FAV_KEY = "alur.sql-backend.favorit";
const TABLES: TableName[] = ["pengguna", "konser", "pesanan"];
const LESSON_LINKS = {
  "database-index": { slug: "database-index", label: "Materi Database Index" },
  "respons-api": { slug: "respons-api", label: "Catatan Respons API" },
  api: { slug: "api", label: "Materi API" },
} as const;

type Range = { start: number; end: number } | null;

/* ---------------------------------------------------------------- highlighting */
/** Where a result column comes from in the SELECT list: its `expr AS col`, or the bare column. */
export function fragmentForColumn(sql: string, col: string): Range {
  const select = sql.search(/\bSELECT\b/);
  if (select < 0) return null;
  const listStart = select + 6;
  const fromAt = sql.slice(listStart).search(/\bFROM\b/);
  const listEnd = fromAt < 0 ? sql.length : listStart + fromAt;
  const list = sql.slice(listStart, listEnd);
  const as = list.search(new RegExp(`\\bAS ${col}\\b`));
  if (as >= 0) {
    const end = listStart + as + 3 + col.length;
    let i = listStart + as - 1;
    let depth = 0;
    for (; i >= listStart; i--) {
      const ch = sql[i];
      if (ch === ")") depth++;
      else if (ch === "(") depth--;
      else if (ch === "," && depth === 0) break;
    }
    let start = i + 1;
    while (/\s/.test(sql[start])) start++;
    if (sql.slice(start).startsWith("DISTINCT ")) start += 9;
    return { start, end };
  }
  const m = new RegExp(`(?:\\b\\w+\\.)?\\b${col}\\b`).exec(list);
  return m ? { start: listStart + m.index, end: listStart + m.index + m[0].length } : null;
}
const rangeOf = (sql: string, fragment: string): Range => {
  const at = sql.indexOf(fragment);
  return at < 0 ? null : { start: at, end: at + fragment.length };
};

function QueryView({ note, active }: { note: Note; active: Range }) {
  const sql = note.sql;
  return (
    <figure className="ref-example sq-query" data-change={note.labels.includes("ubah") || note.labels.includes("struktur") || undefined}>
      <div className="ref-example-head">
        <span>{note.lang === "js" ? "Kode backend · JavaScript" : "Query · PostgreSQL"}</span>
        <CopyButton text={sql} label="Salin query" />
      </div>
      <pre>
        <code>
          {active ? (
            <>
              {sql.slice(0, active.start)}
              <mark className="sq-hl">{sql.slice(active.start, active.end)}</mark>
              {sql.slice(active.end)}
            </>
          ) : (
            sql
          )}
        </code>
      </pre>
    </figure>
  );
}

/* ---------------------------------------------------------------- result tables */
const show = (v: Val) => (v === null ? <span className="sq-null">NULL</span> : String(v));

function ResultTable({ result, caption, activeCol, onPick, marks }: { result: Result; caption?: string; activeCol?: string | null; onPick?: (col: string) => void; marks?: (string | undefined)[] }) {
  return (
    <div className="sq-table-wrap">
      {caption ? <p className="sq-table-caption">{caption}</p> : null}
      <table className="sq-table">
        <thead>
          <tr>
            {result.columns.map((c) => (
              <th key={c} scope="col" data-on={activeCol === c || undefined}>
                {onPick ? (
                  <button type="button" aria-pressed={activeCol === c} onClick={() => onPick(c)}>
                    {c}
                  </button>
                ) : (
                  c
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {result.rows.map((r, i) => (
            <tr key={i} data-change={marks?.[i]}>
              {r.map((v, j) => (
                <td key={j} data-label={result.columns[j]} data-on={activeCol === result.columns[j] || undefined}>
                  {show(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="sq-rowcount">
        {result.rows.length} baris
        {marks?.some(Boolean) ? (
          <span className="sq-legend">
            {marks.includes("baru") ? <span data-change="baru">baru</span> : null}
            {marks.includes("ubah") ? <span data-change="ubah">berubah</span> : null}
            {marks.includes("hapus") ? <span data-change="hapus">akan dihapus</span> : null}
          </span>
        ) : null}
      </p>
    </div>
  );
}

/** Before/after of one table: rows added, changed, or removed are marked. */
function diffMarks(before: Db, after: Db, t: TableName) {
  const key = (r: Record<string, Val>) => JSON.stringify(r);
  const b = tableOf(before, t);
  const a = tableOf(after, t);
  const afterIds = new Map(after[t].map((r) => [r.id, key(r)]));
  const beforeIds = new Map(before[t].map((r) => [r.id, key(r)]));
  const bm = b.rows.map((r) => (afterIds.has(r[0]) ? undefined : "hapus"));
  const am = a.rows.map((r) => {
    const row = after[t].find((x) => x.id === r[0])!;
    if (!beforeIds.has(r[0])) return "baru";
    return beforeIds.get(r[0]) !== key(row) ? "ubah" : undefined;
  });
  return { b, a, bm, am };
}

function TagLine({ tag }: { tag?: string }) {
  if (!tag) return null;
  return (
    <p className="sq-tag" data-error={tag.startsWith("ERROR") || undefined}>
      <span>Status perintah</span> <code>{tag}</code>
    </p>
  );
}

function SimView({ sim, activeCol, onPick }: { sim: Sim; activeCol?: string | null; onPick?: (c: string) => void }) {
  if (sim.kind === "read") {
    return (
      <>
        {sim.param ? <p className="sq-param">{sim.param}</p> : null}
        <ResultTable result={sim.run(seed())} activeCol={activeCol} onPick={onPick} />
      </>
    );
  }
  if (sim.kind === "message") {
    return (
      <figure className="ref-example sq-message">
        <div className="ref-example-head">
          <span>{sim.title ?? "Hasil ilustrasi"}</span>
        </div>
        <pre>
          <code>{sim.text}</code>
        </pre>
      </figure>
    );
  }
  if (sim.kind === "write") {
    const before = sim.prepare ? sim.prepare(seed()) : seed();
    const out = sim.run(before);
    const d = diffMarks(before, out.db, sim.table);
    return (
      <>
        {sim.prepareNote ? <p className="sq-param">{sim.prepareNote}</p> : null}
        <TagLine tag={out.tag} />
        {out.returning ? <ResultTable result={out.returning} caption="RETURNING" /> : null}
        <div className="sq-before-after">
          <ResultTable result={d.b} caption={`Sebelum · ${sim.table}`} marks={d.bm} />
          <ResultTable result={d.a} caption={`Sesudah · ${sim.table}`} marks={d.am} />
        </div>
      </>
    );
  }
  const steps = runSteps(sim, seed());
  return (
    <ol className="sq-steps">
      {steps.map((s, i) => (
        <li key={i}>
          <code className="sq-step-sql">{s.sql}</code>
          {s.note ? <span className="sq-step-note">{s.note}</span> : null}
          {s.tag && !s.result ? <span className="sq-step-tag">{s.tag}</span> : null}
          {s.result ? <ResultTable result={s.result} /> : null}
        </li>
      ))}
    </ol>
  );
}

/** Seed rows of the tables a query mentions. */
function SeedTables({ sql }: { sql: string }) {
  const used = TABLES.filter((t) => new RegExp(`\\b${t}\\b`).test(sql));
  const list = used.length ? used : TABLES;
  const db = seed();
  return (
    <div className="sq-seed">
      {list.map((t) => (
        <ResultTable key={t} result={tableOf(db, t)} caption={`Data awal · ${t}`} />
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- note detail */
function NoteDetail({ note, navigate, showResult, setShowResult, open }: { note: Note; navigate: Navigate; showResult: boolean; setShowResult: (v: boolean) => void; open: (id: string) => void }) {
  const [active, setActive] = useState<Range>(null);
  const [activeCol, setActiveCol] = useState<string | null>(null);
  const [seedOpen, setSeedOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  useEffect(() => {
    setActive(null);
    setActiveCol(null);
    setSeedOpen(false);
    setCompareOpen(false);
  }, [note.id]);
  const pickPart = (fragment: string) => {
    const r = rangeOf(note.sql, fragment);
    setActiveCol(null);
    setActive((old) => (old && r && old.start === r.start && old.end === r.end ? null : r));
  };
  const pickCol = (col: string) => {
    if (activeCol === col) {
      setActiveCol(null);
      setActive(null);
      return;
    }
    setActiveCol(col);
    setActive(fragmentForColumn(note.sql, col));
  };
  const related = note.related ? LESSON_LINKS[note.related] : null;
  const isChange = note.labels.includes("ubah") || note.labels.includes("struktur");
  return (
    <div className="ref-detail">
      <p className="sq-labels">
        {note.labels.map((l) => (
          <span key={l} data-label={l}>
            {LABEL_TEXT[l]}
          </span>
        ))}
      </p>
      <section className="ref-scenario">
        <h3>Kapan dipakai</h3>
        <p>{note.kapan}</p>
      </section>
      {isChange && (note.sasaran || note.dampak) ? (
        <dl className="sq-impact">
          {note.sasaran ? (
            <div>
              <dt>Sasaran</dt>
              <dd>{note.sasaran}</dd>
            </div>
          ) : null}
          {note.dampak ? (
            <div>
              <dt>Dampak</dt>
              <dd>{note.dampak}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
      <QueryView note={note} active={active} />
      {note.parts.length ? (
        <section className="sq-block">
          <h3>Penjelasan per bagian</h3>
          <ul className="sq-parts">
            {note.parts.map(([fragment, meaning]) => {
              const r = rangeOf(note.sql, fragment);
              const on = !!(active && r && active.start === r.start && active.end === r.end);
              return (
                <li key={fragment}>
                  <button type="button" aria-pressed={on} onClick={() => pickPart(fragment)}>
                    <code>{fragment.replace(/\s*\n\s*/g, " ")}</code>
                    <span>{meaning}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      {note.cek ? (
        <section className="sq-block ref-reasons">
          <h3>Pemeriksaan awal</h3>
          <ul>
            {note.cek.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="sq-block sq-result">
        <div className="sq-result-head">
          <h3>{note.sim?.kind === "write" ? "Perubahan data" : "Hasil"}</h3>
          <div className="sq-result-actions">
            <button type="button" className="sq-btn" aria-pressed={seedOpen} onClick={() => setSeedOpen((v) => !v)}>
              {seedOpen ? "Sembunyikan data awal" : "Lihat data awal"}
            </button>
            {note.sim ? (
              <button type="button" className="sq-btn" aria-pressed={showResult} onClick={() => setShowResult(!showResult)}>
                {showResult ? "Sembunyikan hasil" : "Tampilkan hasil contoh"}
              </button>
            ) : null}
          </div>
        </div>
        {seedOpen ? <SeedTables sql={note.sql} /> : null}
        {note.sim && showResult ? (
          <div className="sq-sim">
            {note.sim.kind !== "message" ? (
              <p className="sq-sim-label">
                Simulasi query dari data awal · bukan mesin SQL sungguhan{note.sim.kind === "read" ? ". Klik judul kolom untuk melihat asalnya di query." : ""}
              </p>
            ) : null}
            <SimView sim={note.sim} activeCol={activeCol} onPick={pickCol} />
            {note.compare ? (
              <div className="sq-compare">
                <button type="button" className="sq-compare-toggle" aria-expanded={compareOpen} onClick={() => setCompareOpen((v) => !v)}>
                  Bandingkan: {note.compare.label} <Icon name={compareOpen ? "down" : "next"} />
                </button>
                {compareOpen ? (
                  <>
                    <CodeBlock code={note.compare.sql} title={`Query · ${note.compare.label}`} />
                    <ResultTable result={note.compare.run(seed())} />
                    <p className="ref-callout">{note.compare.note}</p>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
        <p className="sq-hasil">{note.hasil}</p>
      </section>
      <section className="sq-block ref-reasons">
        <h3>Kesalahan umum</h3>
        <ul>
          {note.salah.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </section>
      <p className="ref-remember">
        <strong>Pengingat:</strong> {note.pengingat}
      </p>
      {related ? (
        <p className="sq-related">
          Lanjutkan: <Link to={{ page: "lesson", slug: related.slug, step: null }} navigate={navigate}>{related.label}</Link>
        </p>
      ) : null}
      {note.category === "error" && note.id !== "error-bukan-error" ? (
        <p className="sq-related">
          Hasil kosong, UPDATE 0, atau NULL?{" "}
          <button type="button" className="sq-inline-link" onClick={() => open("error-bukan-error")}>
            Baca: Nol baris dan NULL bukan error
          </button>
        </p>
      ) : null}
    </div>
  );
}

function NoteRow({ note, selected, fav, onSelect, onFav }: { note: Note; selected: boolean; fav: boolean; onSelect: () => void; onFav: () => void }) {
  return (
    <li className="ref-row" data-selected={selected || undefined}>
      <div className="ref-row-head">
        <button type="button" className="ref-row-toggle" aria-pressed={selected} onClick={onSelect}>
          <span className="ref-badge sq-badge" data-category={note.category}>
            <span className="sq-badge-key">{note.keyword}</span>
            <span className="sq-badge-dot" data-change={note.labels.includes("ubah") || note.labels.includes("struktur") || undefined} aria-hidden="true" />
          </span>
          <span className="ref-row-text">
            <strong>{note.title}</strong>
            <span className="ref-row-short">{note.pengingat}</span>
          </span>
          <Icon name="next" />
        </button>
        <button type="button" className="ref-icon-button" aria-pressed={fav} aria-label={fav ? `Hapus ${note.title} dari favorit` : `Tandai ${note.title} sebagai favorit`} onClick={onFav}>
          {fav ? "★" : "☆"}
        </button>
      </div>
    </li>
  );
}

/* ---------------------------------------------------------------- page */
type Section = "notes" | "setup" | "practice";
const SECTIONS: { id: Section; label: string; icon: string }[] = [
  { id: "notes", label: "Cari catatan", icon: "search" },
  { id: "setup", label: "Siapkan latihan", icon: "folder" },
  { id: "practice", label: "Latihan & pengingat", icon: "idea" },
];

export function SqlPage({ navigate, item }: { navigate: Navigate; item: string | null }) {
  const initial = item && noteById(item) ? item : null;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("semua");
  const [selectedId, setSelectedId] = useState(initial ?? "baca-select");
  const [favs, setFavs] = useState<string[]>(() => readFavourites(FAV_KEY));
  const [section, setSection] = useState<Section>("notes");
  const [mobileDetail, setMobileDetail] = useState(Boolean(initial));
  const [showResult, setShowResult] = useState(false);
  const localItem = useRef(item);
  const detailRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const browserRef = useRef<HTMLDivElement>(null);
  const mobileListScroll = useRef(0);

  useEffect(() => {
    document.title = "SQL untuk Backend · Alur";
  }, []);
  useEffect(() => {
    if (item === localItem.current) return;
    localItem.current = item;
    if (item && noteById(item)) {
      setSelectedId(item);
      setQuery("");
      setFilter("semua");
      setSection("notes");
      setMobileDetail(true);
    } else if (!item) setMobileDetail(false);
  }, [item]);
  useLayoutEffect(() => {
    const el = browserRef.current;
    if (!el || section !== "notes") return;
    const fit = () => el.style.setProperty("--ref-top", `${Math.round(el.getBoundingClientRect().top + window.scrollY)}px`);
    fit();
    window.addEventListener("resize", fit);
    document.fonts?.ready.then(fit).catch(() => undefined);
    return () => window.removeEventListener("resize", fit);
  }, [section]);
  const list = useMemo(() => {
    const base = filter === "semua" ? NOTES : filter === "favorit" ? NOTES.filter((x) => favs.includes(x.id)) : NOTES.filter((x) => x.category === filter);
    return findNotes(query, base);
  }, [query, filter, favs]);
  const selected = list.find((x) => x.id === selectedId) ?? list[0] ?? null;
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [filter, query]);
  useEffect(() => {
    if (detailRef.current) detailRef.current.scrollTop = 0;
  }, [selected?.id]);
  useEffect(() => {
    const box = listRef.current;
    const row = box?.querySelector<HTMLElement>('.ref-row-toggle[aria-pressed="true"]');
    if (box && row) box.scrollTop = Math.max(0, row.getBoundingClientRect().top - box.getBoundingClientRect().top - 60);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);

  const select = (id: string) => {
    mobileListScroll.current = window.scrollY;
    setSelectedId(id);
    setSection("notes");
    setMobileDetail(true);
    localItem.current = id;
    navigate({ page: "lesson", slug: SLUG, step: null, item: id }, { replace: true });
    if (window.matchMedia("(max-width: 760px)").matches)
      requestAnimationFrame(() => {
        detailRef.current?.focus({ preventScroll: true });
        window.scrollTo(0, 0);
      });
  };
  const open = (id: string) => {
    if (!list.some((x) => x.id === id)) {
      setQuery("");
      setFilter("semua");
    }
    select(id);
  };
  const fav = (id: string) =>
    setFavs((old) => {
      const next = old.includes(id) ? old.filter((x) => x !== id) : [...old, id];
      writeFavourites(FAV_KEY, next);
      return next;
    });
  const changeFilter = (id: typeof filter) => {
    setFilter(id);
    setMobileDetail(false);
  };
  const goSection = (next: Section) => {
    setSection(next);
    setMobileDetail(false);
    window.scrollTo(0, 0);
  };
  const grouped = !query.trim() && filter === "semua";
  const groups = (Object.keys(CATEGORY_LABEL) as Category[]).map((c) => [c, list.filter((x) => x.category === c)] as const).filter(([, l]) => l.length);
  const rows = (notes: Note[]) => (
    <ul className="ref-list">
      {notes.map((x) => (
        <NoteRow key={x.id} note={x} selected={selected?.id === x.id} fav={favs.includes(x.id)} onSelect={() => select(x.id)} onFav={() => fav(x.id)} />
      ))}
    </ul>
  );

  return (
    <div className="ref-layout ref-workspace sq-page" data-open-note={(section === "notes" && mobileDetail && !!selected) || undefined}>
      <aside className="ref-side">
        <CourseSidebar activeSlug={SLUG} navigate={navigate} />
      </aside>
      <article className="ref-main" id="materi">
        <header className="ref-head">
          <p className="crumbs">
            Data dan Penyimpanan <span aria-hidden="true"> / </span> Catatan referensi
          </p>
          <div className="ref-heading-line">
            <h1>SQL untuk Backend: Dari Mencari Data sampai Menyimpan Pesanan</h1>
            <span className="ref-count">{NOTES.length} catatan · PostgreSQL</span>
          </div>
          <p className="ref-lead">Backend menggunakan database untuk menyimpan dan mengambil informasi. SQL adalah bahasa untuk menyampaikan pekerjaan kepada database, misalnya mencari pesanan Andi atau menambahkan pembelian baru. Semua contoh memakai data simulasi toko tiket konser; tidak ada database sungguhan yang dihubungi.</p>
        </header>
        <div
          className="ref-section-tabs"
          role="tablist"
          aria-label="Bagian catatan"
          onKeyDown={(e) => {
            if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
            e.preventDefault();
            const i = SECTIONS.findIndex((s) => s.id === section);
            const n = SECTIONS.length;
            const next = SECTIONS[e.key === "Home" ? 0 : e.key === "End" ? n - 1 : (i + (e.key === "ArrowRight" ? 1 : n - 1)) % n].id;
            setSection(next);
            document.getElementById("sq-tab-" + next)?.focus();
          }}
        >
          {SECTIONS.map((s) => (
            <button key={s.id} type="button" role="tab" id={"sq-tab-" + s.id} aria-selected={section === s.id} aria-controls={"sq-panel-" + s.id} tabIndex={section === s.id ? 0 : -1} onClick={() => goSection(s.id)}>
              <Icon name={s.icon} /> {s.label}
              {s.id === "notes" ? <span>{NOTES.length}</span> : null}
            </button>
          ))}
        </div>

        <section id="sq-panel-notes" role="tabpanel" aria-labelledby="sq-tab-notes" hidden={section !== "notes"}>
          <div className="ref-tools">
            <label className="ref-search">
              <Icon name="search" />
              <span className="sr-only">Cari catatan SQL</span>
              <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setMobileDetail(false); }} placeholder="Cari: cari pesanan, gabung tabel, ubah status, duplicate key, JOIN…" />
            </label>
            <div className="ref-filters" role="group" aria-label="Saring catatan">
              {FILTERS.map((f) => (
                <button key={f.id} type="button" className="chip" aria-pressed={filter === f.id} onClick={() => changeFilter(f.id)}>
                  {f.label}
                  {f.id === "favorit" ? ` (${favs.length})` : ""}
                </button>
              ))}
            </div>
          </div>
          <div className="ref-browser" ref={browserRef} data-mobile-detail={(mobileDetail && !!selected) || undefined}>
            <div className="ref-index">
              <div className="ref-index-head">
                <h2>Daftar catatan</h2>
                <span aria-live="polite" aria-atomic="true">{list.length} catatan</span>
              </div>
              <div className="ref-index-scroll" ref={listRef}>
                {grouped
                  ? groups.map(([c, l]) => (
                      <Fragment key={c}>
                        <h3 className="ref-list-title">{CATEGORY_LABEL[c]} <span>{l.length}</span></h3>
                        {rows(l)}
                      </Fragment>
                    ))
                  : rows(list)}
                {!list.length ? (
                  <div className="ref-empty">
                    <Icon name="search" />
                    <strong>{filter === "favorit" ? "Simpan catatan yang sering dipakai" : "Catatan belum ditemukan"}</strong>
                    <p>{filter === "favorit" ? "Tekan bintang di samping catatan untuk menyimpannya di browser ini." : "Coba “cari pesanan”, “gabung tabel”, “jumlah pembelian”, atau nama keyword seperti WHERE."}</p>
                    <button type="button" className="button compact" onClick={() => { setQuery(""); changeFilter("semua"); }}>
                      Lihat semua catatan
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
            <section className="ref-note-panel" ref={detailRef} tabIndex={-1} aria-labelledby={selected ? "sq-note-title" : undefined} aria-label={selected ? undefined : "Detail catatan"}>
              {selected ? (
                <>
                  <button type="button" className="ref-back" onClick={() => { setMobileDetail(false); requestAnimationFrame(() => { listRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({ preventScroll: true }); window.scrollTo(0, mobileListScroll.current); }); }}>
                    <Icon name="prev" /> Kembali ke daftar catatan
                  </button>
                  <header className="ref-note-head" data-category={selected.category}>
                    <div className="ref-note-kicker">
                      <span>{CATEGORY_LABEL[selected.category]}</span>
                      <button type="button" className="ref-save" aria-pressed={favs.includes(selected.id)} onClick={() => fav(selected.id)}>
                        {favs.includes(selected.id) ? "★ Tersimpan" : "☆ Simpan"}
                      </button>
                    </div>
                    <div className="ref-note-identity">
                      <div>
                        <h2 id="sq-note-title">{selected.title}</h2>
                      </div>
                    </div>
                    <p className="ref-note-intro">
                      <strong>Untuk apa: </strong>
                      {selected.untuk}
                    </p>
                  </header>
                  <div className="ref-note-content">
                    <NoteDetail note={selected} navigate={navigate} showResult={showResult} setShowResult={setShowResult} open={open} />
                    <div className="ref-detail-footer">
                      <span>Bagikan catatan ini</span>
                      <CopyButton text={location.origin + hrefOf({ page: "lesson", slug: SLUG, step: null, item: selected.id })} label="Salin tautan" />
                    </div>
                  </div>
                </>
              ) : (
                <div className="ref-no-selection">
                  <Icon name="doc" />
                  <h2>Pilih catatan yang ingin dibaca</h2>
                  <p>Ubah pencarian atau filter untuk menemukan catatan.</p>
                </div>
              )}
            </section>
          </div>
        </section>

        <section id="sq-panel-setup" role="tabpanel" aria-labelledby="sq-tab-setup" hidden={section !== "setup"}>
          <SetupGuide />
        </section>
        <section id="sq-panel-practice" role="tabpanel" aria-labelledby="sq-tab-practice" hidden={section !== "practice"}>
          <PracticeGuide open={open} />
        </section>
      </article>
    </div>
  );
}

/* ---------------------------------------------------------------- tab: setup and practice data */
function Sandbox() {
  const [db, setDb] = useState<Db>(() => seed());
  const [last, setLast] = useState<{ tag: string; label: string } | null>(null);
  const [prev, setPrev] = useState<Db | null>(null);
  const run = (label: string, f: (d: Db) => { db: Db; tag: string }) => {
    const out = f(db);
    setPrev(db);
    setDb(out.db);
    setLast({ tag: out.tag, label });
  };
  const changed = prev ? diffMarks(prev, db, "pesanan").am : undefined;
  return (
    <section className="ref-section">
      <h2>Coba perubahan pada data latihan</h2>
      <p className="muted small">Simulasi di browser ini. Perubahan berlanjut dari langkah sebelumnya sampai kamu menekan reset. Catatan di tab “Cari catatan” selalu dimulai dari data awal.</p>
      <div className="sq-sandbox-actions">
        <button type="button" className="sq-btn" onClick={() => run("INSERT pesanan 1004", insertOrder)}>
          INSERT pesanan 1004
        </button>
        <button type="button" className="sq-btn" onClick={() => run("UPDATE 1002 → dibatalkan", (d) => cancelOrder(d))}>
          UPDATE 1002 → dibatalkan
        </button>
        <button type="button" className="sq-btn" onClick={() => run("DELETE pesanan 1004", deleteOrder)}>
          DELETE pesanan 1004
        </button>
        <button type="button" className="sq-btn sq-reset" onClick={() => { setDb(seed()); setPrev(null); setLast({ tag: "Data kembali ke data awal", label: "Reset data latihan" }); }}>
          Reset data latihan
        </button>
      </div>
      {last ? (
        <p className="sq-tag" data-error={last.tag.startsWith("ERROR") || undefined} aria-live="polite">
          <span>{last.label}</span> <code>{last.tag}</code>
        </p>
      ) : null}
      <ResultTable result={tableOf(db, "pesanan")} caption="pesanan" marks={changed} />
    </section>
  );
}

function SetupGuide() {
  const db = seed();
  return (
    <div className="ref-guide">
      <section className="ref-section ref-split">
        <div>
          <h2>Gambaran singkat</h2>
          <dl className="sq-analogy">
            {ANALOGY.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <p className="muted small">Analogi arsip hanya penyederhanaan. Selanjutnya, pegang contoh data dalam bentuk tabel di samping.</p>
          <p className="ref-callout">ID pada latihan ditulis manual agar mudah diikuti. Di aplikasi nyata, pembuatan ID perlu dirancang (misalnya identity/sequence), bukan memakai MAX(id) + 1.</p>
        </div>
        <div className="sq-seed">
          {TABLES.map((t) => (
            <ResultTable key={t} result={tableOf(db, t)} caption={`Data awal · ${t} (${TABLE_COLUMNS[t].length} kolom)`} />
          ))}
        </div>
      </section>
      <Sandbox />
      <section className="ref-section">
        <h2>Siapkan latihan di PostgreSQL</h2>
        <p className="muted small">Jalankan di database latihan milikmu. Semua tabel dibuat di schema terpisah latihan_tiket; tidak ada perintah yang menghapus database.</p>
        <div className="ref-split">
          <CodeBlock code={SETUP_SQL} title="1 · Buat schema dan tabel" note="Mengubah struktur: membuat schema dan tiga tabel." />
          <CodeBlock code={SEED_SQL} title="2 · Isi data awal" note="Mengubah data: menambahkan baris awal." />
        </div>
        <CodeBlock code={RESET_SQL} title="Ulangi dari data awal" note="Mengubah data: TRUNCATE mengosongkan ketiga tabel latihan sebelum diisi ulang. Pastikan search_path menunjuk latihan_tiket." />
      </section>
    </div>
  );
}

function ExerciseResult({ index }: { index: number }) {
  const ex = EXERCISES[index];
  const note = ex.note ? noteById(ex.note) : null;
  if (ex.result) return <ResultTable result={ex.result(seed())} />;
  if (note?.sim) return <SimView sim={note.sim} />;
  return null;
}

function PracticeGuide({ open }: { open: (id: string) => void }) {
  const [shown, setShown] = useState<Record<number, boolean>>({});
  return (
    <div className="ref-guide">
      <section className="ref-section">
        <h2>Latihan pemahaman</h2>
        <p className="muted small">Coba tulis query sendiri dulu, lalu buka jawabannya. Hasil dihitung dari data awal.</p>
        <ol className="sq-exercises">
          {EXERCISES.map((ex, i) => (
            <li key={ex.q}>
              <div className="sq-ex-head">
                <strong>{ex.q}</strong>
                <button type="button" className="sq-btn" aria-expanded={!!shown[i]} onClick={() => setShown((s) => ({ ...s, [i]: !s[i] }))}>
                  {shown[i] ? "Sembunyikan jawaban" : "Tampilkan jawaban"}
                </button>
              </div>
              {shown[i] ? (
                <div className="sq-ex-body">
                  <CodeBlock code={ex.answer} title="Jawaban · PostgreSQL" />
                  <p className="sq-sim-label">Simulasi query dari data awal</p>
                  <ExerciseResult index={i} />
                  <p className="sq-hasil">
                    <strong>Alasan:</strong> {ex.why}
                  </p>
                  {ex.note ? (
                    <button type="button" className="sq-inline-link" onClick={() => open(ex.note!)}>
                      Buka catatan terkait <Icon name="next" />
                    </button>
                  ) : null}
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      </section>
      <section className="ref-section">
        <h2>Kartu pengingat</h2>
        <ul className="sq-reminders">
          {REMINDERS.map(([k, v]) => (
            <li key={k}>
              <strong>{k}:</strong> {v}
            </li>
          ))}
        </ul>
        <p className="muted small">
          Sintaks mengikuti dokumentasi PostgreSQL (<a href="https://www.postgresql.org/docs/current/tutorial-sql.html">tutorial SQL</a>, <a href="https://www.postgresql.org/docs/current/tutorial-transactions.html">transaksi</a>) dan <a href="https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html">OWASP SQL Injection Prevention</a>.
        </p>
      </section>
    </div>
  );
}
