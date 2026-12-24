import { parseTime } from "./time";
import { keywordOf } from "./keywords";
import type { Entry, Run, StyleKey } from "./types";

export function runsOf(e: Entry): Run[] {
  if (e.runs) return e.runs;
  return [{ text: e.text, styles: e.styles ?? [], sticker: e.sticker }];
}

/** Styles of the character at `at` in the entry's text. */
function stylesAt(runs: Run[], at: number): StyleKey[] {
  let pos = 0;
  for (const r of runs) {
    if (at < pos + r.text.length) return r.styles;
    pos += r.text.length;
  }
  return runs[runs.length - 1]?.styles ?? [];
}

/** The keyword for the month grid, each word styled like the word it came from. */
export function styledKeyword(e: Entry): { words: { text: string; styles: StyleKey[] }[]; sticker?: string } {
  const runs = runsOf(e);
  let from = 0;
  const words = keywordOf(e.text)
    .split(" ")
    .filter(Boolean)
    .map((w) => {
      const at = e.text.indexOf(w, from);
      if (at >= 0) from = at + w.length;
      return { text: w, styles: stylesAt(runs, Math.max(0, at)) };
    });
  const sticker = runs.find((r) => r.styles.includes("sticker"))?.sticker;
  return { words, sticker };
}

/** The line without its time ("3시 엄마랑 병원" → "엄마랑 병원"), each piece keeping its style. */
export function styledRest(e: Entry): Run[] {
  const runs = runsOf(e);
  const t = parseTime(e.text);
  if (!t) return runs;
  const cutFrom = e.text.indexOf(t.match);
  const cutTo = cutFrom + t.match.length;
  const out: Run[] = [];
  let pos = 0;
  for (const r of runs) {
    const start = pos;
    pos += r.text.length;
    const before = r.text.slice(0, Math.max(0, Math.min(pos, cutFrom) - start));
    const after = r.text.slice(Math.max(0, cutTo - start));
    const text = pos <= cutFrom || start >= cutTo ? r.text : before + after;
    if (text) out.push({ ...r, text });
  }
  if (out[0]) out[0] = { ...out[0], text: out[0].text.trimStart() };
  return out.filter((r) => r.text);
}
