"use client";

import { useState } from "react";

type Series = { id: string; label: string; color: string };
type Day = { day: string; label: string; values: Record<string, number> };

const fmt = new Intl.NumberFormat("en-IN");

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((x) => x >= v)!;
}

/** Stacked bars: engagement by day posted, one segment per channel. Hover a column for the breakdown. */
export function EngagementChart({ days, series }: { days: Day[]; series: Series[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const totals = days.map((d) => series.reduce((a, s) => a + (d.values[s.id] ?? 0), 0));
  const max = niceMax(Math.max(0, ...totals));
  const ticks = [0, 0.5, 1].map((f) => f * max);
  const shown = series.filter((s) => days.some((d) => (d.values[s.id] ?? 0) > 0));
  const labelEvery = Math.ceil(days.length / 8);
  const h = hover != null ? days[hover] : null;

  return (
    <div>
      {shown.length > 1 && (
        <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2" aria-label="legend">
          {shown.map((s) => (
            <li key={s.id} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm" style={{ background: s.color }} aria-hidden />
              {s.label}
            </li>
          ))}
        </ul>
      )}
      <div className="relative flex h-48 gap-2">
        {/* y axis */}
        <div className="relative w-10 shrink-0 text-right text-[11px] text-ink-3 tabular">
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ bottom: `${(t / max) * 100}%` }}>
              {fmt.format(t)}
            </span>
          ))}
        </div>
        <div className="relative flex-1" onMouseLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 border-t border-line/70" style={{ bottom: `${(t / max) * 100}%` }} />
          ))}
          <div className="absolute inset-0 flex items-end" style={{ gap: days.length > 45 ? 1 : 3 }}>
            {days.map((d, i) => {
              const segs = series.filter((s) => (d.values[s.id] ?? 0) > 0);
              return (
                <div
                  key={d.day}
                  className="relative flex h-full flex-1 flex-col justify-end"
                  onMouseEnter={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  tabIndex={totals[i] ? 0 : -1}
                  aria-label={`${d.label}: ${fmt.format(totals[i])} engagements`}
                >
                  {hover === i && <div className="absolute inset-0 rounded-sm bg-ink/5" aria-hidden />}
                  {[...segs].reverse().map((s, j) => (
                    <div
                      key={s.id}
                      style={{
                        height: `${((d.values[s.id] ?? 0) / max) * 100}%`,
                        background: s.color,
                        marginTop: j === 0 ? 0 : 2,
                        borderRadius: j === 0 ? "4px 4px 0 0" : 0,
                        opacity: hover == null || hover === i ? 1 : 0.55,
                      }}
                    />
                  ))}
                </div>
              );
            })}
          </div>
          {h && hover != null && totals[hover] > 0 && (
            <div
              className="pointer-events-none absolute z-10 min-w-36 rounded-md border border-line bg-surface-3 px-3 py-2 text-xs shadow-lg"
              style={{ left: `${((hover + 0.5) / days.length) * 100}%`, top: 0, transform: `translateX(${hover > days.length / 2 ? "-105%" : "5%"})` }}
            >
              <p className="mb-1 text-ink-2">{h.label}</p>
              {series.filter((s) => h.values[s.id]).map((s) => (
                <p key={s.id} className="flex items-center justify-between gap-4 tabular">
                  <span className="flex items-center gap-1.5 text-ink-2">
                    <span className="size-2 rounded-sm" style={{ background: s.color }} aria-hidden />
                    {s.label}
                  </span>
                  <span className="text-ink">{fmt.format(h.values[s.id])}</span>
                </p>
              ))}
              {shown.length > 1 && (
                <p className="mt-1 flex justify-between border-t border-line pt-1 tabular text-ink">
                  <span className="text-ink-2">total</span>
                  {fmt.format(totals[hover])}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="ml-12 mt-1 flex text-[11px] text-ink-3">
        {days.map((d, i) => (
          <span key={d.day} className="flex-1 text-center">{i % labelEvery === 0 ? d.label : ""}</span>
        ))}
      </div>
      <details className="mt-3 text-xs text-ink-3">
        <summary className="cursor-pointer">show as table</summary>
        <table className="mt-2 w-full tabular">
          <thead>
            <tr className="text-left"><th className="py-1 font-normal">day</th>{shown.map((s) => <th key={s.id} className="py-1 text-right font-normal">{s.label}</th>)}</tr>
          </thead>
          <tbody>
            {days.filter((_, i) => totals[i] > 0).map((d) => (
              <tr key={d.day} className="border-t border-line text-ink-2">
                <td className="py-1">{d.label}</td>
                {shown.map((s) => <td key={s.id} className="py-1 text-right">{fmt.format(d.values[s.id] ?? 0)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
