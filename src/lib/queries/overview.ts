import "server-only";
import { db } from "../db/sql";
import { loadMedia } from "./media";
import { addDays, istDay, istDayStart, today, weekdayIdx, WEEKDAYS } from "../time";
import { engagement, formatOf, known, mean, median, sum, type MediaWithChannel, type PostFormat } from "../metrics";

export type Range = 7 | 30 | 90;
export const RANGES: Range[] = [7, 30, 90];
export function parseRange(v: string | undefined): Range {
  const r = Number(v);
  return (RANGES as number[]).includes(r) ? (r as Range) : 30;
}

type Period = {
  posts: MediaWithChannel[];
  reach: number;
  engagement: number;
  avgEngagement: number | null;
  comments: number;
  formats: Record<PostFormat, number>;
};

function summarise(posts: MediaWithChannel[]): Period {
  const formats: Record<PostFormat, number> = { carousel: 0, reel: 0, static: 0, story: 0 };
  for (const p of posts) formats[formatOf(p)]++;
  const eng = posts.map(engagement);
  return {
    posts,
    reach: sum(known(posts.map((p) => p.reach))),
    engagement: sum(eng),
    avgEngagement: mean(eng),
    comments: sum(posts.map((p) => p.comments ?? 0)),
    formats,
  };
}

export type FormatStat = { format: PostFormat; posts: number; avgReach: number | null; avgEng: number | null };

function formatStats(posts: MediaWithChannel[]): FormatStat[] {
  const by = new Map<PostFormat, MediaWithChannel[]>();
  for (const p of posts) by.set(formatOf(p), [...(by.get(formatOf(p)) ?? []), p]);
  return [...by].map(([format, ps]) => ({
    format,
    posts: ps.length,
    avgReach: mean(known(ps.map((p) => p.reach))),
    avgEng: mean(ps.map(engagement)),
  }));
}

export async function loadOverview(range: Range, channel: string) {
  const end = today();
  const earliest = istDayStart(addDays(end, -Math.max(2 * range - 1, 27)));
  const [all, settingsRows] = await Promise.all([
    loadMedia({ since: earliest, channel }),
    db()<{ weekly_target: number }[]>`select weekly_target from social.settings limit 1`,
  ]);
  return computeOverview(all, range, settingsRows[0]?.weekly_target ?? 5, end);
}

/** Pure: everything Overview shows, from posts (newest first) covering at least 2×range and 28 days. */
export function computeOverview(all: MediaWithChannel[], range: Range, weeklyTarget: number, end: string) {
  const curStartDay = addDays(end, -(range - 1));
  const prevStartDay = addDays(curStartDay, -range);
  const curStart = istDayStart(curStartDay);
  const consistencyStartDay = addDays(end, -27);

  const feed = all; // stories included: they are posts on the account too
  const cur = feed.filter((p) => new Date(p.ts) >= curStart);
  const prev = feed.filter((p) => new Date(p.ts) < curStart && istDay(p.ts) >= prevStartDay);
  const current = summarise(cur);
  const previous = summarise(prev);

  // engagement by day posted × channel
  const days: string[] = [];
  for (let d = curStartDay; d <= end; d = addDays(d, 1)) days.push(d);
  const byDay = days.map((day) => {
    const values: Record<string, number> = {};
    for (const p of cur) if (istDay(p.ts) === day) values[p.channel] = (values[p.channel] ?? 0) + engagement(p);
    return { day, values };
  });

  // best day to post: avg reach per weekday (feed posts only; stories skew it)
  const wk = WEEKDAYS.map((label, i) => {
    const ps = cur.filter((p) => formatOf(p) !== "story" && weekdayIdx(istDay(p.ts)) === i);
    return { label, posts: ps.length, avgReach: mean(known(ps.map((p) => p.reach))) };
  });

  // consistency: feed posts in the last 28 days vs weekly target × 4
  const last28 = feed.filter((p) => istDay(p.ts) >= consistencyStartDay && formatOf(p) !== "story").length;

  // formats
  const fmts = formatStats(cur.filter((p) => formatOf(p) !== "story"));
  const carousel = fmts.find((f) => f.format === "carousel");
  const reel = fmts.find((f) => f.format === "reel");
  const carouselVsReel =
    carousel?.avgReach && reel?.avgReach && carousel.posts >= 2 && reel.posts >= 2 ? carousel.avgReach / reel.avgReach : null;
  // only name a winner when it has ≥2 posts AND no thinner format beats it (one viral post shouldn't be outvoted by two weak ones, or vice versa)
  const ranked = [...fmts].filter((f) => f.avgReach != null).sort((a, b) => b.avgReach! - a.avgReach!);
  const strongest = ranked[0] && ranked[0].posts >= 2 ? ranked[0] : null;

  // per-channel median reach → "vs typical" in the top table
  const medianByChannel: Record<string, number | null> = {};
  for (const ch of new Set(feed.map((p) => p.channel)))
    medianByChannel[ch] = median(known(feed.filter((p) => p.channel === ch && formatOf(p) !== "story").map((p) => p.reach)));

  const withReach = cur.filter((p) => p.reach != null);
  const topPost = [...withReach].sort((a, b) => b.reach! - a.reach!)[0] ?? null;
  const mostCommented = [...cur].sort((a, b) => (b.comments ?? 0) - (a.comments ?? 0))[0] ?? null;

  // instagram only returns insights for posts < 90 days old at sync time, so an older
  // previous period can be missing reach/saves/shares. Only compare those when coverage is good.
  const prevCoverage = prev.length ? prev.filter((p) => p.reach != null).length / prev.length : 0;
  const prevInsightsReliable = prev.length > 0 && prevCoverage >= 0.8;

  return {
    range,
    window: { start: curStartDay, end },
    prevInsightsReliable,
    prevCoverage,
    current,
    previous,
    byDay,
    weekdays: wk,
    consistency: { posts: last28, target: weeklyTarget * 4, weeklyTarget },
    formats: fmts,
    carouselVsReel,
    strongest,
    medianByChannel,
    highlights: { topPost, mostCommented: mostCommented && (mostCommented.comments ?? 0) > 0 ? mostCommented : null },
    lastPostAt: all[0]?.ts ?? null,
  };
}

export type Overview = ReturnType<typeof computeOverview>;
