-- 손글씨 스케줄러 — Supabase schema.
-- Run once in the Supabase dashboard: SQL Editor → New query → paste all → Run.
-- Safe to run again (it only creates what's missing and replaces the functions/policies).

create extension if not exists pgcrypto;

-- ---------- tables ----------

-- The name each person chose, shown before every line they write.
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 20),
  created_at timestamptz not null default now()
);

-- A shared schedule. Everyone invited to it can write in it.
create table if not exists public.calendars (
  id uuid primary key default gen_random_uuid(),
  name text not null default '우리 스케줄',
  owner uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

-- Who belongs to which schedule; `color` keeps each person's name tag a different color.
create table if not exists public.members (
  calendar_id uuid not null references public.calendars on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  color int not null,
  joined_at timestamptz not null default now(),
  primary key (calendar_id, user_id)
);

-- Invite links: /invite/<token>
create table if not exists public.invites (
  token text primary key default encode(gen_random_bytes(12), 'hex'),
  calendar_id uuid not null references public.calendars on delete cascade,
  created_by uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days'
);

-- One row per written line. Lines are never hard-deleted (deleted = true), so
-- realtime can tell every device about removals.
create table if not exists public.lines (
  id text primary key,
  calendar_id uuid not null references public.calendars on delete cascade,
  day date not null,
  pos double precision not null,
  author_id uuid not null references auth.users on delete cascade,
  author_name text,
  text text not null default '',
  runs jsonb not null default '[]',
  struck boolean not null default false,
  struck_by uuid,
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists lines_calendar_day on public.lines (calendar_id, day);

-- One row per handwriting stroke (or stamped sticker).
create table if not exists public.strokes (
  id text primary key,
  calendar_id uuid not null references public.calendars on delete cascade,
  day date not null,
  author_id uuid not null references auth.users on delete cascade,
  data jsonb not null,
  deleted boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists strokes_calendar_day on public.strokes (calendar_id, day);

-- Anniversary stickers (repeat yearly, so they aren't tied to one day).
create table if not exists public.anniversaries (
  id text primary key,
  calendar_id uuid not null references public.calendars on delete cascade,
  data jsonb not null,
  created_by uuid not null references auth.users on delete cascade,
  deleted boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- helpers ----------

create or replace function public.is_member(cal uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where calendar_id = cal and user_id = auth.uid());
$$;

-- The next name-tag color nobody in this schedule uses yet.
create or replace function public.free_color(cal uuid)
returns int language sql stable security definer set search_path = public as $$
  select coalesce(min(c), 0) from generate_series(0, 9) c
  where c not in (select color from members where calendar_id = cal);
$$;

-- Make a schedule and join it as its first member.
create or replace function public.create_calendar(cal_name text default '우리 스케줄')
returns uuid language plpgsql security definer set search_path = public as $$
declare cal uuid;
begin
  if auth.uid() is null then raise exception 'login required'; end if;
  insert into calendars (name, owner) values (cal_name, auth.uid()) returning id into cal;
  insert into members (calendar_id, user_id, color) values (cal, auth.uid(), 0);
  return cal;
end $$;

-- Join through an invite link. Returns the schedule's id.
create or replace function public.accept_invite(invite_token text)
returns uuid language plpgsql security definer set search_path = public as $$
declare cal uuid;
begin
  if auth.uid() is null then raise exception 'login required'; end if;
  select calendar_id into cal from invites where token = invite_token and expires_at > now();
  if cal is null then raise exception 'invite expired or not found'; end if;
  insert into members (calendar_id, user_id, color)
  values (cal, auth.uid(), free_color(cal))
  on conflict (calendar_id, user_id) do nothing;
  return cal;
end $$;

-- Lines: someone else's line may only be struck through (or moved by sorting);
-- its words and its author can't be changed.
create or replace function public.guard_line()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    if new.author_id <> old.author_id then raise exception 'author can''t change'; end if;
    if old.author_id <> auth.uid()
       and (new.text <> old.text or new.runs <> old.runs or new.deleted <> old.deleted) then
      raise exception 'only strikethrough is allowed on someone else''s line';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_line on public.lines;
create trigger guard_line before insert or update on public.lines
  for each row execute function public.guard_line();

-- ---------- row level security ----------

alter table public.profiles enable row level security;
alter table public.calendars enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;
alter table public.lines enable row level security;
alter table public.strokes enable row level security;
alter table public.anniversaries enable row level security;

drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated using (true);
drop policy if exists "profiles write own" on public.profiles;
create policy "profiles write own" on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "calendars read" on public.calendars;
create policy "calendars read" on public.calendars for select to authenticated using (is_member(id));
drop policy if exists "calendars rename" on public.calendars;
create policy "calendars rename" on public.calendars for update to authenticated using (owner = auth.uid());

drop policy if exists "members read" on public.members;
create policy "members read" on public.members for select to authenticated using (is_member(calendar_id));
drop policy if exists "members leave" on public.members;
create policy "members leave" on public.members for delete to authenticated using (user_id = auth.uid());

drop policy if exists "invites read" on public.invites;
create policy "invites read" on public.invites for select to authenticated using (is_member(calendar_id));
drop policy if exists "invites create" on public.invites;
create policy "invites create" on public.invites for insert to authenticated
  with check (is_member(calendar_id) and created_by = auth.uid());

drop policy if exists "lines members" on public.lines;
create policy "lines members" on public.lines for all to authenticated
  using (is_member(calendar_id)) with check (is_member(calendar_id));

drop policy if exists "strokes members" on public.strokes;
create policy "strokes members" on public.strokes for all to authenticated
  using (is_member(calendar_id)) with check (is_member(calendar_id));

drop policy if exists "anniversaries members" on public.anniversaries;
create policy "anniversaries members" on public.anniversaries for all to authenticated
  using (is_member(calendar_id)) with check (is_member(calendar_id));

-- ---------- access for signed-in users ----------
-- Newer Supabase projects don't expose tables made in SQL to the app automatically.
-- Signed-in users get table access here; the policies above still decide which rows.
grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.profiles, public.calendars, public.members, public.invites,
  public.lines, public.strokes, public.anniversaries
  to authenticated;
grant execute on function public.is_member(uuid), public.free_color(uuid),
  public.create_calendar(text), public.accept_invite(text) to authenticated;

-- ---------- realtime ----------

do $$
begin
  begin alter publication supabase_realtime add table public.lines; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.strokes; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.anniversaries; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.members; exception when duplicate_object then null; end;
end $$;
