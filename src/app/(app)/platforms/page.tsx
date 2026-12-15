import { requireMember, can } from "@/lib/auth";
import { db } from "@/lib/db/sql";
import { loadAccs, loadLive } from "@/lib/queries/app-data";
import { loadItems } from "@/lib/queries/planner";
import { addDays, today } from "@/lib/time";
import { Platforms } from "@/components/views/platforms";

export const metadata = { title: "platforms · Social command center" };

export default async function Page() {
  const viewer = await requireMember("viewer");
  const [accs, posts, plan, fd] = await Promise.all([
    loadAccs(),
    loadLive(90),
    loadItems("all"),
    db()<{ channel: string; day: string; followers: number }[]>`
      select c.id as channel, f.day::text as day, f.followers from social.followers_daily f
      join social.accounts a on a.ig_id = f.ig_id
      join social.channels c on lower(c.ig_username) = lower(a.username)
      where f.day >= ${addDays(today(), -60)}::date order by f.day`,
  ]);
  // 30-day follower change: latest reading vs the last one on/before 30 days ago (or the earliest we have)
  const cut = addDays(today(), -30);
  const change: Record<string, { delta: number; days: number } | undefined> = {};
  for (const a of accs) {
    const s = fd.filter((r) => r.channel === a.id);
    const last = s.at(-1), base = [...s].reverse().find((r) => r.day <= cut) ?? s[0];
    if (last && base && base.day !== last.day)
      change[a.id] = { delta: last.followers - base.followers, days: Math.round((Date.parse(last.day) - Date.parse(base.day)) / 864e5) };
  }
  return <Platforms accs={accs} posts={posts} plan={plan} canEdit={can(viewer, "editor")} change={change} />;
}
