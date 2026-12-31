-- The first tables. Supabase runs these files in order by itself once it's linked to the GitHub repo.
-- Also turn on Authentication > Sign In / Providers > Anonymous sign-ins.

create table public.races (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null check (char_length(name) between 1 and 30),
  created_at timestamptz not null default now()
);
-- One race per person keeps the app simple.
create table public.racers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  race_id uuid not null references public.races(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 20),
  pot numeric(10,2) not null default 10 check (pot between -100000 and 1000000),
  step int not null default 0 check (step between 0 and 7),
  sold int not null default 0 check (sold between 0 and 100000),
  updated_at timestamptz not null default now()
);
create index racers_race on public.racers(race_id);

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  name text not null, note text not null default '',
  url text not null check (url like 'https://%'),
  ad boolean not null default false,
  position int not null default 0
);
create table public.picks (
  id uuid primary key default gen_random_uuid(),
  name text not null, note text not null default '',
  pay numeric(10,2) not null default 0, sell numeric(10,2) not null default 0,
  created_at timestamptz not null default now()
);

create function public.my_race() returns uuid language sql stable security definer set search_path = '' as
$$ select race_id from public.racers where user_id = (select auth.uid()) $$;

alter table public.races enable row level security;
alter table public.racers enable row level security;
alter table public.deals enable row level security;
alter table public.picks enable row level security;
create policy "see your own race" on public.races for select to authenticated using (id = (select public.my_race()));
create policy "see people in your race" on public.racers for select to authenticated using (race_id = (select public.my_race()));
create policy "anyone reads deals" on public.deals for select to anon, authenticated using (true);
create policy "anyone reads picks" on public.picks for select to anon, authenticated using (true);
-- Nobody can write to a table directly. Racing goes through the functions below. You edit deals and picks in the dashboard.
revoke all on public.races, public.racers, public.deals, public.picks from anon, authenticated;
grant select on public.races, public.racers to authenticated;
grant select on public.deals, public.picks to anon, authenticated;

create function public.start_race(race_name text, my_name text) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); c text; r uuid; letters text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  if me is null then raise exception 'not signed in'; end if;
  if exists (select 1 from public.racers where user_id = me) then raise exception 'already racing'; end if;
  loop
    select string_agg(substr(letters, 1 + (get_byte(b, i) % 31), 1), '') into c from (select decode(replace(gen_random_uuid()::text, '-', ''), 'hex') b) x, generate_series(8, 15) i;
    insert into public.races(code, name) values (c, trim(race_name)) on conflict (code) do nothing returning id into r;
    exit when r is not null;
  end loop;
  insert into public.racers(user_id, race_id, name) values (me, r, trim(my_name));
  return c;
end $$;

create function public.join_race(join_code text, my_name text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); r uuid;
begin
  if me is null then raise exception 'not signed in'; end if;
  if exists (select 1 from public.racers where user_id = me) then raise exception 'already racing'; end if;
  select id into r from public.races where code = upper(regexp_replace(join_code, '\s', '', 'g')) for update;
  if r is null then raise exception 'no such race'; end if;
  if (select count(*) from public.racers where race_id = r) >= 30 then raise exception 'race is full'; end if;
  insert into public.racers(user_id, race_id, name) values (me, r, trim(my_name));
end $$;

create function public.send_score(new_pot numeric, new_step int, new_sold int) returns void language sql security definer set search_path = '' as
$$ update public.racers set pot = new_pot, step = new_step, sold = new_sold, updated_at = now() where user_id = auth.uid() $$;

create function public.leave_race() returns void language plpgsql security definer set search_path = '' as $$
declare r uuid;
begin
  delete from public.racers where user_id = auth.uid() returning race_id into r;
  delete from public.races where id = r and not exists (select 1 from public.racers where race_id = r);
end $$;

create function public.delete_me() returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.leave_race();
  delete from auth.users where id = auth.uid();
end $$;

revoke execute on function public.my_race(), public.start_race(text, text), public.join_race(text, text), public.send_score(numeric, int, int), public.leave_race(), public.delete_me() from public, anon;
grant execute on function public.my_race(), public.start_race(text, text), public.join_race(text, text), public.send_score(numeric, int, int), public.leave_race(), public.delete_me() to authenticated;
