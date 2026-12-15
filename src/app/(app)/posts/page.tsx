import { Suspense } from "react";
import { requireMember } from "@/lib/auth";
import { getChannelFilter } from "@/lib/channels";
import { loadAccs, loadLive } from "@/lib/queries/app-data";
import { Posts } from "@/components/views/posts";

export const metadata = { title: "posts · Social command center" };

export default async function Page() {
  await requireMember("viewer");
  const [posts, accs, cur] = await Promise.all([loadLive(180), loadAccs(), getChannelFilter()]);
  return <Suspense><Posts posts={posts} accs={accs} cur={cur} /></Suspense>;
}
