-- One photo per day, attached on the day's page. Stored as a shrunk JPEG data URL (well under 1 MB).
create table photos (
  calendar_id text not null references calendars (id) on delete cascade,
  day text not null,
  data text not null,
  updated_by text not null references "user" ("id") on delete cascade,
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  primary key (calendar_id, day)
);
