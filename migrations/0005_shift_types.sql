-- The shift marks people set up for a schedule (names and colors), as a JSON list. Null: the usual three.
alter table calendars add column shift_types text;
