import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.5";
// deno-lint-ignore-file no-explicit-any

// ig-outreach: fills in follower counts for outreach creators whose count is unknown, via instagram business discovery
// (works for business and creator accounts; personal/private ones are skipped). Body: {"all": true} refreshes every creator.
// Secrets: IG_TOKEN.

const G = "https://graph.facebook.com/v22.0";
const TOKEN = Deno.env.get("IG_TOKEN") ?? "";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 4 });

async function pool<T>(items: T[], limit: number, fn: (t: T) => Promise<string>) {
  const out: string[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i]); }
  }));
  return out;
}

Deno.serve(async (req) => {
  const opts = await req.json().catch(() => ({}));
  const [acct] = await sql`select ig_id from social.accounts where lower(username) = 'teela.in' limit 1`;
  if (!TOKEN || !acct) return Response.json({ ok: false, error: "IG_TOKEN or teela.in account missing" }, { status: 500 });
  const rows = await sql<{ id: string; handle: string; followers: string | null }[]>`
    select id, handle, followers from social.outreach_contacts
    where kind = 'influencer' and handle is not null and handle <> ''
      and (${!!opts.all} or followers is null or followers = '' or followers !~ '[0-9]')`;
  const res = await pool(rows, 4, async (r) => {
    const u = new URL(`${G}/${acct.ig_id}`);
    u.searchParams.set("fields", `business_discovery.username(${r.handle.replace(/^@/, "")}){followers_count}`);
    u.searchParams.set("access_token", TOKEN);
    try {
      const j = await (await fetch(u)).json();
      const n = j.business_discovery?.followers_count;
      if (typeof n !== "number") return "skip";
      await sql`update social.outreach_contacts set followers = ${n.toLocaleString("en-IN")} where id = ${r.id}`;
      return "ok";
    } catch { return "skip"; }
  });
  return Response.json({ ok: true, checked: rows.length, filled: res.filter((x) => x === "ok").length, skipped: res.filter((x) => x === "skip").length });
});
