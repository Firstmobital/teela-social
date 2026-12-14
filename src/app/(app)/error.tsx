"use client";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="max-w-lg space-y-3">
      <h1 className="font-serif text-3xl">something broke</h1>
      <p className="text-sm text-ink-2">couldn&apos;t load this page. {error.digest ? `ref ${error.digest}` : ""}</p>
      <button onClick={reset} className="rounded-md border border-line px-3 py-1.5 text-sm hover:bg-surface-2">try again</button>
    </div>
  );
}
