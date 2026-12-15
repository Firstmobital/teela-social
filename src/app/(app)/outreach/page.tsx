import { requireMember, can } from "@/lib/auth";
import { loadOutreach } from "@/lib/queries/outreach";
import { Outreach } from "@/components/views/outreach";

export const metadata = { title: "outreach · Social command center" };

export default async function Page() {
  const viewer = await requireMember("viewer");
  const contacts = await loadOutreach();
  return <Outreach contacts={contacts} canEdit={can(viewer, "editor")} isOwner={can(viewer, "owner")} />;
}
