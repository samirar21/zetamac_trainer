-- Zetamac Trainer — Supabase schema.
-- Run once in Supabase → SQL Editor → New query → paste → Run. Safe to re-run.

-- ---------- sessions ----------
create table if not exists public.sessions (
  id             uuid primary key,
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  mode           text not null check (mode in ('classic', 'custom', 'drill', 'focus')),
  device         text not null check (device in ('desktop', 'mobile')),
  started_at     timestamptz not null,
  ended_at       timestamptz not null,
  duration_sec   integer not null,
  settings       jsonb not null,
  score          integer not null,
  problem_count  integer not null,
  aborted        boolean not null default false,
  label          text,
  inserted_at    timestamptz not null default now()
);

create index if not exists sessions_user_inserted on public.sessions (user_id, inserted_at, id);
create index if not exists sessions_user_started on public.sessions (user_id, started_at);

-- ---------- attempts (one row per problem shown) ----------
create table if not exists public.attempts (
  id                    uuid primary key,
  user_id               uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id            uuid not null,
  seq                   integer not null,
  mode                  text not null check (mode in ('classic', 'custom', 'drill', 'focus')),
  device                text not null check (device in ('desktop', 'mobile')),
  ts                    timestamptz not null,
  op                    text not null check (op in ('add', 'sub', 'mul', 'div')),
  a                     integer not null,
  b                     integer not null,
  left_operand          integer not null,
  right_operand         integer not null,
  answer                integer not null,
  time_to_first_key_ms  integer,
  time_to_correct_ms    integer,
  elapsed_ms            integer not null,
  keystrokes            integer not null,
  backspaces            integer not null,
  wrong_prefix_events   integer not null,
  finished              boolean not null,
  is_review             boolean not null default false,
  inserted_at           timestamptz not null default now()
);

create index if not exists attempts_user_inserted on public.attempts (user_id, inserted_at, id);
create index if not exists attempts_user_session on public.attempts (user_id, session_id);

-- ---------- Row-level security: each user sees and writes only their own rows ----------
alter table public.sessions enable row level security;
alter table public.attempts enable row level security;

drop policy if exists "own sessions select" on public.sessions;
drop policy if exists "own sessions insert" on public.sessions;
drop policy if exists "own sessions update" on public.sessions;
drop policy if exists "own sessions delete" on public.sessions;
create policy "own sessions select" on public.sessions for select to authenticated using ((select auth.uid()) = user_id);
create policy "own sessions insert" on public.sessions for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own sessions update" on public.sessions for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own sessions delete" on public.sessions for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "own attempts select" on public.attempts;
drop policy if exists "own attempts insert" on public.attempts;
drop policy if exists "own attempts update" on public.attempts;
drop policy if exists "own attempts delete" on public.attempts;
create policy "own attempts select" on public.attempts for select to authenticated using ((select auth.uid()) = user_id);
create policy "own attempts insert" on public.attempts for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own attempts update" on public.attempts for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own attempts delete" on public.attempts for delete to authenticated using ((select auth.uid()) = user_id);

-- Anonymous (signed-out) requests get nothing.
revoke all on public.sessions from anon;
revoke all on public.attempts from anon;
grant select, insert, update, delete on public.sessions to authenticated;
grant select, insert, update, delete on public.attempts to authenticated;
