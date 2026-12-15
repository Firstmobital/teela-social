-- teela social · 5 · daily trends: niche hashtags, watched accounts, AI summary.
-- Filled every morning by the ig-trends edge function (scheduled in migration 6).
-- All in `social`; nothing outside it.

-- hashtags: group them by niche and remember instagram's hashtag id (search is rate limited: 30 / 7 days)
alter table social.tracked_tags
  add column category text not null default 'hospitality'
    check (category in ('hospitality','resort','hotel','restaurant','cafe','local')),
  add column ig_hashtag_id text,
  add column last_error text;

-- top posts per hashtag, one snapshot per day
create table social.hashtag_media (
  tag_id      uuid not null references social.tracked_tags(id) on delete cascade,
  day         date not null,
  media_id    text not null,
  caption     text,
  media_type  text,
  ts          timestamptz,
  permalink   text,
  likes       integer,
  comments    integer,
  primary key (tag_id, day, media_id)
);
create index hashtag_media_day_idx on social.hashtag_media (day desc);

-- accounts to watch (business / creator accounts only: that's what instagram allows)
create table social.watch_accounts (
  username        text primary key check (username = lower(username) and username ~ '^[a-z0-9._]{1,30}$'),
  category        text not null default 'hospitality'
                  check (category in ('hospitality','resort','hotel','restaurant','cafe','local')),
  followers       integer,
  last_error      text,
  last_fetched_at timestamptz,
  created_at      timestamptz not null default now()
);

create table social.niche_media (
  id          text primary key,
  username    text not null references social.watch_accounts(username) on delete cascade,
  caption     text,
  media_type  text,
  ts          timestamptz,
  permalink   text,
  likes       integer,
  comments    integer,
  fetched_at  timestamptz not null default now()
);
create index niche_media_ts_idx on social.niche_media (ts desc);

-- the morning AI read: what's working, what isn't
create table social.daily_insights (
  day         date primary key,
  body        jsonb,          -- {working:[], not_working:[], niche:[], hashtags:[], try_next:[]}
  model       text,
  error       text,
  created_at  timestamptz not null default now()
);

alter table social.hashtag_media  enable row level security;
alter table social.watch_accounts enable row level security;
alter table social.niche_media    enable row level security;
alter table social.daily_insights enable row level security;
revoke all on all tables in schema social from anon, authenticated;
