-- Makes the server look after itself: switches the app can read, and the daily sales update.

-- Switches the live app reads when it opens, so eBay and payments can be turned on without a new build.
-- Everything in here can be seen by anyone. Never put a secret in this table.
create table public.app_settings (key text primary key, value text not null default '');
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
grant select on public.app_settings to anon, authenticated;
grant all on public.app_settings to service_role;
create policy "anyone can read" on public.app_settings for select to anon, authenticated using (true);
insert into public.app_settings(key, value) values ('ebay_on', 'false'), ('revenuecat_ios_key', ''), ('privacy_url', '');

-- The password the daily update uses. It's made up here at random, and only the server can read it.
create table public.server_keys (name text primary key, value text not null);
alter table public.server_keys enable row level security;
revoke all on public.server_keys from anon, authenticated;
grant all on public.server_keys to service_role;
insert into public.server_keys(name, value) values ('cron', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));

-- Starts the sales update. With only_if_new it does nothing once the shops have been checked.
create function public.run_sales_update(only_if_new boolean default false) returns void language plpgsql security definer set search_path = '' as $$
begin
  if only_if_new and exists (select 1 from public.shops where checked_at is not null) then return; end if;
  perform net.http_post(
    url := 'https://ofxxgipvxhxkiaeufqwv.supabase.co/functions/v1/update-sales',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select value from public.server_keys where name = 'cron')),
    body := '{}'::jsonb, timeout_milliseconds := 120000);
end $$;
revoke execute on function public.run_sales_update(boolean) from public, anon, authenticated;

-- Every day at 05:17 UTC, plus a check every ten minutes that only does something the very first time.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    perform cron.schedule('update-sales', '17 5 * * *', 'select public.run_sales_update()');
    perform cron.schedule('update-sales-first', '*/10 * * * *', 'select public.run_sales_update(true)');
  end if;
end $$;
