-- Run this last, once the functions are live. It refreshes the sales every day at 05:17 UTC.
-- Change the two values in capitals first. CRON_SECRET must match the one you set for the functions.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select vault.create_secret('https://YOUR-PROJECT.supabase.co', 'project_url');
select vault.create_secret('YOUR-CRON-SECRET', 'cron_secret');
select cron.schedule('update-sales', '17 5 * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/update-sales',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 120000);
$$);
