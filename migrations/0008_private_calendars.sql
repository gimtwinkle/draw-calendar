-- Everyone has a calendar only they can see ('private') and one to write in together
-- ('shared'). Every calendar made before this could be shared, so it stays 'shared'.
alter table calendars add column kind text not null default 'shared' check (kind in ('private', 'shared'));
