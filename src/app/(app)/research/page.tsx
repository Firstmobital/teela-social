import { Suspense } from "react";
import { requireMember, can } from "@/lib/auth";
import { getChannelFilter } from "@/lib/channels";
import { loadAccs } from "@/lib/queries/app-data";
import { loadItems } from "@/lib/queries/planner";
import { Research } from "@/components/views/research";

export const metadata = { title: "research · Social command center" };

export default async function Page() {
  const viewer = await requireMember("viewer");
  const [plan, accs, cur] = await Promise.all([loadItems("all"), loadAccs(), getChannelFilter()]);
  return <Suspense><Research plan={plan} accs={accs} cur={cur} canEdit={can(viewer, "editor")} /></Suspense>;
}
