import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { getChannelFilter, getChannels } from "@/lib/channels";
import { loadPlatforms, type PlatformCard } from "@/lib/queries/platforms";
import { n } from "@/lib/metrics";
import { ago, showDate } from "@/lib/time";
import { STAGES } from "@/lib/db/types";
import { Card } from "@/components/overview/bits";
import { FormatMix } from "@/components/format-mix";

export const metadata = { title: "platforms · teela social" };

export default async function Platforms() {
  await requireMember("viewer");
  const [channels, filter] = await Promise.all([getChannels(), getChannelFilter()]);
  const shown = filter === "all" ? channels : channels.filter((c) => c.id === filter);
  const cards = await loadPlatforms(shown);

  return (
    <div className="max-w-6xl">
      <header className="mb-8">
        <p className="text-sm text-ink-3">every account, side by side · reach and saves over the last 90 days</p>
        <h1 className="font-serif text-5xl leading-tight">platforms</h1>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        {cards.map((c) => <PlatformTile key={c.channel.id} c={c} />)}
      </div>
    </div>
  );
}

function Title({ c }: { c: PlatformCard }) {
  return (
    <div className="mb-4 flex items-center gap-2">
      <span className="size-2.5 rounded-full" style={{ background: c.channel.color }} aria-hidden />
      <h2 className="text-lg">{c.channel.label}</h2>
      {c.channel.ig_username && <span className="text-sm text-ink-3">@{c.channel.ig_username}</span>}
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: React.ReactNode }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-[0.18em] text-ink-3">{label}</p>
      <p className="mt-1 font-serif text-3xl leading-none tabular">{value}</p>
      {sub && <p className="mt-1 text-xs text-ink-3 tabular">{sub}</p>}
    </div>
  );
}

function PlatformTile({ c }: { c: PlatformCard }) {
  // manual channel (linkedin) or IG account not connected yet
  if (!c.acct) {
    const total = Object.values(c.planCounts).reduce((a, b) => a + (b ?? 0), 0);
    return (
      <Card>
        <Title c={c} />
        {c.channel.ig_username ? (
          <p className="mb-4 text-sm text-ink-2">
            not syncing yet. move its facebook page into the teela 2 portfolio and give the command-center system user insights access (see readme).
          </p>
        ) : (
          <p className="mb-4 text-sm text-ink-2">manual channel · no api, so these are planner counts.</p>
        )}
        {total ? (
          <ul className="grid grid-cols-4 gap-3 text-sm tabular">
            {STAGES.map((s) => (
              <li key={s}>
                <p className="text-[11px] text-ink-3">{s}</p>
                <p className="text-ink">{c.planCounts[s] ?? 0}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-3">nothing planned for this channel yet.</p>
        )}
      </Card>
    );
  }

  const change = c.change;
  return (
    <Card>
      <Title c={c} />
      <div className="grid grid-cols-3 gap-4">
        <Stat
          label="followers"
          value={n(c.followers)}
          sub={
            change == null ? (
              "change shows after a few days of syncs"
            ) : (
              <span className={change > 0 ? "text-good" : change < 0 ? "text-bad" : ""}>
                {change > 0 ? "+" : ""}{n(change, { compact: false })} in {c.changeDays}d
              </span>
            )
          }
        />
        <Stat label="avg reach" value={n(c.avgReach)} sub={`${c.posts} feed posts`} />
        <Stat label="avg saves" value={n(c.avgSaves, { digits: 1 })} />
      </div>

      <div className="mt-5">
        <p className="mb-1.5 text-[11px] uppercase tracking-[0.18em] text-ink-3">format mix</p>
        <FormatMix mix={c.mix} />
      </div>

      <div className="mt-5">
        <p className="text-[11px] uppercase tracking-[0.18em] text-ink-3">typical post · median reach {n(c.medianReach)}</p>
        {c.typical ? (
          <Link href={`/posts/${c.typical.id}`} className="group mt-1 block">
            <p className="truncate text-sm group-hover:text-accent">{(c.typical.caption ?? "no caption").split("\n")[0]}</p>
            <p className="text-xs text-ink-3 tabular">{n(c.typical.reach)} reach · {showDate(c.typical.ts)}</p>
          </Link>
        ) : (
          <p className="mt-1 text-sm text-ink-3">no reach data yet.</p>
        )}
      </div>

      <p className="mt-5 border-t border-line pt-3 text-xs text-ink-3">
        {c.lastSync ? (
          <>
            <span className={c.lastSync.ok ? "text-good" : "text-bad"}>{c.lastSync.ok ? "●" : "▲"} </span>
            last sync {ago(c.lastSync.at)}
            {c.lastSync.ok ? "" : ` · failed: ${(c.lastSync.message ?? "").slice(0, 120)}`}
            {c.lastSync.ok && !c.lastSync.mentions ? " · this account wasn't in it" : ""}
          </>
        ) : (
          "never synced"
        )}
      </p>
    </Card>
  );
}
