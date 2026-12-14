-- teela social · 1/3 · base schema the ig-sync function writes to.
-- The brief assumed these already existed; on 2026-12-14 the live project had
-- no `social` schema at all, so this creates them exactly as ig-sync expects
-- (conflict targets: accounts.ig_id, media.id, followers_daily(ig_id, day)).
-- `if not exists` everywhere so it is a no-op if they reappear.
-- Touches nothing outside `social`.

create schema if not exists social;

create table if not exists social.accounts (
  ig_id        text primary key,
  username     text,
  name         text,
  followers    integer,
  media_count  integer,
  updated_at   timestamptz not null default now()
);

create table if not exists social.media (
  id                  text primary key,
  ig_id               text not null references social.accounts(ig_id) on delete cascade,
  caption             text,
  media_type          text,          -- IMAGE | VIDEO | CAROUSEL_ALBUM
  product_type        text,          -- FEED | REELS | STORY
  ts                  timestamptz not null,
  permalink           text,
  likes               integer,
  comments            integer,
  reach               integer,
  views               integer,
  saved               integer,
  shares              integer,
  total_interactions  integer,
  insights_at         timestamptz,
  updated_at          timestamptz not null default now()
);
create index if not exists media_ig_ts_idx on social.media (ig_id, ts desc);

create table if not exists social.followers_daily (
  ig_id      text not null references social.accounts(ig_id) on delete cascade,
  day        date not null,
  followers  integer not null,
  primary key (ig_id, day)
);

create table if not exists social.sync_log (
  id       bigint generated always as identity primary key,
  at       timestamptz not null default now(),
  ok       boolean not null,
  message  text
);
create index if not exists sync_log_at_idx on social.sync_log (at desc);

-- Locked down: RLS on, no policies, no grants to API roles.
-- The app reads/writes over a direct server-side Postgres connection only.
alter table social.accounts        enable row level security;
alter table social.media           enable row level security;
alter table social.followers_daily enable row level security;
alter table social.sync_log        enable row level security;

revoke all on schema social from anon, authenticated;
revoke all on all tables    in schema social from anon, authenticated;
revoke all on all sequences in schema social from anon, authenticated;
alter default privileges in schema social revoke all on tables    from anon, authenticated;
alter default privileges in schema social revoke all on sequences from anon, authenticated;
alter default privileges in schema social revoke all on functions from anon, authenticated;
