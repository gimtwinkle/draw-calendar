-- Devices that get a notification when someone else adds to a shared schedule (Web Push).
-- One row per browser or installed app; it belongs to whoever is signed in there.
create table push_subs (
  endpoint text primary key,
  user_id text not null references "user" ("id") on delete cascade,
  p256dh text not null,
  auth text not null,
  lang text not null default 'ko',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index push_subs_user on push_subs (user_id);
