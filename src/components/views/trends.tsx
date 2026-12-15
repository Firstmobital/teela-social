"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addTag, removeTag } from "@/app/(app)/trends/actions";
import { createItem, updateItem } from "@/app/(app)/planner/actions";
import type { Item } from "@/components/planner/types";
import { useAi } from "@/components/ai/use-ai";
import { tokens, hashtags } from "@/lib/words";
import { type LivePost, FMT, fN, useToast } from "@/components/ui/kit";

type Angle = { title: string; why_now: string; format: string; channel: string };

export function Trends({ posts, cur, tags, canEdit, channels }: {
  posts: LivePost[]; cur: string; tags: { id: string; tag: string }[]; canEdit: boolean; channels: string[];
}) {
  const P = posts.filter((p) => cur === "all" || p.acct === cur);
  const m: Record<string, number[]> = {};
  P.forEach((p) => tokens(p.caption).forEach((w) => (m[w] ||= []).push(p.eng)));
  const rows = Object.entries(m).filter(([, v]) => v.length >= 2).map(([w, v]) => ({ w, n: v.length, a: v.reduce((s, x) => s + x, 0) / v.length }))
    .sort((a, b) => b.a - a.a).slice(0, 10);
  const mx = Math.max(...rows.map((r) => r.a), 1);

  const [tagIn, setTagIn] = useState("");
  const [added, setAdded] = useState<Set<number>>(new Set());
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  const ai = useAi<{ angles: Angle[] }>();
  const chan = cur === "all" ? "teela" : cur;

  return (
    <section>
      <div className="vh"><div><h1>trends &amp; angles</h1><p>what your own audience responds to, the hashtags you&apos;re watching, and timely angles to try.</p></div></div>
      <div className="two">
        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <div className="card">
            <h3>words that pull engagement</h3>
            <p className="muted" style={{ fontSize: 13, margin: "-4px 0 12px" }}>themes from your own captions, ranked by average engagement on posts that use them.</p>
            <div>
              {rows.length ? rows.map((r, i) => (
                <div key={r.w} className="wrow">
                  <span>{r.w} <small className="muted">({r.n})</small></span>
                  <i className={i < 3 ? "hi" : ""} style={{ width: `${Math.max(3, (r.a / mx) * 100)}%` }} />
                  <b>{fN(r.a)}</b>
                </div>
              )) : <p className="empty">needs more posts to spot patterns.</p>}
            </div>
          </div>
          <div className="card">
            <h3>tracked hashtags</h3>
            <div className="tags">
              {tags.length ? tags.map((t) => {
                const used = P.filter((p) => hashtags(p.caption).includes(t.tag));
                return (
                  <span key={t.id} className="tag">
                    #{t.tag} <small className="muted">{used.length ? `${used.length} of your posts · ${fN(used.reduce((s, p) => s + p.eng, 0) / used.length)} avg` : "not used yet"}</small>
                    {canEdit && <button aria-label={`stop tracking ${t.tag}`} onClick={() => start(async () => { await removeTag(t.id); router.refresh(); })}>×</button>}
                  </span>
                );
              }) : <p className="empty">no hashtags tracked yet.</p>}
            </div>
            {canEdit && (
              <form className="qa" style={{ margin: 0 }} onSubmit={(e) => {
                e.preventDefault();
                const v = tagIn.trim();
                if (!v) return;
                setTagIn("");
                start(async () => { const r = await addTag(v); if (r.ok) router.refresh(); else toast(r.error); });
              }}>
                <input value={tagIn} onChange={(e) => setTagIn(e.target.value)} placeholder="add a hashtag, like jaipurstaycation" aria-label="hashtag" />
                <button disabled={pending}>track</button>
              </form>
            )}
            <p className="muted" style={{ fontSize: 13, margin: "8px 0 0" }}>shows how your own posts did when they used each tag. instagram doesn&apos;t share hashtag volumes through this connection.</p>
          </div>
        </div>
        <div className="dark" style={{ opacity: canEdit ? 1 : 0.5 }}>
          <h3>timely angles</h3>
          <p>claude suggests angles for the next two weeks from your dates, the season and what&apos;s worked for you. ideas only, not live trend data.</p>
          <button className="ai" style={{ width: "100%" }} disabled={!canEdit || ai.status === "running"}
            onClick={() => { setAdded(new Set()); void ai.run({ kind: "angles", params: { channel: chan } }); }}>
            {ai.status === "running" ? "thinking…" : "suggest angles"}
          </button>
          <div>
            {ai.error && <p style={{ marginTop: 8 }}>{ai.error}</p>}
            {ai.data?.angles?.map((x, i) => (
              <div key={i} className="sug">
                <b>{x.title}</b><em>{x.format}</em>{x.why_now}<br />
                <button disabled={added.has(i)} onClick={() => start(async () => {
                  const r = await createItem({
                    title: x.title, channel: channels.includes(x.channel) ? x.channel : chan,
                    format: (FMT as string[]).includes(x.format) ? (x.format as Item["format"]) : "carousel", stage: "idea",
                  });
                  if (r.ok) { if (x.why_now) await updateItem(r.id, { notes: x.why_now }); setAdded((s) => new Set(s).add(i)); router.refresh(); }
                  else toast(r.error);
                })}>{added.has(i) ? "added" : "add to ideas"}</button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
