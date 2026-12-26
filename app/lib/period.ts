import { L } from "./lang";

/**
 * Period schedules: one title over a run of days (겨울방학 12/22–12/31), made by dragging
 * across the days on the month page and drawn there as a bar across them.
 */
export type PeriodColor = "peach" | "yellow" | "mint" | "blue" | "purple" | "gray";

export interface Period {
  id: string;
  title: string;
  /** first and last day, both included (YYYY-MM-DD, start <= end) */
  start: string;
  end: string;
  color: PeriodColor;
  createdBy?: string;
}

export const PERIOD_COLORS: { key: PeriodColor; label: string }[] = [
  {
    key: "peach",
    get label() {
      return L("살구", "Peach");
    },
  },
  {
    key: "yellow",
    get label() {
      return L("노랑", "Yellow");
    },
  },
  {
    key: "mint",
    get label() {
      return L("민트", "Mint");
    },
  },
  {
    key: "blue",
    get label() {
      return L("하늘", "Sky blue");
    },
  },
  {
    key: "purple",
    get label() {
      return L("보라", "Purple");
    },
  },
  {
    key: "gray",
    get label() {
      return L("회색", "Gray");
    },
  },
];

/** The bar's color (the brand's tag colors, in globals.css). */
export const periodBg = (c: PeriodColor) => `var(--tag-${c})`;

export const periodsOn = (list: Period[], day: string) => list.filter((p) => p.start <= day && day <= p.end);

/** One period's piece in a week row: columns `from`..`to` (0–6), stacked in `lane`. */
export interface Segment {
  period: Period;
  from: number;
  to: number;
  lane: number;
  /** goes on from the row before / into the row after */
  fromBefore: boolean;
  goesOn: boolean;
}

/**
 * The bars in one week row (its seven days, in order). Longer and earlier ones go on top;
 * each takes the first lane free across its days. At most `max` lanes; the rest don't show.
 */
export function weekSegments(list: Period[], week: string[], max = 3): { segments: Segment[]; lanes: number } {
  const first = week[0];
  const last = week[week.length - 1];
  const here = list
    .filter((p) => p.start <= last && p.end >= first)
    .map((p) => {
      const from = p.start < first ? 0 : week.indexOf(p.start);
      const to = p.end > last ? week.length - 1 : week.indexOf(p.end);
      return { p, from, to };
    })
    .sort((a, b) => a.from - b.from || b.to - b.from - (a.to - a.from) || a.p.id.localeCompare(b.p.id));
  const taken: boolean[][] = [];
  const segments: Segment[] = [];
  for (const { p, from, to } of here) {
    let lane = 0;
    while (lane < max && taken[lane]?.slice(from, to + 1).some(Boolean)) lane++;
    if (lane >= max) continue;
    taken[lane] ??= [];
    for (let i = from; i <= to; i++) taken[lane][i] = true;
    segments.push({ period: p, from, to, lane, fromBefore: p.start < first, goesOn: p.end > last });
  }
  return { segments, lanes: taken.length };
}

const dayNum = (k: string) => Math.round(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8)) / 86_400_000);
const fromNum = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10);

/**
 * A period after its bar was dragged from day `from` to day `to`: moved by that many days,
 * or (by an end) stretched or shrunk, never past its other end.
 */
export function dragged(p: Period, grip: "move" | "start" | "end", from: string, to: string): Period {
  const by = dayNum(to) - dayNum(from);
  if (grip === "move") return { ...p, start: fromNum(dayNum(p.start) + by), end: fromNum(dayNum(p.end) + by) };
  if (grip === "start") {
    const start = fromNum(Math.min(dayNum(p.start) + by, dayNum(p.end)));
    return { ...p, start };
  }
  return { ...p, end: fromNum(Math.max(dayNum(p.end) + by, dayNum(p.start))) };
}
