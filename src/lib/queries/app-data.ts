import "server-only";
import { cache } from "react";
import { db } from "../db/sql";
import { getChannels } from "../channels";
import { loadMedia } from "./media";
import { formatOf } from "../metrics";
import { addDays, istDay, istDayStart, today } from "../time";
import type { Acc, LivePost } from "@/components/ui/kit";

/** Accounts for the switcher: every channel, with IG follower counts where synced. */
export const loadAccs = cache(async (): Promise<Acc[]> => {
  const [chs, accts] = await Promise.all([
    getChannels(),
    db()<{ username: string; followers: number | null }[]>`select username, followers from social.accounts`,
  ]);
  return chs.map((c) => ({
    id: c.id,
    name: c.ig_username ?? c.label,
    c: c.color,
    ig: !!c.ig_username,
    followers: accts.find((a) => c.ig_username && a.username?.toLowerCase() === c.ig_username.toLowerCase())?.followers ?? null,
  }));
});

/** Live posts from the last `days` days (all channels; pages filter by the selected account). */
export async function loadLive(days = 180): Promise<LivePost[]> {
  const media = await loadMedia({ since: istDayStart(addDays(today(), -(days - 1))) });
  return media.map((m) => {
    const cap = m.caption ?? "";
    const first = (cap.split("\n").find((l) => l.trim()) ?? "").trim();
    return {
      id: m.id,
      acct: m.channel,
      caption: cap,
      likes: m.likes ?? 0,
      comments: m.comments ?? 0,
      // likes + comments + saves + shares
      eng: (m.likes ?? 0) + (m.comments ?? 0) + (m.saved ?? 0) + (m.shares ?? 0),
      reach: m.reach, views: m.views, saved: m.saved, shares: m.shares,
      fmt: formatOf(m),
      ts: m.ts,
      ds: istDay(m.ts),
      title: first.length > 70 ? first.slice(0, 68) + "…" : first || "untitled post",
      link: /^https:\/\//.test(m.permalink ?? "") ? m.permalink! : "",
    };
  });
}

export async function loadWeeklyTarget() {
  const r = await db()<{ weekly_target: number }[]>`select weekly_target from social.settings limit 1`;
  return r[0]?.weekly_target ?? 5;
}

/** Sidebar counts, up-next and the topbar sync line. */
export async function loadShell(channel: string) {
  const sql = db();
  const ch = channel === "all" ? null : channel;
  const [counts, next, sync, posts] = await Promise.all([
    sql<{ stage: string; n: number }[]>`
      select stage, count(*)::int as n from social.plan_items where (${ch}::text is null or channel = ${ch}) group by stage`,
    sql<{ id: string; title: string; channel: string; format: string | null; stage: string; post_date: string }[]>`
      select id, title, channel, format, stage, post_date::text as post_date from social.plan_items
      where post_date >= ${today()}::date and stage <> 'posted' and (${ch}::text is null or channel = ${ch})
      order by post_date, created_at limit 1`,
    sql<{ at: Date; ok: boolean }[]>`select at, ok from social.sync_log order by at desc limit 1`,
    sql<{ n: number }[]>`select count(*)::int as n from social.media where ts > now() - interval '180 days'`,
  ]);
  return {
    counts: Object.fromEntries(counts.map((c) => [c.stage, c.n])) as Record<string, number>,
    next: next[0] ?? null,
    sync: sync[0] ? { at: sync[0].at.toISOString(), ok: sync[0].ok } : null,
    postCount: posts[0]?.n ?? 0,
  };
}

export type WeeklyReview = {
  week_start: string; at: string; model: string | null; error: string | null;
  body: {
    first_impression: string; would_i_follow: string; working: string[]; not_working: string[]; work_on: string[]; grid: string; posts_seen?: number;
    pro?: { verdict: string; positioning: string; brand: string[]; content: string[]; conversion: string[]; priorities: string[] };
  } | null;
};
/** Latest "as a stranger" review of @teela.in (written mondays by the ig-review function). */
export async function loadWeeklyReview(): Promise<WeeklyReview | null> {
  const r = await db()<WeeklyReview[]>`
    select week_start::text as week_start, created_at as at, model, error, body
    from social.weekly_reviews order by (body is not null) desc, week_start desc limit 1`;
  const latest = await db()<{ week_start: string; error: string | null; at: string }[]>`
    select week_start::text as week_start, error, created_at as at from social.weekly_reviews order by week_start desc limit 1`;
  // show the newest good review, but surface a newer failure as the error
  if (r[0]?.body && latest[0] && latest[0].week_start > r[0].week_start && latest[0].error) return { ...r[0], error: latest[0].error };
  return r[0] ?? null;
}
