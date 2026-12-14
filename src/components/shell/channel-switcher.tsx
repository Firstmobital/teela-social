"use client";

import { useTransition } from "react";
import { setChannel } from "@/app/actions";

type Ch = { id: string; label: string; color: string };

export function ChannelSwitcher({ channels, value }: { channels: Ch[]; value: string }) {
  const [pending, start] = useTransition();
  const opts: Ch[] = [{ id: "all", label: "all accounts", color: "#7d756b" }, ...channels];
  return (
    <div role="radiogroup" aria-label="account" className={`space-y-0.5 ${pending ? "opacity-60" : ""}`}>
      {opts.map((c) => {
        const on = c.id === value;
        return (
          <button
            key={c.id}
            role="radio"
            aria-checked={on}
            disabled={pending}
            onClick={() => start(() => setChannel(c.id))}
            className={`flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-left text-sm ${on ? "bg-surface-3 text-ink" : "text-ink-2 hover:bg-surface-2"}`}
          >
            <span className="size-2 rounded-full" style={{ background: c.color }} aria-hidden />
            {c.label}
          </button>
        );
      })}
    </div>
  );
}
