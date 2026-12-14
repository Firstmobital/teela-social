import { requireMember } from "@/lib/auth";
import { Sidebar } from "@/components/shell/sidebar";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireMember("viewer");
  return (
    <div className="flex min-h-dvh">
      <Sidebar viewer={viewer} />
      <main className="min-w-0 flex-1 px-6 py-8 lg:px-10">{children}</main>
    </div>
  );
}
