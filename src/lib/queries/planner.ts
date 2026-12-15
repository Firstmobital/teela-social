import "server-only";
import { db } from "../db/sql";
import { formatOf } from "../metrics";
import type { Item, LinkSuggestion, PostedChip } from "@/components/planner/types";

const ITEM_COLS = `id, title, channel, format, pillar, stage,
  post_date::text as post_date, film_date::text as film_date, notes, research,
  brief, hooks, hook, script, caption, shots, media_id, updated_at`;

export async function loadItems(channel: string, onlyId?: string): Promise<Item[]> {
  const sql = db();
  const ch = channel === "all" ? null : channel;
  const id = onlyId ?? null;
  const rows = await sql<(Omit<Item, "updated_at"> & { updated_at: Date })[]>`
    select ${sql.unsafe(ITEM_COLS)} from social.plan_items
    where (${ch}::text is null or channel = ${ch})
      and (${id}::uuid is null or id = ${id}::uuid)
    order by post_date nulls last, created_at`;
  return rows.map((r) => ({
    ...r,
    brief: (r.brief ?? {}) as Item["brief"],
    shots: Array.isArray(r.shots) ? (r.shots as Item["shots"]) : [],
    hooks: r.hooks ?? [],
    updated_at: r.updated_at.toISOString(),
  }));
}

/** Live posts in [from, to] (IST days) as calendar chips. */
export async function loadPostedChips(channel: string, from: string, to: string): Promise<PostedChip[]> {
  const ch = channel === "all" ? null : channel;
  const rows = await db()<{ id: string; channel: string; day: string; caption: string | null; media_type: string | null; product_type: string | null }[]>`
    select m.id, c.id as channel, (m.ts at time zone 'Asia/Kolkata')::date::text as day, m.caption, m.media_type, m.product_type
    from social.media m
    join social.accounts a on a.ig_id = m.ig_id
    join social.channels c on lower(c.ig_username) = lower(a.username)
    where (m.ts at time zone 'Asia/Kolkata')::date between ${from}::date and ${to}::date
      and (${ch}::text is null or c.id = ${ch})
      and coalesce(m.product_type, '') <> 'STORY'
    order by m.ts`;
  return rows.map((r) => ({
    id: r.id,
    channel: r.channel,
    day: r.day,
    title: (r.caption ?? "").split("\n")[0].slice(0, 60) || "untitled post",
    format: formatOf(r),
  }));
}

/**
 * Scheduled, unlinked items that have a live post on the same IST day + channel
 * which isn't already linked to another item.
 */
export async function loadLinkSuggestions(channel: string): Promise<LinkSuggestion[]> {
  const ch = channel === "all" ? null : channel;
  const rows = await db()<{ item_id: string; item_title: string; media_id: string; caption: string | null; channel: string; day: string }[]>`
    select p.id as item_id, p.title as item_title, m.id as media_id, m.caption, p.channel, p.post_date::text as day
    from social.plan_items p
    join social.channels c on c.id = p.channel
    join social.accounts a on lower(a.username) = lower(c.ig_username)
    join social.media m on m.ig_id = a.ig_id
      and (m.ts at time zone 'Asia/Kolkata')::date = p.post_date
      and coalesce(m.product_type, '') <> 'STORY'
      -- only suggest a post of the planned format
      and case p.format
            when 'carousel' then m.media_type = 'CAROUSEL_ALBUM'
            when 'reel'     then m.media_type = 'VIDEO' or m.product_type = 'REELS'
            when 'static'   then m.media_type = 'IMAGE'
            else false
          end
    where p.stage = 'scheduled' and p.media_id is null
      and not exists (select 1 from social.plan_items x where x.media_id = m.id)
      and (${ch}::text is null or p.channel = ${ch})
    order by p.post_date, m.ts`;
  return rows.map((r) => ({
    itemId: r.item_id,
    itemTitle: r.item_title,
    mediaId: r.media_id,
    mediaTitle: (r.caption ?? "").split("\n")[0].slice(0, 80) || "untitled post",
    channel: r.channel,
    day: r.day,
  }));
}
