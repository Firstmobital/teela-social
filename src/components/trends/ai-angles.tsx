"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createItem } from "@/app/(app)/planner/actions";
import { useAi } from "@/components/ai/use-ai";
import { AiOutput } from "@/components/ai/result";
import type { Format } from "@/lib/db/types";

type Angle = { title: string; why_now: string; format: Format; channel: string };

export function AiAngles({ channels, defaultChannel }: { channels: { id: string; label: string }[]; defaultChannel: string }) {
  const [channel, setChannel] = useState(defaultChannel === "all" ? "teela" : defaultChannel);
  const ai = useAi<{ angles: Angle[] }>();
  const [added, setAdded] = useState<Set<number>>(new Set());
  const [pending, start] = useTransition();
  const router = useRouter();
  const valid = new Set(channels.map((c) => c.id));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="channel" value={channel} onChange={(e) => setChannel(e.target.value)}
          className="rounded-md border border-line bg-surface px-2 py-1 text-sm">
          {channels.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <button disabled={ai.status === "running"} onClick={() => { setAdded(new Set()); void ai.run({ kind: "angles", params: { channel } }); }}
          className="rounded-md bg-accent px-3 py-1 text-sm font-medium text-black disabled:opacity-50">
          ✦ timely angles for the next two weeks
        </button>
      </div>
      <p className="mt-2 text-xs text-ink-3">ideas from claude using your key dates, the season and your best posts. not live trend data.</p>
      <AiOutput status={ai.status} text="" error={ai.error} note={ai.note} onStop={ai.stop} />
      {ai.data?.angles && (
        <ul className="mt-3 grid gap-2 md:grid-cols-2">
          {ai.data.angles.map((a, k) => {
            const ch = valid.has(a.channel) ? a.channel : channel;
            return (
              <li key={k} className="rounded-md border border-line bg-surface p-3">
                <p className="text-sm leading-snug">{a.title}</p>
                <p className="mt-0.5 text-[11px] text-ink-3">{a.format} · {ch}</p>
                <p className="mt-1 text-xs text-ink-2">{a.why_now}</p>
                <button disabled={pending || added.has(k)} className="mt-1.5 text-xs text-accent disabled:text-good"
                  onClick={() => start(async () => {
                    const r = await createItem({ title: a.title, channel: ch, format: a.format, stage: "idea" });
                    if (r.ok) { setAdded((s) => new Set(s).add(k)); router.refresh(); }
                  })}>
                  {added.has(k) ? "✓ added" : "+ add to ideas"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
