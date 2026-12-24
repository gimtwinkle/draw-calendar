import { entries as idbEntries, createStore } from "idb-keyval";
import type { Anniversary } from "./anniversary";
import type { Period } from "./period";
import type { ShiftKind, Shifts } from "./shift";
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
    strokes: strokes.filter((s) => !s.deleted).map((s) => s.data),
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
    if (msg.members) onChange({ kind: "members" });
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

export async function loadRemoteShifts(cal: string): Promise<Shifts> {
  const { shifts } = await api<{ shifts: Shifts }>(`/calendars/${cal}/shifts`);
  return shifts;
}

/** day → kind, or null to clear it */
export async function saveRemoteShifts(cal: string, marks: Record<string, ShiftKind | null>): Promise<void> {
  if (Object.keys(marks).length) await api(`/calendars/${cal}/shifts`, { body: { marks } });
}

// ---------- photos: one per day ----------

export async function loadRemotePhoto(cal: string, day: string): Promise<string | null> {
  const { photo } = await api<{ photo: string | null }>(`/calendars/${cal}/photos/${day}`);
  return photo;
}

export async function saveRemotePhoto(cal: string, day: string, photo: string | null): Promise<void> {
  await api(`/calendars/${cal}/photos/${day}`, { body: { photo } });
}

// ---------- first sign-in: bring this device's pages along ----------

export async function uploadLocalData(cal: string, me: string, localId: string | null): Promise<void> {
  const store = createStore("draw-calendar", "days");
  const all = await idbEntries<string, unknown>(store);
  for (const [key, value] of all) {
    if (key === "anniversaries") {
      const list = (value as Anniversary[]).map((a) => ({ ...a, createdBy: me }));
      if (list.length) await saveRemoteAnniversaries(cal, list);
      continue;
    }
    if (key.startsWith("photo:")) {
      await saveRemotePhoto(cal, key.slice(6), value as string);
      continue;
    }
    if (key === "shifts") {
      await saveRemoteShifts(cal, value as Shifts);
      continue;
    }
    if (key === "periods") {
      const list = (value as Period[]).map((p) => ({ ...p, createdBy: me }));
      if (list.length) await saveRemotePeriods(cal, [...(await loadRemotePeriods(cal)), ...list]);
      continue;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
    const doc = value as DayDoc;
    // Lines written on this device become the account's; others' test lines too
    // (there is no such person on the server).
    const entries = doc.entries.map((e) => ({
      ...e,
      authorId: me,
      struckBy: e.struckBy && (e.struckBy === localId || e.struckBy !== e.authorId) ? me : undefined,
    }));
    await syncRemoteDay(cal, key, { ...doc, entries }, me);
  }
}
