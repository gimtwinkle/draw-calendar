-- Shift work marks (주간 / 야간 / 비번 / 휴무), one per day, stamped on the month page.
create table shifts (
  calendar_id text not null references calendars (id) on delete cascade,
  day text not null,
  kind text not null,
  updated_by text not null references "user" ("id") on delete cascade,
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  primary key (calendar_id, day)
);
