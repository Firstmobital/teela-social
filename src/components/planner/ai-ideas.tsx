"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createItem } from "@/app/(app)/planner/actions";
import { useAi } from "@/components/ai/use-ai";
import { AiOutput } from "@/components/ai/result";
import type { Ch, Item } from "./types";
import { input, pillarOptions } from "./fields";

type Idea = { title: string; format: NonNullable<Item["format"]>; pillar: NonNullable<Item["pillar"]>; why: string };

export function AiIdeas({ channels, defaultChannel }: { channels: Ch[]; defaultChannel: string }) {
  const [channel, setChannel] = useState(defaultChannel === "all" ? channels[0]?.id ?? "teela" : defaultChannel);
  const [pillar, setPillar] = useState("");
  const [hint, setHint] = useState("");
  const [added, setAdded] = useState<Set<number>>(new Set());
  const ai = useAi<{ ideas: Idea[] }>();
  const [pending, start] = useTransition();
  const router = useRouter();

  return (
    <div className="rounded-xl border border-line bg-surface-2 p-4">
      <p className="text-[11px] uppercase tracking-[0.18em] text-ink-3">✦ give me 5 ideas</p>
      <div className="mt-3 space-y-2">
        <select aria-label="channel" className={input} value={channel} onChange={(e) => setChannel(e.target.value)}>
          {channels.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <select aria-label="pillar" className={input} value={pillar} onChange={(e) => setPillar(e.target.value)}>
          <option value="">any pillar</option>
          {pillarOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <input aria-label="hint" className={input} placeholder="hint (optional): e.g. winter, couples, rait tasting menu" value={hint} onChange={(e) => setHint(e.target.value)} />
        <button
          disabled={ai.status === "running"}
          onClick={() => { setAdded(new Set()); void ai.run({ kind: "ideas", params: { channel, pillar: pillar || undefined, hint: hint || undefined } }); }}
          className="w-full rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-black disabled:opacity-50"
        >
          {ai.status === "running" ? "thinking…" : "give me 5"}
        </button>
      </div>
      <AiOutput status={ai.status} text="" error={ai.error} note={ai.note} onStop={ai.stop} />
      {ai.data?.ideas && (
        <ul className="mt-3 space-y-2">
          {ai.data.ideas.map((idea, k) => (
            <li key={k} className="rounded-md border border-line bg-surface p-2.5">
              <p className="text-sm leading-snug">{idea.title}</p>
              <p className="mt-0.5 text-[11px] text-ink-3">{idea.format} · {idea.pillar}</p>
              <p className="mt-1 text-xs text-ink-2">{idea.why}</p>
              <button
                disabled={pending || added.has(k)}
                className="mt-1.5 text-xs text-accent disabled:text-good"
                onClick={() => start(async () => {
                  const r = await createItem({ title: idea.title, channel, format: idea.format, pillar: idea.pillar, stage: "idea" });
                  if (r.ok) { setAdded((s) => new Set(s).add(k)); router.refresh(); }
                })}
              >
                {added.has(k) ? "✓ added" : "+ add to ideas"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
