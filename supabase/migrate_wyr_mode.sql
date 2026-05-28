-- One-time migration: add wyr_mode + selected_types to rooms.
-- Safe to run multiple times.
-- Paste this whole file into Supabase SQL editor and click Run.

alter table rooms add column if not exists wyr_mode text not null default 'both';

alter table rooms add column if not exists selected_types jsonb not null
  default '["most_likely","trivia_one_sided","trivia_both_ways","would_you_rather"]'::jsonb;

alter table rooms drop constraint if exists rooms_wyr_mode_check;
alter table rooms add constraint rooms_wyr_mode_check check (wyr_mode in ('agree', 'one_way', 'both'));

-- Force PostgREST to refresh its schema cache so the REST API sees the new columns immediately.
notify pgrst, 'reload schema';

-- Sanity check — should return two rows naming the new columns.
select column_name, data_type, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name = 'rooms'
  and column_name in ('wyr_mode', 'selected_types');
