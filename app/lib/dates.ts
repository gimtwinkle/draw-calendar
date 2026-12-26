import { L } from "./lang";

const pad = (n: number) => String(n).padStart(2, "0");

export const toKey = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function fromKey(key: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return toKey(d) === key ? d : null;
}

export const todayKey = () => toKey(new Date());

export function addDays(key: string, n: number): string {
  const d = fromKey(key)!;
  d.setDate(d.getDate() + n);
  return toKey(d);
}

/** The same day n months away; the 31st becomes the month's last day when it has fewer. */
export function addMonthsKeepDay(key: string, n: number): string {
  const d = fromKey(key)!;
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
  return toKey(new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last)));
}

/** "2026-12" → [year, monthIndex] */
export function parseMonth(m: string | null): [number, number] | null {
  const r = m && /^(\d{4})-(\d{2})$/.exec(m);
  if (!r) return null;
  const mi = Number(r[2]) - 1;
  return mi >= 0 && mi < 12 ? [Number(r[1]), mi] : null;
}

export const monthKey = (y: number, mi: number) => {
  const d = new Date(y, mi, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};

/** 6 weeks × 7 days, starting on Sunday. */
export function monthGrid(y: number, mi: number): string[] {
  const first = new Date(y, mi, 1);
  const start = new Date(y, mi, 1 - first.getDay());
  return Array.from({ length: 42 }, (_, i) =>
    toKey(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)),
  );
}

export const weekdays = () =>
  L(["일", "월", "화", "수", "목", "금", "토"], ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);

const MONTHS =
  "January February March April May June July August September October November December".split(" ");

/** "12월" / "December" (`short`: "Dec") */
export const monthName = (mi: number, short = false) => L(`${mi + 1}월`, short ? MONTHS[mi].slice(0, 3) : MONTHS[mi]);

/** "2026년 12월" / "December 2026" */
export const yearMonth = (y: number, mi: number) => L(`${y}년 ${mi + 1}월`, `${MONTHS[mi]} ${y}`);

/** "12월 15일" / "Dec 15" */
export const monthDay = (mi: number, d: number) => L(`${mi + 1}월 ${d}일`, `${monthName(mi, true)} ${d}`);

/** "12월 15일 (화)" / "Tue, Dec 15" */
export function dayTitle(key: string): string {
  const d = fromKey(key)!;
  const day = monthDay(d.getMonth(), d.getDate());
  const week = weekdays()[d.getDay()];
  return L(`${day} (${week})`, `${week}, ${day}`);
}

/** The Sunday that starts the week holding this day. */
export function weekStart(key: string): string {
  return addDays(key, -fromKey(key)!.getDay());
}
