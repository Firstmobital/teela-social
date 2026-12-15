"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { runReviewNow } from "@/app/(app)/actions";
import type { WeeklyReview as R } from "@/lib/queries/app-data";
import { sd, useToast } from "@/components/ui/kit";

const COLS: [keyof NonNullable<R["body"]>, string, string][] = [
  ["working", "what's working", "#5f9e8a"],
  ["not_working", "what's not", "var(--rust)"],
  ["work_on", "work on this week", "#c9a046"],
];

export function WeeklyReview({ review, isOwner }: { review: R | null; isOwner: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  const b = review?.body;
  const follow = b?.would_i_follow ?? "";
  const verdict = /^yes/i.test(follow) ? "#5f9e8a" : /^no/i.test(follow) ? "var(--rust)" : "#c9a046";
  const run = () => start(async () => {
    const r = await runReviewNow();
    if ("error" in r && r.error) return toast(r.error);
    toast("reviewing the page now. takes about a minute: reload after.");
    setTimeout(() => router.refresh(), 70000);
  });

  return (
    <div className="dark" style={{ marginBottom: 16 }}>
      <div className="vh" style={{ marginBottom: 8 }}>
        <div>
          <h3 style={{ margin: 0 }}>@teela.in, seen by a stranger</h3>
          <span style={{ color: "#9aa1b5", fontSize: 13 }}>
            {review?.body ? `week of ${sd(review.week_start + "T06:30:00Z")} · written by claude${b?.posts_seen ? ` after looking at the bio and last ${b.posts_seen} posts` : ""}` : "every monday morning"}
          </span>
        </div>
        {isOwner && <button className="ai" disabled={pending} onClick={run}>{pending ? "starting…" : "review now"}</button>}
      </div>
      {review?.error && (
        <p style={{ margin: "0 0 10px", color: "#e9b49a", fontSize: 14 }}>
          {b ? "this week's review failed" : "no review yet"}: {review.error}.
          {/ANTHROPIC_API_KEY|credits/i.test(review.error) ? " add an anthropic api key with credit in supabase → edge functions → secrets (ANTHROPIC_API_KEY), then press review now." : ""}
        </p>
      )}
      {!review && <p style={{ margin: 0 }}>the first review arrives monday at 9:07.</p>}
      {b && <>
        <p style={{ margin: "0 0 6px", fontSize: 16, lineHeight: 1.5, color: "#e9e4d8" }}>{b.first_impression}</p>
        <p style={{ margin: "0 0 12px", fontSize: 14 }}><b style={{ color: verdict }}>would i follow? </b><span style={{ color: "#c9c3b6" }}>{follow}</span></p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 12 }}>
          {COLS.map(([k, label, c]) => (
            <div key={k} className="sug" style={{ marginTop: 0, borderLeft: `3px solid ${c}` }}>
              <b style={{ marginBottom: 6 }}>{label}</b>
              {k === "work_on"
                ? <ol style={{ margin: 0, paddingLeft: 18, color: "#c9c3b6", fontSize: 14, display: "grid", gap: 4 }}>{(b[k] as string[]).map((t, i) => <li key={i}>{t}</li>)}</ol>
                : <ul style={{ margin: 0, paddingLeft: 18, color: "#c9c3b6", fontSize: 14, display: "grid", gap: 4 }}>{(b[k] as string[]).map((t, i) => <li key={i}>{t}</li>)}</ul>}
            </div>
          ))}
        </div>
        {b.grid && <p style={{ margin: "12px 0 0", fontSize: 13.5, color: "#9aa1b5" }}><b style={{ color: "#c9c3b6" }}>the grid: </b>{b.grid}</p>}
      </>}
    </div>
  );
}
