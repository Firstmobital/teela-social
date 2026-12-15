import Link from "next/link";
import { requireMember, can } from "@/lib/auth";
import { loadAccs, loadLive } from "@/lib/queries/app-data";
import { Audit } from "@/components/views/audit";

export const metadata = { title: "post audit · Social command center" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireMember("viewer");
  const { id } = await params;
  const [posts, accs] = await Promise.all([loadLive(365), loadAccs()]);
  const post = posts.find((p) => p.id === decodeURIComponent(id));
  if (!post)
    return (
      <section>
        <div className="crumb"><Link href="/posts"><button>← posts</button></Link> <span>post not found</span></div>
        <p className="empty">it may not have synced yet, or it belongs to an account that isn&apos;t mapped to a channel.</p>
      </section>
    );
  return <Audit post={post} siblings={posts.filter((p) => p.acct === post.acct)} accs={accs} canEdit={can(viewer, "editor")} />;
}
