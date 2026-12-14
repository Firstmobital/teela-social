import "server-only";
import { db } from "../db/sql";
import type { MediaWithChannel } from "../metrics";

/** Posts (with their channel id) from IG accounts mapped to a channel, optionally since a date. */
export async function loadMedia(opts: { since?: Date; channel?: string } = {}): Promise<MediaWithChannel[]> {
  const ch = opts.channel && opts.channel !== "all" ? opts.channel : null;
  const since = opts.since ?? null;
  const rows = await db()<MediaWithChannel[]>`
    select m.*, c.id as channel
    from social.media m
    join social.accounts a on a.ig_id = m.ig_id
    join social.channels c on lower(c.ig_username) = lower(a.username)
    where (${since}::timestamptz is null or m.ts >= ${since})
      and (${ch}::text is null or c.id = ${ch})
    order by m.ts desc`;
  return rows.map(normalize);
}

export function normalize<T extends { ts: unknown; insights_at?: unknown; updated_at?: unknown }>(r: T): T {
  const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : v);
  return { ...r, ts: iso(r.ts), insights_at: iso(r.insights_at), updated_at: iso(r.updated_at) };
}
