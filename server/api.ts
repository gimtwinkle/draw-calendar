import { Hono, type Context } from "hono";
import { auth } from "./auth";
import type { Env } from "./env";

/**
 * Everything under /api: sign-in (Better Auth) and the shared schedules in D1.
 * The checks Supabase did with row level security happen here: only members of a
 * schedule can read or write it, and someone else's line may only be struck through.
 */
type App = { Bindings: Env; Variables: { userId: string } };
type C = Context<App>;

const app = new Hono<App>();

const now = () => new Date().toISOString();

class HttpError extends Error {
  constructor(
    public status: 400 | 401 | 403 | 404,
    message: string,
  ) {
    super(message);
  }
}

app.onError((err, c) => {
  if (err instanceof HttpError) return c.json({ error: err.message }, err.status);
  console.error(err);
  return c.json({ error: "server error" }, 500);
});

// ---------- sign-in ----------

app.on(["GET", "POST"], "/api/auth/*", (c) => auth(c.env).handler(c.req.raw));

// Requests from other sites never get in (the cookies would be sent along otherwise).
app.use("/api/*", async (c, next) => {
  const origin = c.req.header("Origin");
  if (origin && new URL(origin).host !== new URL(c.req.url).host) throw new HttpError(403, "cross-site request");
  await next();
});

async function userOf(c: C): Promise<{ id: string; email: string } | null> {
  const s = await auth(c.env).api.getSession({ headers: c.req.raw.headers });
  return s ? { id: s.user.id, email: s.user.email } : null;
}

const signedIn = async (c: C, next: () => Promise<void>) => {
  const user = await userOf(c);
  if (!user) throw new HttpError(401, "login required");
  c.set("userId", user.id);
  await next();
};

async function mustBeMember(c: C, cal: string) {
  const row = await c.env.DB.prepare("select 1 from members where calendar_id = ? and user_id = ?")
    .bind(cal, c.get("userId"))
    .first();
  if (!row) throw new HttpError(403, "not a member of this schedule");
}

async function body<T>(c: C): Promise<T> {
  try {
    return await c.req.json<T>();
  } catch {
    throw new HttpError(400, "bad request");
  }
}

function param(c: C, key: string): string {
  const v = c.req.param(key);
  if (!v) throw new HttpError(400, `missing ${key}`);
  return v;
}

/** Split long `in (…)` lists: D1 allows at most 100 bound values per query. */
function chunks<T>(list: T[], size = 90): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}
const marks = (n: number) => Array(n).fill("?").join(",");

// ---------- account ----------

/** Who's signed in, their name, and the schedules they belong to (with members). */
app.get("/api/me", async (c) => {
  const user = await userOf(c);
  // Sign-in methods set up on this server (the app hides the others).
  const providers = ["email", ...(c.env.KAKAO_CLIENT_ID ? ["kakao"] : []), ...(c.env.GOOGLE_CLIENT_ID ? ["google"] : [])];
  if (!user) return c.json({ user: null, providers });
  const db = c.env.DB;
  const [profile, cals, members] = await db.batch<Record<string, unknown>>([
    db.prepare("select name from profiles where id = ?").bind(user.id),
    db
      .prepare(
        "select c.id, c.name, c.owner, c.kind from calendars c join members m on m.calendar_id = c.id where m.user_id = ? order by m.joined_at, c.kind",
      )
      .bind(user.id),
    db
      .prepare(
        `select m.calendar_id, m.user_id, m.color, p.name from members m left join profiles p on p.id = m.user_id
         where m.calendar_id in (select calendar_id from members where user_id = ?) order by m.joined_at`,
      )
      .bind(user.id),
  ]);
  return c.json({
    // Kakao accounts without an email get a stand-in address: don't show it.
    user: { id: user.id, email: user.email.endsWith(".invalid") ? null : user.email },
    name: (profile.results[0]?.name as string | undefined) ?? null,
    calendars: cals.results.map((cal) => ({
      id: cal.id,
      name: cal.name,
      owner: cal.owner,
      kind: cal.kind,
      members: members.results
        .filter((m) => m.calendar_id === cal.id)
        .map((m) => ({ userId: m.user_id, color: m.color, name: (m.name as string | null) ?? "?" })),
    })),
    providers,
  });
});

app.put("/api/profile", signedIn, async (c) => {
  const { name } = await body<{ name?: string }>(c);
  const n = String(name ?? "").trim();
  if (n.length < 1 || n.length > 20) throw new HttpError(400, "name must be 1–20 characters");
  await c.env.DB.prepare("insert into profiles (id, name) values (?, ?) on conflict (id) do update set name = excluded.name")
    .bind(c.get("userId"), n)
    .run();
  return c.json({ ok: true });
});

/**
 * The calendars everyone starts with: one only they can see, one to write in together.
 * Makes only what's missing (so signing in on two devices at once still makes one of
 * each, and someone who already has a shared one just gets the private one).
 * `joining`: they came by an invite, which brings its own shared calendar.
 * `id` is the private calendar when this person had none at all, i.e. a new account.
 */
app.post("/api/calendars", signedIn, async (c) => {
  const { joining } = await body<{ joining?: boolean }>(c);
  const me = c.get("userId");
  const db = c.env.DB;
  const privateId = crypto.randomUUID();
  const make = (id: string, name: string, kind: "private" | "shared") => [
    db
      .prepare(
        `insert into calendars (id, name, owner, kind) select ?1, ?3, ?2, ?4 where not exists (
           select 1 from members m join calendars k on k.id = m.calendar_id where m.user_id = ?2 and k.kind = ?4)`,
      )
      .bind(id, me, name, kind),
    db
      .prepare("insert into members (calendar_id, user_id, color) select ?1, ?2, 0 where exists (select 1 from calendars where id = ?1)")
      .bind(id, me),
  ];
  // A batch is one transaction: two devices can't both find nothing there.
  const [had] = await db.batch<{ n: number }>([
    db.prepare("select count(*) as n from members where user_id = ?").bind(me),
    ...make(privateId, "나만의 캘린더", "private"),
    ...(joining ? [] : make(crypto.randomUUID(), "우리 스케줄", "shared")),
  ]);
  return c.json({ id: had.results[0].n === 0 ? privateId : null });
});

// ---------- invites ----------

app.post("/api/calendars/:cal/invites", signedIn, async (c) => {
  const cal = param(c, "cal");
  await mustBeMember(c, cal);
  const row = await c.env.DB.prepare("select kind from calendars where id = ?").bind(cal).first<{ kind: string }>();
  if (row?.kind !== "shared") throw new HttpError(403, "a private calendar can't be shared");
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const token = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  const expires = new Date(Date.now() + 14 * 24 * 3600 * 1000).toISOString();
  await c.env.DB.prepare("insert into invites (token, calendar_id, created_by, expires_at) values (?, ?, ?, ?)")
    .bind(token, cal, c.get("userId"), expires)
    .run();
  return c.json({ token });
});

app.post("/api/invites/:token/accept", signedIn, async (c) => {
  const db = c.env.DB;
  const me = c.get("userId");
  const invite = await db
    .prepare("select calendar_id from invites where token = ? and expires_at > ?")
    .bind(param(c, "token"), now())
    .first<{ calendar_id: string }>();
  if (!invite) throw new HttpError(404, "invite expired or not found");
  const cal = invite.calendar_id;
  // The next name-tag color nobody in this schedule uses yet.
  const used = await db.prepare("select color from members where calendar_id = ?").bind(cal).all<{ color: number }>();
  const taken = new Set(used.results.map((r) => r.color));
  const color = [...Array(10).keys()].find((n) => !taken.has(n)) ?? 0;
  const res = await db
    .prepare("insert into members (calendar_id, user_id, color) values (?, ?, ?) on conflict do nothing")
    .bind(cal, me, color)
    .run();
  if (res.meta.changes) tell(c, cal, { members: true });
  return c.json({ calendarId: cal });
});

// ---------- days: lines and strokes ----------

interface LineIn {
  id: string;
  pos: number;
  author_id: string;
  author_name: string | null;
  text: string;
  runs: unknown[];
  struck: boolean;
  struck_by: string | null;
}

interface LineRowDb {
  id: string;
  calendar_id: string;
  day: string;
  pos: number;
  author_id: string;
  author_name: string | null;
  text: string;
  runs: string;
  struck: number;
  struck_by: string | null;
  deleted: number;
  created_at: string;
}

interface StrokeRowDb {
  id: string;
  calendar_id: string;
  day: string;
  author_id: string;
  data: string;
  deleted: number;
}

const lineOut = (r: LineRowDb) => ({ ...r, runs: JSON.parse(r.runs), struck: !!r.struck, deleted: !!r.deleted });
const strokeOut = (r: StrokeRowDb) => ({ ...r, data: JSON.parse(r.data), deleted: !!r.deleted });

const DAY = /^\d{4}-\d{2}-\d{2}$/;

app.get("/api/calendars/:cal/days", signedIn, async (c) => {
  const cal = param(c, "cal");
  await mustBeMember(c, cal);
  const days = (c.req.queries("d") ?? []).filter((d) => DAY.test(d)).slice(0, 62);
  if (days.length === 0) return c.json({ lines: [], strokes: [] });
  const db = c.env.DB;
  const where = `calendar_id = ? and day in (${marks(days.length)}) and deleted = 0`;
  const [lines, strokes] = await db.batch([
    db.prepare(`select * from lines where ${where}`).bind(cal, ...days),
    db.prepare(`select * from strokes where ${where}`).bind(cal, ...days),
  ]);
  return c.json({
    lines: (lines.results as unknown as LineRowDb[]).map(lineOut),
    strokes: (strokes.results as unknown as StrokeRowDb[]).map(strokeOut),
  });
});

/** Save what changed on one day: new/edited lines, removed lines, new/erased strokes. */
app.post("/api/calendars/:cal/days/:day", signedIn, async (c) => {
  const cal = param(c, "cal");
  const day = param(c, "day");
  if (!DAY.test(day)) throw new HttpError(400, "bad day");
  await mustBeMember(c, cal);
  const me = c.get("userId");
  const db = c.env.DB;
  const input = await body<{ lines?: LineIn[]; removed?: string[]; strokes?: { id: string }[]; erased?: string[] }>(c);
  const lines = input.lines ?? [];
  const removed = (input.removed ?? []).map(String);
  const strokes = input.strokes ?? [];
  const erased = (input.erased ?? []).map(String);

  // Someone else's line: only strikethrough and its place in the day may change.
  const before = new Map<string, LineRowDb>();
  for (const ids of chunks(lines.map((l) => String(l.id)))) {
    const { results } = await db.prepare(`select * from lines where id in (${marks(ids.length)})`).bind(...ids).all<LineRowDb>();
    results.forEach((r) => before.set(r.id, r));
  }
  for (const l of lines) {
    if (typeof l.id !== "string" || !l.id || typeof l.text !== "string" || !Array.isArray(l.runs)) {
      throw new HttpError(400, "bad line");
    }
    const old = before.get(l.id);
    if (!old) {
      if (l.author_id !== me) throw new HttpError(403, "new lines are written as yourself");
      continue;
    }
    if (old.calendar_id !== cal) throw new HttpError(403, "line belongs to another schedule");
    if (old.author_id !== l.author_id) throw new HttpError(403, "author can't change");
    if (old.author_id !== me && (old.text !== l.text || old.runs !== JSON.stringify(l.runs) || old.deleted)) {
      throw new HttpError(403, "only strikethrough is allowed on someone else's line");
    }
  }

  const t = now();
  const writes: D1PreparedStatement[] = [];
  for (const l of lines) {
    writes.push(
      db
        .prepare(
          `insert into lines (id, calendar_id, day, pos, author_id, author_name, text, runs, struck, struck_by, deleted, updated_at)
           values (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 0, ?11)
           on conflict (id) do update set
             pos = excluded.pos,
             author_name = case when lines.author_id = ?12 then excluded.author_name else lines.author_name end,
             text = excluded.text, runs = excluded.runs,
             struck = excluded.struck, struck_by = excluded.struck_by,
             deleted = 0, updated_at = excluded.updated_at`,
        )
        .bind(
          l.id,
          cal,
          day,
          Number(l.pos) || 0,
          l.author_id,
          l.author_name ?? null,
          l.text,
          JSON.stringify(l.runs),
          l.struck ? 1 : 0,
          l.struck ? (l.struck_by ?? me) : null,
          t,
          me,
        ),
    );
  }
  // Only your own lines can be removed.
  for (const ids of chunks(removed, 80)) {
    writes.push(
      db
        .prepare(`update lines set deleted = 1, updated_at = ? where calendar_id = ? and author_id = ? and id in (${marks(ids.length)})`)
        .bind(t, cal, me, ...ids),
    );
  }
  for (const s of strokes) {
    if (typeof s?.id !== "string" || !s.id) throw new HttpError(400, "bad stroke");
    writes.push(
      db
        .prepare(
          `insert into strokes (id, calendar_id, day, author_id, data) values (?, ?, ?, ?, ?)
           on conflict (id) do update set deleted = 0 where strokes.calendar_id = excluded.calendar_id`,
        )
        .bind(s.id, cal, day, me, JSON.stringify(s)),
    );
  }
  for (const ids of chunks(erased)) {
    writes.push(
      db.prepare(`update strokes set deleted = 1 where calendar_id = ? and id in (${marks(ids.length)})`).bind(cal, ...ids),
    );
  }
  if (writes.length) await db.batch(writes);

  // Tell everyone with this schedule open (including this person's other devices).
  const changedLines: LineRowDb[] = [];
  for (const ids of chunks([...lines.map((l) => l.id), ...removed])) {
    const { results } = await db
      .prepare(`select * from lines where calendar_id = ? and id in (${marks(ids.length)})`)
      .bind(cal, ...ids)
      .all<LineRowDb>();
    changedLines.push(...results);
  }
  const changedStrokes: StrokeRowDb[] = [];
  for (const ids of chunks([...strokes.map((s) => s.id), ...erased])) {
    const { results } = await db
      .prepare(`select * from strokes where calendar_id = ? and id in (${marks(ids.length)})`)
      .bind(cal, ...ids)
      .all<StrokeRowDb>();
    changedStrokes.push(...results);
  }
  if (changedLines.length || changedStrokes.length) {
    tell(c, cal, { lines: changedLines.map(lineOut), strokes: changedStrokes.map(strokeOut) });
  }
  return c.json({ ok: true });
});

// ---------- anniversaries ----------

app.get("/api/calendars/:cal/anniversaries", signedIn, async (c) => {
  const cal = param(c, "cal");
  await mustBeMember(c, cal);
  const { results } = await c.env.DB.prepare("select data from anniversaries where calendar_id = ? and deleted = 0")
    .bind(cal)
    .all<{ data: string }>();
  return c.json({ anniversaries: results.map((r) => JSON.parse(r.data)) });
});

app.post("/api/calendars/:cal/anniversaries", signedIn, async (c) => {
  const cal = param(c, "cal");
  await mustBeMember(c, cal);
  const me = c.get("userId");
  const db = c.env.DB;
  const { added = [], removed = [] } = await body<{ added?: { id: string }[]; removed?: string[] }>(c);
  const writes: D1PreparedStatement[] = [];
  for (const a of added) {
    if (typeof a?.id !== "string" || !a.id) throw new HttpError(400, "bad anniversary");
    writes.push(
      db
        .prepare(
          `insert into anniversaries (id, calendar_id, data, created_by) values (?, ?, ?, ?)
           on conflict (id) do update set data = excluded.data, deleted = 0 where anniversaries.calendar_id = excluded.calendar_id`,
        )
        .bind(a.id, cal, JSON.stringify(a), me),
    );
  }
  for (const ids of chunks(removed.map(String))) {
    writes.push(
      db.prepare(`update anniversaries set deleted = 1 where calendar_id = ? and id in (${marks(ids.length)})`).bind(cal, ...ids),
    );
  }
  if (writes.length) {
    await db.batch(writes);
    tell(c, cal, { anniversary: true });
  }
  return c.json({ ok: true });
});

// ---------- period schedules ----------

app.get("/api/calendars/:cal/periods", signedIn, async (c) => {
  const cal = param(c, "cal");
  await mustBeMember(c, cal);
  const { results } = await c.env.DB.prepare("select data from periods where calendar_id = ? and deleted = 0")
    .bind(cal)
    .all<{ data: string }>();
  return c.json({ periods: results.map((r) => JSON.parse(r.data)) });
});

/** `saved`: new or changed periods; `removed`: ids. */
app.post("/api/calendars/:cal/periods", signedIn, async (c) => {
  const cal = param(c, "cal");
  await mustBeMember(c, cal);
  const me = c.get("userId");
  const db = c.env.DB;
  const { saved = [], removed = [] } = await body<{ saved?: { id: string }[]; removed?: string[] }>(c);
  const writes: D1PreparedStatement[] = [];
  for (const p of saved) {
    if (typeof p?.id !== "string" || !p.id) throw new HttpError(400, "bad period");
    writes.push(
      db
        .prepare(
          `insert into periods (id, calendar_id, data, created_by) values (?, ?, ?, ?)
           on conflict (id) do update set data = excluded.data, deleted = 0 where periods.calendar_id = excluded.calendar_id`,
        )
        .bind(p.id, cal, JSON.stringify(p), me),
    );
  }
  for (const ids of chunks(removed.map(String))) {
    writes.push(
      db.prepare(`update periods set deleted = 1 where calendar_id = ? and id in (${marks(ids.length)})`).bind(cal, ...ids),
    );
  }
  if (writes.length) {
    await db.batch(writes);
    tell(c, cal, { period: true });
  }
  return c.json({ ok: true });
});

// ---------- shift marks ----------

const SHIFT_KINDS = ["day", "night", "off", "rest"];

app.get("/api/calendars/:cal/shifts", signedIn, async (c) => {
  const cal = param(c, "cal");
  await mustBeMember(c, cal);
  const { results } = await c.env.DB.prepare("select day, kind from shifts where calendar_id = ?")
    .bind(cal)
    .all<{ day: string; kind: string }>();
  return c.json({ shifts: Object.fromEntries(results.map((r) => [r.day, r.kind])) });
});

/** `marks`: day → kind, or null to clear that day. */
app.post("/api/calendars/:cal/shifts", signedIn, async (c) => {
  const cal = param(c, "cal");
  await mustBeMember(c, cal);
  const me = c.get("userId");
  const db = c.env.DB;
  const { marks = {} } = await body<{ marks?: Record<string, string | null> }>(c);
  const writes: D1PreparedStatement[] = [];
  for (const [day, kind] of Object.entries(marks)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new HttpError(400, "bad day");
    if (kind === null) {
      writes.push(db.prepare("delete from shifts where calendar_id = ? and day = ?").bind(cal, day));
    } else {
      if (!SHIFT_KINDS.includes(kind)) throw new HttpError(400, "bad shift");
      writes.push(
        db
          .prepare(
            `insert into shifts (calendar_id, day, kind, updated_by) values (?, ?, ?, ?)
             on conflict (calendar_id, day) do update set kind = excluded.kind, updated_by = excluded.updated_by,
             updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
          )
          .bind(cal, day, kind, me),
      );
    }
  }
  if (writes.length) {
    await db.batch(writes);
    tell(c, cal, { shift: true });
  }
  return c.json({ ok: true });
});

// ---------- photos: one per day ----------

/** A shrunk image as a data URL; the page makes it well under this. */
const PHOTO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const PHOTO_MAX = 1_400_000;

app.get("/api/calendars/:cal/photos/:day", signedIn, async (c) => {
  const cal = param(c, "cal");
  const day = param(c, "day");
  if (!DAY.test(day)) throw new HttpError(400, "bad day");
  await mustBeMember(c, cal);
  const row = await c.env.DB.prepare("select data from photos where calendar_id = ? and day = ?")
    .bind(cal, day)
    .first<{ data: string }>();
  return c.json({ photo: row?.data ?? null });
});

/** `photo`: the day's new photo, or null to take it off. */
app.post("/api/calendars/:cal/photos/:day", signedIn, async (c) => {
  const cal = param(c, "cal");
  const day = param(c, "day");
  if (!DAY.test(day)) throw new HttpError(400, "bad day");
  await mustBeMember(c, cal);
  const { photo = null } = await body<{ photo?: string | null }>(c);
  const db = c.env.DB;
  if (photo === null) {
    await db.prepare("delete from photos where calendar_id = ? and day = ?").bind(cal, day).run();
  } else {
    if (typeof photo !== "string" || photo.length > PHOTO_MAX || !PHOTO.test(photo)) {
      throw new HttpError(400, "bad photo");
    }
    await db
      .prepare(
        `insert into photos (calendar_id, day, data, updated_by) values (?, ?, ?, ?)
         on conflict (calendar_id, day) do update set data = excluded.data, updated_by = excluded.updated_by,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
      )
      .bind(cal, day, photo, c.get("userId"))
      .run();
  }
  tell(c, cal, { photo: day });
  return c.json({ ok: true });
});

// ---------- live ----------

/** WebSocket: changes anyone makes in this schedule, as they're saved. */
app.get("/api/calendars/:cal/live", signedIn, async (c) => {
  const cal = param(c, "cal");
  if (c.req.header("Upgrade") !== "websocket") throw new HttpError(400, "expected websocket");
  await mustBeMember(c, cal);
  const headers = new Headers(c.req.raw.headers);
  headers.set("X-User-Id", c.get("userId"));
  return room(c.env, cal).fetch(new Request(c.req.raw.url, { headers }));
});

const room = (env: Env, cal: string) => env.ROOMS.get(env.ROOMS.idFromName(cal));

function tell(c: C, cal: string, message: object) {
  c.executionCtx.waitUntil(room(c.env, cal).broadcast(JSON.stringify(message)));
}

app.all("/api/*", (c) => c.json({ error: "not found" }, 404));

export default app;
