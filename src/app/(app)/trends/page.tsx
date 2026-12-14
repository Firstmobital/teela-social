import Link from "next/link";
import { requireMember, can } from "@/lib/auth";
import { getChannelFilter, getChannels } from "@/lib/channels";
import { loadMedia } from "@/lib/queries/media";
import { db } from "@/lib/db/sql";
import { formatOf, known, mean, median, n } from "@/lib/metrics";
import { hashtags, wordStats } from "@/lib/words";
import { addDays, istDayStart, today } from "@/lib/time";
import { Card } from "@/components/overview/bits";
import { AddTag, RemoveTag } from "@/components/trends/tag-form";
import { AiAngles } from "@/components/trends/ai-angles";

export const metadata = { title: "trends & angles · teela social" };

export default async function Trends() {
  const viewer = await requireMember("viewer");
  const [channels, filter] = await Promise.all([getChannels(), getChannelFilter()]);
  const [media, tags] = await Promise.all([
    loadMedia({ since: istDayStart(addDays(today(), -179)), channel: filter }),
    db()<{ id: string; tag: string }[]>`select id, tag from social.tracked_tags order by tag`,
  ]);
  const feed = media.filter((m) => formatOf(m) !== "story");
  const med = median(known(feed.map((p) => p.reach)));
  const words = wordStats(feed, 2, med).slice(0, 20);
  const maxWord = Math.max(1, ...words.map((w) => w.avgReach));

  const tagRows = tags.map((t) => {
    const using = feed.filter((p) => hashtags(p.caption).includes(t.tag));
    const avg = mean(known(using.map((p) => p.reach)));
    return { ...t, posts: using.length, avg, vs: avg != null && med ? avg / med : null };
  });
  const canEdit = can(viewer, "editor");
  const scope = filter === "all" ? "all accounts" : channels.find((c) => c.id === filter)?.label;

  return (
    <div className="max-w-6xl">
      <header className="mb-8">
        <p className="text-sm text-ink-3">{scope} · feed posts from the last 180 days · median reach {n(med)}</p>
        <h1 className="font-serif text-5xl leading-tight">trends &amp; angles</h1>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="words that pull reach">
          {words.length === 0 ? (
            <p className="text-sm text-ink-3">needs more posts with reach data: a word has to appear in at least 2 posts.</p>
          ) : (
            <>
              <ol className="space-y-1.5">
                {words.map((w) => (
                  <li key={w.word} className="grid grid-cols-[7rem_1fr_6.5rem] items-center gap-3 text-xs tabular">
                    <Link href={`/posts?q=${encodeURIComponent(w.word)}`} className="truncate text-sm text-ink hover:text-accent">{w.word}</Link>
                    <span className="h-2.5">
                      <span className="block h-full rounded-r" style={{ width: `${(w.avgReach / maxWord) * 100}%`, background: w.vsMedian != null && w.vsMedian >= 1 ? "var(--color-accent)" : "var(--color-surface-3)" }} />
                    </span>
                    <span className="text-right text-ink-2">{n(w.avgReach)} · {w.posts}p{w.vsMedian != null ? ` · ${w.vsMedian.toFixed(1)}×` : ""}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-xs text-ink-3">avg reach of posts using the word · posts · vs median. correlation, not cause: a word riding on one viral post will look great.</p>
            </>
          )}
        </Card>

        <Card title="tracked hashtags · how your posts using them did">
          {canEdit && <div className="mb-4"><AddTag /></div>}
          {tagRows.length === 0 ? (
            <p className="text-sm text-ink-3">no hashtags tracked yet.{canEdit ? " add one above." : ""}</p>
          ) : (
            <table className="w-full text-sm tabular">
              <thead><tr className="text-left text-xs text-ink-3">
                <th className="py-1.5 font-normal">tag</th><th className="py-1.5 text-right font-normal">posts</th>
                <th className="py-1.5 text-right font-normal">avg reach</th><th className="py-1.5 text-right font-normal">vs median</th><th />
              </tr></thead>
              <tbody>
                {tagRows.map((t) => (
                  <tr key={t.id} className="border-t border-line">
                    <td className="py-1.5"><Link href={`/posts?q=${encodeURIComponent("#" + t.tag)}`} className="hover:text-accent">#{t.tag}</Link></td>
                    <td className="py-1.5 text-right text-ink-2">{t.posts}</td>
                    <td className="py-1.5 text-right text-ink-2">{n(t.avg)}</td>
                    <td className={`py-1.5 text-right ${t.vs == null ? "text-ink-3" : t.vs >= 1 ? "text-good" : "text-ink-3"}`}>{t.vs == null ? "—" : `${t.vs.toFixed(1)}×`}</td>
                    <td className="py-1.5 pl-2 text-right">{canEdit && <RemoveTag id={t.id} tag={t.tag} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="mt-3 text-xs text-ink-3">only your own posts. instagram doesn&apos;t give hashtag-wide data to this app.</p>
        </Card>
      </div>

      <Card title="timely angles" className="mt-4">
        {canEdit ? (
          <AiAngles channels={channels.map(({ id, label }) => ({ id, label }))} defaultChannel={filter} />
        ) : (
          <p className="text-sm text-ink-3">ai needs editor access.</p>
        )}
        <p className="mt-3 text-xs text-ink-3">key dates feed this. {can(viewer, "owner") ? <Link href="/settings#key-dates" className="text-accent">add them in settings</Link> : "the owner adds them in settings"}.</p>
      </Card>
    </div>
  );
}
