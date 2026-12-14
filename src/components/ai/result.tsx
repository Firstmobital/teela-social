"use client";

import { useState } from "react";

export function AiOutput({ status, text, error, note, onStop }: { status: string; text: string; error: string | null; note: string | null; onStop?: () => void }) {
  if (status === "idle") return null;
  return (
    <div className="mt-3">
      {status === "running" && (
        <p className="mb-1 flex items-center justify-between text-xs text-ink-3" aria-live="polite">
          <span>✦ {note ?? "writing…"}</span>
          {onStop && <button onClick={onStop} className="hover:text-ink">stop</button>}
        </p>
      )}
      {error && <p className="text-sm text-bad" role="alert">{error}</p>}
      {text && <div className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-md border border-line bg-surface p-3 text-sm leading-relaxed">{text}</div>}
    </div>
  );
}

export function CopyButton({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      className="text-xs text-ink-2 hover:text-ink"
      onClick={async () => { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); }}
    >
      {ok ? "copied" : "copy"}
    </button>
  );
}
