"use client";

import { useState } from "react";
import type { TaskKind } from "@/lib/ai/tasks";
import { useAi } from "@/components/ai/use-ai";
import { AiOutput, CopyButton } from "@/components/ai/result";
import type { Item, Shot } from "./types";

const TABS: Record<string, { kind: TaskKind; label: string }[]> = {
  write: [
    { kind: "hooks", label: "draft hooks" },
    { kind: "script", label: "draft script" },
    { kind: "caption", label: "write caption" },
    { kind: "shots", label: "plan shots" },
  ],
  improve: [
    { kind: "sharpen_hook", label: "sharpen hook" },
    { kind: "tighten_script", label: "tighten script" },
    { kind: "fix_caption", label: "fix caption" },
  ],
  repurpose: [
    { kind: "to_carousel", label: "to carousel" },
    { kind: "to_linkedin", label: "to linkedin founder post" },
    { kind: "to_reel", label: "to reel" },
  ],
};

// which field a text result can be dropped into
const USE_AS: Partial<Record<TaskKind, "hook" | "script" | "caption">> = {
  script: "script", caption: "caption", tighten_script: "script", fix_caption: "caption", sharpen_hook: "hook",
};

export function ClaudePanel({ item, canEdit, beforeRun, set }: {
  item: Item;
  canEdit: boolean;
  beforeRun: () => Promise<void>;
  set: <K extends keyof Item>(k: K, v: Item[K]) => void;
}) {
  const [tab, setTab] = useState<keyof typeof TABS>("write");
  const ai = useAi<{ hooks?: string[]; shots?: string[] }>();
  const [applied, setApplied] = useState<string | null>(null);

  const go = async (kind: TaskKind) => {
    setApplied(null);
    await beforeRun(); // make sure the server sees the latest text
    const r = await ai.run({ kind, itemId: item.id });
    if (!r?.data) return;
    // json tasks write straight into the item
    if (kind === "hooks" && r.data.hooks?.length) {
      set("hooks", [...item.hooks, ...r.data.hooks]);
      setApplied(`added ${r.data.hooks.length} hooks to options`);
    }
    if (kind === "shots" && r.data.shots?.length) {
      const add: Shot[] = r.data.shots.map((text) => ({ text, done: false }));
      set("shots", [...item.shots, ...add]);
      setApplied(`added ${add.length} shots`);
    }
  };

  if (!canEdit)
    return (
      <aside className="rounded-xl border border-line p-4 max-xl:hidden">
        <p className="text-[11px] uppercase tracking-[0.18em] text-ink-3">claude</p>
        <p className="mt-2 text-xs text-ink-3">needs editor access.</p>
      </aside>
    );

  const useAs = ai.kind ? USE_AS[ai.kind] : undefined;
  const firstLine = ai.text.split("\n").find((l) => l.trim())?.trim() ?? "";

  return (
    <aside className="min-w-0 rounded-xl border border-line bg-surface-2 p-4 lg:col-start-2 xl:sticky xl:top-6 xl:col-start-3 xl:self-start">
      <p className="text-[11px] uppercase tracking-[0.18em] text-ink-3">✦ claude</p>
      <div className="mt-2 flex gap-1 text-sm" role="tablist">
        {Object.keys(TABS).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`rounded-md px-2 py-1 ${tab === t ? "bg-surface-3 text-ink" : "text-ink-3 hover:text-ink-2"}`}>{t}</button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {TABS[tab].map((a) => (
          <button key={a.kind} disabled={ai.status === "running"} onClick={() => go(a.kind)}
            className="rounded-md border border-line px-2.5 py-1 text-xs hover:bg-surface-3 disabled:opacity-50">
            {a.label}
          </button>
        ))}
      </div>
      <AiOutput status={ai.status} text={ai.text} error={ai.error} note={ai.note} onStop={ai.stop} />
      {applied && <p className="mt-2 text-xs text-good">{applied}</p>}
      {ai.status === "done" && ai.text && (
        <div className="mt-2 flex flex-wrap gap-3">
          {useAs && (
            <button className="text-xs text-accent hover:underline"
              onClick={() => { set(useAs, useAs === "hook" ? firstLine : ai.text.trim()); setApplied(`set as ${useAs}${useAs === "hook" ? " (first line)" : ""}`); }}>
              use as {useAs}
            </button>
          )}
          {ai.kind === "sharpen_hook" && (
            <button className="text-xs text-ink-2 hover:text-ink"
              onClick={() => { const lines = ai.text.split("\n").map((l) => l.trim()).filter(Boolean); set("hooks", [...item.hooks, ...lines]); setApplied(`added ${lines.length} to hook options`); }}>
              add all to options
            </button>
          )}
          <CopyButton text={ai.text} />
        </div>
      )}
      <p className="mt-4 text-[11px] text-ink-3">uses the brief, research, hook, script, caption and this channel&apos;s 6 best posts. check facts before posting.</p>
    </aside>
  );
}
