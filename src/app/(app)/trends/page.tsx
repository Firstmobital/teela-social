import { requireMember, can } from "@/lib/auth";
import { getChannelFilter } from "@/lib/channels";
import { loadLive } from "@/lib/queries/app-data";
import { loadTrends } from "@/lib/queries/trends";
import { Trends } from "@/components/views/trends";

export const metadata = { title: "trends · Social command center" };

export default async function Page() {
  const viewer = await requireMember("viewer");
  const [posts, cur, data] = await Promise.all([loadLive(180), getChannelFilter(), loadTrends()]);
  return <Trends posts={posts} cur={cur} data={data} canEdit={can(viewer, "editor")} isOwner={can(viewer, "owner")} />;
}
