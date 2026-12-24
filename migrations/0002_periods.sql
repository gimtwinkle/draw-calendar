-- Period schedules: one title over a run of days (e.g. 겨울방학 12/22–12/31), drawn as a bar across the days.
create table periods (
  id text primary key,
  calendar_id text not null references calendars (id) on delete cascade,
  data text not null,
  created_by text not null references "user" ("id") on delete cascade,
  deleted integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index periods_calendar on periods (calendar_id);
