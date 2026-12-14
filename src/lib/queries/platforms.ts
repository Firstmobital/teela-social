import "server-only";
import { db } from "../db/sql";
import { loadMedia } from "./media";
import { addDays, istDayStart, today } from "../time";
import { formatOf, known, mean, median, type MediaWithChannel, type PostFormat } from "../metrics";
import type { Channel, Stage } from "../db/types";

type Acct = { ig_id: string; username: string; followers: number | null; channel: string };
type Fd = { ig_id: string; day: string; followers: number };

export async function loadPlatforms(channels: Channel[]) {
  const sql = db();
  const since = istDayStart(addDays(today(), -89));
  const [accts, fd, media, lastSync, plan] = await Promise.all([
    sql<Acct[]>`
      select a.ig_id, a.username, a.followers, c.id as channel
      from social.accounts a join social.channels c on lower(c.ig_username) = lower(a.username)`,
    sql<Fd[]>`select ig_id, day::text as day, followers from social.followers_daily
              where day >= ${addDays(today(), -60)}::date order by day`,
    loadMedia({ since }),
    sql<{ at: Date; ok: boolean; message: string | null }[]>`
      select at, ok, message from social.sync_log order by at desc limit 1`,
    sql<{ channel: string; stage: Stage; n: number }[]>`
      select channel, stage, count(*)::int as n from social.plan_items group by channel, stage`,
  ]);

  const target = addDays(today(), -30);
  return channels.map((ch) => {
    const acct = accts.find((a) => a.channel === ch.id) ?? null;
    const planCounts = Object.fromEntries(plan.filter((p) => p.channel === ch.id).map((p) => [p.stage, p.n])) as Partial<Record<Stage, number>>;
    if (!acct) return { channel: ch, acct: null, planCounts } as const;

    const series = fd.filter((f) => f.ig_id === acct.ig_id);
    const latest = series.at(-1) ?? null;
    // baseline: last reading on/before 30 days ago, else the earliest we have
    const base = [...series].reverse().find((f) => f.day <= target) ?? series[0] ?? null;
    const change = latest && base && base.day !== latest.day ? latest.followers - base.followers : null;
    const changeDays = latest && base ? Math.round((Date.parse(latest.day) - Date.parse(base.day)) / 864e5) : null;

    const posts = media.filter((m) => m.channel === ch.id && formatOf(m) !== "story");
    const reachVals = known(posts.map((p) => p.reach));
    const med = median(reachVals);
    const typical: MediaWithChannel | null =
      med == null ? null : [...posts].filter((p) => p.reach != null).sort((a, b) => Math.abs(a.reach! - med) - Math.abs(b.reach! - med))[0] ?? null;
    const mix: Record<PostFormat, number> = { carousel: 0, reel: 0, static: 0, story: 0 };
    for (const p of posts) mix[formatOf(p)]++;

    return {
      channel: ch,
      acct,
      planCounts,
      followers: acct.followers ?? latest?.followers ?? null,
      change,
      changeDays,
      posts: posts.length,
      avgReach: mean(reachVals),
      avgSaves: mean(known(posts.map((p) => p.saved))),
      medianReach: med,
      typical,
      mix,
      lastSync: lastSync[0] ? { ...lastSync[0], mentions: (lastSync[0].message ?? "").includes(acct.username) } : null,
    } as const;
  });
}
export type PlatformCard = Awaited<ReturnType<typeof loadPlatforms>>[number];
