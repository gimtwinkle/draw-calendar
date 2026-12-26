import { useSyncExternalStore } from "react";
import type { Anniversary } from "./anniversary";
import type { Period } from "./period";
import { NO_SHIFTS, type ShiftBook } from "./shift";
import type { DayDoc } from "./types";

/**
 * What the month page showed last, so it is there at once the next time instead of after the server has answered
 * (the fresh data then takes its place). In memory while moving between pages, in localStorage for the next start:
 * read without waiting, unlike IndexedDB. Taken away on signing out.
 */
export interface Seen {
  /** the schedule it is of: a calendar's id, "local", or "" for nothing yet */
  source: string;
  docs: Record<string, DayDoc>;
  anns: Anniversary[];
  periods: Period[];
  shifts: ShiftBook;
}

const KEY = "draw-calendar:last-seen";
/** Room in localStorage is small: past this the handwriting is left out, and past it still, everything. */
const MAX = 1_500_000;
export const NOTHING: Seen = { source: "", docs: {}, anns: [], periods: [], shifts: NO_SHIFTS };

let seen: Seen | null = null;
/** the days worth keeping for the next start: the ones loaded last */
let around: string[] = [];
let timer = 0;
const listeners = new Set<() => void>();

function lastSeen(): Seen {
  if (seen) return seen;
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Seen> | null;
    seen = kept?.source && kept.docs ? { ...NOTHING, ...kept } : NOTHING;
  } catch {
    seen = NOTHING;
  }
  around = Object.keys(seen.docs);
  return seen;
}

function keep() {
  timer = 0;
  const s = lastSeen();
  const docs: Record<string, DayDoc> = {};
  for (const d of around) if (s.docs[d]) docs[d] = s.docs[d];
  try {
    let text = JSON.stringify({ ...s, docs });
    if (text.length > MAX) {
      for (const d of Object.keys(docs)) docs[d] = { ...docs[d], strokes: [] };
      text = JSON.stringify({ ...s, docs });
    }
    if (text.length > MAX) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, text);
  } catch {
    // full or not allowed: the next start waits for the data, as before
    try {
      localStorage.removeItem(KEY);
    } catch {}
  }
}

/** Something was loaded or changed in this schedule. Another schedule's things go first. */
export function see(source: string, change: (old: Seen) => Partial<Omit<Seen, "source">>, days?: string[]) {
  const old = lastSeen();
  const base = old.source === source ? old : { ...NOTHING, source };
  seen = { ...base, ...change(base) };
  if (days) around = days;
  listeners.forEach((l) => l());
  if (!timer) timer = window.setTimeout(keep, 400);
}

/** A day was just saved (or emptied): shown right away when going back to the month. */
export function sawDay(source: string, day: string, doc: DayDoc) {
  if (lastSeen().source !== source) return;
  see(source, (old) => ({ docs: { ...old.docs, [day]: doc } }));
}

/** Signed out: nothing of the account's schedule stays on this device. */
export function forgetSeen() {
  if (lastSeen().source === "local") return;
  seen = NOTHING;
  window.clearTimeout(timer);
  timer = 0;
  try {
    localStorage.removeItem(KEY);
  } catch {}
  listeners.forEach((l) => l());
}

export function useSeen(): Seen {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    lastSeen,
    () => NOTHING,
  );
}
