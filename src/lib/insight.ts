import type { Overview } from "./queries/overview";
import { n, times } from "./metrics";

/** One plain sentence summarising the period, computed from the numbers (no AI). */
export function insightSentence(o: Overview): string | null {
  const c = o.current, p = o.previous;
  const count = c.posts.length;
  if (count === 0) return null;
  const parts: string[] = [];
  parts.push(
    `last ${o.range} days: ${n(c.reach)} reach and ${n(c.engagement)} engagements across ${count} post${count === 1 ? "" : "s"}`,
  );
  const diff = count - p.posts.length;
  if (p.posts.length > 0) {
    parts[0] += diff === 0 ? `, same as the ${o.range} before` : `, ${Math.abs(diff)} ${diff > 0 ? "more" : "fewer"} than the ${o.range} before`;
  }
  parts[0] += ".";
  if (o.carouselVsReel != null) {
    parts.push(
      o.carouselVsReel >= 1
        ? `carousels average ${times(o.carouselVsReel)} the reach of reels.`
        : `reels average ${times(1 / o.carouselVsReel)} the reach of carousels.`,
    );
  }
  return parts.join(" ");
}
