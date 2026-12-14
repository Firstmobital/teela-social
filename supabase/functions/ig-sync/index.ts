import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.5";

// Pulls Instagram account + post insights into the private `social` schema.
// Needs the secret IG_TOKEN (a Meta system-user or long-lived token with
// instagram_basic, instagram_manage_insights, pages_show_list, pages_read_engagement).
// Optional secret IG_ACCOUNT_IDS: comma-separated IG business account ids to limit the sync.

const G = "https://graph.facebook.com/v22.0";
const TOKEN = Deno.env.get("IG_TOKEN") ?? "";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1 });

async function g(path: string, params: Record<string, string> = {}) {
  const u = new URL(G + path);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  u.searchParams.set("access_token", TOKEN);
  const r = await fetch(u);
  const j = await r.json();
  if (j.error) throw new Error(`${path}: ${j.error.message}`);
  return j;
}

const METRICS: Record<string, string[]> = {
  FEED: ["reach", "views", "saved", "shares", "total_interactions"],
  REELS: ["reach", "views", "saved", "shares", "total_interactions"],
  STORY: ["reach", "views", "shares", "total_interactions"],
};

async function insights(id: string, product: string) {
  const want = METRICS[product] ?? METRICS.FEED;
  const out: Record<string, number> = {};
  const read = (j: any) => { for (const m of j.data ?? []) out[m.name] = m.values?.[0]?.value ?? m.total_value?.value ?? 0; };
  try { read(await g(`/${id}/insights`, { metric: want.join(",") })); }
  catch {
    for (const m of want) { try { read(await g(`/${id}/insights`, { metric: m })); } catch { /* metric not available for this post */ } }
  }
  return out;
}

async function accountIds(): Promise<string[]> {
  const fixed = (Deno.env.get("IG_ACCOUNT_IDS") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (fixed.length) return fixed;
  const ids: string[] = [];
  let next: string | null = null;
  let j = await g("/me/accounts", { fields: "instagram_business_account{id}", limit: "100" });
  for (;;) {
    for (const p of j.data ?? []) if (p.instagram_business_account?.id) ids.push(p.instagram_business_account.id);
    next = j.paging?.next ?? null;
    if (!next) break;
    j = await (await fetch(next)).json();
  }
  return [...new Set(ids)];
}

async function syncAccount(ig: string) {
  const a = await g(`/${ig}`, { fields: "username,name,followers_count,media_count" });
  await sql`insert into social.accounts (ig_id, username, name, followers, media_count, updated_at)
    values (${ig}, ${a.username ?? null}, ${a.name ?? null}, ${a.followers_count ?? null}, ${a.media_count ?? null}, now())
    on conflict (ig_id) do update set username=excluded.username, name=excluded.name, followers=excluded.followers, media_count=excluded.media_count, updated_at=now()`;
  if (a.followers_count != null) {
    await sql`insert into social.followers_daily (ig_id, day, followers) values (${ig}, (now() at time zone 'Asia/Kolkata')::date, ${a.followers_count})
      on conflict (ig_id, day) do update set followers=excluded.followers`;
  }
  const fields = "id,caption,media_type,media_product_type,timestamp,permalink,like_count,comments_count";
  const media = [...((await g(`/${ig}/media`, { fields, limit: "50" })).data ?? [])];
  try { media.push(...((await g(`/${ig}/stories`, { fields })).data ?? [])); } catch { /* no stories */ }
  const cutoff = Date.now() - 90 * 864e5;
  let n = 0;
  for (const m of media) {
    const product = m.media_product_type ?? "FEED";
    const fresh = new Date(m.timestamp).getTime() > cutoff;
    const ins = fresh ? await insights(m.id, product) : {};
    await sql`insert into social.media (id, ig_id, caption, media_type, product_type, ts, permalink, likes, comments, reach, views, saved, shares, total_interactions, insights_at, updated_at)
      values (${m.id}, ${ig}, ${m.caption ?? null}, ${m.media_type ?? null}, ${product}, ${m.timestamp}, ${m.permalink ?? null}, ${m.like_count ?? null}, ${m.comments_count ?? null},
        ${ins.reach ?? null}, ${ins.views ?? null}, ${ins.saved ?? null}, ${ins.shares ?? null}, ${ins.total_interactions ?? null}, ${fresh ? new Date().toISOString() : null}, now())
      on conflict (id) do update set caption=excluded.caption, likes=excluded.likes, comments=excluded.comments,
        reach=coalesce(excluded.reach, social.media.reach), views=coalesce(excluded.views, social.media.views),
        saved=coalesce(excluded.saved, social.media.saved), shares=coalesce(excluded.shares, social.media.shares),
        total_interactions=coalesce(excluded.total_interactions, social.media.total_interactions),
        insights_at=coalesce(excluded.insights_at, social.media.insights_at), updated_at=now()`;
    n++;
  }
  return `${a.username}: ${n} posts`;
}

Deno.serve(async () => {
  if (!TOKEN) {
    await sql`insert into social.sync_log (ok, message) values (false, 'IG_TOKEN secret is not set')`;
    return Response.json({ ok: false, error: "IG_TOKEN secret is not set" }, { status: 500 });
  }
  const done: string[] = [], errs: string[] = [];
  try {
    for (const ig of await accountIds()) {
      try { done.push(await syncAccount(ig)); } catch (e) { errs.push(String((e as Error).message)); }
    }
  } catch (e) { errs.push(String((e as Error).message)); }
  const ok = errs.length === 0 && done.length > 0;
  const msg = [...done, ...errs].join(" | ") || "no instagram accounts found for this token";
  await sql`insert into social.sync_log (ok, message) values (${ok}, ${msg.slice(0, 2000)})`;
  return Response.json({ ok, synced: done, errors: errs });
});
