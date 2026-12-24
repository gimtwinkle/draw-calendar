-- 손글씨 스케줄러 — Cloudflare D1 schema.
-- Applied by `npm run db:migrate:local` (this computer) and `npm run db:migrate` (Cloudflare).

-- ---------- sign-in (Better Auth) ----------

create table "user" ("id" text not null primary key, "name" text not null, "email" text not null unique, "emailVerified" integer not null, "image" text, "createdAt" date not null, "updatedAt" date not null);
create table "session" ("id" text not null primary key, "expiresAt" date not null, "token" text not null unique, "createdAt" date not null, "updatedAt" date not null, "ipAddress" text, "userAgent" text, "userId" text not null references "user" ("id") on delete cascade);
create table "account" ("id" text not null primary key, "accountId" text not null, "providerId" text not null, "userId" text not null references "user" ("id") on delete cascade, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" date, "refreshTokenExpiresAt" date, "scope" text, "password" text, "createdAt" date not null, "updatedAt" date not null);
create table "verification" ("id" text not null primary key, "identifier" text not null, "value" text not null, "expiresAt" date not null, "createdAt" date not null, "updatedAt" date not null);
create index "session_userId_idx" on "session" ("userId");
create index "account_userId_idx" on "account" ("userId");
create index "verification_identifier_idx" on "verification" ("identifier");

-- ---------- the app ----------
-- Times are ISO strings (UTC). Booleans are 0/1. JSON is stored as text.

-- The name each person chose, shown before every line they write.
create table profiles (
  id text primary key references "user" ("id") on delete cascade,
  name text not null check (length(name) between 1 and 20),
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- A shared schedule. Everyone invited to it can write in it.
create table calendars (
  id text primary key,
  name text not null default '우리 스케줄',
  owner text not null references "user" ("id") on delete cascade,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Who belongs to which schedule; `color` keeps each person's name tag a different color.
create table members (
  calendar_id text not null references calendars (id) on delete cascade,
  user_id text not null references "user" ("id") on delete cascade,
  color integer not null,
  joined_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  primary key (calendar_id, user_id)
);
create index members_user on members (user_id);

-- Invite links: /invite/<token>
create table invites (
  token text primary key,
  calendar_id text not null references calendars (id) on delete cascade,
  created_by text not null references "user" ("id") on delete cascade,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  expires_at text not null
);

-- One row per written line. Lines are never hard-deleted (deleted = 1), so
-- every device can be told about removals.
create table lines (
  id text primary key,
  calendar_id text not null references calendars (id) on delete cascade,
  day text not null,
  pos real not null,
  author_id text not null references "user" ("id") on delete cascade,
  author_name text,
  text text not null default '',
  runs text not null default '[]',
  struck integer not null default 0,
  struck_by text,
  deleted integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index lines_calendar_day on lines (calendar_id, day);

-- One row per handwriting stroke (or stamped sticker).
create table strokes (
  id text primary key,
  calendar_id text not null references calendars (id) on delete cascade,
  day text not null,
  author_id text not null references "user" ("id") on delete cascade,
  data text not null,
  deleted integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index strokes_calendar_day on strokes (calendar_id, day);

-- Anniversary stickers (repeat yearly, so they aren't tied to one day).
create table anniversaries (
  id text primary key,
  calendar_id text not null references calendars (id) on delete cascade,
  data text not null,
  created_by text not null references "user" ("id") on delete cascade,
  deleted integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index anniversaries_calendar on anniversaries (calendar_id);
