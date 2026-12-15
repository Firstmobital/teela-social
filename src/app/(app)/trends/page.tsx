import { requireMember, can } from "@/lib/auth";
import { db } from "@/lib/db/sql";
import { getChannelFilter } from "@/lib/channels";
import { loadAccs, loadLive } from "@/lib/queries/app-data";
import { Trends } from "@/components/views/trends";

export const metadata = { title: "trends & angles · Social command center" };

export default async function Page() {
  const viewer = await requireMember("viewer");
  const [posts, accs, cur, tags] = await Promise.all([
    loadLive(180), loadAccs(), getChannelFilter(),
    db()<{ id: string; tag: string }[]>`select id, tag from social.tracked_tags order by tag`,
  ]);
  return <Trends posts={posts} cur={cur} tags={tags} canEdit={can(viewer, "editor")} channels={accs.map((a) => a.id)} />;
}
