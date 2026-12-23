import { entries as idbEntries, createStore } from "idb-keyval";
import type { RealtimeChannel } from "@supabase/supabase-js";
import type { Anniversary } from "./anniversary";
import { sb } from "./supabase";
import type { DayDoc, Entry, Stroke } from "./types";

/**
 * Shared schedules on Supabase. A day is stored as rows — one per line and one per
 * stroke — so two people writing different lines never overwrite each other.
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
  const client = sb()!;
  const [{ data: lines, error: e1 }, { data: strokes, error: e2 }] = await Promise.all([
    client.from("lines").select("*").eq("calendar_id", cal).in("day", days).eq("deleted", false),
    client.from("strokes").select("*").eq("calendar_id", cal).in("day", days).eq("deleted", false),
  ]);
  if (e1 || e2) throw e1 ?? e2;
  const out: Record<string, DayDoc> = {};
  for (const d of days) {
    const ls = (lines ?? []).filter((l) => l.day === d) as LineRow[];
    const ss = (strokes ?? []).filter((s) => s.day === d) as StrokeRow[];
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
  const client = sb()!;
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

  if (upserts.length) {
    const { error } = await client.from("lines").upsert(upserts);
    if (error) throw error;
    upserts.forEach((r) => remember(cal, r));
  }
  if (removed.length) {
    const { error } = await client.from("lines").update({ deleted: true }).in("id", removed);
    if (error) throw error;
    removed.forEach((id) => kn.lines.delete(id));
  }
  if (newStrokes.length) {
    const { error } = await client
      .from("strokes")
      .upsert(newStrokes.map((s) => ({ id: s.id, calendar_id: cal, day, author_id: me, data: s, deleted: false })));
    if (error) throw error;
    newStrokes.forEach((s) => kn.strokes.add(s.id));
  }
  if (erased.length) {
    const { error } = await client.from("strokes").update({ deleted: true }).in("id", erased);
    if (error) throw error;
    erased.forEach((id) => kn.strokes.delete(id));
  }
}

export type RemoteChange =
  | { kind: "line"; day: string; entry: Entry; deleted: boolean; pos: number }
  | { kind: "stroke"; day: string; stroke: Stroke; deleted: boolean }
  | { kind: "anniversary" }
  | { kind: "members" };

/** Live changes made by anyone in this schedule. */
export function watchCalendar(cal: string, onChange: (c: RemoteChange) => void): () => void {
  const client = sb();
  if (!client) return () => {};
  const filter = `calendar_id=eq.${cal}`;
  const ch: RealtimeChannel = client
    .channel(`cal:${cal}:${Math.random().toString(36).slice(2)}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "lines", filter }, (p) => {
      const r = p.new as LineRow;
      if (!r?.id) return;
      remember(cal, r);
      onChange({ kind: "line", day: r.day, entry: lineToEntry(r), deleted: r.deleted, pos: r.pos });
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "strokes", filter }, (p) => {
      const r = p.new as StrokeRow;
      if (!r?.id) return;
      const kn = knownOf(cal, r.day);
      if (r.deleted) kn.strokes.delete(r.id);
      else kn.strokes.add(r.id);
      onChange({ kind: "stroke", day: r.day, stroke: r.data, deleted: r.deleted });
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "anniversaries", filter }, () =>
      onChange({ kind: "anniversary" }),
    )
    .on("postgres_changes", { event: "*", schema: "public", table: "members", filter }, () =>
      onChange({ kind: "members" }),
    )
    .subscribe();
  return () => void client.removeChannel(ch);
}

/** Where the server puts this line in the day (for placing lines that arrive live). */
export function knownPos(cal: string, day: string, id: string): number | null {
  return known.get(k(cal, day))?.lines.get(id)?.pos ?? null;
}

// ---------- anniversaries ----------

export async function loadRemoteAnniversaries(cal: string): Promise<Anniversary[]> {
  const { data, error } = await sb()!.from("anniversaries").select("data").eq("calendar_id", cal).eq("deleted", false);
  if (error) throw error;
  return (data ?? []).map((r) => r.data as Anniversary);
}

export async function saveRemoteAnniversaries(cal: string, list: Anniversary[], me: string): Promise<void> {
  const client = sb()!;
  const before = await loadRemoteAnniversaries(cal);
  const ids = new Set(list.map((a) => a.id));
  const added = list.filter((a) => !before.some((b) => b.id === a.id));
  const removed = before.filter((b) => !ids.has(b.id)).map((b) => b.id);
  if (added.length) {
    const { error } = await client
      .from("anniversaries")
      .upsert(added.map((a) => ({ id: a.id, calendar_id: cal, data: a, created_by: me, deleted: false })));
    if (error) throw error;
  }
  if (removed.length) {
    const { error } = await client.from("anniversaries").update({ deleted: true }).in("id", removed);
    if (error) throw error;
  }
}

// ---------- first sign-in: bring this device's pages along ----------

export async function uploadLocalData(cal: string, me: string, localId: string | null): Promise<void> {
  const store = createStore("draw-calendar", "days");
  const all = await idbEntries<string, unknown>(store);
  for (const [key, value] of all) {
    if (key === "anniversaries") {
      const list = (value as Anniversary[]).map((a) => ({ ...a, createdBy: me }));
      if (list.length) await saveRemoteAnniversaries(cal, list, me);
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
