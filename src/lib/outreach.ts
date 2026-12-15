// Shared by server and client: outreach statuses and channels.
export const OUT_STATUS = ["not contacted", "texted", "replied", "connected", "visit planned", "visited", "posted", "not interested"] as const;
export const OUT_CHANNEL = ["instagram dm", "email", "whatsapp", "call", "in person", "other"] as const;
export type OutStatus = (typeof OUT_STATUS)[number];
export type OutChannel = (typeof OUT_CHANNEL)[number];

export type Contact = {
  id: string; kind: "influencer" | "press"; source: string | null; name: string; handle: string | null; ig_url: string | null;
  outlet: string | null; role: string | null; beat: string | null; tier: string | null; priority: string | null;
  followers: string | null; city: string | null; focus: string | null; why: string | null;
  phone: string | null; manager: string | null; email: string | null;
  status: OutStatus; owner: string | null; notes: string | null;
  last_contacted_on: string | null; next_follow_up: string | null;
  log: { on_date: string; channel: OutChannel; note: string | null; by: string | null }[];
};

// press: one contact can write for several outlets ("AD India + Vogue India") -> filter by each publication
const ALIAS: Record<string, string> = { "ad india": "Architectural Digest India", "architectural digest india": "Architectural Digest India" };
export const outletsOf = (c: Contact) =>
  (c.outlet ?? "").split(/\s\+\s|,\s*/).map((s) => s.replace(/\s+and others$/i, "").trim()).filter(Boolean)
    .map((s) => ALIAS[s.toLowerCase()] ?? s);

// influencers: follower bands from the reported text ("~60k", "50k+", "60-63k", "1.1M")
export const BANDS: [string, number, number][] = [
  ["under 10k", 0, 1e4], ["10k – 50k", 1e4, 5e4], ["50k – 100k", 5e4, 1e5], ["100k – 500k", 1e5, 5e5], ["500k – 1M", 5e5, 1e6], ["1M+", 1e6, Infinity],
];
export function followersNum(t: string | null): number | null {
  const m = (t ?? "").toLowerCase().replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(k|m)?(?:\s*[-–]\s*\d+(?:\.\d+)?)?\s*(k|m)?/);
  if (!m) return null;
  const unit = m[2] ?? m[3];
  return +m[1] * (unit === "m" ? 1e6 : unit === "k" ? 1e3 : 1);
}
