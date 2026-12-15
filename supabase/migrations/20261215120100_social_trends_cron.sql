-- teela social · 6 · run ig-trends every morning at 07:37 IST (02:07 UTC).
-- Same pattern as ig-sync: key read from Vault at run time; does nothing if the key is missing.
select cron.unschedule('ig-trends-daily') where exists (select 1 from cron.job where jobname = 'ig-trends-daily');
select cron.schedule(
  'ig-trends-daily',
  '7 2 * * *',
  $job$
  select net.http_post(
    url     := 'https://rojobzfyoxxdnbwkdchq.supabase.co/functions/v1/ig-trends',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || s.decrypted_secret),
    body    := '{}'::jsonb,
    timeout_milliseconds := 150000
  )
  from vault.decrypted_secrets s
  where s.name = 'social_ig_sync_key';
  $job$
);
