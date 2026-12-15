-- teela social · 8 · weekly "as a stranger" review of @teela.in, shown on the overview.
-- Written every monday by the ig-review edge function (one claude call that sees the profile like a first-time visitor:
-- bio, the last 12 posts as images + captions, and how each did).

create table social.weekly_reviews (
  week_start  date primary key,          -- monday of the week reviewed (IST)
  body        jsonb,                     -- {first_impression, would_i_follow, working, not_working, work_on, grid}
  model       text,
  error       text,
  created_at  timestamptz not null default now()
);
alter table social.weekly_reviews enable row level security;
revoke all on social.weekly_reviews from anon, authenticated;

-- monday 09:07 IST = 03:37 UTC
select cron.schedule('ig-review-weekly', '37 3 * * 1', $job$
  select net.http_post(
    url := 'https://rojobzfyoxxdnbwkdchq.supabase.co/functions/v1/ig-review',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || s.decrypted_secret),
    body := '{}'::jsonb, timeout_milliseconds := 150000)
  from vault.decrypted_secrets s where s.name = 'social_ig_sync_key';
$job$);
