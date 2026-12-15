"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createItem, updateItem } from "@/app/(app)/planner/actions";
import type { Item } from "@/components/planner/types";
import { useAi } from "@/components/ai/use-ai";
import { type Acc, accOf, FMT, PIL, useToast } from "@/components/ui/kit";
import { ItemDialog, type Draft } from "./item-dialog";

type Idea = { title: string; format: string; pillar: string; why: string };

export function Ideas({ plan, accs, cur, canEdit }: { plan: Item[]; accs: Acc[]; cur: string; canEdit: boolean }) {
  const q = (useSearchParams().get("q") ?? "").trim().toLowerCase();
  const [title, setTitle] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pil, setPil] = useState<string>(PIL[0]);
  const [acc, setAcc] = useState(cur === "all" ? accs[0]?.id ?? "teela" : cur);
  const [hint, setHint] = useState("");
  const [added, setAdded] = useState<Set<number>>(new Set());
  const ai = useAi<{ ideas: Idea[] }>();
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  let xs = plan.filter((p) => p.stage === "idea" && (cur === "all" || p.channel === cur));
  if (q) xs = xs.filter((p) => p.title.toLowerCase().includes(q));
  xs = [...xs].sort((a, b) => b.updated_at.localeCompare(a.updated_at));

  return (
    <section>
      <div className="vh"><div><h1>ideas</h1><p>dump everything here. move the good ones into research.</p></div></div>
      <div className="two">
        <div>
          {canEdit && (
            <form className="qa" onSubmit={(e) => {
              e.preventDefault();
              const t = title.trim();
              if (!t) return;
              setTitle("");
              start(async () => {
                const r = await createItem({ title: t, channel: cur === "all" ? "teela" : cur, format: "carousel", pillar: "luna", stage: "idea" });
                if (r.ok) router.refresh(); else toast(r.error);
              });
            }}>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="new idea…" aria-label="new idea" />
              <button className="pri" disabled={pending}>add</button>
            </form>
          )}
          <div className="il">
            {xs.length ? xs.map((p) => (
              <div key={p.id} className="ii">
                <div className="t" onClick={() => setDraft(p)}>
                  <b>{p.title}</b>
                  <small><span className="dot" style={{ background: accOf(accs, p.channel).c }} /> {accOf(accs, p.channel).name} · {p.format ?? "—"} · {p.pillar ?? "—"}</small>
                </div>
                {canEdit && <button onClick={() => start(async () => { await updateItem(p.id, { stage: "research" }); toast("moved to research"); router.refresh(); })}>research →</button>}
              </div>
            )) : <p className="empty">no ideas parked.</p>}
          </div>
        </div>
        <div className="dark" style={{ opacity: canEdit ? 1 : 0.5 }}>
          <h3>stuck? five ideas</h3>
          <p>built from your best-performing captions, in the teela voice.</p>
          <div className="row">
            <select value={pil} onChange={(e) => setPil(e.target.value)} aria-label="pillar">{PIL.map((x) => <option key={x}>{x}</option>)}</select>
            <select value={acc} onChange={(e) => setAcc(e.target.value)} aria-label="account">{accs.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
          </div>
          <input value={hint} onChange={(e) => setHint(e.target.value)} placeholder="lean into… (winter, nye, anniversary)" aria-label="hint" style={{ marginBottom: 8 }} />
          <button className="ai" style={{ width: "100%" }} disabled={!canEdit || ai.status === "running"}
            onClick={() => { setAdded(new Set()); void ai.run({ kind: "ideas", params: { channel: acc, pillar: pil, hint: hint.trim() || undefined } }); }}>
            {ai.status === "running" ? "thinking…" : "give me ideas"}
          </button>
          <div>
            {ai.error && <p style={{ marginTop: 8 }}>{ai.error}</p>}
            {ai.data?.ideas?.map((x, i) => (
              <div key={i} className="sug">
                <b>{x.title}</b><em>{x.format} · {x.pillar}</em>{x.why}<br />
                <button disabled={added.has(i)} onClick={() => start(async () => {
                  const r = await createItem({ title: x.title, channel: acc, pillar: (PIL as string[]).includes(x.pillar) ? (x.pillar as Item["pillar"]) : (pil as Item["pillar"]), format: (FMT as string[]).includes(x.format) ? (x.format as Item["format"]) : "carousel", stage: "idea" });
                  if (r.ok) { setAdded((s) => new Set(s).add(i)); router.refresh(); } else toast(r.error);
                })}>{added.has(i) ? "added" : "add to ideas"}</button>
              </div>
            ))}
          </div>
        </div>
      </div>
      <ItemDialog draft={draft} accs={accs} canEdit={canEdit} onClose={() => setDraft(null)} />
    </section>
  );
}
