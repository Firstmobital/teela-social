import Link from "next/link";
import type { Viewer } from "@/lib/auth";
import { can } from "@/lib/auth";
import { getChannelFilter, getChannels } from "@/lib/channels";
import { upNext } from "@/lib/queries/plan";
import { showDate, today, addDays } from "@/lib/time";
import { NavLinks } from "./nav";
import { ChannelSwitcher } from "./channel-switcher";

export async function Sidebar({ viewer }: { viewer: Viewer }) {
  const [channels, filter] = await Promise.all([getChannels(), getChannelFilter()]);
  const next = await upNext(filter);
  const nav = [
    { href: "/", label: "overview" },
    { href: "/platforms", label: "platforms" },
    { href: "/posts", label: "posts" },
    { href: "/planner", label: "planner" },
    { href: "/trends", label: "trends & angles" },
    ...(can(viewer, "owner") ? [{ href: "/settings", label: "settings" }] : []),
  ];
  const chan = (id: string) => channels.find((c) => c.id === id);
  const when = (d: string) => (d === today() ? "today" : d === addDays(today(), 1) ? "tomorrow" : showDate(d));

  return (
    <aside className="flex w-60 shrink-0 flex-col gap-6 border-r border-line bg-surface p-4 max-md:hidden">
      <Link href="/" className="px-3 pt-1 font-serif text-2xl leading-none">teela social</Link>
      <NavLinks items={nav} />
      <div>
        <p className="mb-1 px-3 text-[11px] uppercase tracking-[0.18em] text-ink-3">account</p>
        <ChannelSwitcher channels={channels.map(({ id, label, color }) => ({ id, label, color }))} value={filter} />
      </div>
      <div className="rounded-lg border border-line bg-surface-2 p-3">
        <p className="text-[11px] uppercase tracking-[0.18em] text-ink-3">up next</p>
        {next ? (
          <Link href={`/planner?item=${next.id}`} className="mt-1.5 block">
            <span className="block text-sm leading-snug text-ink">{next.title}</span>
            <span className="mt-1 flex items-center gap-1.5 text-xs text-ink-3">
              <span className="size-1.5 rounded-full" style={{ background: chan(next.channel)?.color }} aria-hidden />
              {chan(next.channel)?.label ?? next.channel} · {next.format ?? "—"} · {when(next.post_date)}
            </span>
          </Link>
        ) : (
          <p className="mt-1.5 text-sm text-ink-3">nothing dated yet. put something on the calendar.</p>
        )}
      </div>
      <div className="mt-auto px-3 text-xs text-ink-3">
        <p className="truncate">{viewer.email}</p>
        <p>{viewer.role}</p>
        <form action="/auth/signout" method="post" className="mt-1">
          <button className="underline underline-offset-4 hover:text-ink-2">sign out</button>
        </form>
      </div>
    </aside>
  );
}
