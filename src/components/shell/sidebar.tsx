"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { setChannel } from "@/app/actions";
import { type Acc, parse, sd } from "@/components/ui/kit";

type Next = { id: string; title: string; channel: string; format: string | null; stage: string; post_date: string } | null;

export function Sidebar({ accs, cur, counts, next, isOwner }: {
  accs: Acc[]; cur: string; counts: Record<string, number>; next: Next; isOwner: boolean;
}) {
  const path = usePathname();
  const router = useRouter();
  const [, start] = useTransition();
  const on = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/") || (href === "/posts" && path.startsWith("/posts")));
  const A = ({ href, children, sub, ct }: { href: string; children: React.ReactNode; sub?: boolean; ct?: number }) => (
    <Link href={href} className={[sub ? "sub" : "", on(href) ? "on" : ""].join(" ").trim() || undefined} aria-current={on(href) ? "page" : undefined}>
      {children}{ct != null && <span className="ct">{ct}</span>}
    </Link>
  );
  const accName = (id: string) => accs.find((a) => a.id === id)?.name ?? id;

  return (
    <aside>
      <div className="brand"><div className="logo">t</div><div><b>teela</b><small>command center</small></div></div>
      <select
        className="acsel"
        aria-label="account"
        value={cur}
        onChange={(e) => start(async () => { await setChannel(e.target.value); router.refresh(); })}
      >
        <option value="all">all accounts</option>
        {accs.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
      <div className="grp">analytics</div>
      <A href="/">overview</A>
      <A href="/platforms">platforms</A>
      <A href="/posts">posts</A>
      <div className="grp">strategy · content planner</div>
      <A href="/ideas" sub ct={counts.idea ?? 0}>ideas</A>
      <A href="/research" sub ct={counts.research ?? 0}>research</A>
      <A href="/develop" sub ct={counts.develop ?? 0}>develop</A>
      <A href="/film" sub ct={counts.film ?? 0}>film</A>
      <A href="/calendar" sub>calendar</A>
      <A href="/trends">trends &amp; angles</A>
      <div className="upnext">
        {next ? (
          <>
            <small>up next · {sd(parse(next.post_date))}</small>
            <b>{next.title}</b>
            <small>{accName(next.channel)} · {next.format ?? "—"} · {next.stage}</small>
            <button style={{ marginTop: 8 }} onClick={() => router.push(`/develop?item=${next.id}`)}>open details</button>
          </>
        ) : (
          <><small>up next</small><b>nothing dated yet</b></>
        )}
      </div>
      <div className="side-foot">
        {isOwner ? <Link href="/settings">settings</Link> : <span />}
        <form action="/auth/signout" method="post"><button>sign out</button></form>
      </div>
    </aside>
  );
}
