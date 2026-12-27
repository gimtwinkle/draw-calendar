import { useSyncExternalStore } from "react";
import { activeCalendar, subscribeAccount } from "./account";
import type { Period } from "./period";
import type { DayDoc } from "./types";

/**
 * Whose schedule the calendar shows, when several people write in it: one member's, or everyone's (null).
 * Kept while moving between pages; a fresh start shows everyone's.
 */
let chosen: { cal: string; id: string } | null = null;
const listeners = new Set<() => void>();

export function viewMember(id: string | null) {
  const cal = activeCalendar();
  chosen = id && cal ? { cal: cal.id, id } : null;
  listeners.forEach((l) => l());
}

/** The member picked, as long as they're in the open schedule and not alone there. */
function current(): string | null {
  const cal = activeCalendar();
  if (!chosen || !cal || cal.id !== chosen.cal || cal.members.length < 2) return null;
  return cal.members.some((m) => m.userId === chosen!.id) ? chosen.id : null;
}

export function useMemberView(): string | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      const off = subscribeAccount(l);
      return () => {
        listeners.delete(l);
        off();
      };
    },
    current,
    () => null,
  );
}

/** Only what this member wrote and drew. */
export function docsBy(docs: Record<string, DayDoc>, who: string | null): Record<string, DayDoc> {
  if (!who) return docs;
  return Object.fromEntries(
    Object.entries(docs).map(([d, doc]) => [
      d,
      {
        ...doc,
        entries: doc.entries.filter((e) => e.authorId === who),
        strokes: doc.strokes.filter((s) => s.authorId === who),
      },
    ]),
  );
}

/** Only this member's periods (one just made has no name on it yet: it's shown). */
export const periodsBy = (list: Period[], who: string | null) =>
  who ? list.filter((p) => !p.createdBy || p.createdBy === who) : list;
