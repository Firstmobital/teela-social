import "server-only";
import { db } from "../db/sql";
import { normalize } from "./media";
import type { MediaWithChannel, PostFormat } from "../metrics";

// Same rule as metrics.formatOf, in SQL, so filters/sorts happen in the database.
const FMT = `case when m.product_type = 'STORY' then 'story'
  when m.media_type = 'CAROUSEL_ALBUM' then 'carousel'
  when m.product_type = 'REELS' or m.media_type = 'VIDEO' then 'reel'
  else 'static' end`;

export const SORTS = {
  newest: "ts",
  reach: "reach",
  saves: "saved",
  shares: "shares",
  comments: "comments",
} as const;
export type Sort = keyof typeof SORTS;
export const PAGE_SIZE = 25;

export type PostRow = MediaWithChannel & { fmt: PostFormat; median_reach: number | null; total: number };

export async function listPosts(o: { channel: string; q?: string; format?: string; sort: Sort; page: number }) {
  const sql = db();
  const ch = o.channel === "all" ? null : o.channel;
  const q = o.q?.trim() ? `%${o.q.trim().replace(/[\\%_]/g, (c) => "\\" + c)}%` : null;
  const fmt = o.format && ["carousel", "reel", "static", "story"].includes(o.format) ? o.format : null;
  const col = SORTS[o.sort];
  const rows = await sql<PostRow[]>`
    with base as (
      select m.*, c.id as channel, ${sql.unsafe(FMT)} as fmt
      from social.media m
      join social.accounts a on a.ig_id = m.ig_id
      join social.channels c on lower(c.ig_username) = lower(a.username)
      where (${ch}::text is null or c.id = ${ch})
    ),
    med as (
      select channel, percentile_cont(0.5) within group (order by reach)::float8 as median_reach
      from base where fmt <> 'story' and reach is not null group by channel
    )
    select base.*, med.median_reach, (count(*) over ())::int as total
    from base left join med using (channel)
    where (${q}::text is null or base.caption ilike ${q})
      and (${fmt}::text is null or base.fmt = ${fmt})
    order by ${sql(col)} desc nulls last, base.ts desc
    limit ${PAGE_SIZE} offset ${(o.page - 1) * PAGE_SIZE}`;
  return { rows: rows.map(normalize), total: rows[0]?.total ?? 0 };
}

/** One post plus every post on its channel (for medians, ranking and similar posts). */
export async function loadPostWithChannel(id: string) {
  const sql = db();
  const rows = await sql<MediaWithChannel[]>`
    select m.*, c.id as channel
    from social.media m
    join social.accounts a on a.ig_id = m.ig_id
    join social.channels c on lower(c.ig_username) = lower(a.username)
    where c.id = (
      select c2.id from social.media m2
      join social.accounts a2 on a2.ig_id = m2.ig_id
      join social.channels c2 on lower(c2.ig_username) = lower(a2.username)
      where m2.id = ${id})
    order by m.ts`;
  const all = rows.map(normalize);
  const post = all.find((p) => p.id === id) ?? null;
  return { post, siblings: all };
}
