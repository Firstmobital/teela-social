-- teela social · 2/3 · app tables: channels, members, planner, settings, AI log.
-- All in `social`. Touches nothing outside it (only *references* auth.users).

-- channels: one row per brand surface, mapped to an IG username when it has one
create table social.channels (
  id           text primary key,                 -- 'teela' | 'behind' | 'rait' | 'linkedin' | …
  label        text not null,
  ig_username  text unique,                      -- null = manual-only channel
  color        text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  sort         smallint not null default 0
);
insert into social.channels (id, label, ig_username, color, sort) values
  ('teela',    'teela',         'teela.in',     '#e47a45', 1),
  ('behind',   'behind teela',  'behindteela',  '#7f95c9', 2),
  ('rait',     'rait',          'raitatteela',  '#c9a046', 3),
  ('linkedin', 'linkedin',      null,           '#5f9e8a', 4);

-- members: the allow-list. user_id is filled on first sign-in (matched by email).
create table social.members (
  email       text primary key check (email = lower(email)),
  user_id     uuid unique references auth.users(id) on delete set null,
  role        text not null check (role in ('owner','editor','viewer')),
  invited_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

-- planner
create table social.plan_items (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  channel     text not null references social.channels(id) on update cascade,
  format      text check (format in ('carousel','reel','story','static','text post')),
  pillar      text check (pillar in ('luna','rait','founder story','retreats & events','behind the scenes','offers')),
  stage       text not null default 'idea'
              check (stage in ('idea','research','develop','film','edit','scheduled','posted')),
  post_date   date,
  film_date   date,
  notes       text,
  research    text,
  brief       jsonb not null default '{}'::jsonb,   -- {goal, audience, notes}
  hooks       text[] not null default '{}',
  hook        text,
  script      text,
  caption     text,
  shots       jsonb not null default '[]'::jsonb,   -- [{text, done}]
  media_id    text unique references social.media(id) on delete set null,
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint brief_is_object check (jsonb_typeof(brief) = 'object'),
  constraint shots_is_array  check (jsonb_typeof(shots) = 'array')
);
create index plan_items_stage_idx     on social.plan_items (stage);
create index plan_items_post_date_idx on social.plan_items (post_date);
create index plan_items_channel_idx   on social.plan_items (channel);

create table social.key_dates (
  id     uuid primary key default gen_random_uuid(),
  date   date not null,
  label  text not null,
  unique (date, label)
);

create table social.tracked_tags (
  id   uuid primary key default gen_random_uuid(),
  tag  text not null unique check (tag = lower(tag) and tag !~ '^#')
);

-- settings: exactly one row
create table social.settings (
  id             boolean primary key default true check (id),
  weekly_target  integer not null default 5 check (weekly_target between 1 and 50)
);
insert into social.settings (id) values (true);

-- ai_runs: every AI call (also used for per-user rate limiting)
create table social.ai_runs (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null,
  plan_item_id  uuid references social.plan_items(id) on delete set null,
  input         jsonb not null default '{}'::jsonb,
  output        text,
  created_by    uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now()
);
create index ai_runs_user_time_idx on social.ai_runs (created_by, created_at desc);

-- updated_at trigger for plan_items
create function social.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger plan_items_touch before update on social.plan_items
  for each row execute function social.touch_updated_at();

-- lock down like the rest of the schema
alter table social.channels     enable row level security;
alter table social.members      enable row level security;
alter table social.plan_items   enable row level security;
alter table social.key_dates    enable row level security;
alter table social.tracked_tags enable row level security;
alter table social.settings     enable row level security;
alter table social.ai_runs      enable row level security;
revoke all on all tables    in schema social from anon, authenticated;
revoke all on all functions in schema social from anon, authenticated, public;
