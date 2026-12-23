import { createStore, get, getMany, set, del } from "idb-keyval";
import { activeCalendar, account } from "./account";
import type { Anniversary } from "./anniversary";
import { myId } from "./me";
import {
  loadRemoteAnniversaries,
  loadRemoteDays,
  saveRemoteAnniversaries,
  syncRemoteDay,
} from "./remote";
import { emptyDay, type DayDoc } from "./types";

/**
 * Where pages live: in the shared schedule on the server when signed in,
 * otherwise on this device (IndexedDB), one record per day.
 */
let store: ReturnType<typeof createStore> | null = null;
const db = () => (store ??= createStore("draw-calendar", "days"));

/** Changes whenever the place data comes from changes (sign in/out, another schedule). */
export function dataSource(): string {
  const s = account();
  if (s.status === "loading") return "loading";
  return activeCalendar()?.id ?? "local";
}

export async function loadDay(date: string): Promise<DayDoc> {
  const cal = activeCalendar();
  if (cal) return (await loadRemoteDays(cal.id, [date]))[date] ?? emptyDay();
  return (await get<DayDoc>(date, db())) ?? emptyDay();
}

export async function loadDays(dates: string[]): Promise<Record<string, DayDoc>> {
  const cal = activeCalendar();
  if (cal) return loadRemoteDays(cal.id, dates);
  const docs = await getMany<DayDoc | undefined>(dates, db());
  const out: Record<string, DayDoc> = {};
  dates.forEach((d, i) => {
    if (docs[i]) out[d] = docs[i]!;
  });
  return out;
}

export async function saveDay(date: string, raw: DayDoc): Promise<void> {
  // Blank lines only exist while editing.
  const doc = { ...raw, entries: raw.entries.filter((e) => e.text.trim()) };
  const cal = activeCalendar();
  if (cal) return syncRemoteDay(cal.id, date, doc, myId());
  if (doc.entries.length === 0 && doc.strokes.length === 0) await del(date, db());
  else await set(date, doc, db());
}

// Anniversaries live in one record of their own (they repeat across years).
const ANN_KEY = "anniversaries";

export async function loadAnniversaries(): Promise<Anniversary[]> {
  const cal = activeCalendar();
  if (cal) return loadRemoteAnniversaries(cal.id);
  return (await get(ANN_KEY, db())) ?? [];
}

export async function saveAnniversaries(list: Anniversary[]): Promise<void> {
  const cal = activeCalendar();
  if (cal) return saveRemoteAnniversaries(cal.id, list, myId());
  await set(ANN_KEY, list, db());
}
