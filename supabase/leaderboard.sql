-- twelvetens: the public leaderboard.
-- Run schema.sql first. Then: Supabase → SQL Editor → New query → paste all of this → Run.
-- Safe to run again. It never changes the sessions or attempts tables or anything in them.

do $$
begin
  if to_regclass('public.sessions') is null or to_regclass('public.attempts') is null then
    raise exception 'Run schema.sql first, then run this again.';
  end if;
end $$;

-- ---------- Tables ----------
-- People who joined. A hidden player who leaves keeps a row without a name, so rejoining doesn't unhide them.
create table if not exists public.players (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  username    text check (username ~ '^[A-Za-z0-9_]{3,16}$'),
  hidden      boolean not null default false,
  created_at  timestamptz not null default now(),
  -- When this player's rounds were last checked. Empty means check all of them.
  checked_at  timestamptz
);
create unique index if not exists players_username on public.players (lower(username));

-- Rounds that passed the check in post_rounds. These are copies, so editing a synced round later changes nothing here.
create table if not exists public.leaderboard_rounds (
  session_id  uuid primary key references public.sessions (id) on delete cascade,
  user_id     uuid not null references public.players (user_id) on delete cascade,
  device      text not null check (device in ('desktop', 'mobile')),
  score       integer not null,
  played_at   timestamptz not null
);
-- For "all time": each player's best round is the first entry.
create index if not exists leaderboard_rounds_best on public.leaderboard_rounds (user_id, device, score desc, played_at);
-- For "this week": only recent rounds are read.
create index if not exists leaderboard_rounds_recent on public.leaderboard_rounds (device, played_at) include (user_id, score);

-- Nobody reads or writes these tables directly. The functions below are the only way in.
alter table public.players enable row level security;
alter table public.leaderboard_rounds enable row level security;
revoke all on public.players from public, anon, authenticated;
revoke all on public.leaderboard_rounds from public, anon, authenticated;

-- ---------- Usernames nobody should have to read ----------
-- The words the filter looks for. Look for what you want to change under Table Editor → name_words.
--   anywhere  blocked wherever it appears, also inside a longer word
--   whole     blocked only as a word of its own ("ass" but not "class"), with or without an s
--   allow     harmless words that contain a blocked one ("cocktail")
-- Running this file again adds missing words but keeps your changes: to stop blocking a word, set it to allow
-- instead of deleting it.
create table if not exists public.name_words (
  word  text primary key check (word ~ '^[a-z0-9_]{2,}$'),
  rule  text not null check (rule in ('anywhere', 'whole', 'allow'))
);
alter table public.name_words enable row level security;
revoke all on public.name_words from public, anon, authenticated;

insert into public.name_words (word, rule)
select unnest(string_to_array(l.words, ' ')), l.rule
from (values
  -- Slurs and hate
  ('anywhere', 'nigger nigga niggr faggot wetback towelhead raghead tranny shemale retard hitler neonazi siegheil whitepower 1488 beaner'),
  ('whole', 'nig niga fag faggy chink spic spick kike gook coon paki jap negro nazi heil kkk lesbo homo spastic spaz'),
  -- Violence and self-harm
  ('anywhere', 'rapist killyourself killurself pedophil paedophil molest incest'),
  ('whole', 'rape raped raper raping kys suicide pedo paedo'),
  -- Sexual
  ('anywhere', 'porn penis vagina pussy dildo blowjob handjob rimjob boobs boobies titties orgasm masturbat clitoris ballsack nutsack testicl scrotum deepthroat creampie gangbang bukkake fellatio cunnilingus buttplug hentai jizz cumshot cumslut cumlord cumdump cumbucket cameltoe upskirt dick cock slut whore prostitut jerkoff jackoff'),
  ('whole', 'sex sexy sexual anal anus tit titty boob cum clit semen sperm milf orgy horny erection boner nude naked bdsm fetish vulva labia thot hoe pr0n'),
  -- Swearing
  ('anywhere', 'fuck phuck fvck motherf shit bitch biatch cunt cvnt twat asshole arsehole asswipe dumbass fatass jackass badass bastard wank bollock butthole douche'),
  ('whole', 'fuk fuc fck fuq fukin sht shyt ass azz arse btch piss pissed prick stfu mofo'),
  -- Other languages
  ('anywhere', 'pendejo mierda maricon chingar hijodeputa putain scheisse arschloch hurensohn fotze vaffanculo stronzo kurwa blyat pizda chutiya bhenchod behenchod madarchod'),
  ('whole', 'puta puto cabron verga culo merde cazzo cyka'),
  -- Harmless words that contain one of the above
  ('allow', 'cocktail cockpit cockroach cockatoo cockatiel cockatric cockney cockle cockerel cockade cockcrow cockspur cockup peacock hancock hitchcock babcock woodcock adcock alcock shuttlecock stopcock gamecock weathercock poppycock ballcock spatchcock acock lecock glasscock haycock cockburn cockrell cockayne cockapoo cockamam cockateel'),
  ('allow', 'dickens dickson dickinson dickey dickerson dickie dickman dickin dicker dickory benedick riddick reddick braddick maverdick mobydick dick_van_dyke'),
  ('allow', 'scunthorpe therapist saltwater sweetwater twater swank swanky pussycat pussywillow pussyfoot retardant shitake shiitake shittim shittah shitzu mishit lipshitz openis homo_sapiens medick poorn whittler'),
  -- Two words or names in a row, like SmashIt, OrbitChaser and MattWatts
  ('allow', 'pushit rushit mashit cashit dashit wishit twatch twatson mattwat scottwat brettwat princess sincest orbitch rabbitch sluth'),
  -- Names from India, Japan and Thailand
  ('allow', 'ashita ishita ushita oshita rshita kshita akshit ikshit kshiti arshit nishit shital shitole yoshit toshit hoshit siriporn somporn supaporn wanporn pornchai pornthip pornpimol')
) as l (rule, words)
on conflict (word) do nothing;

-- Whether a username contains one of them, also when it is disguised: f_u_c_k, fuuuck, sh1t, BigDick.
create or replace function public.username_blocked(p_username text) returns boolean
language sql stable
set search_path = ''
as $$
  with spaced as (
    -- A capital starts a new word, so BigDick is read as big_dick.
    select f.name from (values
      (lower(p_username)),
      (lower(regexp_replace(p_username, '([a-z0-9])([A-Z])', '\1_\2', 'g')))
    ) f (name)
  ),
  forms as (
    select name from spaced
    union
    -- Digits read as the letters they look like. A 1 can be an i or an l. Plain numbers stay: 455 isn't a word.
    select (
      select string_agg(case when t.part ~ '[a-z]' then translate(t.part, '01345789', m.letters) else t.part end, '_' order by t.place)
      from regexp_split_to_table(s.name, '_') with ordinality t (part, place)
    )
    from spaced s, (values ('oieastbg'), ('oleastbg')) m (letters)
  ),
  allowed as (
    select string_agg(w.word, '|') as words from public.name_words w where w.rule = 'allow'
  ),
  cleaned as (
    select regexp_replace(f.name, coalesce(a.words, '^$'), '.', 'g') as name from forms f, allowed a
  )
  select exists (
    select 1 from cleaned c, public.name_words w
    where
      -- Every letter may be repeated.
      (w.rule = 'anywhere' and c.name ~ regexp_replace(w.word, '(.)', '\1\1*', 'g'))
      -- Spread out with underscores: only from the start of a word to the end of one, so push_it is fine.
      or (w.rule <> 'allow' and c.name ~ ('(^|[_0-9])' || regexp_replace(w.word, '(.)', '\1[\1_]*', 'g') || '[s_]*($|[_0-9])'))
  );
$$;

-- ---------- Count the caller's new rounds ----------
-- Anyone signed in can write whatever they like into their own sessions and attempts, so a round only counts if
-- its problems add up to its score. The limits are loose on purpose: an honest round must always pass.
create or replace function public.post_rounds() returns integer
language plpgsql security definer
set search_path = ''
set plan_cache_mode = force_custom_plan
as $$
declare
  me     uuid := (select auth.uid());
  since  timestamptz;
  added  integer;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;

  -- The lock makes a second device wait its turn.
  select coalesce(p.checked_at, '-infinity') into since
    from public.players p
    where p.user_id = me and p.username is not null
    for update;
  if not found then
    return 0;
  end if;
  -- Look back a little further, for uploads that were still being saved during the last check.
  since := since - interval '10 minutes';

  with due as materialized (
    select s.id, s.device, s.score, s.problem_count, s.started_at, s.ended_at
    from public.sessions s
    where s.user_id = me
      and s.mode = 'classic'
      and not s.aborted
      and s.duration_sec = 120
      and s.score between 0 and 300 -- 300 is one answer every 0.4 seconds for two minutes
      and s.settings = '{"ops": {"add": true, "sub": true, "mul": true, "div": true},
                         "addA": {"min": 2, "max": 100}, "addB": {"min": 2, "max": 100},
                         "mulA": {"min": 2, "max": 12}, "mulB": {"min": 2, "max": 100},
                         "durationSec": 120}'::jsonb
      -- Not in the future. A day of slack, because some computers have the wrong time.
      and s.started_at >= '2020-01-01Z'
      and greatest(s.started_at, s.ended_at) <= now() + interval '1 day'
      and not exists (select 1 from public.leaderboard_rounds r where r.session_id = s.id)
      -- Only rounds where something is new since the last check. Problems can arrive long after their round,
      -- and a round dated too far ahead gets another look once its time comes.
      and (
        s.inserted_at > since
        or greatest(s.started_at, s.ended_at) > since + interval '1 day'
        or s.id in (select t.session_id from public.attempts t where t.user_id = me and t.inserted_at > since)
      )
  )
  insert into public.leaderboard_rounds (session_id, user_id, device, score, played_at)
  select s.id, me, s.device, s.score, least(s.started_at, now())
  from due s
  cross join lateral (
    select
      count(*) as shown,
      count(distinct t.seq) as places,
      min(t.seq) as first_place,
      max(t.seq) as last_place,
      -- Problems Classic can really ask, stored under the same mode and device as the round.
      count(*) filter (where
        t.mode = 'classic' and t.device = s.device and not t.is_review and t.elapsed_ms >= 0
        and t.b between 2 and 100
        and case t.op
          when 'add' then t.a between 2 and 100 and t.answer = t.a::bigint + t.b
            and ((t.left_operand = t.a and t.right_operand = t.b) or (t.left_operand = t.b and t.right_operand = t.a))
          when 'sub' then t.a between 2 and 100 and t.answer = t.b
            and t.left_operand = t.a::bigint + t.b and t.right_operand = t.a
          when 'mul' then t.a between 2 and 12 and t.answer = t.a::bigint * t.b
            and ((t.left_operand = t.a and t.right_operand = t.b) or (t.left_operand = t.b and t.right_operand = t.a))
          when 'div' then t.a between 2 and 12 and t.answer = t.b
            and t.left_operand = t.a::bigint * t.b and t.right_operand = t.a
        end
      ) as real_problems,
      -- Solved ones: timed from shown to answered, with at least one key per digit of the answer.
      count(*) filter (where
        t.finished and t.time_to_correct_ms = t.elapsed_ms
        and t.time_to_first_key_ms between 0 and t.elapsed_ms
        and t.keystrokes >= length(t.answer::text)
      ) as solved,
      -- Time always runs out on one last, unsolved problem.
      count(*) filter (where not t.finished and t.time_to_correct_ms is null and t.seq = s.score) as unsolved,
      -- Faster than anyone can read a problem. A bounced or held key can do it by luck, so some are fine.
      count(*) filter (where t.finished and t.elapsed_ms < 100) as instant,
      sum(t.elapsed_ms) as total_ms,
      count(distinct (t.op, t.left_operand, t.right_operand)) as different,
      greatest(
        count(*) filter (where t.op = 'add'), count(*) filter (where t.op = 'sub'),
        count(*) filter (where t.op = 'mul'), count(*) filter (where t.op = 'div')
      ) as most_of_one_op
    from public.attempts t
    where t.user_id = me and t.session_id = s.id
  ) p
  where s.ended_at >= s.started_at - interval '1 day' -- a clock may be corrected during a round
    and s.problem_count = p.shown
    and p.shown = s.score + 1
    and p.places = p.shown and p.first_place = 0 and p.last_place = s.score
    and p.real_problems = p.shown
    and p.solved = s.score
    and p.unsolved = 1
    and p.instant <= 5 + s.score / 10
    -- The problems fill the two minutes. A sleeping laptop or hidden tab doesn't change this: the app stops the
    -- last problem at 120 seconds.
    and p.total_ms between 110000 and 121000
    -- Random problems don't repeat this much or stick to one operation. Too few problems to tell below 60.
    and (s.score < 60 or (p.different * 2 >= p.shown and p.most_of_one_op * 10 <= p.shown * 7))
  on conflict (session_id) do nothing;
  get diagnostics added = row_count;

  update public.players p set checked_at = now() where p.user_id = me;
  return added;
end $$;

-- ---------- Join, or change username ----------
create or replace function public.join_leaderboard(p_username text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  me     uuid := (select auth.uid());
  plain  text := replace(lower(p_username), '_', '');
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  if p_username is null or p_username !~ '^[A-Za-z0-9_]{3,16}$' then
    raise exception 'username_invalid';
  end if;
  -- Names that would pass for the people who run the site, also with underscores added.
  if plain like '%twelvetens%' or plain in (
    'admin', 'administrator', 'moderator', 'mod', 'support', 'official', 'staff', 'owner', 'system', 'root',
    'help', 'security', 'zetamac', 'anonymous', 'deleted', 'null', 'undefined'
  ) then
    raise exception 'username_reserved';
  end if;
  -- The same message on purpose: it doesn't say which word was found.
  if public.username_blocked(p_username) then
    raise exception 'username_reserved';
  end if;

  -- One join at a time per person, so a double click can't collide with itself.
  perform pg_advisory_xact_lock(hashtextextended('join_leaderboard:' || me::text, 0));
  begin
    insert into public.players as p (user_id, username) values (me, p_username)
      on conflict (user_id) do update set username = excluded.username;
  exception when unique_violation then
    -- The unique index decides, even when two people ask for the same name at the same moment.
    raise exception 'username_taken';
  end;

  perform public.post_rounds();
end $$;

-- ---------- Leave ----------
create or replace function public.leave_leaderboard() returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  me          uuid := (select auth.uid());
  was_hidden  boolean;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  select p.hidden into was_hidden from public.players p where p.user_id = me for update;
  if was_hidden then
    delete from public.leaderboard_rounds r where r.user_id = me;
    update public.players p set username = null, checked_at = null where p.user_id = me;
  else
    delete from public.players p where p.user_id = me; -- their leaderboard rounds go with it
  end if;
end $$;

-- ---------- The caller's own entry ----------
create or replace function public.my_player() returns table (username text, hidden boolean)
language sql stable security definer
set search_path = ''
as $$
  select p.username, p.hidden
  from public.players p
  where p.user_id = (select auth.uid()) and p.username is not null;
$$;

-- ---------- The list ----------
-- Hidden players are in nobody's list, including their own; my_player tells them they are hidden.
create or replace function public.leaderboard(p_device text, p_range text)
returns table (rank integer, username text, score integer, played_at timestamptz, is_me boolean)
language sql stable security definer
set search_path = ''
as $$
  with shown as (
    select p.user_id, p.username from public.players p where not p.hidden and p.username is not null
  ),
  best as (
    select w.user_id, w.username, b.score, b.played_at
    from shown w
    cross join lateral (
      select r.score, r.played_at
      from public.leaderboard_rounds r
      where r.user_id = w.user_id and r.device = p_device
      order by r.score desc, r.played_at
      limit 1
    ) b
    where p_range = 'all'
    union all
    select w.user_id, w.username, b.score, b.played_at
    from shown w
    join (
      select distinct on (r.user_id) r.user_id, r.score, r.played_at
      from public.leaderboard_rounds r
      where r.device = p_device and r.played_at > now() - interval '7 days'
      order by r.user_id, r.score desc, r.played_at
    ) b on b.user_id = w.user_id
    where p_range = 'week'
  ),
  ranked as (
    select
      rank() over (order by b.score desc)::integer as rank,
      row_number() over (order by b.score desc, b.played_at, b.username) as place,
      b.username, b.score, b.played_at,
      b.user_id is not distinct from (select auth.uid()) as is_me
    from best b
  )
  select k.rank, k.username, k.score, k.played_at, k.is_me
  from ranked k
  where k.place <= 100 or k.is_me
  order by k.place;
$$;

-- ---------- Who may call what ----------
-- Supabase lets everyone call new functions, so take that away before giving out what is needed.
revoke all on function public.username_blocked(text) from public, anon, authenticated;
revoke all on function public.leaderboard(text, text) from public, anon, authenticated;
revoke all on function public.my_player() from public, anon, authenticated;
revoke all on function public.join_leaderboard(text) from public, anon, authenticated;
revoke all on function public.leave_leaderboard() from public, anon, authenticated;
revoke all on function public.post_rounds() from public, anon, authenticated;
grant execute on function public.leaderboard(text, text) to anon, authenticated;
grant execute on function public.my_player() to authenticated;
grant execute on function public.join_leaderboard(text) to authenticated;
grant execute on function public.leave_leaderboard() to authenticated;
grant execute on function public.post_rounds() to authenticated;

-- If this file changed since the last run, look at everyone's uncounted rounds again.
update public.players set checked_at = null where checked_at is not null;

-- Names chosen before a word was on the list get a neutral one. The players keep their rounds and can pick another.
update public.players set username = 'player_' || floor(random() * 90000000 + 10000000)::int
where username is not null and public.username_blocked(username);

-- Tell the API about the new functions right away.
notify pgrst, 'reload schema';

-- ---------- For the owner ----------
-- To use one of these, copy it into a new query without the dashes and put in the right username.
--
-- Hide a player (they see that they are hidden, and leaving or renaming doesn't undo it):
--   update public.players set hidden = true where lower(username) = lower('their_name');
--
-- Show them again:
--   update public.players set hidden = false where lower(username) = lower('their_name');
--
-- Remove a rude name. The player keeps their rounds under a neutral name, and can pick another one:
--   update public.players set username = 'player_' || floor(random() * 900000 + 100000)::int
--   where lower(username) = lower('their_name');
--
-- If they just pick a rude name again, hide them.
--
-- Block another word (or allow one, with 'allow'). Then run this whole file again, to rename anyone who has it:
--   insert into public.name_words (word, rule) values ('the_word', 'anywhere')
--   on conflict (word) do update set rule = excluded.rule;
--
-- See whether a name would be blocked:
--   select public.username_blocked('some_name');
