import { refreshAccount } from "./account";
import { entries as idbEntries, createStore, update as idbUpdate } from "idb-keyval";
import type { Anniversary } from "./anniversary";
import type { Period } from "./period";
import { shiftBook, type ShiftBook, type Shifts, type ShiftType } from "./shift";
import { api } from "./api";
import type { DayDoc, Entry, Stroke } from "./types";

/**
 * Shared schedules on the server (Cloudflare D1, see server/api.ts). A day is stored
 * as rows — one per line and one per stroke — so two people writing different lines
 * never overwrite each other.
 */

interface LineRow {
  id: string;
  calendar_id: string;
  day: string;
  pos: number;
  author_id: string;
  author_name: string | null;
  text: string;
  runs: Entry["runs"];
  struck: boolean;
  struck_by: string | null;
  deleted: boolean;
  created_at?: string;
}

interface StrokeRow {
  id: string;
  calendar_id: string;
  day: string;
  author_id: string;
  data: Stroke;
  deleted: boolean;
}

const lineToEntry = (r: LineRow): Entry => ({
  id: r.id,
  text: r.text,
  runs: r.runs ?? [],
  createdAt: r.created_at ? Date.parse(r.created_at) : 0,
  authorId: r.author_id,
  ...(r.author_name ? { authorName: r.author_name } : {}),
  struck: r.struck,
  ...(r.struck_by ? { struckBy: r.struck_by } : {}),
});

const sig = (r: Pick<LineRow, "pos" | "text" | "runs" | "struck" | "struck_by" | "deleted" | "author_name">) =>
  JSON.stringify([r.pos, r.text, r.runs, r.struck, r.struck_by, r.deleted, r.author_name]);

/** What the server has, as far as this device knows: per day, line id → signature. */
const known = new Map<string, { lines: Map<string, { sig: string; author: string; pos: number }>; strokes: Set<string> }>();
const k = (cal: string, day: string) => `${cal}|${day}`;
function knownOf(cal: string, day: string) {
  let v = known.get(k(cal, day));
  if (!v) known.set(k(cal, day), (v = { lines: new Map(), strokes: new Set() }));
  return v;
}

function remember(cal: string, line: LineRow) {
  const kn = knownOf(cal, line.day);
  if (line.deleted) kn.lines.delete(line.id);
  else kn.lines.set(line.id, { sig: sig(line), author: line.author_id, pos: line.pos });
}

function build(lines: LineRow[], strokes: StrokeRow[]): DayDoc {
  return {
    entries: lines
      .filter((l) => !l.deleted)
      .sort((a, b) => a.pos - b.pos)
      .map(lineToEntry),
    strokes: strokes.filter((s) => !s.deleted).map((s) => ({ ...s.data, authorId: s.author_id })),
    updatedAt: 0,
  };
}

export async function loadRemoteDays(cal: string, days: string[]): Promise<Record<string, DayDoc>> {
  const q = days.map((d) => `d=${d}`).join("&");
  const { lines, strokes } = await api<{ lines: LineRow[]; strokes: StrokeRow[] }>(`/calendars/${cal}/days?${q}`);
  const out: Record<string, DayDoc> = {};
  for (const d of days) {
    const ls = lines.filter((l) => l.day === d);
    const ss = strokes.filter((s) => s.day === d);
    const kn = knownOf(cal, d);
    kn.lines.clear();
    kn.strokes.clear();
    ls.forEach((l) => remember(cal, l));
    ss.forEach((s) => kn.strokes.add(s.id));
    if (ls.length || ss.length) out[d] = build(ls, ss);
  }
  return out;
}

/** Send what changed on this day: new/edited lines, removed lines, new/erased strokes. */
export async function syncRemoteDay(cal: string, day: string, doc: DayDoc, me: string): Promise<void> {
  const kn = knownOf(cal, day);
  const upserts: LineRow[] = [];
  const seen = new Set<string>();
  doc.entries.forEach((e, i) => {
    seen.add(e.id);
    const row: LineRow = {
      id: e.id,
      calendar_id: cal,
      day,
      pos: (i + 1) * 1024,
      author_id: e.authorId ?? me,
      author_name: e.authorName ?? null,
      text: e.text,
      runs: e.runs ?? [],
      struck: !!e.struck,
      struck_by: e.struckBy ?? null,
      deleted: false,
    };
    if (kn.lines.get(e.id)?.sig !== sig(row)) upserts.push(row);
  });
  const removed = [...kn.lines.entries()].filter(([id, v]) => !seen.has(id) && v.author === me).map(([id]) => id);

  const strokeIds = new Set(doc.strokes.map((s) => s.id));
  const newStrokes = doc.strokes.filter((s) => !kn.strokes.has(s.id));
  const erased = [...kn.strokes].filter((id) => !strokeIds.has(id));

  if (!upserts.length && !removed.length && !newStrokes.length && !erased.length) return;
  // One request per day; the server saves it all together.
  await api(`/calendars/${cal}/days/${day}`, {
    body: { lines: upserts, removed, strokes: newStrokes, erased },
  });
  upserts.forEach((r) => remember(cal, r));
  removed.forEach((id) => kn.lines.delete(id));
  newStrokes.forEach((s) => kn.strokes.add(s.id));
  erased.forEach((id) => kn.strokes.delete(id));
}

export type RemoteChange =
  | { kind: "line"; day: string; entry: Entry; deleted: boolean; pos: number }
  | { kind: "stroke"; day: string; stroke: Stroke; deleted: boolean }
  | { kind: "anniversary" }
  | { kind: "period" }
  | { kind: "shift" }
  | { kind: "photo"; day: string }
  | { kind: "members" }
  /** The live connection dropped and came back: changes made meanwhile weren't seen. */
  | { kind: "reconnected" };

interface LiveMessage {
  lines?: LineRow[];
  strokes?: StrokeRow[];
  anniversary?: boolean;
  period?: boolean;
  shift?: boolean;
  /** the day whose photo changed */
  photo?: string;
  members?: boolean;
}

/** Live changes made by anyone in this schedule (a WebSocket that reconnects by itself). */
export function watchCalendar(cal: string, onChange: (c: RemoteChange) => void): () => void {
  if (typeof window === "undefined") return () => {};
  let ws: WebSocket | null = null;
  let stopped = false;
  let opened = false;
  let retry = 0;
  let timer = 0;
  let ping = 0;

  const receive = (msg: LiveMessage) => {
    for (const r of msg.lines ?? []) {
      remember(cal, r);
      onChange({ kind: "line", day: r.day, entry: lineToEntry(r), deleted: r.deleted, pos: r.pos });
    }
    for (const r of msg.strokes ?? []) {
      const kn = knownOf(cal, r.day);
      if (r.deleted) kn.strokes.delete(r.id);
      else kn.strokes.add(r.id);
      onChange({ kind: "stroke", day: r.day, stroke: r.data, deleted: r.deleted });
    }
    if (msg.anniversary) onChange({ kind: "anniversary" });
    if (msg.period) onChange({ kind: "period" });
    if (msg.shift) onChange({ kind: "shift" });
    if (msg.photo) onChange({ kind: "photo", day: msg.photo });
    if (msg.members) {
      void refreshAccount(); // someone joined, or has another name
      onChange({ kind: "members" });
    }
  };

  const connect = () => {
    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    const sock = new WebSocket(`${proto}://${window.location.host}/api/calendars/${cal}/live`);
    ws = sock;
    sock.onopen = () => {
      if (opened) onChange({ kind: "reconnected" });
      opened = true;
      retry = 0;
      // Keeps the connection from being dropped as idle.
      ping = window.setInterval(() => sock.readyState === WebSocket.OPEN && sock.send("ping"), 25_000);
    };
    sock.onmessage = (e) => {
      if (e.data === "pong") return;
      try {
        receive(JSON.parse(e.data) as LiveMessage);
      } catch {
        // not a change message
      }
    };
    sock.onclose = () => {
      window.clearInterval(ping);
      if (stopped) return;
      // Try again: 1s, 2s, 4s … at most every 30s.
      timer = window.setTimeout(connect, Math.min(30_000, 1000 * 2 ** retry++));
    };
  };
  connect();

  return () => {
    stopped = true;
    window.clearTimeout(timer);
    window.clearInterval(ping);
    ws?.close();
  };
}

/** Where the server puts this line in the day (for placing lines that arrive live). */
export function knownPos(cal: string, day: string, id: string): number | null {
  return known.get(k(cal, day))?.lines.get(id)?.pos ?? null;
}

// ---------- anniversaries ----------

export async function loadRemoteAnniversaries(cal: string): Promise<Anniversary[]> {
  const { anniversaries } = await api<{ anniversaries: Anniversary[] }>(`/calendars/${cal}/anniversaries`);
  return anniversaries;
}

export async function saveRemoteAnniversaries(cal: string, list: Anniversary[]): Promise<void> {
  const before = await loadRemoteAnniversaries(cal);
  const ids = new Set(list.map((a) => a.id));
  const added = list.filter((a) => !before.some((b) => b.id === a.id));
  const removed = before.filter((b) => !ids.has(b.id)).map((b) => b.id);
  if (added.length || removed.length) await api(`/calendars/${cal}/anniversaries`, { body: { added, removed } });
}

// ---------- period schedules ----------

export async function loadRemotePeriods(cal: string): Promise<Period[]> {
  const { periods } = await api<{ periods: Period[] }>(`/calendars/${cal}/periods`);
  return periods;
}

export async function saveRemotePeriods(cal: string, list: Period[]): Promise<void> {
  const before = await loadRemotePeriods(cal);
  const was = new Map(before.map((p) => [p.id, JSON.stringify(p)]));
  const ids = new Set(list.map((p) => p.id));
  const saved = list.filter((p) => was.get(p.id) !== JSON.stringify(p));
  const removed = before.filter((p) => !ids.has(p.id)).map((p) => p.id);
  if (saved.length || removed.length) await api(`/calendars/${cal}/periods`, { body: { saved, removed } });
}

// ---------- shift marks ----------

/** `shifts`: mine; `others`: the other members', by their id */
const fetchShifts = (cal: string) =>
  api<{ shifts: Shifts; others?: Record<string, Shifts>; types?: ShiftType[] | null }>(`/calendars/${cal}/shifts`);

export async function loadRemoteShifts(cal: string, me: string): Promise<ShiftBook> {
  const { shifts, others = {}, types } = await fetchShifts(cal);
  return shiftBook({ marks: shifts, others, me }, types);
}

export async function saveRemoteShiftTypes(cal: string, types: ShiftType[]): Promise<void> {
  await api(`/calendars/${cal}/shifts`, { body: { types } });
}

/** day → kind, or null to clear it */
export async function saveRemoteShifts(cal: string, marks: Record<string, string | null>): Promise<void> {
  if (Object.keys(marks).length) await api(`/calendars/${cal}/shifts`, { body: { marks } });
}

// ---------- photos: one per day ----------

export async function loadRemotePhoto(cal: string, day: string): Promise<string | null> {
  const { photo } = await api<{ photo: string | null }>(`/calendars/${cal}/photos/${day}`);
  return photo;
}

/** The days with a photo of mine. */
export async function loadRemotePhotoDays(cal: string): Promise<string[]> {
  return (await api<{ days: string[] }>(`/calendars/${cal}/my-photos`)).days;
}

export async function saveRemotePhoto(cal: string, day: string, photo: string | null): Promise<void> {
  await api(`/calendars/${cal}/photos/${day}`, { body: { photo } });
}

// ---------- signing in: bring this device's pages along ----------

/** Ids of what was already brought to an account (or left behind on purpose), kept next to the pages. */
const BROUGHT = "brought";

interface LocalLeft {
  days: Record<string, DayDoc>;
  photos: Record<string, string>;
  shifts: Shifts;
  /** the marks set up here, if they were (no loss to leave: not counted) */
  shiftTypes?: ShiftType[];
  anniversaries: Anniversary[];
  periods: Period[];
  /** of all of the above */
  ids: string[];
}

/** What was written on this device while signed out and never brought to an account. */
async function localLeft(): Promise<LocalLeft> {
  const store = createStore("draw-calendar", "days");
  const all = await idbEntries<string, unknown>(store);
  const done = new Set((all.find(([key]) => key === BROUGHT)?.[1] as string[] | undefined) ?? []);
  const left: LocalLeft = { days: {}, photos: {}, shifts: {}, anniversaries: [], periods: [], ids: [] };
  const fresh = (id: string) => !done.has(id) && left.ids.push(id) > 0;
  for (const [key, value] of all) {
    if (key === "anniversaries") left.anniversaries = (value as Anniversary[]).filter((a) => fresh(a.id));
    else if (key === "periods") left.periods = (value as Period[]).filter((p) => fresh(p.id));
    else if (key === "shifts") {
      for (const [day, kind] of Object.entries(value as Shifts)) if (fresh(`shift:${day}`)) left.shifts[day] = kind;
    } else if (key === "shiftTypes") left.shiftTypes = value as ShiftType[];
    else if (key.startsWith("photo:")) {
      if (fresh(key)) left.photos[key.slice(6)] = value as string;
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
      const doc = value as DayDoc;
      const entries = doc.entries.filter((e) => fresh(e.id));
      const strokes = doc.strokes.filter((s) => fresh(s.id));
      if (entries.length || strokes.length) left.days[key] = { ...doc, entries, strokes };
    }
  }
  return left;
}

/** How many days (or, without any, other things) are left on this device. */
export async function countLocalLeft(): Promise<number> {
  const l = await localLeft();
  const days = new Set([...Object.keys(l.days), ...Object.keys(l.photos), ...Object.keys(l.shifts)]);
  return days.size + l.anniversaries.length + l.periods.length;
}

/** Don't offer what's on this device now again. */
export async function leaveLocalData(ids?: string[]): Promise<void> {
  const store = createStore("draw-calendar", "days");
  const more = ids ?? (await localLeft()).ids;
  await idbUpdate<string[]>(BROUGHT, (old) => [...new Set([...(old ?? []), ...more])], store);
}

/** Add this device's pages to the schedule. Nothing already there is changed or replaced. */
export async function uploadLocalData(cal: string, me: string, localId: string | null): Promise<void> {
  const l = await localLeft();
  const days = Object.keys(l.days);
  for (let i = 0; i < days.length; i += 31) {
    const part = days.slice(i, i + 31);
    const there = await loadRemoteDays(cal, part);
    for (const day of part) {
      const old = there[day] ?? { entries: [], strokes: [], updatedAt: 0 };
      const has = new Set([...old.entries, ...old.strokes].map((x) => x.id));
      // Lines written on this device become the account's; others' test lines too
      // (there is no such person on the server).
      const entries = l.days[day].entries
        .filter((e) => !has.has(e.id))
        .map((e) => ({
          ...e,
          authorId: me,
          struckBy: e.struckBy && (e.struckBy === localId || e.struckBy !== e.authorId) ? me : undefined,
        }));
      const strokes = l.days[day].strokes.filter((s) => !has.has(s.id));
      await syncRemoteDay(cal, day, { ...old, entries: [...old.entries, ...entries], strokes: [...old.strokes, ...strokes] }, me);
    }
  }
  for (const [day, photo] of Object.entries(l.photos)) {
    if (!(await loadRemotePhoto(cal, day))) await saveRemotePhoto(cal, day, photo); // one per day: the one there stays
  }
  if (Object.keys(l.shifts).length) {
    const there = (await fetchShifts(cal)).shifts;
    await saveRemoteShifts(cal, Object.fromEntries(Object.entries(l.shifts).filter(([day]) => !there[day])));
  }
  if (l.shiftTypes) {
    // The schedule's own marks stay as they are; the ones it doesn't have come along when days use them.
    const { shifts, types } = await fetchShifts(cal);
    const used = new Set(Object.values(shifts));
    const more = types?.length ? l.shiftTypes.filter((t) => used.has(t.kind) && !types.some((x) => x.kind === t.kind)) : [];
    if (!types?.length) await saveRemoteShiftTypes(cal, l.shiftTypes);
    else if (more.length) await saveRemoteShiftTypes(cal, [...types, ...more]);
  }
  if (l.anniversaries.length) {
    const there = await loadRemoteAnniversaries(cal);
    const add = l.anniversaries.filter((a) => !there.some((b) => b.id === a.id)).map((a) => ({ ...a, createdBy: me }));
    await saveRemoteAnniversaries(cal, [...there, ...add]);
  }
  if (l.periods.length) {
    const there = await loadRemotePeriods(cal);
    const add = l.periods.filter((p) => !there.some((q) => q.id === p.id)).map((p) => ({ ...p, createdBy: me }));
    await saveRemotePeriods(cal, [...there, ...add]);
  }
  await leaveLocalData(l.ids);
}
