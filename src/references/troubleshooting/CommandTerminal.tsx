import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "../../components/Icon";
import { useReducedMotion } from "../../state/prefs";
import { CopyButton } from "../shared";
import { noteById, titleOf, type CommandNote, type Mark } from "./data";
import { splitMarks } from "./output";

type Phase = "ready" | "typing" | "waiting" | "output" | "done";
const LABEL: Record<Phase, string> = {
  ready: "Siap dicoba", typing: "Mengetik perintah…", waiting: "Menunggu hasil contoh…",
  output: "Menampilkan hasil…", done: "Hasil siap dipelajari",
};

/** A local playback only: these strings are never passed to a shell or network API. */
export function CommandTerminal({ note, open }: { note: CommandNote; open: (id: string) => void }) {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<Phase>(note.action === "ubah" ? "ready" : reduced ? "done" : "typing");
  const [typed, setTyped] = useState(reduced && note.action !== "ubah" ? note.cmd.length : 0);
  const [visibleLines, setVisibleLines] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);
  const [visible, setVisible] = useState(false);
  const terminalRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState<Mark | null>(null);
  const lines = useMemo(() => note.output.split("\n"), [note.output]);
  const parts = useMemo(() => splitMarks(note.output, note.marks), [note.output, note.marks]);
  const marks = useMemo(() => parts.flatMap((p) => typeof p === "string" ? [] : [p.mark]), [parts]);
  const running = phase !== "ready" && phase !== "done";
  const next = active?.next ? noteById(active.next) : null;
  const finish = () => { setPhase("done"); setTyped(note.cmd.length); setVisibleLines(lines.length); setPaused(false); };
  const replay = () => {
    setActive(null); setTyped(reduced ? note.cmd.length : 0); setVisibleLines(0); setPaused(false);
    setPhase(reduced ? "done" : "typing");
  };

  useEffect(() => {
    const terminal = terminalRef.current;
    if (!terminal) return;
    if (typeof IntersectionObserver === "undefined") { setVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(terminal);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const change = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, []);
  useEffect(() => {
    if (reduced && phase !== "ready" && phase !== "done") { setPhase("done"); setTyped(note.cmd.length); setVisibleLines(lines.length); setPaused(false); }
  }, [reduced, phase, note.cmd.length, lines.length]);
  useEffect(() => {
    if (reduced || paused || hidden || !visible || !running) return;
    let delay = 0;
    let tick: () => void;
    if (phase === "typing") {
      delay = Math.max(14, Math.min(64, 1800 / note.cmd.length));
      tick = () => typed < note.cmd.length ? setTyped((v) => v + 1) : setPhase("waiting");
    } else if (phase === "waiting") {
      delay = 420;
      tick = () => setPhase("output");
    } else {
      delay = Math.max(35, Math.min(150, 1600 / lines.length));
      tick = () => visibleLines < lines.length ? setVisibleLines((v) => v + 1) : setPhase("done");
    }
    const timer = window.setTimeout(tick, delay);
    return () => window.clearTimeout(timer);
  }, [phase, typed, visibleLines, paused, hidden, visible, reduced, running, note.cmd.length, lines.length]);

  const stage = phase === "ready" || phase === "typing" ? 0 : phase === "waiting" ? 1 : 2;
  const toggleMark = (mark: Mark) => setActive((old) => old === mark ? null : mark);
  return (
    <figure className="tj-terminal" ref={terminalRef} data-phase={phase} data-shell={note.shell} data-paused={paused || hidden || !visible || undefined}>
      <div className="tj-terminal-bar">
        <span className="tj-terminal-app"><span className="tj-terminal-glyph" aria-hidden="true">&gt;_</span>{note.shell === "CMD" ? "Command Prompt" : "Windows PowerShell"}</span>
        <span className="tj-terminal-demo">Simulasi</span>
        <span className="tj-terminal-window" aria-hidden="true">− &nbsp; □ &nbsp; ×</span>
      </div>
      <div className="tj-terminal-toolbar">
        <span className="tj-terminal-status" role="status"><i data-done={phase === "done" || undefined} />{running && (paused || hidden) ? "Animasi dijeda" : LABEL[phase]}</span>
        <CopyButton text={note.cmd} label="Salin perintah" />
      </div>
      <div className="tj-terminal-screen">
        <p className="tj-terminal-caption">{note.shell === "CMD" ? "Microsoft Windows · Command Prompt" : "Windows PowerShell"}</p>
        <p className="tj-terminal-prompt" aria-hidden="true"><span>{note.shell === "PowerShell" ? "PS C:\\Users\\Andi> " : "C:\\Users\\Andi> "}</span><strong>{phase === "done" ? note.cmd : note.cmd.slice(0, typed)}</strong>{phase === "ready" || phase === "typing" ? <span className="tj-terminal-cursor" /> : null}</p>
        <span className="sr-only">Contoh perintah: {note.cmd}</span>
        <pre className="tj-terminal-output" aria-label="Contoh hasil perintah"><code>{phase === "done" ? parts.map((part, i) => typeof part === "string" ? <Fragment key={i}>{part}</Fragment> : <button type="button" key={i} className="tj-terminal-mark" aria-pressed={active === part.mark} aria-label={part.mark.label + ": " + part.text.trim()} onClick={() => toggleMark(part.mark)}>{part.text}</button>) : phase === "output" ? lines.slice(0, visibleLines).join("\n") : null}</code></pre>
        {phase === "ready" ? <p className="tj-terminal-idle">Lihat contoh pengetikan dan hasilnya melalui tombol di bawah.</p> : null}
      </div>
      <div className="tj-terminal-controls">
        <button type="button" className="tj-terminal-primary" onClick={phase === "ready" || phase === "done" ? replay : () => setPaused((v) => !v)}><Icon name={phase === "done" ? "replay" : phase === "ready" || paused ? "play" : "pause"} />{phase === "done" ? reduced ? "Lihat hasil" : "Putar ulang" : phase === "ready" ? "Lihat simulasi" : paused ? "Lanjutkan" : "Jeda"}</button>
        {phase !== "done" ? <button type="button" className="tj-terminal-skip" onClick={finish}>Tampilkan hasil <Icon name="next" /></button> : <span className="tj-terminal-finished"><Icon name="eye" /> Pilih bagian yang disorot</span>}
      </div>
      <figcaption className="tj-terminal-disclaimer">Contoh lokal. Tidak menjalankan perintah di perangkatmu.</figcaption>
      {note.dampak ? <p className="tj-terminal-impact"><strong>Jika dijalankan di Windows:</strong> {note.dampak}</p> : null}
      <ol className="tj-terminal-stages" aria-label="Urutan demonstrasi">{["Ketik perintah", "Tunggu respons", "Baca hasil"].map((label, i) => <li key={label} data-active={stage === i || undefined} data-complete={stage > i || phase === "done" || undefined}><span>{stage > i || phase === "done" ? "✓" : i + 1}</span>{label}</li>)}</ol>
      {phase === "done" && marks.length ? <div className="tj-terminal-explainer">
        <div className="tj-terminal-fields" role="group" aria-label="Pelajari bagian hasil">{marks.map((mark, i) => <button key={mark.label + i} type="button" aria-pressed={active === mark} onClick={() => toggleMark(mark)}>{mark.label}</button>)}</div>
        <div className="tj-terminal-meaning" aria-live="polite">{active ? <><strong>{active.label}</strong><p>{active.means}</p>{next ? <button type="button" className="tj-inline-link" onClick={() => open(next.id)}>Lanjut: {titleOf(next)} <Icon name="next" /></button> : null}</> : <><strong>Apa arti hasilnya?</strong><p>Klik nilai yang disorot di terminal atau pilih label di atas untuk membaca penjelasannya.</p></>}</div>
      </div> : null}
    </figure>
  );
}
