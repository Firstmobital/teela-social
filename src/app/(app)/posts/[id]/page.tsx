import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { getChannels } from "@/lib/channels";
import { loadPostWithChannel } from "@/lib/queries/posts";
import { checkCaption } from "@/lib/caption";
import { engagement, formatOf, known, median, n } from "@/lib/metrics";
import { showDate, showDateTime } from "@/lib/time";
import { Card } from "@/components/overview/bits";
import { RankingChart } from "@/components/audit/ranking-chart";

export const metadata = { title: "post audit · teela social" };

const METRICS = [
  { key: "reach", label: "reach" },
  { key: "saved", label: "saves" },
  { key: "shares", label: "shares" },
  { key: "likes", label: "likes" },
  { key: "comments", label: "comments" },
] as const;

export default async function Audit({ params }: { params: Promise<{ id: string }> }) {
  await requireMember("viewer");
  const { id } = await params;
  const [{ post, siblings }, channels] = await Promise.all([loadPostWithChannel(decodeURIComponent(id)), getChannels()]);
  if (!post) notFound();

  const ch = channels.find((c) => c.id === post.channel)!;
  const fmt = formatOf(post);
  const isStory = fmt === "story";
  // compare like with like: feed posts against feed posts, stories against stories
  const peers = siblings.filter((p) => (formatOf(p) === "story") === isStory);
  const others = peers.filter((p) => p.id !== post.id);

  const medians = Object.fromEntries(METRICS.map((m) => [m.key, median(known(others.map((p) => p[m.key])))])) as Record<(typeof METRICS)[number]["key"], number | null>;
  const withReach = others.filter((p) => p.reach != null);
  const beat = post.reach == null ? null : withReach.filter((p) => p.reach! > post.reach!).length;
  const similar = others
    .filter((p) => formatOf(p) === fmt && p.reach != null)
    .sort((a, b) => b.reach! - a.reach!)
    .slice(0, 3);
  const checks = checkCaption(post.caption);
  const points = peers
    .filter((p) => p.reach != null)
    .map((p) => ({ id: p.id, t: Date.parse(p.ts), reach: p.reach!, label: showDate(p.ts, true), caption: (p.caption ?? "").split("\n")[0].slice(0, 100) }));

  return (
    <div className="max-w-6xl">
      <Link href="/posts" className="text-sm text-ink-3 hover:text-ink-2">← posts</Link>
      <header className="mb-6 mt-2">
        <p className="flex items-center gap-2 text-sm text-ink-3">
          <span className="size-2 rounded-full" style={{ background: ch.color }} aria-hidden />
          {ch.label} · {fmt} · {showDateTime(post.ts)}
          {post.permalink && (
            <> · <a href={post.permalink} target="_blank" rel="noreferrer" className="text-accent hover:underline">open on instagram ↗</a></>
          )}
        </p>
        <h1 className="mt-1 line-clamp-2 font-serif text-4xl leading-tight">{(post.caption ?? "no caption").split("\n")[0]}</h1>
      </header>

      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {([
          ["reach", post.reach], ["views", post.views], ["likes", post.likes], ["comments", post.comments],
          ["saves", post.saved], ["shares", post.shares], ["engagement", engagement(post)],
        ] as const).map(([label, v]) => (
          <div key={label} className="rounded-xl border border-line bg-surface-2 px-4 py-3">
            <p className="text-[11px] uppercase tracking-[0.18em] text-ink-3">{label}</p>
            <p className="mt-1 font-serif text-2xl tabular">{n(v)}</p>
          </div>
        ))}
      </div>
      {post.insights_at == null && (
        <p className="mt-2 text-xs text-ink-3">no insights for this post: instagram only returns them for posts under 90 days old at sync time.</p>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title={`performance vs typical ${isStory ? "story" : "post"} on ${ch.label}`}>
          {others.length === 0 ? (
            <p className="text-sm text-ink-3">no other {isStory ? "stories" : "posts"} on this channel to compare with yet.</p>
          ) : (
            <ul className="space-y-3">
              {METRICS.map((m) => {
                const v = post[m.key];
                const med = medians[m.key];
                const scale = Math.max(v ?? 0, med ?? 0) * 1.25 || 1;
                const ratio = v != null && med ? v / med : null;
                return (
                  <li key={m.key} className="text-xs">
                    <div className="mb-1 flex justify-between tabular">
                      <span className="text-ink-2">{m.label}</span>
                      <span className={ratio == null ? "text-ink-3" : ratio >= 1 ? "text-good" : "text-ink-3"}>
                        {n(v)} {ratio != null ? `· ${ratio.toFixed(1)}× typical` : med == null ? "· no baseline" : ""}
                      </span>
                    </div>
                    <div className="relative h-2.5 rounded-sm bg-surface-3">
                      {v != null && (
                        <div className="h-full rounded-r" style={{ width: `${(v / scale) * 100}%`, background: ch.color }} />
                      )}
                      {med != null && (
                        <div
                          className="absolute -top-1 h-4.5 w-0.5 bg-ink"
                          style={{ left: `${(med / scale) * 100}%` }}
                          title={`median ${n(med)}`}
                          aria-label={`channel median ${n(med)}`}
                        />
                      )}
                    </div>
                  </li>
                );
              })}
              <li className="pt-1 text-[11px] text-ink-3">bar = this post · tick = channel median</li>
            </ul>
          )}
        </Card>

        <Card title="caption check">
          <ul className="space-y-2 text-sm">
            {checks.map((c) => (
              <li key={c.key} className="flex items-baseline justify-between gap-3">
                <span className="flex items-baseline gap-2">
                  <span className={c.ok ? "text-good" : "text-bad"} aria-label={c.ok ? "pass" : "fail"}>{c.ok ? "✓" : "✕"}</span>
                  {c.label}
                </span>
                <span className="text-xs text-ink-3 tabular">{c.detail}</span>
              </li>
            ))}
          </ul>
          <details className="mt-4 text-xs text-ink-3">
            <summary className="cursor-pointer">full caption</summary>
            <p className="mt-2 whitespace-pre-wrap text-ink-2">{post.caption || "no caption"}</p>
          </details>
        </Card>
      </div>

      <Card title="ranking on this channel" className="mt-4">
        {beat != null && withReach.length > 0 && (
          <p className="mb-3 text-sm text-ink-2">
            {beat === 0
              ? `the best-reaching ${isStory ? "story" : "post"} of ${withReach.length + 1} with data.`
              : `${beat} of your other ${withReach.length} ${isStory ? "stories" : "posts"} reached more.`}
          </p>
        )}
        <RankingChart points={points} currentId={post.id} color={ch.color} />
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title={`similar posts · top ${fmt}s by reach`}>
          {similar.length === 0 ? (
            <p className="text-sm text-ink-3">no other {fmt}s on this channel yet.</p>
          ) : (
            <ul className="space-y-3">
              {similar.map((p) => (
                <li key={p.id}>
                  <Link href={`/posts/${p.id}`} className="group block">
                    <p className="truncate text-sm group-hover:text-accent">{(p.caption ?? "no caption").split("\n")[0]}</p>
                    <p className="text-xs text-ink-3 tabular">{n(p.reach)} reach · {n(p.saved)} saves · {showDate(p.ts)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="ai audit">
          <p className="text-sm text-ink-3">the &ldquo;audit this post&rdquo; button arrives with the ai step.</p>
          <button disabled className="mt-3 cursor-not-allowed rounded-md border border-line px-3 py-1.5 text-sm text-ink-3">audit this post</button>
        </Card>
      </div>
    </div>
  );
}
