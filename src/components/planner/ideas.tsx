"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createItem, deleteItem, updateItem } from "@/app/(app)/planner/actions";
import type { Ch, Item } from "./types";
import { ChannelDot, input, pillarOptions } from "./fields";
import { AiSlot } from "./ai-slot";

export function Ideas({ items, channels, canEdit, defaultChannel }: { items: Item[]; channels: Ch[]; canEdit: boolean; defaultChannel: string }) {
  const ideas = items.filter((i) => i.stage === "idea");
  const [title, setTitle] = useState("");
  const [channel, setChannel] = useState(defaultChannel === "all" ? channels[0]?.id ?? "" : defaultChannel);
  const [pillar, setPillar] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const chan = (id: string) => channels.find((c) => c.id === id);

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      setErr(null);
      const r = await fn();
      if (!r.ok) setErr(r.error ?? "failed");
      router.refresh();
    });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div>
        {canEdit && (
          <form
            className="mb-5 flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!title.trim()) return;
              act(async () => {
                const r = await createItem({ title, channel, pillar: (pillar || null) as Item["pillar"], stage: "idea" });
                if (r.ok) setTitle("");
                return r;
              });
            }}
          >
            <input className={`${input} min-w-64 flex-1`} placeholder="quick idea… (enter to add)" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="idea" />
            <select aria-label="channel" className={`${input} w-auto`} value={channel} onChange={(e) => setChannel(e.target.value)}>
              {channels.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
            <select aria-label="pillar" className={`${input} w-auto`} value={pillar} onChange={(e) => setPillar(e.target.value)}>
              <option value="">pillar</option>
              {pillarOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <button disabled={pending || !title.trim()} className="rounded-md bg-accent px-4 text-sm font-medium text-black disabled:opacity-50">add</button>
          </form>
        )}
        {err && <p className="mb-3 text-sm text-bad">{err}</p>}
        {ideas.length === 0 ? (
          <p className="rounded-xl border border-line bg-surface-2 p-6 text-sm text-ink-3">no ideas parked. dump the half-formed ones here.</p>
        ) : (
          <ul className={`divide-y divide-line rounded-xl border border-line bg-surface-2 ${pending ? "opacity-70" : ""}`}>
            {ideas.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm">{i.title}</p>
                  <p className="flex items-center gap-1.5 text-xs text-ink-3"><ChannelDot ch={chan(i.channel)} />{chan(i.channel)?.label}{i.pillar ? ` · ${i.pillar}` : ""}</p>
                </div>
                {canEdit && (
                  <div className="flex shrink-0 gap-3 text-sm">
                    <button className="text-ink-3 hover:text-bad" onClick={() => confirm(`delete “${i.title}”?`) && act(() => deleteItem(i.id))}>drop</button>
                    <button className="text-accent" onClick={() => act(() => updateItem(i.id, { stage: "research" }))}>research →</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <AiSlot label="give me 5 ideas" hint="pick a pillar, channel and a hint; claude suggests five you can add here. arrives with the ai step." />
    </div>
  );
}
