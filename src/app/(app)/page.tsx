import Link from "next/link";
import { requireMember, can } from "@/lib/auth";
import { getChannelFilter, getChannels } from "@/lib/channels";
import { loadOverview, parseRange } from "@/lib/queries/overview";
import { insightSentence } from "@/lib/insight";
import { delta, engagement, formatOf, n, times, type PostFormat } from "@/lib/metrics";
import { ago, greeting, showDate } from "@/lib/time";
import { Card, Kpi, RangeTabs, Ring } from "@/components/overview/bits";
import { EngagementChart } from "@/components/overview/engagement-chart";
import { TopContent, type TopRow } from "@/components/overview/top-content";
import { TargetEditor } from "@/components/overview/target-editor";

export const metadata = { title: "overview · teela social" };

export default async function Overview({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const viewer = await requireMember("viewer");
  const range = parseRange((await searchParams).r);
  const [channels, filter] = await Promise.all([getChannels(), getChannelFilter()]);
  const o = await loadOverview(range, filter);
  const chan = (id: string) => channels.find((c) => c.id === id) ?? { id, label: id, color: "#7d756b", ig_username: null, sort: 99 };
  const active = filter === "all" ? null : chan(filter);
  const name = viewer.email.split("@")[0].split(/[._-]/)[0];

  const header = (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-sm text-ink-3">{greeting()}, {name}</p>
        <h1 className="font-serif text-5xl leading-tight">{active ? active.label : "all accounts"}</h1>
      </div>
      <RangeTabs value={range} />
    </header>
  );

  if (active && !active.ig_username) {
    return (
      <div className="max-w-5xl">
        {header}
        <Card>
          <p className="text-sm text-ink-2">{active.label} is a manual channel — there&apos;s no API to pull numbers from.</p>
          <p className="mt-1 text-sm text-ink-3">plan and track it in the <Link className="text-accent" href="/planner">planner</Link>.</p>
        </Card>
      </div>
    );
  }

  const c = o.current, p = o.previous;
  if (c.posts.length === 0) {
    return (
      <div className="max-w-5xl">
        {header}
        <Card>
          <p className="text-sm text-ink-2">no posts in the last {range} days{active ? ` on ${active.label}` : ""}.</p>
          <p className="mt-1 text-sm text-ink-3">
            {o.lastPostAt
              ? `last post was ${ago(o.lastPostAt)}. try a longer range.`
              : "nothing has synced yet. once ig-sync runs, posts show up here."}
          </p>
        </Card>
      </div>
    );
  }

  const insight = insightSentence(o);
  const noCompare = p.posts.length && !o.prevInsightsReliable
    ? `previous ${range} days lack insights (instagram keeps them ~90 days)`
    : undefined;
  const fmtSplit = (Object.entries(c.formats) as [PostFormat, number][]).filter(([, v]) => v > 0).map(([k, v]) => `${v} ${k}${v === 1 ? "" : "s"}`).join(" · ");
  const seriesIds = active ? [active.id] : channels.map((x) => x.id);
  const series = seriesIds.map((id) => ({ id, label: chan(id).label, color: chan(id).color }));
  const days = o.byDay.map((d) => ({ ...d, label: showDate(d.day) }));
  const maxWk = Math.max(0, ...o.weekdays.map((w) => w.avgReach ?? 0));
  const best = [...o.weekdays].filter((w) => w.posts >= 1 && w.avgReach != null).sort((a, b) => b.avgReach! - a.avgReach!)[0];

  const rows: TopRow[] = c.posts.map((m) => {
    const med = o.medianByChannel[m.channel];
    return {
      id: m.id,
      caption: (m.caption ?? "").split("\n")[0].slice(0, 120),
      channel: { label: chan(m.channel).label, color: chan(m.channel).color },
      format: formatOf(m),
      date: showDate(m.ts),
      reach: m.reach,
      engagement: engagement(m),
      comments: m.comments ?? 0,
      saved: m.saved,
      shares: m.shares,
      vsTypical: m.reach != null && med ? m.reach / med : null,
    };
  });

  const { topPost, mostCommented } = o.highlights;

  return (
    <div className="max-w-6xl">
      {header}

      {insight && (
        <p className="mb-6 rounded-xl border border-line bg-surface-2 px-5 py-4 text-base leading-relaxed text-ink-2">{insight}</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="reach" value={n(c.reach)} change={o.prevInsightsReliable ? delta(c.reach, p.reach) : null} noCompare={noCompare} />
        <Kpi label="avg engagement / post" value={n(c.avgEngagement)} change={o.prevInsightsReliable ? delta(c.avgEngagement, p.avgEngagement) : null} noCompare={noCompare} sub="likes + comments + saves + shares" />
        <Kpi label="comments" value={n(c.comments)} change={delta(c.comments, p.posts.length ? p.comments : null)} />
        <Kpi label="posts" value={n(c.posts.length)} change={delta(c.posts.length, p.posts.length || null)} sub={fmtSplit} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="engagement by day posted" className="lg:col-span-2">
          <EngagementChart days={days} series={series} />
        </Card>
        <Card title="posting consistency · last 28 days">
          <div className="flex items-center gap-5">
            <Ring value={o.consistency.posts} target={o.consistency.target} />
            <div className="text-sm text-ink-2">
              <p>
                {o.consistency.posts >= o.consistency.target
                  ? "on target. keep it boring and consistent."
                  : `${o.consistency.target - o.consistency.posts} short of ${o.consistency.weeklyTarget}/week.`}
              </p>
              <p className="mt-1 text-xs text-ink-3">feed posts only, stories not counted</p>
            </div>
          </div>
          <div className="mt-4">
            {can(viewer, "owner") ? (
              <TargetEditor value={o.consistency.weeklyTarget} />
            ) : (
              <p className="text-xs text-ink-3">target: {o.consistency.weeklyTarget} / week</p>
            )}
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="best day to post · avg reach">
          {best ? (
            <>
              <ul className="space-y-1.5">
                {o.weekdays.map((w) => (
                  <li key={w.label} className="flex items-center gap-3 text-xs tabular">
                    <span className="w-8 text-ink-3">{w.label}</span>
                    <span className="h-3 flex-1">
                      {w.avgReach != null && (
                        <span
                          className="block h-full rounded-r"
                          style={{ width: `${(w.avgReach / maxWk) * 100}%`, background: w === best ? "var(--color-accent)" : "var(--color-surface-3)" }}
                          title={`${w.posts} post${w.posts === 1 ? "" : "s"}`}
                        />
                      )}
                    </span>
                    <span className="w-24 text-right text-ink-2">{w.avgReach == null ? "no posts" : `${n(w.avgReach)} · ${w.posts}p`}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-ink-3">
                {best.label} leads{best.posts < 3 ? `, but only ${best.posts} post${best.posts === 1 ? "" : "s"} — thin evidence` : ""}.
              </p>
            </>
          ) : (
            <p className="text-sm text-ink-3">no reach data in this range yet.</p>
          )}
        </Card>

        <Card title="highlights" className="lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-3">
            <Highlight label="top post" post={topPost} metric={topPost ? `${n(topPost.reach)} reach` : null} chan={chan} />
            <Highlight label="most commented" post={mostCommented} metric={mostCommented ? `${n(mostCommented.comments)} comments` : null} chan={chan} />
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-ink-3">strongest format</p>
              {o.strongest == null && o.formats.length > 0 ? (
                <p className="mt-2 text-sm text-ink-3">too few posts per format to call it in this range.</p>
              ) : o.strongest ? (
                <>
                  <p className="mt-2 font-serif text-3xl">{o.strongest.format}s</p>
                  <p className="mt-1 text-xs text-ink-3 tabular">
                    {n(o.strongest.avgReach)} avg reach over {o.strongest.posts} posts
                    {o.carouselVsReel != null && o.strongest.format === "carousel" ? ` · ${times(o.carouselVsReel)} reels` : ""}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-sm text-ink-3">needs at least 2 posts of a format.</p>
              )}
            </div>
          </div>
        </Card>
      </div>

      <Card title="top content" className="mt-4">
        <TopContent rows={rows} />
      </Card>
    </div>
  );
}

function Highlight({
  label, post, metric, chan,
}: {
  label: string;
  post: { id: string; caption: string | null; channel: string; ts: string } | null;
  metric: string | null;
  chan: (id: string) => { label: string; color: string };
}) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-[0.18em] text-ink-3">{label}</p>
      {post ? (
        <Link href={`/posts/${post.id}`} className="group mt-2 block">
          <p className="line-clamp-2 text-sm text-ink group-hover:text-accent">{(post.caption ?? "no caption").split("\n")[0]}</p>
          <p className="mt-1 text-xs text-ink-3 tabular">{metric} · {chan(post.channel).label} · {showDate(post.ts)}</p>
        </Link>
      ) : (
        <p className="mt-2 text-sm text-ink-3">nothing yet.</p>
      )}
    </div>
  );
}
