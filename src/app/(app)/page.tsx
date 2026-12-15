import { requireMember, can } from "@/lib/auth";
import { getChannelFilter } from "@/lib/channels";
import { loadAccs, loadLive, loadWeeklyReview, loadWeeklyTarget } from "@/lib/queries/app-data";
import { Overview } from "@/components/views/overview";

export const metadata = { title: "overview · Social command center" };

// the prototype greets its owner by name
const GREET_NAME = "garvita";

export default async function Page() {
  const viewer = await requireMember("viewer");
  const [posts, accs, cur, target, review] = await Promise.all([loadLive(180), loadAccs(), getChannelFilter(), loadWeeklyTarget(), loadWeeklyReview()]);
  return <Overview posts={posts} accs={accs} cur={cur} target={target} canSetTarget={can(viewer, "owner")} canEdit={can(viewer, "editor")} name={GREET_NAME} review={review} />;
}
