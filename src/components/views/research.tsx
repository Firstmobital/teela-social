"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateItem } from "@/app/(app)/planner/actions";
import type { Item } from "@/components/planner/types";
import { useSaver } from "@/components/planner/use-saver";
import { useAi } from "@/components/ai/use-ai";
import { type Acc, accOf, useToast } from "@/components/ui/kit";
import { ItemDialog, type Draft } from "./item-dialog";

export function Research({ plan, accs, cur, canEdit }: { plan: Item[]; accs: Acc[]; cur: string; canEdit: boolean }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const xs = plan.filter((p) => p.stage === "research" && (cur === "all" || p.channel === cur));
  return (
    <section>
      <div className="vh"><div><h1>research</h1><p>angles, references, what&apos;s worked before. ready ones go to develop.</p></div></div>
      <div>
        {xs.length ? xs.map((p) => <Rs key={p.id} p={p} accs={accs} canEdit={canEdit} onOpen={() => setDraft(p)} />)
          : <p className="empty">nothing in research. move an idea here from the ideas page.</p>}
      </div>
      <ItemDialog draft={draft} accs={accs} canEdit={canEdit} onClose={() => setDraft(null)} />
    </section>
  );
}

function Rs({ p, accs, canEdit, onOpen }: { p: Item; accs: Acc[]; canEdit: boolean; onOpen: () => void }) {
  const [text, setText] = useState(p.research ?? "");
  const { save, flush } = useSaver(p.id, p.updated_at);
  const ai = useAi();
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  return (
    <div className="rs">
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div><b onClick={onOpen} style={{ cursor: "pointer", fontWeight: 600 }}>{p.title}</b><br /><small className="muted">{accOf(accs, p.channel).name} · {p.format ?? "—"} · {p.pillar ?? "—"}</small></div>
        {canEdit && (
          <div className="acts">
            <button className="ai" disabled={ai.status === "running"} onClick={async () => {
              await flush();
              const r = await ai.run({ kind: "research", itemId: p.id });
              if (!r?.text) return;
              const next = (text ? text + "\n\n" : "") + r.text.trim();
              setText(next);
              save({ research: next });
            }}>research with claude</button>
            <button className="pri" disabled={pending} onClick={() => start(async () => { await flush(); await updateItem(p.id, { stage: "develop" }); toast("moved to develop"); router.push(`/develop?item=${p.id}`); })}>develop →</button>
          </div>
        )}
      </div>
      <textarea value={text} disabled={!canEdit} onChange={(e) => { setText(e.target.value); save({ research: e.target.value || null }); }} onBlur={() => void flush()}
        placeholder="angles, references, competitor posts, notes from your own best posts…" aria-label="research notes" />
      {ai.status !== "idle" && (
        <div className="resp" style={{ background: "var(--soft)", borderColor: "var(--line)", color: "var(--ink)" }}>
          {ai.error ?? (ai.text || "thinking…")}
        </div>
      )}
    </div>
  );
}
