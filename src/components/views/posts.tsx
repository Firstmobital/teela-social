"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { type Acc, type LivePost, accOf, fN, medOf, sd, Thumb } from "@/components/ui/kit";

export function Posts({ posts, accs, cur }: { posts: LivePost[]; accs: Acc[]; cur: string }) {
  const q = (useSearchParams().get("q") ?? "").trim().toLowerCase();
  const [f, setF] = useState("");
  const [s, setS] = useState("date");
  let P = posts.filter((p) => cur === "all" || p.acct === cur);
  if (f) P = P.filter((p) => p.fmt === f);
  if (q) P = P.filter((p) => p.caption.toLowerCase().includes(q));
  if (s === "eng") P = [...P].sort((a, b) => b.eng - a.eng);
  if (s === "com") P = [...P].sort((a, b) => b.comments - a.comments);
  if (s === "reach") P = [...P].sort((a, b) => (b.reach ?? -1) - (a.reach ?? -1));
  if (s === "saves") P = [...P].sort((a, b) => (b.saved ?? -1) - (a.saved ?? -1));
  if (s === "shares") P = [...P].sort((a, b) => (b.shares ?? -1) - (a.shares ?? -1));
  const ts = P.map((p) => Date.parse(p.ts));

  return (
    <section>
      <div className="vh">
        <div><h1>posts</h1><p>{P.length} posts{P.length ? " from " + sd(new Date(Math.min(...ts))) + " to " + sd(new Date(Math.max(...ts))) : ""}</p></div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <select value={f} onChange={(e) => setF(e.target.value)} style={{ width: "auto" }} aria-label="format">
            <option value="">all formats</option><option>carousel</option><option>reel</option><option>static</option><option>story</option>
          </select>
          <select value={s} onChange={(e) => setS(e.target.value)} style={{ width: "auto" }} aria-label="sort">
            <option value="date">newest</option><option value="eng">most engagement</option><option value="com">most comments</option>
            <option value="reach">most reach</option><option value="saves">most saves</option><option value="shares">most shares</option>
          </select>
        </div>
      </div>
      <div className="card scroll">
        <table className="stack">
          <thead><tr><th>post</th><th>account</th><th>format</th><th>posted</th><th className="r">reach</th><th className="r">likes</th><th className="r">comments</th><th className="r">saves</th><th className="r">vs typical</th><th /></tr></thead>
          <tbody>
            {P.length ? P.map((p) => {
              const m = medOf(posts, p.acct).eng, r = m ? p.eng / m : 0;
              return (
                <tr key={p.id}>
                  <td data-l="post"><div className="tt"><Thumb fmt={p.fmt} /><div><b>{p.title}</b></div></div></td>
                  <td data-l="account">{accOf(accs, p.acct).name}</td>
                  <td data-l="format">{p.fmt}</td>
                  <td data-l="posted">{sd(p.ts)}</td>
                  <td data-l="reach" className="r">{p.reach != null ? fN(p.reach) : "–"}</td>
                  <td data-l="likes" className="r">{fN(p.likes)}</td>
                  <td data-l="comments" className="r">{fN(p.comments)}</td>
                  <td data-l="saves" className="r">{p.saved != null ? fN(p.saved) : "–"}</td>
                  <td data-l="vs typical" className="r" style={{ color: r >= 1 ? "#5f9e8a" : "var(--rust)" }}>
                    {m ? (r >= 1 ? "↑ " + r.toFixed(1) + "×" : "↓ " + Math.round((1 - r) * 100) + "%") : "–"}
                  </td>
                  <td className="r"><Link className="lnk" href={`/posts/${p.id}`}>audit</Link></td>
                </tr>
              );
            }) : <tr><td colSpan={10} className="empty">{posts.length ? "no posts match" : "no instagram posts synced yet"}</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}
