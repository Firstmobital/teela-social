"use client";

import { FORMATS, PILLARS, STAGES } from "@/lib/db/types";
import type { Ch } from "./types";

export const input = "w-full rounded-md border border-line bg-surface px-3 py-1.5 text-sm outline-none focus:border-accent disabled:opacity-60";

export function Select({ value, onChange, options, label, disabled, allowEmpty }: {
  value: string | null; onChange: (v: string | null) => void; options: { value: string; label: string }[];
  label: string; disabled?: boolean; allowEmpty?: string;
}) {
  return (
    <label className="block text-xs text-ink-3">
      {label}
      <select
        className={`${input} mt-1`}
        value={value ?? ""}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value || null)}
      >
        {allowEmpty != null && <option value="">{allowEmpty}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

export const stageOptions = STAGES.map((s) => ({ value: s, label: s }));
export const formatOptions = FORMATS.map((s) => ({ value: s, label: s }));
export const pillarOptions = PILLARS.map((s) => ({ value: s, label: s }));
export const channelOptions = (chs: Ch[]) => chs.map((c) => ({ value: c.id, label: c.label }));

export function ChannelDot({ ch }: { ch?: Ch }) {
  return <span className="inline-block size-2 shrink-0 rounded-full" style={{ background: ch?.color ?? "#7d756b" }} aria-hidden />;
}
