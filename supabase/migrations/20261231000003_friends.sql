-- It adds names, friends and the leaderboard.
-- Nobody can read or write these tables directly. Everything goes through the functions at the bottom.

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 20),
  code text not null unique,
  everyone boolean not null default false,   -- only on the public board if they choose to be
  hidden boolean not null default false,     -- set by reports, or by you in the dashboard
  pot numeric(10,2) not null default 10, step int not null default 0,
  profit numeric(12,2) not null default 0, sold int not null default 0, takings numeric(12,2) not null default 0,
  month text not null default '', m_profit numeric(12,2) not null default 0, m_sold int not null default 0, m_takings numeric(12,2) not null default 0,
  updated_at timestamptz not null default now()
);
create table public.friends (
  a uuid not null references auth.users(id) on delete cascade, b uuid not null references auth.users(id) on delete cascade,
  asker uuid not null, accepted boolean not null default false, created_at timestamptz not null default now(),
  primary key (a, b), check (a < b)
);
create index friends_b on public.friends(b);
create table public.blocks (blocker uuid references auth.users(id) on delete cascade, blocked uuid references auth.users(id) on delete cascade, primary key (blocker, blocked));
create table public.reports (reporter uuid references auth.users(id) on delete cascade, who uuid references auth.users(id) on delete cascade, reason text not null default '', created_at timestamptz not null default now(), primary key (reporter, who));
-- Names containing any of these are refused. Add more in the dashboard.
create table public.bad_words (word text primary key);
insert into public.bad_words values ('fuck'), ('shit'), ('cunt'), ('wank'), ('bitch'), ('twat'), ('nazi'), ('hitler'), ('rape'), ('porn'), ('admin'), ('tenner'), ('http'), ('www'), ('.com');

alter table public.profiles enable row level security; alter table public.friends enable row level security;
alter table public.blocks enable row level security; alter table public.reports enable row level security; alter table public.bad_words enable row level security;
revoke all on public.profiles, public.friends, public.blocks, public.reports, public.bad_words from anon, authenticated;

create function public.save_profile(my_name text, show_everyone boolean) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); n text := regexp_replace(trim(my_name), '\s+', ' ', 'g'); c text; letters text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  if me is null then raise exception 'not signed in'; end if;
  if char_length(n) not between 2 and 20 or n !~ '^[[:alnum:]][[:alnum:] ._''-]*$' or exists (select 1 from public.bad_words w where regexp_replace(lower(n), '[ _''-]', '', 'g') like '%' || w.word || '%') then raise exception 'bad name'; end if;
  update public.profiles set name = n, everyone = show_everyone where user_id = me returning code into c;
  while c is null loop
    select string_agg(substr(letters, 1 + (get_byte(b, i) % 31), 1), '') into c from (select decode(replace(gen_random_uuid()::text, '-', ''), 'hex') b) x, generate_series(8, 15) i;
    begin insert into public.profiles(user_id, name, code, everyone) values (me, n, c, show_everyone); exception when unique_violation then c := null; end;
  end loop;
  return c;
end $$;

create function public.send_scores(s jsonb) returns void language sql security definer set search_path = '' as $$
  update public.profiles set pot = least((s->>'pot')::numeric, 1000000), step = least(greatest((s->>'step')::int, 0), 7),
    profit = least((s->>'profit')::numeric, 1000000), sold = least(greatest((s->>'sold')::int, 0), 100000), takings = least(greatest((s->>'takings')::numeric, 0), 1000000),
    month = to_char(now(), 'YYYY-MM'),
    m_profit = case when s->>'month' = to_char(now(), 'YYYY-MM') then least((s->>'m_profit')::numeric, 1000000) else 0 end,
    m_sold = case when s->>'month' = to_char(now(), 'YYYY-MM') then least(greatest((s->>'m_sold')::int, 0), 100000) else 0 end,
    m_takings = case when s->>'month' = to_char(now(), 'YYYY-MM') then least(greatest((s->>'m_takings')::numeric, 0), 1000000) else 0 end,
    updated_at = now()
  where user_id = auth.uid()
$$;

create function public.add_friend(friend_code text) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); them uuid; n text; f public.friends;
begin
  if not exists (select 1 from public.profiles where user_id = me) then raise exception 'no profile'; end if;
  select user_id, name into them, n from public.profiles where code = upper(regexp_replace(friend_code, '\s', '', 'g'));
  -- A blocked person gets the same answer as a wrong code, so they can't tell.
  if them is null or exists (select 1 from public.blocks where (blocker = me and blocked = them) or (blocker = them and blocked = me)) then raise exception 'no such code'; end if;
  if them = me then raise exception 'that is you'; end if;
  if (select count(*) from public.friends where asker = me and not accepted) >= 50 or (select count(*) from public.friends where me in (a, b)) >= 500 then raise exception 'too many'; end if;
  insert into public.friends(a, b, asker) values (least(me, them), greatest(me, them), me) on conflict (a, b) do nothing returning * into f;
  if f.a is null then update public.friends set accepted = true where a = least(me, them) and b = greatest(me, them) and asker = them; end if;
  return n;
end $$;
create function public.accept_friend(who uuid) returns void language sql security definer set search_path = '' as
$$ update public.friends set accepted = true where a = least(auth.uid(), who) and b = greatest(auth.uid(), who) and asker = who $$;
create function public.remove_friend(who uuid) returns void language sql security definer set search_path = '' as
$$ delete from public.friends where a = least(auth.uid(), who) and b = greatest(auth.uid(), who) $$;
create function public.block_user(who uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or who = auth.uid() then return; end if;
  insert into public.blocks values (auth.uid(), who) on conflict do nothing;
  perform public.remove_friend(who);
end $$;
create function public.report_user(who uuid, why text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or who = auth.uid() then return; end if;
  insert into public.reports(reporter, who, reason) values (auth.uid(), who, left(why, 200)) on conflict do nothing;
  -- Three different people reporting someone takes them off the public board until you've looked.
  if (select count(*) from public.reports r where r.who = report_user.who) >= 3 then update public.profiles set hidden = true where user_id = report_user.who; end if;
  perform public.block_user(who);
end $$;

create function public.my_friends() returns table (user_id uuid, name text, state text) language sql stable security definer set search_path = '' as $$
  select p.user_id, p.name, case when f.accepted then 'friend' when f.asker = auth.uid() then 'asked' else 'wants' end
  from public.friends f join public.profiles p on p.user_id = case when f.a = auth.uid() then f.b else f.a end
  where auth.uid() in (f.a, f.b) order by f.accepted, p.name
$$;
create function public.my_profile() returns table (name text, code text, everyone boolean, hidden boolean) language sql stable security definer set search_path = '' as
$$ select name, code, everyone, hidden from public.profiles where user_id = auth.uid() $$;

-- scope: 'friends' or 'everyone'. sort_by: 'profit', 'sold' or 'takings'. The top 100, and always your own row.
create function public.leaderboard(scope text, sort_by text, this_month boolean) returns table (rank bigint, user_id uuid, name text, me boolean, profit numeric, sold int, takings numeric, step int)
language sql stable security definer set search_path = '' as $$
  with shown as (
    select p.user_id, p.name, p.step,
      case when not this_month then p.profit when p.month = to_char(now(), 'YYYY-MM') then p.m_profit else 0 end as profit,
      case when not this_month then p.sold when p.month = to_char(now(), 'YYYY-MM') then p.m_sold else 0 end as sold,
      case when not this_month then p.takings when p.month = to_char(now(), 'YYYY-MM') then p.m_takings else 0 end as takings
    from public.profiles p
    where auth.uid() is not null and (p.user_id = auth.uid() or (
      not exists (select 1 from public.blocks k where (k.blocker = auth.uid() and k.blocked = p.user_id) or (k.blocker = p.user_id and k.blocked = auth.uid()))
      and case when scope = 'everyone' then p.everyone and not p.hidden
          else exists (select 1 from public.friends f where f.accepted and f.a = least(auth.uid(), p.user_id) and f.b = greatest(auth.uid(), p.user_id)) end))
  ), ranked as (
    select rank() over (order by case sort_by when 'sold' then s.sold::numeric when 'takings' then s.takings else s.profit end desc) as r, s.* from shown s
    where scope <> 'everyone' or s.sold > 0 or s.user_id = auth.uid()
  )
  select r, x.user_id, x.name, x.user_id = auth.uid(), x.profit, x.sold, x.takings, x.step from ranked x where r <= 100 or x.user_id = auth.uid() order by r, x.name limit 101
$$;

do $$ declare f text; begin
  foreach f in array array['save_profile(text, boolean)', 'send_scores(jsonb)', 'add_friend(text)', 'accept_friend(uuid)', 'remove_friend(uuid)', 'block_user(uuid)', 'report_user(uuid, text)', 'my_friends()', 'my_profile()', 'leaderboard(text, text, boolean)'] loop
    execute format('revoke execute on function public.%s from public, anon', f); execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
