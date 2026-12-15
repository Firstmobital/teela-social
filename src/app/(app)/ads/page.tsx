import { requireMember, can } from "@/lib/auth";
import { loadAds } from "@/lib/queries/ads";
import { Ads } from "@/components/views/ads";

export const metadata = { title: "ads · Social command center" };

export default async function Page() {
  const viewer = await requireMember("viewer");
  const { read, latestError, history } = await loadAds();
  return <Ads read={read} latestError={latestError} history={history} isOwner={can(viewer, "owner")} canEdit={can(viewer, "editor")} />;
}
