-- Mr. and Mrs. Game schema
-- Run this in the Supabase SQL editor (or via psql) before the app boots.

-- =========================================================================
-- Extensions
-- =========================================================================
create extension if not exists "pgcrypto";

-- =========================================================================
-- Tables
-- =========================================================================
create table if not exists rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  status text not null default 'lobby',             -- lobby | setup | playing | ended
  scoring_mode text not null default 'team',        -- team | competitive
  question_count int not null default 10,
  current_round int not null default 0,             -- 0-indexed position in round_order
  round_order jsonb not null default '[]'::jsonb,   -- ordered game_round ids
  wyr_mode text not null default 'both',            -- agree | one_way | both
  selected_types jsonb not null default '["most_likely","trivia_one_sided","trivia_both_ways","would_you_rather"]'::jsonb,
  created_at timestamptz not null default now()
);

-- Migrations for older deployments — add the new room settings if missing.
alter table rooms add column if not exists wyr_mode text not null default 'both';
alter table rooms add column if not exists selected_types jsonb not null
  default '["most_likely","trivia_one_sided","trivia_both_ways","would_you_rather"]'::jsonb;
alter table rooms drop constraint if exists rooms_wyr_mode_check;
alter table rooms add constraint rooms_wyr_mode_check check (wyr_mode in ('agree', 'one_way', 'both'));

-- Tell PostgREST to refresh its schema cache so the new columns are visible to the API.
notify pgrst, 'reload schema';

create table if not exists players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  player_number int not null check (player_number in (1, 2)),
  client_id text not null,
  display_name text,
  joined_at timestamptz not null default now(),
  unique (room_id, player_number)
);

-- Both global (is_default=true) defaults and per-player saved questions live here.
-- A custom Q added in a single room is stored only via game_rounds, not in this table.
create table if not exists questions (
  id uuid primary key default gen_random_uuid(),
  text text not null,
  type text not null check (type in ('most_likely', 'trivia_one_sided', 'trivia_both_ways', 'would_you_rather')),
  options jsonb not null default '[]'::jsonb,       -- array of strings, empty for most_likely
  is_default boolean not null default false,
  owner_client_id text,                             -- non-null = saved to a specific player's library
  created_at timestamptz not null default now()
);

create index if not exists questions_default_idx on questions(is_default);
create index if not exists questions_owner_idx on questions(owner_client_id);

-- One row per question selected for a given room. Ad-hoc room-only questions
-- store their text/type/options inline here so they don't pollute the library.
create table if not exists game_rounds (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  question_id uuid references questions(id) on delete set null,
  -- Inline copy of the question so editing/deleting a library question never breaks a played round.
  text text not null,
  type text not null check (type in ('most_likely', 'trivia_one_sided', 'trivia_both_ways', 'would_you_rather')),
  options jsonb not null default '[]'::jsonb,
  position int not null,
  subject_player int check (subject_player in (1, 2)),  -- only meaningful for trivia_one_sided
  created_at timestamptz not null default now(),
  unique (room_id, position)
);

create index if not exists game_rounds_room_idx on game_rounds(room_id, position);

create table if not exists answers (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references game_rounds(id) on delete cascade,
  room_id uuid not null references rooms(id) on delete cascade,
  player_number int not null check (player_number in (1, 2)),
  role text not null check (role in ('vote', 'self', 'guess')),
  vote_player_number int check (vote_player_number in (1, 2)),
  option_index int,
  created_at timestamptz not null default now(),
  unique (round_id, player_number, role)
);

create index if not exists answers_room_idx on answers(room_id);
create index if not exists answers_round_idx on answers(round_id);

-- =========================================================================
-- Realtime — idempotent: safe to re-run
-- =========================================================================
do $$
declare
  t text;
begin
  foreach t in array array['rooms', 'players', 'game_rounds', 'answers']
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table %I', t);
    end if;
  end loop;
end $$;

-- =========================================================================
-- RLS (open policies — security model is "if you have the room code, you're in")
-- =========================================================================
alter table rooms enable row level security;
alter table players enable row level security;
alter table questions enable row level security;
alter table game_rounds enable row level security;
alter table answers enable row level security;

drop policy if exists "rooms all" on rooms;
create policy "rooms all" on rooms for all using (true) with check (true);

drop policy if exists "players all" on players;
create policy "players all" on players for all using (true) with check (true);

drop policy if exists "questions all" on questions;
create policy "questions all" on questions for all using (true) with check (true);

drop policy if exists "game_rounds all" on game_rounds;
create policy "game_rounds all" on game_rounds for all using (true) with check (true);

drop policy if exists "answers all" on answers;
create policy "answers all" on answers for all using (true) with check (true);
