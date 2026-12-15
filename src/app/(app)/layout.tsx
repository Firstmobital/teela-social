import { Suspense } from "react";
import { requireMember, can } from "@/lib/auth";
import { getChannelFilter } from "@/lib/channels";
import { loadAccs, loadShell } from "@/lib/queries/app-data";
import { Sidebar } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";
import { ToastProvider } from "@/components/ui/kit";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireMember("viewer");
  const [accs, cur] = await Promise.all([loadAccs(), getChannelFilter()]);
  const shell = await loadShell(cur);
  return (
    <ToastProvider>
      <div className="app">
        <Sidebar accs={accs} cur={cur} counts={shell.counts} next={shell.next} isOwner={can(viewer, "owner")} />
        <main>
          <Suspense><Topbar sync={shell.sync} postCount={shell.postCount} /></Suspense>
          {children}
        </main>
      </div>
    </ToastProvider>
  );
}
