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
