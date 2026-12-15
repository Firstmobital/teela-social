# teela social

Private social media command center for teela and its sub-brands (behind teela, rait, the founder's linkedin).
Next.js 15 (App Router, server components + server actions) · plain CSS (ported from the prototype) · Supabase Postgres · Vercel.

## How data access works

- The database is **shared with the resort operations app**, which owns the `public` schema. This app never reads,
  writes or migrates `public`. Everything lives in the **`social`** schema.
- `social` is **not exposed through PostgREST**. RLS is on with no policies, and `anon` / `authenticated` have no grants.
- The app talks to Postgres **directly, server-side only** (`src/lib/db/sql.ts`, `SUPABASE_DB_URL`), after
  `requireMember()` has checked the signed-in user's role in `social.members`.
- **Login is the app's own email + password**, not Supabase Auth. Passwords are scrypt-hashed in
  `social.members.password_hash`; the session is an HMAC-signed, httpOnly cookie (30 days) whose key lives in
  `social.settings.session_secret`. Every request re-checks the member, so removing someone or changing their password
  takes effect on their next page load. Why not Supabase Auth: the resort staff app in the same project treats every
  Supabase Auth user as staff, so social logins must not be Supabase Auth users.
- Roles: **viewer** read only · **editor** planner writes + AI · **owner** everything, including members and settings.

## Environment variables

| var | where | what |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | public | `https://rojobzfyoxxdnbwkdchq.supabase.co` (used to call ig-sync) |
| `SUPABASE_DB_URL` | **server** | Supavisor **transaction** pooler URL, port 6543 (dashboard → Connect) |
| `SUPABASE_SERVICE_ROLE_KEY` | **server** | only for "run sync now" when the Vault key isn't set |

Never prefix a server variable with `NEXT_PUBLIC_`.

## Local dev

```bash
cp .env.example .env.local   # fill in
npm install
npm run dev
```

## Migrations

`supabase/migrations/` holds only `social` migrations. Apply them **one at a time and only after review**. The resort
app's migrations live in the same database's history, so don't run `supabase db push` / `db reset` from here.

1. `…_social_base.sql` (applied 2026-12-14): the schema ig-sync writes to (accounts, media, followers_daily, sync_log)
2. `…_social_app.sql` (applied 2026-12-14): channels (seeded), members, plan_items, key_dates, tracked_tags, settings, ai_runs
3. `…_social_ig_sync_cron.sql` (applied 2026-12-14): schedules ig-sync every 6h at :07 (`ig-sync-every-6h`). It reads
   the service role key from Vault at run time and **does nothing until that secret exists**. Create it once:
   `select vault.create_secret('<service role key>', 'social_ig_sync_key');`

4. `…_social_own_auth.sql` (applied 2026-12-15): own password login (members get id + password hash; social's foreign keys move off
   `auth.users`; session signing secret).
5. `…_social_trends.sql` (applied 2026-12-15): hashtag categories + id cache, hashtag_media, watch_accounts, niche_media, daily_insights.
6. `…_social_trends_cron.sql` (applied 2026-12-15): `ig-trends-daily` at 02:07 UTC.

After applying, regenerate types: `npm run gen:types`.

## Members

The first owner was created when migration 4 was applied. Owners add people in **settings → members** with an email,
role and initial password, and can reset passwords there; everyone should change theirs under **my password**.

## Deploy to Vercel

1. New project → import `firstmobital/teela-social`. Framework preset: Next.js (detected), root directory: default.
2. Add the env vars above (Production + Preview). Mark `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_DB_URL` as Sensitive.
3. Deploy.

## Content planning flow

1. **Ideas:** paste the link of an instagram reel/post you liked (title optional, format guessed from the link).
   Each idea keeps its link (`plan_items.brief.link`) with an *open ↗* button.
2. **Add to calendar:** pick a date on the idea card; it moves to develop on that day.
3. **Calendar:** month dropdown, drag chips between days, colours by format (posted = green).
   The **not posted** box lists past-dated items that didn't go out: move them (any date, or *next month*),
   mark them posted (e.g. stories, which instagram doesn't keep for the sync), or send them back to ideas.

## Trends (refreshed every morning)

`supabase/functions/ig-trends` runs daily at 07:37 IST (cron `ig-trends-daily`, migration 6):
- top 30 posts for each tracked hashtag (`social.hashtag_media`, one snapshot a day). Instagram allows ~30 unique
  hashtag lookups per 7 days, so tracking is capped at 25; each hashtag's id is cached after the first lookup.
- recent posts of watched business/creator accounts (`social.niche_media`, instagram business discovery).
- one Claude call that writes "what's working / what's not / niche / hashtags / try next" (`social.daily_insights`).
  Needs `ANTHROPIC_API_KEY` (with credit) in **Supabase → Edge Functions → Secrets**; optional `ANTHROPIC_MODEL`
  (default `claude-sonnet-5-5`). About one call a day. Without the key the rest still updates.

The web app itself has no AI. `social.ai_runs` is left in place, unused.

## Instagram sync

`supabase/functions/ig-sync` is the deployed function's source, kept here so it's versioned. It uses the secret `IG_TOKEN`
(Meta system user token) and writes to `social.*`. Deploy changes with
`supabase functions deploy ig-sync --project-ref rojobzfyoxxdnbwkdchq`.

### Adding @behindteela and @raitatteela

The sync discovers every IG business account the token's system user can see, so no code change is needed:

1. In Meta Business Suite, move (or request) the **Facebook Pages** linked to @behindteela and @raitatteela into the
   **Teela 2** business portfolio.
2. Business settings → Users → System users → **command-center** → Assign assets → Pages: add both pages with
   **Insights** (view) access. Do the same under Instagram accounts if it's listed separately.
3. Run a sync (settings → run sync now, or wait for the 6-hourly cron). They map to channels by username via
   `social.channels.ig_username`.
