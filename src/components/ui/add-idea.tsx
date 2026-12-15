"use client";

import { useState, useTransition } from "react";
import { createItem } from "@/app/(app)/planner/actions";
import { useToast } from "@/components/ui/kit";

/** Turn a line of advice into an idea on the planner (stage idea, no date). */
const guessFormat = (t: string) =>
  /carousel/i.test(t) ? "carousel" : /\breels?\b/i.test(t) ? "reel" : /\bstor(y|ies)\b/i.test(t) ? "story" : /linkedin/i.test(t) ? "text post" : null;
const titleOf = (t: string) => {
  const s = t.replace(/^\s*\d+[.)]\s*/, "").trim();
  if (s.length <= 90) return s;
  const cut = s.slice(0, 90);
  return cut.slice(0, Math.max(cut.lastIndexOf(" "), 60)).replace(/[,:;–-]\s*$/, "") + "…";
};

export function AddIdea({ text, source, dark = true }: { text: string; source: string; dark?: boolean }) {
  const [state, setState] = useState<"" | "added">("");
  const [pending, start] = useTransition();
  const toast = useToast();
  const add = () => start(async () => {
    const r = await createItem({
      title: titleOf(text), channel: "teela", format: guessFormat(text) as never, stage: "idea",
      notes: `${text.replace(/^\s*\d+[.)]\s*/, "")}\n\nfrom: ${source}`,
    });
    if (!r.ok) return toast(r.error);
    setState("added");
    toast("added to ideas");
  });
  return (
    <button type="button" onClick={add} disabled={pending || state === "added"} title="add this to ideas"
      style={{ minHeight: 24, padding: "0 8px", fontSize: 12, borderRadius: 99, marginInlineStart: 6, verticalAlign: "middle", whiteSpace: "nowrap",
        background: "transparent", color: dark ? "#e47a45" : "var(--rust)", borderColor: dark ? "rgba(228,122,69,.5)" : "var(--line)" }}>
      {state === "added" ? "✓ in ideas" : pending ? "adding…" : "+ ideas"}
    </button>
  );
}
