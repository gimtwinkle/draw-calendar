import KoreanLunarCalendar from "korean-lunar-calendar";
import { toKey } from "./dates";
import { L } from "./lang";

export type AnnKind = "birthday" | "wedding" | "special";

/** A day worth a sticker. Birthdays and wedding anniversaries come back every year. */
export interface Anniversary {
  id: string;
  title: string;
  kind: AnnKind;
  /** which calendar month/day are counted in */
  calendar: "solar" | "lunar";
  month: number;
  day: number;
  /** the year it was put on (the only year, if it doesn't repeat) */
  year: number;
  repeat: boolean;
  createdBy?: string;
}

export const ANN_KINDS: { kind: AnnKind; emoji: string; label: string; repeat: boolean }[] = [
  {
    kind: "birthday",
    emoji: "🎂",
    get label() {
      return L("생일", "Birthday");
    },
    repeat: true,
  },
  {
    kind: "wedding",
    emoji: "💍",
    get label() {
      return L("결혼기념일", "Wedding");
    },
    repeat: true,
  },
  {
    kind: "special",
    emoji: "🎉",
    get label() {
      return L("기념일", "Special day");
    },
    repeat: false,
  },
];

export const annEmoji = (k: AnnKind) => ANN_KINDS.find((x) => x.kind === k)?.emoji ?? "🎉";

/** Anniversary stickers are special: only this many per year. */
export const ANN_PER_YEAR = 5;

const cal = new KoreanLunarCalendar();

function lunarToSolar(y: number, m: number, d: number): string | null {
  // a lunar month may have only 29 days this year: use its last day
  for (const day of [d, d - 1]) {
    if (day >= 1 && cal.setLunarDate(y, m, day, false)) {
      const s = cal.getSolarCalendar();
      return toKey(new Date(s.year, s.month - 1, s.day));
    }
  }
  return null;
}

export function solarToLunar(key: string): { month: number; day: number; year: number } | null {
  const [y, m, d] = key.split("-").map(Number);
  if (!cal.setSolarDate(y, m, d)) return null;
  const l = cal.getLunarCalendar();
  return { year: l.year, month: l.month, day: l.day };
}

/** The days in solar `year` this anniversary falls on (repeating ones: from the year they were added). */
export function occurrences(a: Anniversary, year: number): string[] {
  if (a.calendar === "solar") {
    if (a.repeat ? year < a.year : a.year !== year) return [];
    let d = new Date(year, a.month - 1, a.day);
    if (d.getMonth() !== a.month - 1) d = new Date(year, a.month, 0); // 2/29 → 2/28
    return [toKey(d)];
  }
  const out: string[] = [];
  for (const ly of [year - 1, year]) {
    if (a.repeat ? ly < a.year : a.year !== ly) continue; // repeats from the year it was added
    const k = lunarToSolar(ly, a.month, a.day);
    if (k && k.startsWith(`${year}-`)) out.push(k);
  }
  return out;
}

export function anniversariesOn(list: Anniversary[], key: string): Anniversary[] {
  const y = Number(key.slice(0, 4));
  return list.filter((a) => occurrences(a, y).includes(key));
}

/** How many anniversary stickers show up in this year. */
export function countInYear(list: Anniversary[], year: number): number {
  return list.reduce((n, a) => n + occurrences(a, year).length, 0);
}
