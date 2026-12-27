import { createStore, get, getMany, keys, set, del } from "idb-keyval";
import { activeCalendar, account } from "./account";
import type { Anniversary } from "./anniversary";
import type { Period } from "./period";
import { shiftBook, type ShiftBook, type Shifts, type ShiftType } from "./shift";
import { myId } from "./me";
import {
  loadRemoteAnniversaries,
  loadRemotePeriods,
  loadRemoteShifts,
  loadRemotePhoto,
  loadRemotePhotoDays,
  loadRemoteDays,
  saveRemoteAnniversaries,
  saveRemotePeriods,
  saveRemoteShifts,
  saveRemoteShiftTypes,
  saveRemotePhoto,
  syncRemoteDay,
} from "./remote";
import { sawDay } from "./lastSeen";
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

/** Days still on their way to the server: loading waits for them, or the old words would come back for a moment. */
const saving = new Set<Promise<unknown>>();
const saved = () => Promise.allSettled([...saving]);

export async function loadDay(date: string): Promise<DayDoc> {
  await saved();
  const cal = activeCalendar();
  if (cal) return (await loadRemoteDays(cal.id, [date]))[date] ?? emptyDay();
  return (await get<DayDoc>(date, db())) ?? emptyDay();
}

export async function loadDays(dates: string[]): Promise<Record<string, DayDoc>> {
  await saved();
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
  const me = cal ? myId() : undefined;
  sawDay(cal?.id ?? "local", date, me ? { ...doc, entries: doc.entries.map((e) => ({ ...e, authorId: e.authorId ?? me })) } : doc);
  const empty = doc.entries.length === 0 && doc.strokes.length === 0;
  const job = cal ? syncRemoteDay(cal.id, date, doc, myId()) : empty ? del(date, db()) : set(date, doc, db());
  saving.add(job);
  try {
    await job;
  } finally {
    saving.delete(job);
  }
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
  if (cal) return saveRemoteAnniversaries(cal.id, list);
  await set(ANN_KEY, list, db());
}

// Period schedules, like anniversaries, in one record of their own.
const PERIOD_KEY = "periods";

export async function loadPeriods(): Promise<Period[]> {
  const cal = activeCalendar();
  if (cal) return loadRemotePeriods(cal.id);
  return (await get(PERIOD_KEY, db())) ?? [];
}

export async function savePeriods(list: Period[]): Promise<void> {
  const cal = activeCalendar();
  if (cal) return saveRemotePeriods(cal.id, list);
  await set(PERIOD_KEY, list, db());
}

// A day's photo (one at most): a record of its own, so the month's pages stay light.
const photoKey = (day: string) => `photo:${day}`;

export async function loadPhoto(day: string): Promise<string | null> {
  const cal = activeCalendar();
  if (cal) return loadRemotePhoto(cal.id, day);
  return (await get(photoKey(day), db())) ?? null;
}

/** Which of these days have a photo (sharing: one that I put there). */
export async function photoDays(days: string[]): Promise<string[]> {
  const cal = activeCalendar();
  const all = new Set(cal ? await loadRemotePhotoDays(cal.id) : await keys<string>(db()));
  return days.filter((d) => all.has(cal ? d : photoKey(d)));
}

/** Attach the day's photo (a data URL), or with null take it off. */
export async function savePhoto(day: string, photo: string | null): Promise<void> {
  const cal = activeCalendar();
  if (cal) return saveRemotePhoto(cal.id, day, photo);
  if (photo) await set(photoKey(day), photo, db());
  else await del(photoKey(day), db());
}

// Shift marks: one record, day → kind.
const SHIFT_KEY = "shifts";
// The marks there are (names, colors), once changed from the usual ones.
const SHIFT_TYPES_KEY = "shiftTypes";

export async function loadShifts(): Promise<ShiftBook> {
  const cal = activeCalendar();
  if (cal) return loadRemoteShifts(cal.id, myId());
  const [marks, types] = await getMany<unknown>([SHIFT_KEY, SHIFT_TYPES_KEY], db());
  return shiftBook({ marks: (marks as Shifts | undefined) ?? {}, others: {} }, types as ShiftType[] | undefined);
}

/** Change which marks there are. */
export async function saveShiftTypes(types: ShiftType[]): Promise<void> {
  const cal = activeCalendar();
  if (cal) return saveRemoteShiftTypes(cal.id, types);
  await set(SHIFT_TYPES_KEY, types, db());
}

/** Set (or with null, clear) the mark on these days. */
export async function saveShifts(marks: Record<string, string | null>): Promise<void> {
  const cal = activeCalendar();
  if (cal) return saveRemoteShifts(cal.id, marks);
  const all: Shifts = (await get(SHIFT_KEY, db())) ?? {};
  for (const [day, kind] of Object.entries(marks)) {
    if (kind) all[day] = kind;
    else delete all[day];
  }
  await set(SHIFT_KEY, all, db());
}
