import "server-only";
import { db } from "../db/sql";
import type { PlanItem } from "../db/types";
import { today } from "../time";

/** Next dated item that isn't posted yet (today or later), for the sidebar. */
export async function upNext(channel: string) {
  const ch = channel === "all" ? null : channel;
  const rows = await db()<(Pick<PlanItem, "id" | "title" | "channel" | "format" | "stage"> & { post_date: string })[]>`
    select id, title, channel, format, stage, post_date::text as post_date
    from social.plan_items
    where post_date >= ${today()}::date and stage <> 'posted'
      and (${ch}::text is null or channel = ${ch})
    order by post_date, created_at
    limit 1`;
  return rows[0] ?? null;
}
