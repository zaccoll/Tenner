-- It adds auto-updating sales and the eBay connection.

alter table public.deals add column source text not null default 'manual' check (source in ('manual', 'shop', 'awin')),
  add column checked_at timestamptz, add column ends_at timestamptz;

-- The shops that get checked. Add or remove rows any time in the dashboard. `status` shows what happened last time.
create table public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  url text not null check (url like 'https://%'),
  enabled boolean not null default true,
  status text, checked_at timestamptz
);
create table public.ebay_links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  ebay_user text not null, token text not null,
  created_at timestamptz not null default now()
);
create index ebay_links_user on public.ebay_links(ebay_user);
create table public.ebay_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state text not null, expires_at timestamptz not null
);
-- Only the server can touch these three.
alter table public.shops enable row level security;
alter table public.ebay_links enable row level security;
alter table public.ebay_states enable row level security;
revoke all on public.shops, public.ebay_links, public.ebay_states from anon, authenticated;
grant all on public.shops, public.ebay_links, public.ebay_states, public.deals to service_role;

-- Swaps one source's list in a single step. Links you added by hand are never touched.
create function public.replace_deals(from_source text, rows jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  if from_source not in ('shop', 'awin') then raise exception 'bad source'; end if;
  delete from public.deals where source = from_source;
  insert into public.deals(name, note, url, ad, ends_at, source, checked_at, position)
  select r->>'name', r->>'note', r->>'url', (r->>'ad')::boolean, (r->>'ends_at')::timestamptz, from_source, now(), case from_source when 'awin' then 100 else 1000 end + n
  from jsonb_array_elements(rows) with ordinality x(r, n);
end $$;
revoke execute on function public.replace_deals(text, jsonb) from public, anon, authenticated;
grant execute on function public.replace_deals(text, jsonb) to service_role;

insert into public.shops(name, url) values
  ('Selfridges', 'https://www.selfridges.com/GB/en/'), ('MR PORTER', 'https://www.mrporter.com/mens/sale'), ('END.', 'https://www.endclothing.com/gb'),
  ('Harvey Nichols', 'https://www.harveynichols.com/sale'), ('Harrods', 'https://www.harrods.com/en-gb'), ('Flannels', 'https://www.flannels.com'),
  ('Liberty', 'https://www.libertylondon.com'), ('Farfetch', 'https://www.farfetch.com/uk/'), ('NET-A-PORTER', 'https://www.net-a-porter.com/en-gb/'),
  ('House of Fraser', 'https://www.houseoffraser.co.uk'), ('John Lewis', 'https://www.johnlewis.com'), ('TK Maxx', 'https://www.tkmaxx.com/uk/en/'),
  ('Size?', 'https://www.size.co.uk'), ('Footpatrol', 'https://www.footpatrol.com'), ('JD Sports', 'https://www.jdsports.co.uk'),
  ('Foot Locker', 'https://www.footlocker.co.uk'), ('schuh', 'https://www.schuh.co.uk'), ('OFFICE', 'https://www.office.co.uk'), ('Offspring', 'https://www.offspring.co.uk'),
  ('Nike', 'https://www.nike.com/gb/'), ('adidas', 'https://www.adidas.co.uk'), ('New Balance', 'https://www.newbalance.co.uk'), ('Sports Direct', 'https://www.sportsdirect.com'),
  ('ASOS', 'https://www.asos.com'), ('Urban Outfitters', 'https://www.urbanoutfitters.com/en-gb/'), ('Ralph Lauren', 'https://www.ralphlauren.co.uk'),
  ('The North Face', 'https://www.thenorthface.co.uk'), ('Superdry', 'https://www.superdry.com'), ('Next', 'https://www.next.co.uk'), ('Uniqlo', 'https://www.uniqlo.com/uk/en/'),
  ('Argos', 'https://www.argos.co.uk'), ('Currys', 'https://www.currys.co.uk'), ('LEGO', 'https://www.lego.com/en-gb'), ('Smyths Toys', 'https://www.smythstoys.com/uk/en-gb/');
