import type { Media } from "./db/types";

export type PostFormat = "carousel" | "reel" | "static" | "story";
export type MediaWithChannel = Media & { channel: string };

export function formatOf(m: Pick<Media, "media_type" | "product_type">): PostFormat {
  if (m.product_type === "STORY") return "story";
  if (m.media_type === "CAROUSEL_ALBUM") return "carousel";
  if (m.product_type === "REELS" || m.media_type === "VIDEO") return "reel";
  return "static";
}

/** likes + comments + saves + shares (the brief's definition of engagement). */
export function engagement(m: Pick<Media, "likes" | "comments" | "saved" | "shares">): number {
  return (m.likes ?? 0) + (m.comments ?? 0) + (m.saved ?? 0) + (m.shares ?? 0);
}

export function sum(xs: number[]) {
  return xs.reduce((a, b) => a + b, 0);
}
export function mean(xs: number[]) {
  return xs.length ? sum(xs) / xs.length : null;
}
export function median(xs: number[]) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const i = s.length >> 1;
  return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2;
}
/** values that are actually known (insights only exist for posts < 90 days old at sync time). */
export function known<T>(xs: (T | null | undefined)[]): T[] {
  return xs.filter((x): x is T => x != null);
}

/** % change, or null when there's no baseline. */
export function delta(cur: number | null, prev: number | null): number | null {
  if (cur == null || prev == null || prev === 0) return null;
  return (cur - prev) / prev;
}

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("en-IN");
export function n(x: number | null | undefined, opts: { compact?: boolean; digits?: number } = {}) {
  if (x == null || Number.isNaN(x)) return "—";
  if (opts.compact !== false && Math.abs(x) >= 10000) return compact.format(x).toLowerCase();
  return whole.format(Number(x.toFixed(opts.digits ?? 0)));
}
export function pct(x: number | null, digits = 0) {
  if (x == null) return "—";
  const s = (x * 100).toFixed(digits);
  return `${x > 0 ? "+" : ""}${s}%`;
}
export function times(x: number | null) {
  if (x == null) return "—";
  return `${x >= 10 ? x.toFixed(0) : x.toFixed(1)}×`;
}
