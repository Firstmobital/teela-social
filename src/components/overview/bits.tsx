import Link from "next/link";
import { pct } from "@/lib/metrics";

export function Card({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-line bg-surface-2 p-5 ${className}`}>
      {title && <h2 className="mb-4 text-[11px] uppercase tracking-[0.18em] text-ink-3">{title}</h2>}
      {children}
    </section>
  );
}

export function Kpi({ label, value, change, sub, noCompare }: { label: string; value: string; change: number | null; sub?: React.ReactNode; noCompare?: string }) {
  return (
    <Card>
      <p className="text-[11px] uppercase tracking-[0.18em] text-ink-3">{label}</p>
      <p className="mt-2 font-serif text-4xl leading-none tabular">{value}</p>
      <p className="mt-2 text-xs tabular">
        {change == null ? (
          <span className="text-ink-3">{noCompare ?? "no previous period to compare"}</span>
        ) : (
          <>
            <span className={change > 0 ? "text-good" : change < 0 ? "text-bad" : "text-ink-3"}>
              {change > 0 ? "▲" : change < 0 ? "▼" : "•"} {pct(change)}
            </span>
            <span className="text-ink-3"> vs previous</span>
          </>
        )}
      </p>
      {sub && <div className="mt-2 text-xs text-ink-3">{sub}</div>}
    </Card>
  );
}

export function RangeTabs({ value }: { value: number }) {
  return (
    <div className="inline-flex rounded-lg border border-line p-0.5 text-sm" role="tablist" aria-label="range">
      {[7, 30, 90].map((r) => (
        <Link
          key={r}
          href={`/?r=${r}`}
          role="tab"
          aria-selected={r === value}
          className={`rounded-md px-3 py-1 ${r === value ? "bg-surface-3 text-ink" : "text-ink-3 hover:text-ink-2"}`}
        >
          {r}d
        </Link>
      ))}
    </div>
  );
}

/** Progress ring: posts in the last 28 days vs target. */
export function Ring({ value, target }: { value: number; target: number }) {
  const f = Math.min(1, target ? value / target : 0);
  const r = 42, c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 100 100" className="size-28" role="img" aria-label={`${value} of ${target} posts`}>
      <circle cx="50" cy="50" r={r} fill="none" stroke="var(--color-line)" strokeWidth="8" />
      <circle
        cx="50" cy="50" r={r} fill="none" stroke="var(--color-accent)" strokeWidth="8" strokeLinecap="round"
        strokeDasharray={`${f * c} ${c}`} transform="rotate(-90 50 50)"
      />
      <text x="50" y="49" textAnchor="middle" className="fill-ink font-serif" fontSize="24">{value}</text>
      <text x="50" y="65" textAnchor="middle" className="fill-ink-3" fontSize="9">of {target}</text>
    </svg>
  );
}
