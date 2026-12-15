"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setChannel } from "@/app/actions";
import type { Item } from "@/components/planner/types";
import { type Acc, type LivePost, fN, medOf, todayS } from "@/components/ui/kit";
import { ItemDialog, type Draft } from "./item-dialog";

export function Platforms({ accs, posts, plan, canEdit, change }: {
  accs: Acc[]; posts: LivePost[]; plan: Item[]; canEdit: boolean; change: Record<string, { delta: number; days: number } | undefined>;
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const router = useRouter();
  const [, start] = useTransition();

  return (
    <section>
      <div className="vh"><div><h1>platforms</h1><p>live from instagram where connected; everything else runs from your planner.</p></div></div>
      <div className="plats">
        {accs.map((a) => {
          const xs = posts.filter((p) => p.acct === a.id), pl = plan.filter((p) => p.channel === a.id);
          const avg = (k: "likes" | "comments") => (xs.length ? xs.reduce((s, p) => s + p[k], 0) / xs.length : 0);
          const mix = (["carousel", "reel", "static"] as const).map((f) => ({ f, n: xs.filter((p) => p.fmt === f).length }));
          const ch = change[a.id];
          return (
            <div key={a.id} className="card plat">
              <div className="hd">
                <div className="av" style={{ background: a.c }}>{a.name[0]}</div>
                <div>
                  <b>@{a.name}</b><br />
                  <small className="muted">
                    {a.ig
                      ? xs.length || a.followers
                        ? `${a.followers ? fN(a.followers) + " followers" + (ch ? ` (${ch.delta >= 0 ? "+" : ""}${fN(ch.delta)} in ${ch.days}d)` : "") + " · " : ""}instagram api · ${xs.length} recent posts`
                        : "instagram api · not syncing yet (see readme)"
                      : "planner only, not linked to instagram"}
                  </small>
                </div>
              </div>
              {a.ig ? (
                <>
                  <div className="st">
                    <div><b>{fN(avg("likes"))}</b><span>avg likes</span></div>
                    <div><b>{fN(avg("comments"))}</b><span>avg comments</span></div>
                    <div><b>{fN(medOf(posts, a.id).eng)}</b><span>typical post</span></div>
                  </div>
                  <div className="mixbar">
                    {mix.map((m, i) => (m.n ? <i key={m.f} style={{ width: `${(m.n / xs.length) * 100}%`, background: ["var(--rust)", "#7f95c9", "#c9a046"][i] }} /> : null))}
                  </div>
                  <small className="muted">{mix.map((m) => m.n + " " + m.f + (m.n === 1 ? "" : "s")).join(" · ")}</small>
                </>
              ) : (
                <div className="st">
                  <div><b>{pl.filter((p) => p.stage !== "posted").length}</b><span>in planner</span></div>
                  <div><b>{pl.filter((p) => p.stage === "scheduled").length}</b><span>scheduled</span></div>
                  <div><b>{pl.filter((p) => p.stage === "posted").length}</b><span>posted</span></div>
                </div>
              )}
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                {a.ig && <button onClick={() => start(async () => { await setChannel(a.id); router.push("/posts"); router.refresh(); })}>see posts</button>}
                {canEdit && <button onClick={() => setDraft({ channel: a.id, stage: "develop", post_date: todayS(), format: "carousel", pillar: "luna" })}>plan a post</button>}
              </div>
            </div>
          );
        })}
      </div>
      <ItemDialog draft={draft} accs={accs} canEdit={canEdit} onClose={() => setDraft(null)} />
    </section>
  );
}
