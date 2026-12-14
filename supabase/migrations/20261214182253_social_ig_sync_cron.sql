-- teela social · 3/3 · schedule ig-sync every 6 hours via pg_cron + pg_net.
-- The brief assumed job 'ig-sync-every-6h' existed; on 2026-12-14 cron.job was empty.
--
-- ig-sync is deployed with verify_jwt = true, so the call needs a key. It is
-- read from Vault at run time (never stored in this file). Create it once:
--   select vault.create_secret('<service role key>', 'social_ig_sync_key');
-- (Supabase dashboard → Project Settings → API → service_role.)
-- Until that secret exists the job does nothing (no call is made), so it is
-- safe to apply first and add the secret afterwards.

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
      'Authorization', 'Bearer ' || s.decrypted_secret
    ),
    body    := '{}'::jsonb,
    timeout_milliseconds := 150000
  )
  from vault.decrypted_secrets s
  where s.name = 'social_ig_sync_key';
  $job$
);
