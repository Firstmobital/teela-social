import { requireMember, can } from "@/lib/auth";
import { getChannelFilter } from "@/lib/channels";
import { loadAccs } from "@/lib/queries/app-data";
import { loadItems } from "@/lib/queries/planner";
import { Develop } from "@/components/views/develop";

export const metadata = { title: "develop · Social command center" };

export default async function Page({ searchParams }: { searchParams: Promise<{ item?: string; step?: string }> }) {
  const viewer = await requireMember("viewer");
  const sp = await searchParams;
  const [plan, accs, cur] = await Promise.all([loadItems("all"), loadAccs(), getChannelFilter()]);
  const item = sp.item && plan.some((p) => p.id === sp.item) ? sp.item : null;
  const step = Math.min(4, Math.max(0, Number(sp.step) || 0));
  return <Develop plan={plan} accs={accs} cur={cur} canEdit={can(viewer, "editor")} selected={item} step0={step} />;
}
