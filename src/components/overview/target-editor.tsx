"use client";

import { useState, useTransition } from "react";
import { setWeeklyTarget } from "@/app/(app)/actions";

export function TargetEditor({ value }: { value: number }) {
  const [v, setV] = useState(value);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <form
      className="flex items-center gap-2 text-xs text-ink-3"
      onSubmit={(e) => {
        e.preventDefault();
        setErr(null);
        start(async () => {
          const r = await setWeeklyTarget(v);
          if (r?.error) setErr(r.error);
        });
      }}
    >
      <label htmlFor="wt">target / week</label>
      <input
        id="wt"
        type="number"
        min={1}
        max={50}
        value={v}
        onChange={(e) => setV(Number(e.target.value))}
        className="w-14 rounded border border-line bg-surface-2 px-2 py-0.5 text-ink tabular"
      />
      {v !== value && <button disabled={pending} className="text-accent">{pending ? "saving…" : "save"}</button>}
      {err && <span className="text-bad">{err}</span>}
    </form>
  );
}
