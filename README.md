# teela social

Private social media command center for teela and its sub-brands (behind teela, rait, the founder's linkedin).
Next.js 15 (App Router, server components + server actions) · Tailwind 4 · Supabase (Auth + Postgres) · Anthropic API · Vercel.

> Lives in `teela-social/` of the `teela-resort` repo for now, self-contained. To move it to its own repo:
> `git subtree split --prefix teela-social -b teela-social` and push that branch to the new repo.

## How data access works

- The database is **shared with the resort operations app**, which owns the `public` schema. This app never reads,
  writes or migrates `public`. Everything lives in the **`social`** schema.
- `social` is **not exposed through PostgREST**. RLS is on with no policies, and `anon` / `authenticated` have no grants.
- The app talks to Postgres **directly, server-side only** (`src/lib/db/sql.ts`, `SUPABASE_DB_URL`), after
  `requireMember()` has checked the signed-in user's role in `social.members`.
- Supabase Auth (email magic link) is only used for sessions. Only emails in `social.members` get a link.
- Roles: **viewer** read only · **editor** planner writes + AI · **owner** everything, including members and settings.

## Environment variables

| var | where | what |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | public | `https://rojobzfyoxxdnbwkdchq.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | anon key (auth only, it has no access to `social`) |
| `SUPABASE_DB_URL` | **server** | Supavisor **transaction** pooler URL, port 6543 (dashboard → Connect) |
| `SUPABASE_SERVICE_ROLE_KEY` | **server** | inviting members (auth admin) and "run sync now" |
| `ANTHROPIC_API_KEY` | **server** | AI features |
| `ANTHROPIC_MODEL` | server | default `claude-sonnet-5-5` |
| `ANTHROPIC_EFFORT` | server | `low` / `medium` (default) / `high`: thinking depth vs speed and cost |
| `AI_RATE_LIMIT_PER_HOUR` | server | default 30 per user |
| `NEXT_PUBLIC_SITE_URL` | public | deployed URL, used for the magic-link redirect |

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

After applying, regenerate types: `npm run gen:types`.

## Add yourself as owner (once)

Run in the Supabase SQL editor:

```sql
insert into social.members (email, role) values ('owner@example.com', 'owner');
```

Then sign in at `/login` with that email. Later members are added from **settings** (owner only), or with the same insert
and `role` `editor` / `viewer`.

## Deploy to Vercel

1. New project → import the repo. If it's still in `teela-resort`, set **Root Directory** to `teela-social`.
2. Framework preset: Next.js. Add the env vars above (Production + Preview).
3. Supabase → Authentication → URL configuration: add `https://<your-domain>/auth/callback` to the redirect URLs
   and set the site URL.
4. Deploy.

## AI

- One route, `POST /api/ai` (`src/app/api/ai/route.ts`), editor role and up. Tasks live in `src/lib/ai/tasks.ts`:
  hooks, script, caption, shots, sharpen hook, tighten script, fix caption, repurpose (carousel / reel / linkedin),
  research, 5 ideas, timely angles, post audit.
- Every call gets the brand system prompt (`src/lib/ai/brand.ts`), the channel's 6 best posts by reach, and the
  item's brief / research / hook / script / caption (or the post and its channel medians for audits).
- Text tasks stream. JSON tasks (hooks, shots, ideas, angles) use structured output and are validated with zod
  before anything is saved.
- **Rate limit:** `AI_RATE_LIMIT_PER_HOUR` (default 30) per user, counted from `social.ai_runs`. Every call is logged
  there with its input and output, including failures.
- **Refusal fallback:** on `claude-sonnet-5-5` the request opts into Anthropic's server-side fallback
  (`fallbacks: "default"`), so a safety-classifier decline is retried on a fallback model in the same call instead of
  failing. Remove it in `route.ts` (`FALLBACK_OK`) if you'd rather the call just fail.
- Results are ideas: nothing the model writes is published automatically, and the prompt forbids invented facts,
  prices, awards and dates (it leaves `[placeholders]` instead).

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
