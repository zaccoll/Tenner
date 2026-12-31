-- It adds the "eBay checked" leaderboard.
-- Only the server writes here, using prices it got from eBay itself. Nothing typed into the app counts.
-- Rows stay even if someone deletes the flip in the app, so nobody can hide a loss. A refund removes them.
-- Disconnecting eBay, or eBay telling us an account has closed, removes all of that person's rows.
create table public.checked_flips (
  sale_ref text primary key,                    -- one eBay sale can only ever count once, for one person
  user_id uuid not null references public.ebay_links(user_id) on delete cascade,
  sold_on date not null, price numeric(10,2) not null check (price >= 0), fees numeric(10,2) not null default 0,
  buy_ref text unique, cost numeric(10,2),      -- filled in only if it was bought on eBay too
  check ((buy_ref is null) = (cost is null))
);
create index checked_flips_user on public.checked_flips(user_id, sold_on);
create unique index ebay_links_one_each on public.ebay_links(ebay_user);  -- one eBay account, one person
alter table public.checked_flips enable row level security;
revoke all on public.checked_flips from anon, authenticated;
grant all on public.checked_flips to service_role;

-- Same people and privacy rules as leaderboard(), but every number comes from checked_flips.
-- Profit only counts flips where eBay knows both prices.
create function public.checked_board(scope text, sort_by text, this_month boolean) returns table (rank bigint, user_id uuid, name text, me boolean, profit numeric, sold int, takings numeric, step int)
language sql stable security definer set search_path = '' as $$
  with shown as (
    select p.user_id, p.name, p.step, coalesce(sum(c.price - c.fees - c.cost), 0) as profit, count(c.sale_ref)::int as sold, coalesce(sum(c.price), 0) as takings, count(c.cost) as both_sides
    from public.profiles p left join public.checked_flips c on c.user_id = p.user_id and (not this_month or c.sold_on >= date_trunc('month', now())::date)
    where auth.uid() is not null and (p.user_id = auth.uid() or (
      not exists (select 1 from public.blocks k where (k.blocker = auth.uid() and k.blocked = p.user_id) or (k.blocker = p.user_id and k.blocked = auth.uid()))
      and case when scope = 'everyone' then p.everyone and not p.hidden
          else exists (select 1 from public.friends f where f.accepted and f.a = least(auth.uid(), p.user_id) and f.b = greatest(auth.uid(), p.user_id)) end))
    group by p.user_id, p.name, p.step
  ), ranked as (
    select rank() over (order by case sort_by when 'sold' then s.sold::numeric when 'takings' then s.takings else s.profit end desc) as r, s.* from shown s
    where s.user_id = auth.uid() or (s.sold > 0 and (sort_by <> 'profit' or s.both_sides > 0))
  )
  select r, x.user_id, x.name, x.user_id = auth.uid(), x.profit, x.sold, x.takings, x.step from ranked x where r <= 100 or x.user_id = auth.uid() order by r, x.name limit 101
$$;
revoke execute on function public.checked_board(text, text, boolean) from public, anon;
grant execute on function public.checked_board(text, text, boolean) to authenticated;
