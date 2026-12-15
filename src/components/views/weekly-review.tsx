"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { runReviewNow } from "@/app/(app)/actions";
import type { WeeklyReview as R } from "@/lib/queries/app-data";
import { sd, useToast } from "@/components/ui/kit";
import { AddIdea } from "@/components/ui/add-idea";

type Lens = "stranger" | "pro";
const UL = ({ items, ordered, add }: { items: string[]; ordered?: boolean; add?: string }) => {
  const st = { margin: 0, paddingLeft: 18, color: "#c9c3b6", fontSize: 14, display: "grid", gap: 4 } as const;
  const li = (t: string, i: number) => <li key={i}>{t}{add && <AddIdea text={t} source={add} />}</li>;
  return ordered ? <ol style={st}>{items.map(li)}</ol> : <ul style={st}>{items.map(li)}</ul>;
};
const Box = ({ label, c, children }: { label: string; c: string; children: React.ReactNode }) => (
  <div className="sug" style={{ marginTop: 0, borderLeft: `3px solid ${c}` }}><b style={{ marginBottom: 6 }}>{label}</b>{children}</div>
);
const GRID = { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 12 } as const;

export function WeeklyReview({ review, isOwner, canEdit }: { review: R | null; isOwner: boolean; canEdit: boolean }) {
  const [pending, start] = useTransition();
  const [lens, setLens] = useState<Lens>("stranger");
  const router = useRouter();
  const toast = useToast();
  const b = review?.body;
  const pro = b?.pro;
  const follow = b?.would_i_follow ?? "";
  const verdict = /^yes/i.test(follow) ? "#5f9e8a" : /^no/i.test(follow) ? "var(--rust)" : "#c9a046";
  const run = () => start(async () => {
    const r = await runReviewNow();
    if ("error" in r && r.error) return toast(r.error);
    toast("reviewing the page now. takes 1–2 minutes: reload after.");
    setTimeout(() => router.refresh(), 100000);
  });

  return (
    <div className="dark">
      <div className="vh" style={{ marginBottom: 10 }}>
        <div>
          <h3 style={{ margin: 0 }}>@teela.in, {lens === "pro" ? "seen by a brand strategist & marketer" : "seen by a stranger"}</h3>
          <span style={{ color: "#9aa1b5", fontSize: 13 }}>
            {review?.body ? `week of ${sd(review.week_start + "T06:30:00Z")} · written by claude${b?.posts_seen ? ` after looking at the bio and last ${b.posts_seen} posts` : ""}` : "every monday morning"}
          </span>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <div className="seg" role="tablist" style={{ background: "rgba(255,255,255,.08)" }}>
            {([["stranger", "a stranger"], ["pro", "a professional"]] as [Lens, string][]).map(([k, l]) => (
              <button key={k} role="tab" aria-selected={lens === k} onClick={() => setLens(k)}
                style={lens === k ? { background: "#e9e4d8", color: "#111a2c" } : { color: "#c9c3b6" }}>{l}</button>
            ))}
          </div>
          {isOwner && <button className="ai" disabled={pending} onClick={run}>{pending ? "starting…" : "review now"}</button>}
        </div>
      </div>
      {review?.error && (
        <p style={{ margin: "0 0 10px", color: "#e9b49a", fontSize: 14 }}>
          {b ? "this week's review failed" : "no review yet"}: {review.error}.
          {/ANTHROPIC_API_KEY|credits/i.test(review.error) ? " add an anthropic api key with credit in supabase → edge functions → secrets (ANTHROPIC_API_KEY), then press review now." : ""}
        </p>
      )}
      {!review && <p style={{ margin: 0 }}>the first review arrives monday at 9:07.</p>}

      {b && lens === "stranger" && <>
        <p style={{ margin: "0 0 6px", fontSize: 16, lineHeight: 1.5, color: "#e9e4d8" }}>{b.first_impression}</p>
        <p style={{ margin: "0 0 12px", fontSize: 14 }}><b style={{ color: verdict }}>would i follow? </b><span style={{ color: "#c9c3b6" }}>{follow}</span></p>
        <div style={GRID}>
          <Box label="what's working" c="#5f9e8a"><UL items={b.working} /></Box>
          <Box label="what's not" c="var(--rust)"><UL items={b.not_working} /></Box>
          <Box label="work on this week" c="#c9a046"><UL items={b.work_on} ordered add={canEdit ? `stranger review, week of ${sd(review!.week_start + "T06:30:00Z")}` : undefined} /></Box>
        </div>
        {b.grid && <p style={{ margin: "12px 0 0", fontSize: 13.5, color: "#9aa1b5" }}><b style={{ color: "#c9c3b6" }}>the grid: </b>{b.grid}</p>}
      </>}

      {b && lens === "pro" && (pro ? <>
        <p style={{ margin: "0 0 6px", fontSize: 16, lineHeight: 1.5, color: "#e9e4d8" }}>{pro.verdict}</p>
        <p style={{ margin: "0 0 12px", fontSize: 14, color: "#c9c3b6" }}><b style={{ color: "#e9e4d8" }}>positioning: </b>{pro.positioning}</p>
        <div style={GRID}>
          <Box label="brand & look" c="#7f95c9"><UL items={pro.brand} /></Box>
          <Box label="content strategy" c="#5f9e8a"><UL items={pro.content} /></Box>
          <Box label="post → booking" c="var(--rust)"><UL items={pro.conversion} /></Box>
          <Box label="priorities this week" c="#c9a046"><UL items={pro.priorities} ordered add={canEdit ? `professional review, week of ${sd(review!.week_start + "T06:30:00Z")}` : undefined} /></Box>
        </div>
      </> : <p style={{ margin: 0, color: "#c9c3b6" }}>the professional view starts with the next review. press review now to get it today.</p>)}
    </div>
  );
}
