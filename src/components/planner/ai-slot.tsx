// Placeholder for AI actions until the AI step lands: visible, honest, inert.
export function AiSlot({ label, hint }: { label: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-line p-3">
      <button disabled className="cursor-not-allowed rounded-md border border-line px-3 py-1 text-sm text-ink-3">✦ {label}</button>
      <p className="mt-1.5 text-xs text-ink-3">{hint ?? "claude arrives with the ai step."}</p>
    </div>
  );
}
