import { L } from "./lang";
import type { Entry } from "./types";

// "새벽 5시", "3시 반", "오후 2시 30분", "14:30", "저녁 7:00" ... ("3시간" is not a time)
const TIME_RE =
  /(새벽|오전|아침|낮|점심|오후|저녁|밤)?\s*(?:(\d{1,2})\s*시(?!간)(?:\s*(반)|\s*(\d{1,2})\s*분)?|(\d{1,2}):(\d{2}))/;

// "3pm", "3:30 p.m.", "at 11 am", "noon", "midnight", "dentist at 3", "7 o'clock" ... (either language, whichever is on screen)
const ENGLISH_RE =
  /(?:\bat\s+)?\b(?:(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\b\.?|(noon|midnight)\b|(\d{1,2})\s*o['’]?clock\b)|(?:^at\s+(\d{1,2})(?=\s|$)|\bat\s+(\d{1,2})(?=\s*(?:$|[,.;!]|(?:with|for|in)\b)))(?!\s*[:\d])/i;

export interface ParsedTime {
  minutes: number;
  match: string;
}

function toHour24(q: string | undefined, h: number): number {
  switch (q) {
    case "새벽":
    case "오전":
    case "아침":
      return h === 12 ? 0 : h;
    case "낮":
    case "점심":
      return h <= 6 ? h + 12 : h;
    case "오후":
    case "저녁":
      return h < 12 ? h + 12 : h;
    case "밤":
      return h === 12 ? 24 : h < 12 ? h + 12 : h;
    default:
      // No qualifier: in everyday Korean "3시 병원" means 15:00,
      // while "9시 수업" means 09:00.
      if (h >= 13 || h === 0) return h;
      return h <= 7 ? h + 12 : h;
  }
}

function parseEnglish(text: string): ParsedTime | null {
  const m = ENGLISH_RE.exec(text);
  if (!m) return null;
  if (m[4]) return { minutes: m[4].toLowerCase() === "noon" ? 720 : 0, match: m[0] };
  const h = Number(m[1] ?? m[5] ?? m[6] ?? m[7]);
  const min = Number(m[2] ?? 0);
  if (min > 59 || h > (m[1] ? 12 : 24) || (m[1] && h === 0)) return null;
  const hour = m[3] ? (h % 12) + (m[3].toLowerCase() === "p" ? 12 : 0) : toHour24(undefined, h);
  return { minutes: hour * 60 + min, match: m[0] };
}

export function parseTime(text: string): ParsedTime | null {
  const english = parseEnglish(text);
  if (english) return english;
  const m = TIME_RE.exec(text);
  if (!m) return null;
  const q = m[1];
  const h = Number(m[2] ?? m[5]);
  const min = m[3] ? 30 : Number(m[4] ?? m[6] ?? 0);
  if (h > 24 || min > 59) return null;
  return { minutes: toHour24(q, h) * 60 + min, match: m[0] };
}

/** "15:30" / "3:30pm" */
export function formatMinutes(total: number): string {
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  const half = `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}${h < 12 ? "am" : "pm"}`;
  return L(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`, half);
}

/** Timed entries first in time order, then the rest in their current (page) order. */
export function sortEntries(entries: Entry[]): Entry[] {
  const timed: { e: Entry; t: number }[] = [];
  const untimed: Entry[] = [];
  for (const e of entries) {
    const p = parseTime(e.text);
    if (p) timed.push({ e, t: p.minutes });
    else untimed.push(e);
  }
  timed.sort((a, b) => a.t - b.t); // stable: same time keeps page order
  return [...timed.map((x) => x.e), ...untimed];
}

/**
 * Like sortEntries, but a struck-through line of someone else's stays glued to the
 * correction written right below it (both move together, by the correction's time).
 */
export function sortKeepingFixes(entries: Entry[]): Entry[] {
  const groups: Entry[][] = [];
  for (const e of entries) {
    const g = groups[groups.length - 1];
    const head = g?.[g.length - 1];
    const fixesHead =
      head && head.struck && head.struckBy && head.struckBy !== head.authorId && e.authorId === head.struckBy;
    if (g && fixesHead) g.push(e);
    else groups.push([e]);
  }
  const proxies = groups.map((g, i) => ({ ...g[g.length - 1], id: String(i) }));
  return sortEntries(proxies).flatMap((p) => groups[Number(p.id)]);
}
