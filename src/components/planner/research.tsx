"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateItem } from "@/app/(app)/planner/actions";
import type { Ch, Item } from "./types";
import { useSaver, SavedLabel } from "./use-saver";
import { ChannelDot, input } from "./fields";
import { useAi } from "@/components/ai/use-ai";
import { AiOutput } from "@/components/ai/result";

export function Research({ items, channels, canEdit }: { items: Item[]; channels: Ch[]; canEdit: boolean }) {
  const list = items.filter((i) => i.stage === "research");
  if (!list.length)
    return <p className="rounded-xl border border-line bg-surface-2 p-6 text-sm text-ink-3">nothing in research. send an idea over with “research →”.</p>;
  return (
    <div className="space-y-4">
      {list.map((i) => <ResearchCard key={i.id} item={i} ch={channels.find((c) => c.id === i.channel)} canEdit={canEdit} />)}
    </div>
  );
}

function ResearchCard({ item, ch, canEdit }: { item: Item; ch?: Ch; canEdit: boolean }) {
  const [text, setText] = useState(item.research ?? "");
  const { save, flush, state } = useSaver(item.id, item.updated_at);
  const [pending, start] = useTransition();
  const router = useRouter();
  const ai = useAi();
  const runResearch = async () => {
    await flush();
    const r = await ai.run({ kind: "research", itemId: item.id });
    if (!r?.text) return;
    // append, never overwrite what's already there
    const next = (text.trim() ? text.trimEnd() + "\n\n" : "") + "— claude, " + new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).toLowerCase() + " (ideas, not facts) —\n" + r.text.trim();
    setText(next);
    save({ research: next });
    ai.reset();
  };
  return (
    <section className="rounded-xl border border-line bg-surface-2 p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg">{item.title}</h3>
          <p className="flex items-center gap-1.5 text-xs text-ink-3"><ChannelDot ch={ch} />{ch?.label}{item.format ? ` · ${item.format}` : ""}{item.pillar ? ` · ${item.pillar}` : ""}</p>
        </div>
        {canEdit && (
          <button
            disabled={pending}
            className="shrink-0 text-sm text-accent"
            onClick={() => start(async () => { await flush(); await updateItem(item.id, { stage: "develop" }); router.push(`/planner?tab=develop&item=${item.id}`); })}
          >
            develop →
          </button>
        )}
      </div>
      <div className="grid gap-3 lg:grid-cols-[1fr_260px]">
        <div>
          <textarea
            rows={7}
            className={input}
            disabled={!canEdit}
            placeholder="references, what competitors did, angles, what to borrow, what to avoid…"
            value={text}
            onChange={(e) => { setText(e.target.value); save({ research: e.target.value || null }); }}
            onBlur={() => void flush()}
            aria-label={`research notes for ${item.title}`}
          />
          <SavedLabel state={state} />
        </div>
        <div className="rounded-xl border border-line p-3">
          {canEdit ? (
            <button disabled={ai.status === "running"} onClick={runResearch}
              className="rounded-md border border-line px-3 py-1 text-sm hover:bg-surface-3 disabled:opacity-50">✦ research this</button>
          ) : <p className="text-xs text-ink-3">ai needs editor access.</p>}
          <p className="mt-1.5 text-xs text-ink-3">appends angles, hooks, what to borrow and what to avoid to the notes.</p>
          <AiOutput status={ai.status} text={ai.text} error={ai.error} note={ai.note} onStop={ai.stop} />
        </div>
      </div>
    </section>
  );
}
