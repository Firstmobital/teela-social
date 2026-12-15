import { Suspense } from "react";
import { requireMember, can } from "@/lib/auth";
import { getChannelFilter } from "@/lib/channels";
import { loadAccs, loadLive } from "@/lib/queries/app-data";
import { loadItems, loadLinkSuggestions } from "@/lib/queries/planner";
import { Calendar } from "@/components/views/calendar";

export const metadata = { title: "calendar · Social command center" };

export default async function Page({ searchParams }: { searchParams: Promise<{ item?: string }> }) {
  const viewer = await requireMember("viewer");
  const { item } = await searchParams;
  const [plan, posts, accs, cur, suggestions] = await Promise.all([
    loadItems("all"), loadLive(180), loadAccs(), getChannelFilter(), loadLinkSuggestions("all"),
  ]);
  return (
    <Suspense>
      <Calendar plan={plan} posts={posts} accs={accs} cur={cur} canEdit={can(viewer, "editor")} suggestions={suggestions} openId={item ?? null} />
    </Suspense>
  );
}
