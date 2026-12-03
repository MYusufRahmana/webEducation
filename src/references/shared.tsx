import { useState } from "react";

/** Small pieces shared by reference pages: favourites kept in this browser, and copy buttons. */

export function readFavourites(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
export function writeFavourites(key: string, list: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    /* private mode or blocked storage: favourites just do not persist */
  }
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

export function CopyButton({ text, label = "Salin contoh" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="button compact ref-copy"
      onClick={async () => {
        if (await copyText(text)) {
          setDone(true);
          setTimeout(() => setDone(false), 1600);
        }
      }}
    >
      {done ? "Tersalin ✓" : label}
    </button>
  );
}

/** A code block with a caption and a copy button. */
export function CodeBlock({ code, title = "Contoh dokumentasi", note }: { code: string; title?: string; note?: string }) {
  return (
    <figure className="ref-example">
      <div className="ref-example-head">
        <span>{title}</span>
        <CopyButton text={code} label="Salin" />
      </div>
      <pre>
        <code>{code}</code>
      </pre>
      {note ? (
        <div className="ref-example-foot">
          <figcaption>{note}</figcaption>
        </div>
      ) : null}
    </figure>
  );
}
