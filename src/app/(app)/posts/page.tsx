import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { getChannelFilter, getChannels } from "@/lib/channels";
import { listPosts, PAGE_SIZE, SORTS, type Sort } from "@/lib/queries/posts";
import { n } from "@/lib/metrics";
import { showDate } from "@/lib/time";

export const metadata = { title: "posts · teela social" };

const FORMATS = ["carousel", "reel", "static", "story"];

type SP = { q?: string; format?: string; sort?: string; page?: string };

export default async function Posts({ searchParams }: { searchParams: Promise<SP> }) {
  await requireMember("viewer");
  const sp = await searchParams;
  const sort: Sort = sp.sort && sp.sort in SORTS ? (sp.sort as Sort) : "newest";
  const format = FORMATS.includes(sp.format ?? "") ? sp.format! : "";
  const page = Math.max(1, Number.parseInt(sp.page ?? "1") || 1);
  const q = (sp.q ?? "").slice(0, 100);

  const [channels, filter] = await Promise.all([getChannels(), getChannelFilter()]);
  const { rows, total } = await listPosts({ channel: filter, q, format, sort, page });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const chan = (id: string) => channels.find((c) => c.id === id);
  const href = (p: number) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (format) u.set("format", format);
    if (sort !== "newest") u.set("sort", sort);
    if (p > 1) u.set("page", String(p));
    const s = u.toString();
    return `/posts${s ? "?" + s : ""}`;
  };

  return (
    <div className="max-w-7xl">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-ink-3">{n(total, { compact: false })} post{total === 1 ? "" : "s"}{filter !== "all" ? ` on ${chan(filter)?.label}` : ""}</p>
          <h1 className="font-serif text-5xl leading-tight">posts</h1>
        </div>
        <form className="flex flex-wrap items-center gap-2 text-sm" action="/posts">
          <input
            name="q" defaultValue={q} placeholder="search captions" aria-label="search captions"
            className="w-56 rounded-md border border-line bg-surface-2 px-3 py-1.5 outline-none focus:border-accent"
          />
          <select name="format" defaultValue={format} aria-label="format" className="rounded-md border border-line bg-surface-2 px-2 py-1.5">
            <option value="">all formats</option>
            {FORMATS.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <select name="sort" defaultValue={sort} aria-label="sort" className="rounded-md border border-line bg-surface-2 px-2 py-1.5">
            {Object.keys(SORTS).map((s) => <option key={s} value={s}>{s === "newest" ? "newest" : `most ${s}`}</option>)}
          </select>
          <button className="rounded-md bg-surface-3 px-3 py-1.5 hover:bg-line">apply</button>
          {(q || format || sort !== "newest") && <Link href="/posts" className="text-ink-3 hover:text-ink-2">clear</Link>}
        </form>
      </header>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface-2 p-6 text-sm text-ink-3">
          {q || format ? "nothing matches those filters." : "no posts synced yet. once ig-sync runs they show up here."}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-surface-2">
          <table className="w-full text-sm tabular">
            <thead>
              <tr className="text-left text-xs text-ink-3">
                <th className="px-4 py-2.5 font-normal">post</th>
                <th className="px-3 py-2.5 font-normal">channel</th>
                <th className="px-3 py-2.5 font-normal">format</th>
                <th className="px-3 py-2.5 font-normal">date</th>
                {["reach", "views", "likes", "comments", "saves", "shares", "vs typical"].map((h) => (
                  <th key={h} className="px-3 py-2.5 text-right font-normal">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const c = chan(r.channel);
                const vs = r.reach != null && r.median_reach && r.fmt !== "story" ? r.reach / r.median_reach : null;
                return (
                  <tr key={r.id} className="border-t border-line hover:bg-surface-3/50">
                    <td className="max-w-80 px-4 py-2">
                      <Link href={`/posts/${r.id}`} className="block truncate hover:text-accent">
                        {(r.caption ?? "").split("\n")[0] || <span className="text-ink-3">no caption</span>}
                      </Link>
                    </td>
                    <td className="px-3 py-2">
                      <span className="flex items-center gap-1.5 text-ink-2">
                        <span className="size-2 rounded-full" style={{ background: c?.color }} aria-hidden />{c?.label}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-ink-2">{r.fmt}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-ink-2">{showDate(r.ts, true)}</td>
                    <td className="px-3 py-2 text-right">{n(r.reach)}</td>
                    <td className="px-3 py-2 text-right">{n(r.views)}</td>
                    <td className="px-3 py-2 text-right">{n(r.likes)}</td>
                    <td className="px-3 py-2 text-right">{n(r.comments)}</td>
                    <td className="px-3 py-2 text-right">{n(r.saved)}</td>
                    <td className="px-3 py-2 text-right">{n(r.shares)}</td>
                    <td className={`px-3 py-2 text-right ${vs == null ? "text-ink-3" : vs >= 1 ? "text-good" : "text-ink-3"}`}>
                      {vs == null ? "—" : `${vs.toFixed(1)}×`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <nav className="mt-4 flex items-center justify-between text-sm text-ink-3" aria-label="pagination">
          {page > 1 ? <Link href={href(page - 1)} className="hover:text-ink">← previous</Link> : <span />}
          <span className="tabular">page {page} of {pages}</span>
          {page < pages ? <Link href={href(page + 1)} className="hover:text-ink">next →</Link> : <span />}
        </nav>
      )}
      <p className="mt-3 text-xs text-ink-3">vs typical = this post&apos;s reach ÷ its channel&apos;s median feed-post reach. reach older than 90 days at sync time isn&apos;t available from instagram.</p>
    </div>
  );
}
