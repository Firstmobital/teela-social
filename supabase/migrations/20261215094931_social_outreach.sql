-- teela social · 7 · influencer + PR outreach tracker.
-- One row per person (influencer or journalist), plus a log of every time we reached out.
-- last_contacted_on is kept in step with the newest log entry by the app.

create table social.outreach_contacts (
  id                 uuid primary key default gen_random_uuid(),
  kind               text not null check (kind in ('influencer', 'press')),
  source             text,                       -- which list it came from: 'influencer 2026' | 'macro' | 'press' | 'added'
  name               text not null,
  handle             text,                       -- instagram, lowercase, with @
  ig_url             text,
  outlet             text,                       -- press: publication(s)
  role               text,                       -- press: writer / editor / ...
  beat               text,                       -- press: what they cover
  tier               text,                       -- influencer: A - Rising / B - Mid / C - Established
  priority           text,                       -- press: A - Pitch first / B - Strong fit / C - Roster
  followers          text,                       -- as reported, e.g. '~60k'
  city               text,
  focus              text,
  why                text,                       -- why it fits teela / why pitch them
  phone              text,
  manager            text,
  email              text,
  status             text not null default 'not contacted'
                     check (status in ('not contacted', 'texted', 'replied', 'connected', 'visit planned', 'visited', 'posted', 'not interested')),
  owner              text,
  notes              text,
  last_contacted_on  date,
  next_follow_up     date,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create unique index outreach_contacts_handle_key on social.outreach_contacts (lower(handle)) where handle is not null and handle <> '';
create index outreach_contacts_kind_idx on social.outreach_contacts (kind, status);

create table social.outreach_log (
  id          uuid primary key default gen_random_uuid(),
  contact_id  uuid not null references social.outreach_contacts (id) on delete cascade,
  on_date     date not null,
  channel     text not null check (channel in ('instagram dm', 'email', 'whatsapp', 'call', 'in person', 'other')),
  note        text,
  created_by  uuid references social.members (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index outreach_log_contact_idx on social.outreach_log (contact_id, on_date desc);

create trigger outreach_contacts_touch before update on social.outreach_contacts
  for each row execute function social.touch_updated_at();

alter table social.outreach_contacts enable row level security;
alter table social.outreach_log enable row level security;
revoke all on social.outreach_contacts, social.outreach_log from anon, authenticated;
