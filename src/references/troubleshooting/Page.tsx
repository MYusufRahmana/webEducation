import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { hrefOf, Link, type Navigate } from "../../state/route";
import { CourseSidebar } from "../../components/Shell";
import { Icon } from "../../components/Icon";
import { CodeBlock, CopyButton, readFavourites, writeFavourites } from "../shared";
import "../respons-api/reference.css";
import "./troubleshooting.css";
import { CommandTerminal } from "./CommandTerminal";
export { splitMarks } from "./output";
import {
  COMMANDS,
  CONFIG_TERMS,
  FILTER_LABEL,
  FILTERS,
  FINAL_NOTES,
  findNotes,
  noteById,
  ORDER,
  PROBLEMS,
  QUIZ,
  READING,
  REPORT_TEMPLATE,
  SAMPLE_CONFIG,
  titleOf,
  type CommandNote,
  type Filter,
  type Note,
  type ProblemNote,
} from "./data";

export const SLUG = "troubleshooting-jaringan";
const FAV_KEY = "alur.troubleshooting-jaringan.favorit";


/** Lessons on the site that explain the idea behind a note. */
const LESSONS = { dns: { slug: "dns", label: "Materi DNS" }, routing: { slug: "routing", label: "Materi Routing" }, api: { slug: "respons-api", label: "Catatan Respons API" } };
function relatedOf(note: Note) {
  if (note.id === "cmd-curl" || note.id === "problem-website") return LESSONS.api;
  if (note.filter === "dns") return LESSONS.dns;
  if (note.filter === "jalur") return LESSONS.routing;
  return null;
}
function Related({ note, navigate }: { note: Note; navigate: Navigate }) {
  const r = relatedOf(note);
  if (!r) return null;
  return (
    <p className="tj-related">
      Pahami konsepnya: <Link to={{ page: "lesson", slug: r.slug, step: null }} navigate={navigate}>{r.label}</Link>
    </p>
  );
}

/* ---------------------------------------------------------------- small pieces */
function Badges({ note }: { note: CommandNote }) {
  return (
    <p className="tj-badges">
      <span data-shell={note.shell}>{note.shell}</span>
      <span data-action={note.action}>{note.action === "ubah" ? "Mengubah koneksi" : "Pemeriksaan"}</span>
      {note.admin ? <span data-admin>Administrator bila diperlukan</span> : null}
    </p>
  );
}

function NextLinks({ ids, open }: { ids: string[]; open: (id: string) => void }) {
  return (
    <ul className="tj-next">
      {ids.map((id) => {
        const n = noteById(id);
        if (!n) return null;
        return (
          <li key={id}>
            <button type="button" onClick={() => open(id)}>
              <span className={n.kind === "cmd" ? "mono" : undefined}>{titleOf(n)}</span>
              <small>{n.kind === "cmd" ? n.untuk : "Panduan masalah"}</small>
              <Icon name="next" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function CommandDetail({ note, open, navigate }: { note: CommandNote; open: (id: string) => void; navigate: Navigate }) {
  return (
    <div className="ref-detail">
      <Badges note={note} />
      <CommandTerminal key={note.id} note={note} open={open} />
      <h3 className="tj-understand-title">Pahami sebelum mencoba</h3>
      <div className="ref-pair-grid">
        <section className="ref-scenario">
          <h3>Kapan dipakai</h3>
          <p>{note.kapan}</p>
        </section>
        <section className="ref-scenario">
          <h3>Jalankan di</h3>
          <p>
            <strong>{note.shell === "CMD" ? "Command Prompt (CMD)" : "Windows PowerShell"}</strong>
            <br />
            <span className="small">{note.hak}</span>
          </p>
        </section>
      </div>
      <div className="ref-pair-grid">
        <section className="ref-reasons">
          <h3>Cara membaca</h3>
          <ul>
            {note.baca.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>
        <section className="ref-reasons tj-limit">
          <h3>Batas kesimpulan</h3>
          <ul>
            {note.batas.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>
      </div>
      <section className="tj-block">
        <h3>Langkah berikutnya</h3>
        <NextLinks ids={note.lanjut} open={open} />
      </section>
      <Related note={note} navigate={navigate} />
    </div>
  );
}

function ProblemDetail({ note, open, navigate }: { note: ProblemNote; open: (id: string) => void; navigate: Navigate }) {
  return (
    <div className="ref-detail tj-problem">
      <ol className="tj-flow" aria-label="Susunan panduan">
        <li>Gejala</li>
        <li>Pemeriksaan</li>
        <li>Arti hasil</li>
        <li>Tindakan</li>
        <li>Verifikasi</li>
      </ol>
      <section className="tj-block">
        <h3>1 · Pemeriksaan</h3>
        <ol className="tj-steps">
          {note.periksa.map((s) => {
            const cmd = s.cmd ? noteById(s.cmd) : null;
            return (
              <li key={s.title}>
                <strong>{/[.?!]$/.test(s.title) ? s.title : `${s.title}.`}</strong> {s.text}
                {cmd ? (
                  <button type="button" className="tj-cmd-chip" onClick={() => open(cmd.id)}>
                    {titleOf(cmd)}
                  </button>
                ) : null}
              </li>
            );
          })}
        </ol>
      </section>
      <section className="ref-reasons tj-block">
        <h3>2 · Arti hasil</h3>
        <ul>
          {note.arti.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </section>
      <section className="tj-block">
        <h3>3 · Tindakan sesuai kondisi</h3>
        <div className="tj-actions">
          {note.tindakan.map((a) => (
            <div key={a.when} className="tj-action">
              <h4>{a.when}</h4>
              <p>{a.text}</p>
              {a.code ? (
                <figure className="ref-example tj-command" data-action="ubah">
                  <div className="ref-example-head">
                    <span>CMD</span>
                    <CopyButton text={a.code} label="Salin" />
                  </div>
                  <pre>
                    <code>{a.code}</code>
                  </pre>
                  {a.dampak ? (
                    <div className="ref-example-foot tj-impact">
                      <strong>Dampak:</strong> {a.dampak}
                    </div>
                  ) : null}
                </figure>
              ) : null}
            </div>
          ))}
        </div>
      </section>
      <section className="ref-reasons tj-block">
        <h3>4 · Verifikasi</h3>
        <ul>
          {note.verifikasi.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </section>
      {note.catatan.map((c) => (
        <p key={c} className="ref-callout">
          {c}
        </p>
      ))}
      <Related note={note} navigate={navigate} />
    </div>
  );
}

function NoteRow({ note, selected, fav, onSelect, onFav }: { note: Note; selected: boolean; fav: boolean; onSelect: () => void; onFav: () => void }) {
  const name = titleOf(note);
  return (
    <li className="ref-row" data-selected={selected || undefined}>
      <div className="ref-row-head">
        <button type="button" className="ref-row-toggle" aria-pressed={selected} onClick={onSelect}>
          <span className="ref-badge tj-badge" data-filter={note.filter}>
            <span className="ref-badge-kind">{note.kind === "cmd" ? (note.shell === "CMD" ? "CMD" : "PowerShell") : "Masalah"}</span>
            <span className="tj-badge-dot" data-action={note.kind === "cmd" ? note.action : undefined} aria-hidden="true" />
          </span>
          <span className="ref-row-text">
            <strong className={note.kind === "cmd" ? "tj-row-cmd" : undefined}>{name}</strong>
            <span className="ref-row-short">
              {note.kind === "cmd" && note.action === "ubah" ? <em className="tj-row-flag">Mengubah koneksi · </em> : null}
              {note.kind === "cmd" ? note.untuk : note.gejala}
            </span>
          </span>
          <Icon name="next" />
        </button>
        <button type="button" className="ref-icon-button" aria-pressed={fav} aria-label={fav ? `Hapus ${name} dari favorit` : `Tandai ${name} sebagai favorit`} onClick={onFav}>
          {fav ? "★" : "☆"}
        </button>
      </div>
    </li>
  );
}

/* ---------------------------------------------------------------- page */
type Section = "commands" | "problems" | "reading" | "practice";
const SECTIONS: { id: Section; label: string; icon: string }[] = [
  { id: "commands", label: "Cari perintah", icon: "search" },
  { id: "problems", label: "Pilih masalah", icon: "idea" },
  { id: "reading", label: "Cara membaca hasil", icon: "eye" },
  { id: "practice", label: "Latihan & catatan", icon: "doc" },
];
const sectionOf = (id: string): Section => (id.startsWith("problem-") ? "problems" : "commands");

export function TroubleshootingPage({ navigate, item }: { navigate: Navigate; item: string | null }) {
  const initial = item && noteById(item) ? item : null;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("semua");
  const [section, setSection] = useState<Section>(initial ? sectionOf(initial) : "commands");
  const [cmdId, setCmdId] = useState(initial?.startsWith("cmd-") ? initial : "cmd-ipconfig");
  const [problemId, setProblemId] = useState(initial?.startsWith("problem-") ? initial : "problem-ip-bentrok");
  const [favs, setFavs] = useState<string[]>(() => readFavourites(FAV_KEY));
  const [mobileDetail, setMobileDetail] = useState(Boolean(initial));
  const localItem = useRef(item);
  const detailRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const browserRef = useRef<HTMLDivElement>(null);
  const mobileListScroll = useRef(0);
  const browsing = section === "commands" || section === "problems";

  useEffect(() => {
    document.title = "Jaringan Bermasalah? Periksa dari Sini · Alur";
  }, []);
  useEffect(() => {
    if (item === localItem.current) return;
    localItem.current = item;
    if (item && noteById(item)) {
      const s = sectionOf(item);
      setSection(s);
      if (s === "commands") setCmdId(item);
      else setProblemId(item);
      setQuery("");
      setFilter("semua");
      setMobileDetail(true);
    } else if (!item) setMobileDetail(false);
  }, [item]);
  useLayoutEffect(() => {
    const el = browserRef.current;
    if (!el || !browsing) return;
    const fit = () => el.style.setProperty("--ref-top", `${Math.round(el.getBoundingClientRect().top + window.scrollY)}px`);
    fit();
    window.addEventListener("resize", fit);
    document.fonts?.ready.then(fit).catch(() => undefined);
    return () => window.removeEventListener("resize", fit);
  }, [section, browsing]);

  const commandList = useMemo(() => {
    const base = filter === "semua" ? COMMANDS : filter === "favorit" ? COMMANDS.filter((n) => favs.includes(n.id)) : COMMANDS.filter((n) => n.filter === filter);
    return findNotes(query, base) as CommandNote[];
  }, [query, filter, favs]);
  /** Problems that match the search, offered above the commands so "IP bentrok" finds its guide. */
  const problemHits = useMemo(() => (query.trim() ? (findNotes(query, PROBLEMS) as ProblemNote[]) : []), [query]);
  const problemList = useMemo(() => findNotes(query, filter === "favorit" ? PROBLEMS.filter((n) => favs.includes(n.id)) : PROBLEMS) as ProblemNote[], [query, filter, favs]);

  const list: Note[] = section === "commands" ? commandList : problemList;
  const selectedId = section === "commands" ? cmdId : problemId;
  const selected = list.find((n) => n.id === selectedId) ?? list[0] ?? null;

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [filter, query, section]);
  useEffect(() => {
    if (detailRef.current) detailRef.current.scrollTop = 0;
  }, [selected?.id]);
  // a deep link opens with its row visible in the list
  useEffect(() => {
    const box = listRef.current;
    const row = box?.querySelector<HTMLElement>('.ref-row-toggle[aria-pressed="true"]');
    if (box && row) box.scrollTop = Math.max(0, row.getBoundingClientRect().top - box.getBoundingClientRect().top - 60);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item && noteById(item) ? item : null]);

  const select = (id: string) => {
    mobileListScroll.current = window.scrollY;
    const s = sectionOf(id);
    if (s === "commands") setCmdId(id);
    else setProblemId(id);
    setSection(s);
    setMobileDetail(true);
    localItem.current = id;
    navigate({ page: "lesson", slug: SLUG, step: null, item: id }, { replace: true });
    if (window.matchMedia("(max-width: 760px)").matches)
      requestAnimationFrame(() => {
        detailRef.current?.focus({ preventScroll: true });
        window.scrollTo(0, 0);
      });
  };
  /** Opening a linked note from inside a note: clear the search so the target is in the list. */
  const open = (id: string) => {
    if (sectionOf(id) === "commands" && !commandList.some((n) => n.id === id)) {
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
  const rows = (notes: Note[]) => (
    <ul className="ref-list">
      {notes.map((n) => (
        <NoteRow key={n.id} note={n} selected={selected?.id === n.id} fav={favs.includes(n.id)} onSelect={() => select(n.id)} onFav={() => fav(n.id)} />
      ))}
    </ul>
  );
  const grouped = !query.trim() && filter === "semua";
  const groups = (Object.keys(FILTER_LABEL) as Filter[]).map((f) => [f, commandList.filter((n) => n.filter === f)] as const).filter(([, l]) => l.length);

  return (
    <div className="ref-layout ref-workspace tj-page" data-open-note={(browsing && mobileDetail && !!selected) || undefined}>
      <aside className="ref-side">
        <CourseSidebar activeSlug={SLUG} navigate={navigate} />
      </aside>
      <article className="ref-main" id="materi">
        <header className="ref-head">
          <p className="crumbs">
            Jaringan <span aria-hidden="true"> / </span> Catatan referensi
          </p>
          <div className="ref-heading-line">
            <h1>Periksa jaringan, pahami hasilnya.</h1>
            <span className="ref-count">
              {COMMANDS.length} perintah <span aria-hidden="true">/</span> {PROBLEMS.length} masalah
            </span>
          </div>
          <p className="ref-lead">Lihat cara mengetik perintah di terminal, baca hasilnya, lalu tentukan pemeriksaan berikutnya.</p>
          <ol className="tj-order" aria-label="Urutan pemeriksaan">
            {ORDER.map(([t, q], i) => (
              <li key={t} title={q}>
                <span>{i + 1}</span> {t}
              </li>
            ))}
          </ol>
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
            document.getElementById("tj-tab-" + next)?.focus();
          }}
        >
          {SECTIONS.map((s) => (
            <button key={s.id} type="button" role="tab" id={"tj-tab-" + s.id} aria-selected={section === s.id} aria-controls={browsing ? "tj-panel-browse" : "tj-panel-" + s.id} tabIndex={section === s.id ? 0 : -1} onClick={() => goSection(s.id)}>
              <Icon name={s.icon} /> {s.label}
              {s.id === "commands" ? <span>{COMMANDS.length}</span> : s.id === "problems" ? <span>{PROBLEMS.length}</span> : null}
            </button>
          ))}
        </div>

        <section id="tj-panel-browse" role="tabpanel" aria-labelledby={"tj-tab-" + section} hidden={!browsing}>
          <div className="ref-tools">
            <label className="ref-search">
              <Icon name="search" />
              <span className="sr-only">Cari perintah atau masalah</span>
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setMobileDetail(false);
                }}
                placeholder="Cari perintah, IP bentrok, DNS…"
              />
            </label>
            {section === "commands" ? (
              <div className="ref-filters" role="group" aria-label="Saring perintah">
                {FILTERS.map((f) => (
                  <button key={f.id} type="button" className="chip" aria-pressed={filter === f.id} onClick={() => changeFilter(f.id)}>
                    {f.label}
                    {f.id === "favorit" ? ` (${favs.length})` : ""}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <div className="ref-browser" ref={browserRef} data-mobile-detail={(mobileDetail && !!selected) || undefined}>
            <div className="ref-index">
              <div className="ref-index-head">
                <h2>{section === "commands" ? "Daftar perintah" : "Daftar masalah"}</h2>
                <span aria-live="polite" aria-atomic="true">
                  {section === "commands" ? `${commandList.length} perintah` : `${problemList.length} masalah`}
                </span>
              </div>
              <div className="ref-index-scroll" ref={listRef}>
                {section === "commands" ? (
                  <>
                    {problemHits.length ? (
                      <>
                        <h3 className="ref-list-title">Panduan masalah yang cocok <span>{problemHits.length}</span></h3>
                        {rows(problemHits)}
                      </>
                    ) : null}
                    {grouped ? (
                      groups.map(([f, l]) => (
                        <Fragment key={f}>
                          <h3 className="ref-list-title">{FILTER_LABEL[f]} <span>{l.length}</span></h3>
                          {rows(l)}
                        </Fragment>
                      ))
                    ) : commandList.length ? (
                      <>
                        {problemHits.length ? <h3 className="ref-list-title">Perintah <span>{commandList.length}</span></h3> : null}
                        {rows(commandList)}
                      </>
                    ) : null}
                    {!commandList.length && !problemHits.length ? (
                      <div className="ref-empty">
                        <Icon name="search" />
                        <strong>{filter === "favorit" ? "Simpan perintah yang sering dipakai" : "Perintah belum ditemukan"}</strong>
                        <p>{filter === "favorit" ? "Tekan bintang di samping catatan untuk menyimpannya di browser ini." : "Coba “lihat IP”, “DNS”, “port 3000”, atau nama perintah seperti ping."}</p>
                        <button type="button" className="button compact" onClick={() => { setQuery(""); changeFilter("semua"); }}>
                          Lihat semua perintah
                        </button>
                      </div>
                    ) : null}
                  </>
                ) : problemList.length ? (
                  <>
                    <p className="tj-index-hint">Setiap panduan tersusun: gejala → pemeriksaan → arti hasil → tindakan → verifikasi.</p>
                    {rows(problemList)}
                  </>
                ) : (
                  <div className="ref-empty">
                    <Icon name="search" />
                    <strong>{filter === "favorit" ? "Belum ada masalah favorit" : "Masalah belum ditemukan"}</strong>
                    <button type="button" className="button compact" onClick={() => { setQuery(""); changeFilter("semua"); }}>
                      Lihat semua masalah
                    </button>
                  </div>
                )}
              </div>
            </div>
            <section className="ref-note-panel" ref={detailRef} tabIndex={-1} aria-labelledby={selected ? "tj-note-title" : undefined} aria-label={selected ? undefined : "Detail catatan"}>
              {selected ? (
                <>
                  <button type="button" className="ref-back" onClick={() => { setMobileDetail(false); requestAnimationFrame(() => { listRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({ preventScroll: true }); window.scrollTo(0, mobileListScroll.current); }); }}>
                    <Icon name="prev" /> {section === "commands" ? "Kembali ke daftar perintah" : "Kembali ke daftar masalah"}
                  </button>
                  <header className="ref-note-head tj-note-head" data-filter={selected.filter}>
                    <div className="ref-note-kicker">
                      <span>{selected.kind === "cmd" ? `Perintah ${selected.shell} · ${FILTER_LABEL[selected.filter]}` : `Panduan masalah · ${FILTER_LABEL[selected.filter]}`}</span>
                      <button type="button" className="ref-save" aria-pressed={favs.includes(selected.id)} onClick={() => fav(selected.id)}>
                        {favs.includes(selected.id) ? "★ Tersimpan" : "☆ Simpan"}
                      </button>
                    </div>
                    <div className="ref-note-identity">
                      <div>
                        <h2 id="tj-note-title" className={selected.kind === "cmd" ? "tj-note-cmd" : undefined}>{titleOf(selected)}</h2>
                      </div>
                    </div>
                    <p className="ref-note-intro">
                      <strong>{selected.kind === "cmd" ? "Untuk apa: " : "Gejala: "}</strong>
                      {selected.kind === "cmd" ? selected.untuk : selected.gejala}
                    </p>
                  </header>
                  <div className="ref-note-content">
                    {selected.kind === "cmd" ? <CommandDetail key={selected.id} note={selected} open={open} navigate={navigate} /> : <ProblemDetail note={selected} open={open} navigate={navigate} />}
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

        <section id="tj-panel-reading" role="tabpanel" aria-labelledby="tj-tab-reading" hidden={section !== "reading"}>
          <ReadingGuide open={open} navigate={navigate} />
        </section>
        <section id="tj-panel-practice" role="tabpanel" aria-labelledby="tj-tab-practice" hidden={section !== "practice"}>
          <PracticeGuide navigate={navigate} />
        </section>
      </article>
    </div>
  );
}

/* ---------------------------------------------------------------- tab: reading results */
function ReadingGuide({ open, navigate }: { open: (id: string) => void; navigate: Navigate }) {
  return (
    <div className="ref-guide">
      <section className="ref-section ref-split">
        <div>
          <h2>Urutan pemeriksaan</h2>
          <ol className="tj-order-list">
            {ORDER.map(([t, q]) => (
              <li key={t}>
                <strong>{t}</strong> <span>{q}</span>
              </li>
            ))}
          </ol>
          <p className="ref-callout">Urutan ini panduan, bukan pembuktian mutlak. Firewall, VPN, proxy, dan kebijakan jaringan dapat memengaruhi hasil.</p>
          <p className="muted small">
            <strong>Pemeriksaan</strong> membaca informasi atau mengirim permintaan diagnostik. <strong>Mengubah koneksi</strong> mengubah cache atau konfigurasi; dampaknya selalu ditulis di dekat perintah. Jalankan tindakan satu per satu sesuai kondisi, bukan sekaligus.
          </p>
        </div>
        <div>
          <CodeBlock code={SAMPLE_CONFIG} title="Konfigurasi contoh · bukan milik perangkatmu" note="192.168.1.1 hanya contoh. Gateway setiap jaringan bisa berbeda; lihat milikmu dengan ipconfig." />
          <dl className="ref-pairs compact tj-terms">
            {CONFIG_TERMS.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <div className="tj-reading">
        {READING.map((r) => (
          <section key={r.id} className="ref-section tj-reading-card">
            <h2>{r.title}</h2>
            <dl className="tj-read-points">
              {r.points.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <p className="tj-limit-line">
              <strong>Batas:</strong> {r.limit}
            </p>
            <button type="button" className="tj-inline-link" onClick={() => open(r.cmd)}>
              Lihat contoh hasil beranotasi <Icon name="next" />
            </button>
          </section>
        ))}
      </div>
      <p className="muted small">
        Pelajari konsep di baliknya: <Link to={{ page: "lesson", slug: "dns", step: null }} navigate={navigate}>DNS</Link>, <Link to={{ page: "lesson", slug: "routing", step: null }} navigate={navigate}>Routing</Link>, dan <Link to={{ page: "lesson", slug: "respons-api", step: null }} navigate={navigate}>Respons API</Link>.
      </p>
    </div>
  );
}

/* ---------------------------------------------------------------- tab: practice and final notes */
function Quiz() {
  const [picked, setPicked] = useState<Record<number, number>>({});
  return (
    <ol className="tj-quiz">
      {QUIZ.map((q, i) => {
        const p = picked[i];
        return (
          <li key={q.q}>
            <p className="tj-quiz-q">{q.q}</p>
            <div className="tj-quiz-options" role="group" aria-label={q.q}>
              {q.options.map((o, j) => (
                <button key={o} type="button" className="chip" aria-pressed={p === j} data-result={p === j ? (j === q.answer ? "ok" : "bad") : undefined} onClick={() => setPicked((s) => ({ ...s, [i]: j }))}>
                  {o}
                </button>
              ))}
            </div>
            {p !== undefined ? (
              <p className="tj-quiz-answer" data-result={p === q.answer ? "ok" : "bad"} aria-live="polite">
                <strong>{p === q.answer ? "Benar." : `Jawaban: ${q.options[q.answer]}.`}</strong> {q.why}
              </p>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

function PracticeGuide({ navigate }: { navigate: Navigate }) {
  return (
    <div className="ref-guide">
      <div className="ref-split">
        <section className="ref-section">
          <h2>Latihan membaca</h2>
          <Quiz />
        </section>
        <section className="ref-section">
          <h2>Format catatan sebelum meminta bantuan</h2>
          <CodeBlock code={REPORT_TEMPLATE} title="Catatan gangguan" note="Samarkan nama komputer, alamat, dan informasi jaringan organisasi sebelum membagikannya." />
        </section>
      </div>
      <section className="ref-section">
        <h2>Catatan akhir</h2>
        <ul className="ref-bullets">
          {FINAL_NOTES.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <p className="muted small">
          Sintaks, hak akses, dan batas perintah mengikuti dokumentasi Microsoft:{" "}
          <a href="https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ipconfig">ipconfig</a>, <a href="https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ping">ping</a>, <a href="https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/tracert">tracert</a>, <a href="https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/pathping">pathping</a>, <a href="https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/nslookup">nslookup</a>, <a href="https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/arp">arp</a>, <a href="https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/netstat">netstat</a>, dan <a href="https://learn.microsoft.com/en-us/powershell/module/nettcpip/test-netconnection">Test-NetConnection</a>. Materi terkait: <Link to={{ page: "lesson", slug: "dns", step: null }} navigate={navigate}>DNS</Link>, <Link to={{ page: "lesson", slug: "routing", step: null }} navigate={navigate}>Routing</Link>, <Link to={{ page: "lesson", slug: "respons-api", step: null }} navigate={navigate}>Respons API</Link>.
        </p>
      </section>
    </div>
  );
}


