-- teela social · 9 · meta ads: what's running, what it costs, how it performs, and claude's read on it.
-- Filled at 08:00 and 18:00 IST by the ig-ads edge function (needs a token with ads_read on the ad account).

create table social.ad_reads (
  taken_at    timestamptz primary key default now(),
  account_id  text not null,                 -- e.g. act_1481338936630875
  data        jsonb,                         -- {account, campaigns, ads, daily} for today / 7d / 30d, as fetched
  analysis    jsonb,                         -- {summary, working, wasting, fix_now, budget}
  model       text,
  error       text
);
alter table social.ad_reads enable row level security;
revoke all on social.ad_reads from anon, authenticated;

-- 08:00 and 18:00 IST = 02:30 and 12:30 UTC
select cron.schedule('ig-ads-twice-daily', '30 2,12 * * *', $job$
  select net.http_post(
    url := 'https://rojobzfyoxxdnbwkdchq.supabase.co/functions/v1/ig-ads',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || s.decrypted_secret),
    body := '{}'::jsonb, timeout_milliseconds := 150000)
  from vault.decrypted_secrets s where s.name = 'social_ig_sync_key';
$job$);
