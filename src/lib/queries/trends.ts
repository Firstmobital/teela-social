import "server-only";
import { db } from "../db/sql";

export type Insight = { day: string; body: Record<string, string[]> | null; error: string | null; model: string | null; at: string } | null;
export type TagRow = { id: string; tag: string; category: string; last_error: string | null; today: number | null; week_ago: number | null; posts: number };
export type NichePost = {
  id: string; src: string; category: string; title: string; media_type: string | null; ts: string | null; link: string | null;
  likes: number | null; comments: number | null; kind: "tag" | "watch"; username: string | null;
};
export type Inspired = { title: string; date: string | null };
export type Watch = { username: string; category: string; followers: number | null; last_error: string | null; last_fetched_at: string | null; posts: number; inspired: Inspired[] };

export async function loadTrends() {
  const sql = db();
  const [ins] = await sql<{ day: string; body: Record<string, string[]> | null; error: string | null; model: string | null; at: Date }[]>`
    select day::text as day, body, error, model, created_at as at from social.daily_insights order by day desc limit 1`;
  const [{ latest }] = await sql<{ latest: string | null }[]>`select max(day)::text as latest from social.hashtag_media`;

  const tags = await sql<TagRow[]>`
    select t.id, t.tag, t.category, t.last_error,
      (select percentile_cont(0.5) within group (order by coalesce(h.likes,0)+coalesce(h.comments,0)) from social.hashtag_media h where h.tag_id = t.id and h.day = ${latest}::date)::int as today,
      (select percentile_cont(0.5) within group (order by coalesce(h.likes,0)+coalesce(h.comments,0)) from social.hashtag_media h where h.tag_id = t.id and h.day between ${latest}::date - 8 and ${latest}::date - 6)::int as week_ago,
      (select count(*)::int from social.hashtag_media h where h.tag_id = t.id and h.day = ${latest}::date) as posts
    from social.tracked_tags t order by t.category, t.tag`;

  // which of our calendar/idea items were inspired by which account
  const refs = await sql<{ author: string; title: string; date: string | null }[]>`
    select lower(brief->>'author') as author, title, post_date::text as date from social.plan_items
    where coalesce(brief->>'author', '') <> '' order by post_date nulls last`;
  const inspiredBy = new Map<string, Inspired[]>();
  for (const r of refs) inspiredBy.set(r.author, [...(inspiredBy.get(r.author) ?? []), { title: r.title, date: r.date }]);

  const fromTags = await sql<(Omit<NichePost, "title"> & { caption: string | null; ts: Date | null })[]>`
    select 'tag' as kind, null as username, h.media_id as id, string_agg('#' || t.tag, ' ' order by t.tag) as src, min(t.category) as category,
           max(h.caption) as caption, max(h.media_type) as media_type, max(h.ts) as ts, max(h.permalink) as link,
           max(h.likes) as likes, max(h.comments) as comments
    from social.hashtag_media h join social.tracked_tags t on t.id = h.tag_id
    where h.day = ${latest}::date
    group by h.media_id`;
  const fromWatch = await sql<(Omit<NichePost, "title"> & { caption: string | null; ts: Date | null })[]>`
    select 'watch' as kind, n.username, n.id, '@' || n.username as src, w.category, n.caption, n.media_type, n.ts, n.permalink as link, n.likes, n.comments
    from social.niche_media n join social.watch_accounts w on w.username = n.username
    where n.ts > now() - interval '30 days'`;
  const seen = new Set<string>();
  const niche: NichePost[] = [...fromTags, ...fromWatch]
    .filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)))
    .map((p) => {
      const first = (p.caption ?? "").split("\n").find((l) => l.trim())?.trim() ?? "";
      return { id: p.id, src: p.src, category: p.category, media_type: p.media_type, link: p.link, likes: p.likes, comments: p.comments,
        kind: p.kind, username: p.username,
        ts: p.ts ? new Date(p.ts).toISOString() : null, title: first.length > 90 ? first.slice(0, 88) + "…" : first || "untitled post" };
    })
    .sort((a, b) => (b.likes ?? 0) + (b.comments ?? 0) - ((a.likes ?? 0) + (a.comments ?? 0)))
    .slice(0, 300);

  const watch = await sql<(Omit<Watch, "last_fetched_at" | "inspired"> & { last_fetched_at: Date | null })[]>`
    select w.username, w.category, w.followers, w.last_error, w.last_fetched_at,
      (select count(*)::int from social.niche_media n where n.username = w.username) as posts
    from social.watch_accounts w order by w.category, w.username`;

  return {
    insight: ins ? { day: ins.day, body: ins.body, error: ins.error, model: ins.model, at: ins.at.toISOString() } : null,
    latest,
    tags,
    niche,
    watch: watch.map((w) => ({ ...w, last_fetched_at: w.last_fetched_at ? w.last_fetched_at.toISOString() : null, inspired: inspiredBy.get(w.username) ?? [] })),
  };
}
