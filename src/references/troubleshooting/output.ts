import type { Mark } from "./data";

/** Mark the first available occurrence without dropping or duplicating output text. */
export function splitMarks(output: string, marks: Mark[]) {
  const ranges: { start: number; end: number; mark: Mark }[] = [];
  for (const mark of marks) {
    let from = 0;
    for (;;) {
      const at = output.indexOf(mark.text, from);
      if (at < 0) break;
      const end = at + mark.text.length;
      if (ranges.some((r) => at < r.end && end > r.start)) { from = at + 1; continue; }
      ranges.push({ start: at, end, mark });
      break;
    }
  }
  ranges.sort((a, b) => a.start - b.start);
  const parts: (string | { text: string; mark: Mark })[] = [];
  let pos = 0;
  for (const r of ranges) {
    if (r.start > pos) parts.push(output.slice(pos, r.start));
    parts.push({ text: output.slice(r.start, r.end), mark: r.mark });
    pos = r.end;
  }
  if (pos < output.length) parts.push(output.slice(pos));
  return parts;
}
