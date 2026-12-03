import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { hrefOf, Link, type Navigate } from "../../state/route";
import { CourseSidebar } from "../../components/Shell";
import { Icon } from "../../components/Icon";
import { CodeBlock, CopyButton, readFavourites, writeFavourites } from "../shared";
import { noteById as responseNote } from "../respons-api/data";
import "../respons-api/reference.css";
import "./method-header.css";
import {
  ACCURACY,
  ANALOGY,
  ANATOMY,
  CASES,
  FILTER_LABEL,
  FILTERS,
  findNotes,
  HEADERS,
  METHODS,
  NOTES,
  PATCH_AFTER,
  PROFILE_BEFORE,
  QUIZ,
  REMINDERS,
  SAFETY,
  type HeaderNote,
  type MethodNote,
  type Note,
  type Outcome,
} from "./data";

export const SLUG = "method-header";
const FAV_KEY = "alur.method-header.favorit";
const RESPONS = "respons-api";

/** A status mentioned here links to its note in the Respons API reference. */
function StatusLink({ code, navigate }: { code: number; navigate: Navigate }) {
  const note = responseNote(`http-${code}`);
  const label = `${code}${note ? ` ${note.name}` : ""}`;
  return note ? (
    <Link to={{ page: "lesson", slug: RESPONS, step: null, item: note.id }} navigate={navigate} className="mh-status" data-range={String(code)[0]}>
      {label}
    </Link>
  ) : (
    <span className="mh-status">{label}</span>
  );
}
function Outcomes({ list, navigate }: { list: Outcome[]; navigate: Navigate }) {
  return (
    <ul className="mh-outcomes">
      {list.map(([code, text]) => (
        <li key={code}>
          <StatusLink code={code} navigate={navigate} /> <span>{text}</span>
        </li>
      ))}
    </ul>
  );
}

function NoteBadge({ note }: { note: Note }) {
  return (
    <span className="ref-badge mh-badge" data-kind={note.kind} data-filter={note.filter}>
      <span className="ref-badge-kind">{note.kind === "method" ? "Method" : "Header"}</span>
      <span className="mh-badge-dot" aria-hidden="true" />
    </span>
  );
}

function MethodDetail({ note, navigate }: { note: MethodNote; navigate: Navigate }) {
  return (
    <div className="ref-detail">
      <p className="mh-traits">
        <span data-on={note.aman || undefined}>{note.aman ? "Aman" : "Tidak aman"}</span>
        <span data-on={note.idempoten || undefined}>{note.idempoten ? "Idempoten" : "Tidak dijamin idempoten"}</span>
        <span className="muted small">menurut semantik HTTP</span>
      </p>
      <div className="ref-pair-grid">
        <section className="ref-scenario">
          <h3>Kapan digunakan</h3>
          <p>{note.kapan}</p>
        </section>
        <section className="ref-reasons">
          <h3>Contoh hasil yang mungkin</h3>
          <Outcomes list={note.hasil} navigate={navigate} />
        </section>
      </div>
      <CodeBlock code={note.request} note="Contoh dokumentasi: domain ini tidak dihubungi, dan request tidak dijalankan." />
      <section className="ref-reasons">
        <h3>Sering disalahpahami</h3>
        <ul>
          {note.salah.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </section>
      <p className="ref-remember">
        <strong>Pengingat:</strong> {note.pengingat}
      </p>
    </div>
  );
}
function HeaderDetail({ note, navigate }: { note: HeaderNote; navigate: Navigate }) {
  return (
    <div className="ref-detail">
      <p className="mh-traits">
        <span data-on>Dipakai pada: {note.arah}</span>
        <span>{FILTER_LABEL[note.filter]}</span>
      </p>
      <CodeBlock code={note.nilai} title="Contoh nilai" />
      <div className="ref-pair-grid">
        <section className="ref-scenario">
          <h3>Contoh kejadian</h3>
          <p>{note.kejadian}</p>
        </section>
        <section className="ref-reasons">
          <h3>Kesalahan umum</h3>
          <ul>
            {note.salah.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>
      </div>
      {note.hasil ? (
        <section className="ref-reasons mh-related">
          <h3>Status yang berkaitan</h3>
          <Outcomes list={note.hasil} navigate={navigate} />
        </section>
      ) : null}
      {note.note ? <p className="ref-callout">{note.note}</p> : null}
      <p className="ref-remember">
        <strong>Pengingat:</strong> {note.pengingat}
      </p>
    </div>
  );
}

function NoteRow({ note, selected, fav, onSelect, onFav }: { note: Note; selected: boolean; fav: boolean; onSelect: () => void; onFav: () => void }) {
  return (
    <li className="ref-row" data-selected={selected || undefined}>
      <div className="ref-row-head">
        <button type="button" className="ref-row-toggle" aria-pressed={selected} onClick={onSelect}>
          <NoteBadge note={note} />
          <span className="ref-row-text">
            <strong className="mh-row-name">{note.name}</strong>
            <span className="ref-row-short">{note.pengingat}</span>
          </span>
          <Icon name="next" />
        </button>
        <button type="button" className="ref-icon-button" aria-pressed={fav} aria-label={fav ? `Hapus ${note.name} dari favorit` : `Tandai ${note.name} sebagai favorit`} onClick={onFav}>
          {fav ? "★" : "☆"}
        </button>
      </div>
    </li>
  );
}

type Section = "notes" | "anatomy" | "change" | "practice";
const SECTIONS: { id: Section; label: string; icon: string }[] = [
  { id: "notes", label: "Cari catatan", icon: "search" },
  { id: "anatomy", label: "Bagian request", icon: "doc" },
  { id: "change", label: "PUT vs PATCH & idempoten", icon: "eye" },
  { id: "practice", label: "Kasus & latihan", icon: "next" },
];

export function MethodHeaderPage({ navigate, item }: { navigate: Navigate; item: string | null }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("semua");
  const [selectedId, setSelectedId] = useState(item ?? "method-get");
  const [favs, setFavs] = useState<string[]>(() => readFavourites(FAV_KEY));
  const [section, setSection] = useState<Section>("notes");
  const [mobileDetail, setMobileDetail] = useState(Boolean(item));
  const localItem = useRef(item);
  const detailRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const browserRef = useRef<HTMLDivElement>(null);
  const mobileListScroll = useRef(0);
  useEffect(() => {
    document.title = "HTTP Method & Header · Alur";
  }, []);
  useEffect(() => {
    if (item === localItem.current) return;
    localItem.current = item;
    if (item && NOTES.some((n) => n.id === item)) {
      setSelectedId(item);
      setQuery("");
      setFilter("semua");
      setSection("notes");
      setMobileDetail(true);
    } else if (!item) setMobileDetail(false);
  }, [item]);
  // the index and the note fill the rest of the screen on desktop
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
    const base = filter === "semua" ? NOTES : filter === "favorit" ? NOTES.filter((n) => favs.includes(n.id)) : NOTES.filter((n) => n.filter === filter);
    return findNotes(query, base);
  }, [query, filter, favs]);
  const selected = list.find((n) => n.id === selectedId) ?? list[0];
  const methods = list.filter((n) => n.kind === "method");
  const headers = list.filter((n) => n.kind === "header");
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [filter, query]);
  useEffect(() => {
    if (detailRef.current) detailRef.current.scrollTop = 0;
  }, [selected?.id]);
  const select = (id: string) => {
    mobileListScroll.current = window.scrollY;
    setSelectedId(id);
    setMobileDetail(true);
    localItem.current = id;
    navigate({ page: "lesson", slug: SLUG, step: null, item: id }, { replace: true });
    if (window.matchMedia("(max-width: 760px)").matches)
      requestAnimationFrame(() => {
        detailRef.current?.focus({ preventScroll: true });
        window.scrollTo(0, 0);
      });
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
  const rows = (notes: Note[]) => (
    <ul className="ref-list">
      {notes.map((n) => (
        <NoteRow key={n.id} note={n} selected={selected?.id === n.id} fav={favs.includes(n.id)} onSelect={() => select(n.id)} onFav={() => fav(n.id)} />
      ))}
    </ul>
  );
  const goSection = (next: Section) => {
    setSection(next);
    window.scrollTo(0, 0);
  };

  return (
    <div className="ref-layout ref-workspace mh-page" data-open-note={(section === "notes" && mobileDetail && !!selected) || undefined}>
      <aside className="ref-side">
        <CourseSidebar activeSlug={SLUG} navigate={navigate} />
      </aside>
      <article className="ref-main" id="materi">
        <header className="ref-head">
          <p className="crumbs">
            Komunikasi <span aria-hidden="true"> / </span> Catatan referensi
          </p>
          <div className="ref-heading-line">
            <h1>HTTP Method & Header</h1>
            <span className="ref-count">
              {METHODS.length} method <span aria-hidden="true">/</span> {HEADERS.length} header
            </span>
          </div>
          <p className="ref-lead">Ketika frontend berbicara dengan backend, permintaannya mempunyai beberapa bagian. Method menjelaskan tindakan yang diminta, alamat menunjukkan tujuan, header memberikan informasi tambahan, dan body dapat membawa data.</p>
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
            document.getElementById("mh-tab-" + next)?.focus();
          }}
        >
          {SECTIONS.map((s) => (
            <button key={s.id} type="button" role="tab" id={"mh-tab-" + s.id} aria-selected={section === s.id} aria-controls={"mh-panel-" + s.id} tabIndex={section === s.id ? 0 : -1} onClick={() => goSection(s.id)}>
              <Icon name={s.icon} /> {s.label}
              {s.id === "notes" ? <span>{NOTES.length}</span> : null}
            </button>
          ))}
        </div>

        <section id="mh-panel-notes" role="tabpanel" aria-labelledby="mh-tab-notes" hidden={section !== "notes"}>
          <div className="ref-tools">
            <label className="ref-search">
              <Icon name="search" />
              <span className="sr-only">Cari method atau header</span>
              <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setMobileDetail(false); }} placeholder="Cari: GET, Content-Type, token, cookie, cache…" />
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
                {methods.length ? (
                  <>
                    <h3 className="ref-list-title">Method <span>{methods.length}</span></h3>
                    {rows(methods)}
                  </>
                ) : null}
                {headers.length ? (
                  <>
                    <h3 className="ref-list-title">Header <span>{headers.length}</span></h3>
                    {rows(headers)}
                  </>
                ) : null}
                {!list.length ? (
                  <div className="ref-empty">
                    <Icon name="search" />
                    <strong>{filter === "favorit" ? "Simpan catatan yang sering dipakai" : "Catatan belum ditemukan"}</strong>
                    <p>{filter === "favorit" ? "Tekan bintang di samping catatan untuk menyimpannya di browser ini." : "Coba GET, Content-Type, token, cookie, atau cache."}</p>
                    <button type="button" className="button compact" onClick={() => { setQuery(""); changeFilter("semua"); }}>
                      Lihat semua catatan
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
            <section className="ref-note-panel" ref={detailRef} tabIndex={-1} aria-labelledby={selected ? "mh-note-title" : undefined} aria-label={selected ? undefined : "Detail catatan"}>
              {selected ? (
                <>
                  <button type="button" className="ref-back" onClick={() => { setMobileDetail(false); requestAnimationFrame(() => { listRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({ preventScroll: true }); window.scrollTo(0, mobileListScroll.current); }); }}>
                    <Icon name="prev" /> Kembali ke daftar catatan
                  </button>
                  <header className="ref-note-head mh-note-head" data-filter={selected.filter}>
                    <div className="ref-note-kicker">
                      <span>{selected.kind === "method" ? "HTTP method" : `Header · ${selected.arah}`}</span>
                      <button type="button" className="ref-save" aria-pressed={favs.includes(selected.id)} onClick={() => fav(selected.id)}>
                        {favs.includes(selected.id) ? "★ Tersimpan" : "☆ Simpan"}
                      </button>
                    </div>
                    <div className="ref-note-identity">
                      <div>
                        <h2 id="mh-note-title" className="mh-note-name">{selected.name}</h2>
                        <span>{FILTER_LABEL[selected.filter]}</span>
                      </div>
                    </div>
                    <p className="ref-note-intro">{selected.arti}</p>
                  </header>
                  <div className="ref-note-content">
                    {selected.kind === "method" ? <MethodDetail note={selected} navigate={navigate} /> : <HeaderDetail note={selected} navigate={navigate} />}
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

        <section id="mh-panel-anatomy" role="tabpanel" aria-labelledby="mh-tab-anatomy" hidden={section !== "anatomy"}>
          <AnatomyGuide />
        </section>
        <section id="mh-panel-change" role="tabpanel" aria-labelledby="mh-tab-change" hidden={section !== "change"}>
          <ChangeGuide navigate={navigate} />
        </section>
        <section id="mh-panel-practice" role="tabpanel" aria-labelledby="mh-tab-practice" hidden={section !== "practice"}>
          <PracticeGuide navigate={navigate} />
        </section>
      </article>
    </div>
  );
}

/* ---------------------------------------------------------------- tab: the parts of a request */
function AnatomyGuide() {
  const [part, setPart] = useState("method");
  const current = ANATOMY.find((a) => a.part === part)!;
  const span = (p: string) => {
    const a = ANATOMY.find((x) => x.part === p)!;
    return (
      <span className="mh-seg" data-part={p} data-on={part === p || undefined}>
        {a.text}
      </span>
    );
  };
  const full = ANATOMY.map((a) => a.text);
  const text = `${full[0]} ${full[1]} ${full[2]}\n${full[3]}\n${full[4]}\n${full[5]}\n\n${full[6]}`;
  return (
    <div className="ref-guide">
      <section className="ref-section ref-split">
        <div>
          <h2>Membaca request per bagian</h2>
          <p className="muted small">Pilih satu bagian untuk menandainya. Contoh dokumentasi: domain ini tidak dihubungi dan request tidak dijalankan.</p>
          <div className="mh-part-chips" role="group" aria-label="Bagian request">
            {ANATOMY.map((a) => (
              <button key={a.part} type="button" className="chip" data-part={a.part} aria-pressed={part === a.part} onClick={() => setPart(a.part)}>
                {a.label}
              </button>
            ))}
          </div>
          <p className="mh-part-note" aria-live="polite">
            <strong>{current.label}:</strong> {current.note}
          </p>
        </div>
        <figure className="ref-example mh-anatomy">
          <div className="ref-example-head">
            <span>Contoh dokumentasi · HTTP/1.1</span>
            <CopyButton text={text} label="Salin" />
          </div>
          <pre>
            <code>
              {span("method")} {span("endpoint")} {span("version")}
              {"\n"}
              {span("host")}
              {"\n"}
              {span("content-type")}
              {"\n"}
              {span("accept")}
              {"\n\n"}
              {span("body")}
            </code>
          </pre>
        </figure>
      </section>
      <section className="ref-section">
        <h2>Analogi formulir pelayanan</h2>
        <dl className="ref-pairs compact ref-pairs-grid">
          {ANALOGY.map(([k, v]) => (
            <div key={k}>
              <dt className="mono">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <p className="muted small">Contoh memakai representasi teks HTTP/1.1 untuk belajar. Autentikasi sengaja tidak ditampilkan agar fokus pada bagian request; endpoint pribadi pada aplikasi nyata tetap memerlukan autentikasi dan otorisasi.</p>
      </section>
    </div>
  );
}

/* ---------------------------------------------------------------- tab: PUT vs PATCH, safe and idempotent */
function ChangeGuide({ navigate }: { navigate: Navigate }) {
  const put = METHODS.find((n) => n.name === "PUT")!;
  const patch = METHODS.find((n) => n.name === "PATCH")!;
  return (
    <div className="ref-guide">
      <section className="ref-section">
        <h2>PUT dan PATCH pada profil yang sama</h2>
        <div className="mh-three">
          <CodeBlock code={PROFILE_BEFORE} title="Profil sebelum perubahan" />
          <CodeBlock code={put.request} title="PUT: ganti representasi" note="Profil menjadi persis isi body. Field yang tidak dikirim tidak pasti dipertahankan; ikuti kontrak." />
          <CodeBlock code={patch.request} title="PATCH: JSON Merge Patch" note={`Hanya telepon yang berubah. Hasil: ${PATCH_AFTER.replace(/\s+/g, " ")}`} />
        </div>
        <ul className="ref-bullets">
          <li>PUT mengganti representasi target sesuai kontrak; jangan menganggap field yang tidak dikirim pasti dipertahankan.</li>
          <li>PATCH menerapkan perubahan sebagian menurut format patch yang disepakati, di sini JSON Merge Patch.</li>
          <li>JSON biasa bukan satu-satunya format PATCH. Arti field yang dihilangkan atau bernilai null bergantung pada method, format, dan kontraknya.</li>
          <li>Pembedanya bukan jumlah field, melainkan mengganti dibanding menerapkan perubahan.</li>
        </ul>
      </section>
      <section className="ref-section ref-split">
        <div>
          <h2>Aman dan idempoten</h2>
          <details className="mh-details" open>
            <summary>Aman</summary>
            <p>Method yang secara semantik tidak meminta perubahan keadaan resource, misalnya GET dan HEAD. Ini bukan berarti otomatis aman dari semua ancaman.</p>
          </details>
          <details className="mh-details" open>
            <summary>Idempoten</summary>
            <p>Mengulangi permintaan yang sama mempunyai efek yang dimaksud setara dengan menjalankannya sekali. Respons tiap percobaan tidak harus sama.</p>
          </details>
          <p className="ref-callout">
            Menghapus alamat yang sama dua kali tidak berarti menghapus dua alamat berbeda. Respons kedua dapat berbeda, misalnya <StatusLink code={404} navigate={navigate} />, karena alamatnya sudah tidak ada.
          </p>
        </div>
        <table className="mh-table">
          <caption className="sr-only">Sifat method menurut semantik HTTP</caption>
          <thead>
            <tr>
              <th scope="col">Method</th>
              <th scope="col">Aman</th>
              <th scope="col">Idempoten</th>
            </tr>
          </thead>
          <tbody>
            {SAFETY.map((s) => (
              <tr key={s.method}>
                <th scope="row" className="mono">{s.method}</th>
                <td data-on={s.aman || undefined}>{s.aman ? "Ya" : "Tidak"}</td>
                <td data-on={s.idem || undefined}>{s.idem ? "Ya" : "Tidak dijamin"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

/* ---------------------------------------------------------------- tab: cases, practice, accuracy */
function Quiz() {
  const [picked, setPicked] = useState<Record<number, number>>({});
  return (
    <ol className="mh-quiz">
      {QUIZ.map((q, i) => {
        const p = picked[i];
        return (
          <li key={q.q}>
            <p className="mh-quiz-q">{q.q}</p>
            <div className="mh-quiz-options" role="group" aria-label={q.q}>
              {q.options.map((o, j) => (
                <button key={o} type="button" className="chip" aria-pressed={p === j} data-result={p === j ? (j === q.answer ? "ok" : "bad") : undefined} onClick={() => setPicked((s) => ({ ...s, [i]: j }))}>
                  {o}
                </button>
              ))}
            </div>
            {p !== undefined ? (
              <p className="mh-quiz-answer" data-result={p === q.answer ? "ok" : "bad"} aria-live="polite">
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
          <h2>Kasus yang sering ditemui</h2>
          <ul className="mh-cases">
            {CASES.map((c) => (
              <li key={c.title}>
                <strong>{c.title}</strong>
                <span>
                  {c.status ? <StatusLink code={c.status} navigate={navigate} /> : <span className="mh-status">CORS · browser</span>} {c.text}
                </span>
              </li>
            ))}
          </ul>
          <p className="muted small">Kata “dapat” dipakai karena pemetaan akhir mengikuti kontrak endpoint. Arti setiap status ada di catatan Respons API.</p>
        </section>
        <section className="ref-section">
          <h2>Latihan membaca</h2>
          <Quiz />
        </section>
      </div>
      <div className="ref-split">
        <section className="ref-section">
          <h2>Catatan akurasi</h2>
          <ul className="ref-bullets">
            {ACCURACY.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
        <section className="ref-section">
          <h2>Kartu pengingat</h2>
          <ul className="mh-reminders">
            {REMINDERS.map(([k, v]) => (
              <li key={k}>
                <strong>{k}:</strong> {v}
              </li>
            ))}
          </ul>
          <p className="muted small">
            Referensi: <a href="https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods">MDN — HTTP methods</a> dan <a href="https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers">MDN — HTTP headers</a>.
          </p>
        </section>
      </div>
    </div>
  );
}
