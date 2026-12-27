import { activeCalendar } from "./account";
import { myId } from "./me";
import type { Period } from "./period";
import type { Shifts } from "./shift";
import {
  loadDay,
  loadDays,
  loadPeriods,
  loadPhoto,
  loadShifts,
  photoDays,
  saveDay,
  savePeriods,
  savePhoto,
  saveShifts,
} from "./store";
import { sortKeepingFixes } from "./time";
import type { DayDoc } from "./types";
import { L } from "./lang";

/**
 * Clearing days: a single one, or a whole month. In a shared schedule only what I wrote goes.
 * Birthdays and the like stay (they come every year), and so do periods that reach past these days.
 */
export interface Found {
  docs: Record<string, DayDoc>;
  photos: string[];
  marks: Shifts;
  periods: Period[];
}

/** What was cleared, whole, to put back. */
export type Cleared = Omit<Found, "photos"> & { photos: Record<string, string> };

/** What there is to clear on these days (in order, one after another). */
export async function findMine(days: string[]): Promise<Found> {
  const me = activeCalendar() ? myId() : null; // null: this device's own schedule, all of it mine
  const [docs, photos, shifts, periods] = await Promise.all([
    loadDays(days),
    photoDays(days),
    loadShifts(),
    loadPeriods(),
  ]);
  const found: Found = { docs: {}, photos, marks: {}, periods: [] };
  for (const [day, doc] of Object.entries(docs)) {
    const entries = doc.entries.filter((e) => !me || e.authorId === me);
    const strokes = doc.strokes.filter((s) => !me || s.authorId === me);
    if (entries.length || strokes.length) found.docs[day] = { ...doc, entries, strokes };
  }
  for (const d of days) if (shifts.marks[d]) found.marks[d] = shifts.marks[d];
  found.periods = periods.filter(
    (p) => p.start >= days[0] && p.end <= days[days.length - 1] && (!me || p.createdBy === me),
  );
  return found;
}

export const isEmpty = (f: Found) =>
  !Object.keys(f.docs).length && !f.photos.length && !Object.keys(f.marks).length && !f.periods.length;

/** "글 3줄 · 손글씨 · 사진 1장" */
export function describe(f: Found): string {
  const docs = Object.values(f.docs);
  const lines = docs.reduce((n, d) => n + d.entries.length, 0);
  const inked = docs.filter((d) => d.strokes.length).length;
  const marked = Object.keys(f.marks).length;
  return [
    lines && L(`글 ${lines}줄`, `${lines} ${lines === 1 ? "line" : "lines"}`),
    inked && L(`손글씨 ${inked}일`, `handwriting on ${inked} ${inked === 1 ? "day" : "days"}`),
    f.photos.length && L(`사진 ${f.photos.length}장`, `${f.photos.length} ${f.photos.length === 1 ? "photo" : "photos"}`),
    marked && L(`근무 표시 ${marked}일`, `${marked} shift ${marked === 1 ? "mark" : "marks"}`),
    f.periods.length && L(`기간 일정 ${f.periods.length}개`, `${f.periods.length} multi-day ${f.periods.length === 1 ? "event" : "events"}`),
  ]
    .filter(Boolean)
    .join(" · ");
}

/** A few at a time: a month is up to 31 days. */
async function each<T>(list: T[], f: (x: T) => Promise<void>) {
  for (let i = 0; i < list.length; i += 4) await Promise.all(list.slice(i, i + 4).map(f));
}

export async function clearFound(f: Found): Promise<Cleared> {
  const photos: Record<string, string> = {};
  // the photos first: they're only kept here, to be put back
  await each(f.photos, async (day) => {
    const photo = await loadPhoto(day);
    if (photo) photos[day] = photo;
  });
  await each(Object.entries(f.docs), async ([day, mine]) => {
    const gone = new Set([...mine.entries, ...mine.strokes].map((x) => x.id));
    const now = await loadDay(day); // someone may have written meanwhile
    await saveDay(day, {
      ...now,
      entries: now.entries.filter((e) => !gone.has(e.id)),
      strokes: now.strokes.filter((s) => !gone.has(s.id)),
    });
  });
  await each(Object.keys(photos), (day) => savePhoto(day, null));
  if (Object.keys(f.marks).length) {
    await saveShifts(Object.fromEntries(Object.keys(f.marks).map((d) => [d, null])));
  }
  if (f.periods.length) {
    const gone = new Set(f.periods.map((p) => p.id));
    await savePeriods((await loadPeriods()).filter((p) => !gone.has(p.id)));
  }
  return { ...f, photos };
}

/** Undo. What was written on those days since then stays. */
export async function putBack(c: Cleared): Promise<void> {
  await each(Object.entries(c.docs), async ([day, mine]) => {
    const now = await loadDay(day);
    const has = new Set([...now.entries, ...now.strokes].map((x) => x.id));
    await saveDay(day, {
      ...now,
      entries: sortKeepingFixes([...now.entries, ...mine.entries.filter((e) => !has.has(e.id))]),
      strokes: [...now.strokes, ...mine.strokes.filter((s) => !has.has(s.id))],
    });
  });
  await each(Object.entries(c.photos), async ([day, photo]) => {
    if (!(await loadPhoto(day))) await savePhoto(day, photo);
  });
  if (Object.keys(c.marks).length) {
    const { marks } = await loadShifts();
    await saveShifts(Object.fromEntries(Object.entries(c.marks).filter(([d]) => !marks[d])));
  }
  if (c.periods.length) {
    const now = await loadPeriods();
    await savePeriods([...now, ...c.periods.filter((p) => !now.some((q) => q.id === p.id))]);
  }
}
