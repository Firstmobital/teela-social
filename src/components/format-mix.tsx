import type { PostFormat } from "@/lib/metrics";

// Formats are categories within one channel: shades of the channel's own colour
// would fail CVD checks, so use neutral steps + labels (identity never by colour alone).
const SHADE: Record<PostFormat, string> = { carousel: "#ede6dc", reel: "#a39a8e", static: "#625b52", story: "#3a352f" };

export function FormatMix({ mix }: { mix: Record<PostFormat, number> }) {
  const total = Object.values(mix).reduce((a, b) => a + b, 0);
  if (!total) return <p className="text-xs text-ink-3">no feed posts yet</p>;
  const parts = (Object.entries(mix) as [PostFormat, number][]).filter(([, v]) => v > 0);
  return (
    <div>
      <div className="flex h-2.5 gap-0.5 overflow-hidden rounded" role="img" aria-label={parts.map(([k, v]) => `${v} ${k}`).join(", ")}>
        {parts.map(([k, v]) => (
          <span key={k} style={{ width: `${(v / total) * 100}%`, background: SHADE[k] }} title={`${v} ${k}`} />
        ))}
      </div>
      <ul className="mt-1.5 flex flex-wrap gap-x-3 text-[11px] text-ink-3 tabular">
        {parts.map(([k, v]) => (
          <li key={k} className="flex items-center gap-1">
            <span className="size-2 rounded-sm" style={{ background: SHADE[k] }} aria-hidden />
            {k} {Math.round((v / total) * 100)}%
          </li>
        ))}
      </ul>
    </div>
  );
}
