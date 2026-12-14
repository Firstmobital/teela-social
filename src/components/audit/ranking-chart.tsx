"use client";

import { useState } from "react";

type Pt = { id: string; t: number; reach: number; label: string; caption: string };

const fmt = new Intl.NumberFormat("en-IN");
const W = 720, H = 220, L = 48, R = 12, T = 12, B = 28;

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((x) => x >= v)!;
}

/** Every post on the channel over time (y = reach), this one highlighted. */
export function RankingChart({ points, currentId, color }: { points: Pt[]; currentId: string; color: string }) {
  const [hover, setHover] = useState<Pt | null>(null);
  if (points.length < 2) return <p className="text-sm text-ink-3">not enough posts with reach on this channel to compare yet.</p>;
  const t0 = Math.min(...points.map((p) => p.t)), t1 = Math.max(...points.map((p) => p.t));
  const max = niceMax(Math.max(...points.map((p) => p.reach)));
  const x = (t: number) => L + (t1 === t0 ? 0.5 : (t - t0) / (t1 - t0)) * (W - L - R);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const cur = points.find((p) => p.id === currentId);
  const others = points.filter((p) => p.id !== currentId);
  const ticks = [0, max / 2, max];

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`reach of ${points.length} posts over time`} onMouseLeave={() => setHover(null)}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--color-line)" />
            <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="11" className="fill-ink-3">{fmt.format(v)}</text>
          </g>
        ))}
        <text x={L} y={H - 8} fontSize="11" className="fill-ink-3">{points.find((p) => p.t === t0)?.label}</text>
        <text x={W - R} y={H - 8} fontSize="11" textAnchor="end" className="fill-ink-3">{points.find((p) => p.t === t1)?.label}</text>
        {others.map((p) => (
          <g key={p.id} onMouseEnter={() => setHover(p)}>
            <circle cx={x(p.t)} cy={y(p.reach)} r={10} fill="transparent" />
            <circle cx={x(p.t)} cy={y(p.reach)} r={4} fill="var(--color-ink-3)" opacity={hover && hover.id !== p.id ? 0.5 : 0.9} />
          </g>
        ))}
        {cur && (
          <g onMouseEnter={() => setHover(cur)}>
            <circle cx={x(cur.t)} cy={y(cur.reach)} r={7} fill={color} stroke="var(--color-surface-2)" strokeWidth={2} />
            <text x={x(cur.t)} y={y(cur.reach) - 12} textAnchor="middle" fontSize="11" className="fill-ink">this post</text>
          </g>
        )}
      </svg>
      {hover && (
        <div
          className="pointer-events-none absolute z-10 max-w-60 rounded-md border border-line bg-surface-3 px-3 py-2 text-xs shadow-lg"
          style={{ left: `${(x(hover.t) / W) * 100}%`, top: `${(y(hover.reach) / H) * 100}%`, transform: `translate(${x(hover.t) > W / 2 ? "-105%" : "8%"}, -50%)` }}
        >
          <p className="text-ink-2">{hover.label}</p>
          <p className="tabular text-ink">{fmt.format(hover.reach)} reach</p>
          <p className="mt-0.5 line-clamp-2 text-ink-3">{hover.caption || "no caption"}</p>
        </div>
      )}
    </div>
  );
}
