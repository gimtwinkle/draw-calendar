-- Shift marks per person: in a shared schedule everyone has their own on the same day.
create table shifts_new (
  calendar_id text not null references calendars (id) on delete cascade,
  day text not null,
  user_id text not null references "user" ("id") on delete cascade,
  kind text not null,
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  primary key (calendar_id, day, user_id)
);
insert into shifts_new (calendar_id, day, user_id, kind, updated_at)
  select calendar_id, day, updated_by, kind, updated_at from shifts;
drop table shifts;
alter table shifts_new rename to shifts;
