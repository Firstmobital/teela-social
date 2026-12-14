"use client";

import { useState, useTransition } from "react";
import { addTag, removeTag } from "@/app/(app)/trends/actions";

export function AddTag() {
  const [v, setV] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form className="flex gap-2" onSubmit={(e) => {
      e.preventDefault();
      start(async () => { const r = await addTag(v); if (r.ok) { setV(""); setErr(null); } else setErr(r.error); });
    }}>
      <input value={v} onChange={(e) => setV(e.target.value)} placeholder="#glamping" aria-label="hashtag to track"
        className="w-40 rounded-md border border-line bg-surface px-3 py-1 text-sm outline-none focus:border-accent" />
      <button disabled={pending || !v.trim()} className="rounded-md border border-line px-3 text-sm hover:bg-surface-3 disabled:opacity-50">track</button>
      {err && <span className="self-center text-xs text-bad">{err}</span>}
    </form>
  );
}

export function RemoveTag({ id, tag }: { id: string; tag: string }) {
  const [pending, start] = useTransition();
  return (
    <button disabled={pending} onClick={() => start(async () => { await removeTag(id); })}
      className="text-xs text-ink-3 hover:text-bad" aria-label={`stop tracking #${tag}`}>✕</button>
  );
}
