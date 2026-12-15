"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { stime } from "@/components/ui/kit";

const SEARCHABLE = ["/posts", "/calendar", "/ideas"];

export function Topbar({ sync, postCount }: { sync: { at: string; ok: boolean } | null; postCount: number }) {
  const path = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const [q, setQ] = useState(params.get("q") ?? "");
  useEffect(() => setQ(params.get("q") ?? ""), [params]);

  const onInput = (v: string) => {
    setQ(v);
    const target = SEARCHABLE.includes(path) ? path : v ? "/posts" : path;
    const u = new URLSearchParams(target === path ? params : undefined);
    if (v) u.set("q", v); else u.delete("q");
    const url = `${target}${u.toString() ? "?" + u.toString() : ""}`;
    if (target === path) router.replace(url, { scroll: false }); else router.push(url);
  };

  const text = !sync
    ? "instagram not synced yet"
    : `instagram api${sync.ok ? " synced" : " (last sync had a problem)"} · ${stime(sync.at)} · ${postCount} posts`;
  const color = !sync ? "#a6a29a" : sync.ok ? "#6fa58b" : "#e47a45";

  return (
    <div className="topbar">
      <div className="search"><input value={q} onChange={(e) => onInput(e.target.value)} placeholder="search posts, ideas, captions" aria-label="search" /></div>
      <div className="sync"><span className="dot" style={{ background: color }} />{text}</div>
    </div>
  );
}
