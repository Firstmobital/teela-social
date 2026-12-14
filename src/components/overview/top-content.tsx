"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

export type TopRow = {
  id: string; caption: string; channel: { label: string; color: string }; format: string; date: string;
  reach: number | null; engagement: number; comments: number; saved: number | null; shares: number | null; vsTypical: number | null;
};

const COLS = [
  { key: "reach", label: "reach" },
  { key: "engagement", label: "engagement" },
  { key: "comments", label: "comments" },
  { key: "saved", label: "saves" },
  { key: "shares", label: "shares" },
  { key: "vsTypical", label: "vs typical" },
] as const;
type Key = (typeof COLS)[number]["key"];

const fmt = new Intl.NumberFormat("en-IN");
const show = (v: number | null) => (v == null ? "—" : fmt.format(v));

export function TopContent({ rows }: { rows: TopRow[] }) {
  const [sort, setSort] = useState<Key>("reach");
  const sorted = useMemo(() => [...rows].sort((a, b) => (b[sort] ?? -1) - (a[sort] ?? -1)).slice(0, 10), [rows, sort]);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm tabular">
        <thead>
          <tr className="text-left text-xs text-ink-3">
            <th className="py-2 pr-3 font-normal">post</th>
            {COLS.map((c) => (
              <th key={c.key} className="py-2 pl-3 text-right font-normal" aria-sort={sort === c.key ? "descending" : "none"}>
                <button onClick={() => setSort(c.key)} className={sort === c.key ? "text-ink" : "hover:text-ink-2"}>
                  {c.label}{sort === c.key ? " ↓" : ""}
                </button>
              </th>
            ))}
            <th className="py-2 pl-3" />
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.id} className="border-t border-line">
              <td className="max-w-80 py-2 pr-3">
                <p className="truncate text-ink">{r.caption || <span className="text-ink-3">no caption</span>}</p>
                <p className="flex items-center gap-1.5 text-xs text-ink-3">
                  <span className="size-1.5 rounded-full" style={{ background: r.channel.color }} aria-hidden />
                  {r.channel.label} · {r.format} · {r.date}
                </p>
              </td>
              <td className="py-2 pl-3 text-right">{show(r.reach)}</td>
              <td className="py-2 pl-3 text-right">{show(r.engagement)}</td>
              <td className="py-2 pl-3 text-right">{show(r.comments)}</td>
              <td className="py-2 pl-3 text-right">{show(r.saved)}</td>
              <td className="py-2 pl-3 text-right">{show(r.shares)}</td>
              <td className={`py-2 pl-3 text-right ${r.vsTypical == null ? "" : r.vsTypical >= 1 ? "text-good" : "text-ink-3"}`}>
                {r.vsTypical == null ? "—" : `${r.vsTypical.toFixed(1)}×`}
              </td>
              <td className="py-2 pl-3 text-right">
                <Link href={`/posts/${r.id}`} className="text-xs text-accent underline-offset-4 hover:underline">audit</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
