-- teela social · 3/3 · schedule ig-sync every 6 hours via pg_cron + pg_net.
-- The brief assumed job 'ig-sync-every-6h' existed; on 2026-12-14 cron.job was empty.
--
-- ig-sync is deployed with verify_jwt = true, so the call needs a key. It is
-- read from Vault at run time (never stored in this file). Before applying, create it once:
--   select vault.create_secret('<service role key>', 'social_ig_sync_key');
-- (Supabase dashboard → Project Settings → API → service_role.)

select cron.unschedule('ig-sync-every-6h')
where exists (select 1 from cron.job where jobname = 'ig-sync-every-6h');

select cron.schedule(
  'ig-sync-every-6h',
  '7 */6 * * *',
  $job$
  select net.http_post(
    url     := 'https://rojobzfyoxxdnbwkdchq.supabase.co/functions/v1/ig-sync',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'social_ig_sync_key')
    ),
    body    := '{}'::jsonb,
    timeout_milliseconds := 150000
  );
  $job$
);
